import { LyricsRecord, PlayLogEntry, Track } from '../types/music';

const DB_NAME = 'nada_music_db_v2';
const DB_VERSION = 2;

const STORE_TRACKS = 'local_tracks';
const STORE_HANDLES = 'dir_handles';
const STORE_LYRICS = 'lyrics_cache';
const STORE_LOGS = 'play_logs';

export interface StoredLocalTrack {
  id: string;
  fingerprint: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: number;
  duration: number;
  folderPath: string;
  fileName: string;
  fileSizeBytes: number;
  fileSizeLabel: string;
  formatLabel: string;
  addedAt: number;
  playCount: number;
  lastPlayedAt?: number;
  audioBlob: Blob;
  coverBlob?: Blob;
}

export interface StoredDirHandle {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
  addedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        const s = db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
        s.createIndex('fingerprint', 'fingerprint', { unique: true });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_LYRICS)) {
        db.createObjectStore(STORE_LYRICS, { keyPath: 'trackId' });
      }
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalTracksToDb(items: StoredLocalTrack[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    items.forEach((item) => store.put(item));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalTracksFromDb(): Promise<{
  tracks: Track[];
  fingerprints: Set<string>;
}> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredLocalTrack[]) || [];
        records.sort((a, b) => b.addedAt - a.addedAt);
        const fingerprints = new Set<string>();
        const tracks: Track[] = records.map((rec) => {
          fingerprints.add(rec.fingerprint);
          return {
            id: rec.id,
            title: rec.title,
            artist: rec.artist,
            album: rec.album,
            genre: rec.genre,
            year: rec.year,
            duration: rec.duration,
            coverUrl: rec.coverBlob ? URL.createObjectURL(rec.coverBlob) : undefined,
            accentHex: '#F59E0B',
            isLocal: true,
            audioUrl: URL.createObjectURL(rec.audioBlob),
            folderPath: rec.folderPath,
            fileName: rec.fileName,
            fileSizeBytes: rec.fileSizeBytes,
            fileSizeLabel: rec.fileSizeLabel,
            formatLabel: rec.formatLabel,
            addedAt: rec.addedAt,
            playCount: rec.playCount || 0,
            lastPlayedAt: rec.lastPlayedAt,
          };
        });
        resolve({ tracks, fingerprints });
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return { tracks: [], fingerprints: new Set() };
  }
}

export async function updateLocalTrackPlayStats(
  trackId: string,
  playCount: number,
  lastPlayedAt: number
): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.get(trackId);
    req.onsuccess = () => {
      const existing = req.result as StoredLocalTrack | undefined;
      if (existing) {
        existing.playCount = playCount;
        existing.lastPlayedAt = lastPlayedAt;
        store.put(existing);
      }
    };
  } catch {
    // Ignore
  }
}

export async function deleteLocalTrackFromDb(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

// Directory Handles for Auto-Scan / Rescan
export async function saveDirHandleToDb(handle: FileSystemDirectoryHandle): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_HANDLES, 'readwrite');
    const record: StoredDirHandle = {
      id: `dir-${handle.name}`,
      name: handle.name,
      handle,
      addedAt: Date.now(),
    };
    tx.objectStore(STORE_HANDLES).put(record);
  } catch {
    // Ignore if browser restricts structured clone of handles
  }
}

export async function loadDirHandlesFromDb(): Promise<StoredDirHandle[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).getAll();
      req.onsuccess = () => resolve((req.result as StoredDirHandle[]) || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

// Lyrics Cache (Offline-first)
export async function saveLyricsToDb(record: LyricsRecord): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_LYRICS, 'readwrite');
    tx.objectStore(STORE_LYRICS).put(record);
  } catch {
    // Ignore
  }
}

export async function loadLyricsFromDb(trackId: string): Promise<LyricsRecord | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_LYRICS, 'readonly');
      const req = tx.objectStore(STORE_LYRICS).get(trackId);
      req.onsuccess = () => resolve((req.result as LyricsRecord) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

// Monthly Play Logs
export async function appendPlayLogToDb(entry: PlayLogEntry): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_LOGS, 'readwrite');
    tx.objectStore(STORE_LOGS).put(entry);
  } catch {
    // Ignore
  }
}

export async function loadAllPlayLogsFromDb(): Promise<PlayLogEntry[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_LOGS, 'readonly');
      const req = tx.objectStore(STORE_LOGS).getAll();
      req.onsuccess = () => resolve((req.result as PlayLogEntry[]) || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}
