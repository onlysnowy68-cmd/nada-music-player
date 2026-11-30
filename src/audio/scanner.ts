import { parseBlob } from 'music-metadata';
import { Track } from '../types/music';
import { parseAudioFileName } from '../utils/format';
import { saveLocalTracksToDb, StoredLocalTrack } from './localLibraryDb';

const AUDIO_EXT_RE = /\.(mp3|flac|wav|aac|m4a|ogg|opus|webm|wma)$/i;

export interface ScannedFileItem {
  file: File;
  folderPath: string;
}

export function isAudioFile(file: File): boolean {
  return file.type.startsWith('audio/') || AUDIO_EXT_RE.test(file.name);
}

export function makeFileFingerprint(file: File): string {
  return `${file.name.toLowerCase()}::${file.size}`;
}

export async function collectFilesFromDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  prefix = ''
): Promise<ScannedFileItem[]> {
  const results: ScannedFileItem[] = [];
  const currentPath = prefix ? `${prefix}/${dirHandle.name}` : dirHandle.name;

  try {
    const iter = (dirHandle as unknown as {
      values: () => AsyncIterableIterator<FileSystemHandle>;
    }).values();

    for await (const entry of iter) {
      if (entry.kind === 'file') {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        if (isAudioFile(file)) {
          results.push({ file, folderPath: currentPath });
        }
      } else if (entry.kind === 'directory') {
        const subDir = entry as FileSystemDirectoryHandle;
        const nested = await collectFilesFromDirectoryHandle(subDir, currentPath);
        results.push(...nested);
      }
    }
  } catch (err) {
    console.warn('Error scanning folder:', dirHandle.name, err);
  }

  return results;
}

export function collectFilesFromFileList(fileList: FileList): ScannedFileItem[] {
  const items: ScannedFileItem[] = [];
  for (const file of Array.from(fileList)) {
    if (!isAudioFile(file)) continue;
    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
    let folderPath = 'Musik Lokal';
    if (relPath && relPath.includes('/')) {
      const parts = relPath.split('/');
      parts.pop(); // remove filename
      folderPath = parts.join('/') || 'Musik Lokal';
    }
    items.push({ file, folderPath });
  }
  return items;
}

async function probeAudioDuration(objectUrl: string): Promise<number> {
  return new Promise<number>((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = objectUrl;
    const timeout = window.setTimeout(() => resolve(0), 2500);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0);
    };
    audio.onerror = () => {
      window.clearTimeout(timeout);
      resolve(0);
    };
  });
}

export async function importScannedAudioItems(
  items: ScannedFileItem[],
  existingFingerprints: Set<string>,
  onProgress?: (processed: number, total: number) => void
): Promise<{
  addedTracks: Track[];
  skippedDuplicates: number;
  failedCount: number;
}> {
  const addedTracks: Track[] = [];
  const toSave: StoredLocalTrack[] = [];
  let skippedDuplicates = 0;
  let failedCount = 0;
  const now = Date.now();

  for (let i = 0; i < items.length; i++) {
    const { file, folderPath } = items[i];
    const fingerprint = makeFileFingerprint(file);

    if (existingFingerprints.has(fingerprint)) {
      skippedDuplicates++;
      onProgress?.(i + 1, items.length);
      continue;
    }

    existingFingerprints.add(fingerprint);

    try {
      const parsedName = parseAudioFileName(file.name);
      let title = parsedName.title;
      let artist = parsedName.artist;
      let album = folderPath.split('/').pop() || 'Musik Lokal';
      let genre = 'Lokal';
      let year = new Date().getFullYear();
      let duration = 0;
      let coverBlob: Blob | undefined;

      try {
        const metadata = await parseBlob(file, { duration: true });
        if (metadata.common.title) title = metadata.common.title.trim();
        if (metadata.common.artist) artist = metadata.common.artist.trim();
        if (metadata.common.album) album = metadata.common.album.trim();
        if (metadata.common.genres && metadata.common.genres.length > 0) {
          genre = metadata.common.genres[0].trim();
        }
        if (metadata.common.year) year = metadata.common.year;
        if (metadata.format.duration && Number.isFinite(metadata.format.duration)) {
          duration = Math.round(metadata.format.duration);
        }
        if (metadata.common.picture && metadata.common.picture.length > 0) {
          const pic = metadata.common.picture[0];
          coverBlob = new Blob([new Uint8Array(pic.data)], {
            type: pic.format || 'image/jpeg',
          });
        }
      } catch {
        // Metadata parsing optional; fall back to filename + <audio> duration probe
      }

      const audioUrl = URL.createObjectURL(file);
      if (duration <= 0) {
        const probed = await probeAudioDuration(audioUrl);
        duration = probed > 0 ? probed : 180;
      }

      const extMatch = file.name.match(/\.([^.]+)$/);
      const formatLabel = extMatch ? extMatch[1].toUpperCase() : 'AUDIO';
      const fileSizeLabel = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
      const id = `local-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`;
      const coverUrl = coverBlob ? URL.createObjectURL(coverBlob) : undefined;

      const track: Track = {
        id,
        title,
        artist,
        album,
        genre,
        year,
        duration,
        coverUrl,
        accentHex: '#F59E0B',
        isLocal: true,
        audioUrl,
        folderPath,
        fileName: file.name,
        fileSizeBytes: file.size,
        fileSizeLabel,
        formatLabel,
        addedAt: now + i,
        playCount: 0,
      };

      addedTracks.push(track);
      toSave.push({
        id,
        fingerprint,
        title,
        artist,
        album,
        genre,
        year,
        duration,
        folderPath,
        fileName: file.name,
        fileSizeBytes: file.size,
        fileSizeLabel,
        formatLabel,
        addedAt: now + i,
        playCount: 0,
        audioBlob: file,
        coverBlob,
      });
    } catch {
      failedCount++;
    }

    onProgress?.(i + 1, items.length);
  }

  if (toSave.length > 0) {
    await saveLocalTracksToDb(toSave);
  }

  return { addedTracks, skippedDuplicates, failedCount };
}
