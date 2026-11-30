import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import JSZip from 'jszip';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface OnlineTrackDto {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: number;
  duration: number;
  coverUrl?: string;
  audioUrl: string;
  source: 'audius' | 'itunes' | 'jamendo';
  isPreviewOnly: boolean;
}

function sanitizeQueryParam(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function fetchWithTimeout(url: string, timeoutMs = 7000, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NADA-Music-Player/1.0',
        Accept: 'application/json',
        ...headers,
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function searchAudius(query: string): Promise<OnlineTrackDto[]> {
  try {
    const url = `https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=15&app_name=NADA`;
    const res = await fetchWithTimeout(url, 6500);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id: string;
        title?: string;
        duration?: number;
        genre?: string;
        release_date?: string;
        artwork?: { '480x480'?: string; '150x150'?: string };
        user?: { name?: string };
      }>;
    };
    const items = Array.isArray(json.data) ? json.data : [];
    return items
      .filter((item) => item.id && item.title)
      .map((item) => ({
        id: `audius-${item.id}`,
        title: item.title || 'Untitled',
        artist: item.user?.name || 'Independent Artist',
        album: 'Audius Streaming',
        genre: item.genre || 'Online',
        year: item.release_date ? new Date(item.release_date).getFullYear() || 2025 : 2025,
        duration: Math.max(1, Math.round(item.duration || 180)),
        coverUrl: item.artwork?.['480x480'] || item.artwork?.['150x150'],
        audioUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=NADA`,
        source: 'audius' as const,
        isPreviewOnly: false,
      }));
  } catch {
    return [];
  }
}

async function searchItunes(query: string): Promise<OnlineTrackDto[]> {
  try {
    const url = `https://itunes.apple.com/search?media=music&entity=song&limit=18&term=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(url, 6500);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        collectionName?: string;
        primaryGenreName?: string;
        releaseDate?: string;
        trackTimeMillis?: number;
        artworkUrl100?: string;
        previewUrl?: string;
      }>;
    };
    const results = Array.isArray(json.results) ? json.results : [];
    return results
      .filter((r) => r.trackId && r.trackName && r.previewUrl)
      .map((r) => ({
        id: `itunes-${r.trackId}`,
        title: r.trackName || 'Unknown',
        artist: r.artistName || 'Unknown Artist',
        album: r.collectionName || 'Single',
        genre: r.primaryGenreName || 'Pop',
        year: r.releaseDate ? new Date(r.releaseDate).getFullYear() || 2025 : 2025,
        duration: r.trackTimeMillis ? Math.max(1, Math.round(r.trackTimeMillis / 1000)) : 30,
        coverUrl: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : undefined,
        audioUrl: r.previewUrl!,
        source: 'itunes' as const,
        isPreviewOnly: true,
      }));
  } catch {
    return [];
  }
}

async function searchJamendo(
  query: string,
  clientId: string,
  quality: string
): Promise<OnlineTrackDto[]> {
  if (!clientId) return [];
  try {
    const audioFormat = quality === 'low' ? 'mp31' : 'mp32';
    const url = `https://api.jamendo.com/v3.0/tracks/?client_id=${encodeURIComponent(
      clientId
    )}&format=json&limit=18&search=${encodeURIComponent(query)}&audioformat=${audioFormat}`;
    const res = await fetchWithTimeout(url, 6500);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{
        id: string;
        name?: string;
        artist_name?: string;
        album_name?: string;
        releasedate?: string;
        duration?: number;
        image?: string;
        audio?: string;
      }>;
    };
    const results = Array.isArray(json.results) ? json.results : [];
    return results
      .filter((r) => r.id && r.audio)
      .map((r) => ({
        id: `jamendo-${r.id}`,
        title: r.name || 'Untitled',
        artist: r.artist_name || 'Jamendo Artist',
        album: r.album_name || 'Jamendo CC',
        genre: 'Creative Commons',
        year: r.releasedate ? new Date(r.releasedate).getFullYear() || 2025 : 2025,
        duration: Math.max(1, Math.round(r.duration || 180)),
        coverUrl: r.image,
        audioUrl: r.audio!,
        source: 'jamendo' as const,
        isPreviewOnly: false,
      }));
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      jamendoConfigured: Boolean(process.env.JAMENDO_CLIENT_ID),
    });
  });

  // Search legal online music APIs (Audius full streams, iTunes previews, optional Jamendo)
  app.get('/api/online/search', async (req, res) => {
    const q = sanitizeQueryParam(req.query.q);
    const source = sanitizeQueryParam(req.query.source, 20) || 'all';
    const quality = sanitizeQueryParam(req.query.quality, 16) || 'high';
    const headerJamendoId = sanitizeQueryParam(req.headers['x-jamendo-client-id'], 64);
    const jamendoId = headerJamendoId || process.env.JAMENDO_CLIENT_ID || '';

    if (!q) {
      res.status(400).json({ error: 'Kata kunci pencarian diperlukan.', tracks: [] });
      return;
    }

    try {
      const tasks: Promise<OnlineTrackDto[]>[] = [];
      if (source === 'all' || source === 'audius') tasks.push(searchAudius(q));
      if (source === 'all' || source === 'itunes') tasks.push(searchItunes(q));
      if ((source === 'all' || source === 'jamendo') && jamendoId) {
        tasks.push(searchJamendo(q, jamendoId, quality));
      }

      const groups = await Promise.all(tasks);
      const tracks = groups.flat();

      res.json({
        tracks,
        sourcesActive: {
          audius: source === 'all' || source === 'audius',
          itunes: source === 'all' || source === 'itunes',
          jamendo: Boolean(jamendoId),
        },
      });
    } catch {
      res.status(502).json({
        error: 'Gagal menghubungi layanan musik online. Musik lokal tetap dapat diputar.',
        tracks: [],
      });
    }
  });

  // Search synchronized LRC & plain lyrics via LRCLIB (free, legal, no API key required)
  app.get('/api/lyrics/search', async (req, res) => {
    const title = sanitizeQueryParam(req.query.title);
    const artist = sanitizeQueryParam(req.query.artist);
    const album = sanitizeQueryParam(req.query.album);
    const durationNum = Number(req.query.duration);

    if (!title) {
      res.status(400).json({ found: false, error: 'Judul lagu diperlukan.' });
      return;
    }

    try {
      // 1. Try exact match endpoint first when artist is present
      if (artist && artist.toLowerCase() !== 'berkas lokal' && artist.toLowerCase() !== 'unknown artist') {
        const params = new URLSearchParams({
          track_name: title,
          artist_name: artist,
        });
        if (album && album !== 'Berkas Lokal') params.set('album_name', album);
        if (Number.isFinite(durationNum) && durationNum > 0) {
          params.set('duration', String(Math.round(durationNum)));
        }

        const exactRes = await fetchWithTimeout(`https://lrclib.net/api/get?${params.toString()}`, 6500);
        if (exactRes.ok) {
          const item = (await exactRes.json()) as {
            id?: number;
            trackName?: string;
            artistName?: string;
            syncedLyrics?: string | null;
            plainLyrics?: string | null;
          };
          if (item && (item.syncedLyrics || item.plainLyrics)) {
            res.json({
              found: true,
              source: 'LRCLIB',
              trackName: item.trackName || title,
              artistName: item.artistName || artist,
              syncedLyrics: item.syncedLyrics || '',
              plainLyrics: item.plainLyrics || '',
            });
            return;
          }
        }
      }

      // 2. Fallback to broad LRCLIB search
      const q = artist && artist.toLowerCase() !== 'berkas lokal' ? `${title} ${artist}` : title;
      const searchRes = await fetchWithTimeout(
        `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`,
        6500
      );
      if (searchRes.ok) {
        const list = (await searchRes.json()) as Array<{
          trackName?: string;
          artistName?: string;
          syncedLyrics?: string | null;
          plainLyrics?: string | null;
        }>;
        const best = Array.isArray(list)
          ? list.find((item) => item.syncedLyrics) || list.find((item) => item.plainLyrics)
          : undefined;
        if (best) {
          res.json({
            found: true,
            source: 'LRCLIB',
            trackName: best.trackName || title,
            artistName: best.artistName || artist,
            syncedLyrics: best.syncedLyrics || '',
            plainLyrics: best.plainLyrics || '',
          });
          return;
        }
      }

      res.json({ found: false });
    } catch {
      res.status(502).json({
        found: false,
        error: 'Layanan lirik sedang tidak tersedia atau koneksi terputus.',
      });
    }
  });

  // Export clean project source files as a ZIP archive ready to upload to GitHub
  app.get('/api/export-project-zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const rootAllowlist = [
        'index.html',
        'package.json',
        'tsconfig.json',
        'vite.config.ts',
        'server.ts',
        '.env.example',
        '.gitignore',
        'metadata.json',
        'README.md',
      ];

      for (const relFile of rootAllowlist) {
        const abs = path.resolve(__dirname, relFile);
        if (abs.startsWith(__dirname + path.sep) && fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          zip.file(relFile, fs.readFileSync(abs));
        }
      }

      const addDirRecursive = (dirRel: string) => {
        const absDir = path.resolve(__dirname, dirRel);
        if (!absDir.startsWith(__dirname + path.sep) || !fs.existsSync(absDir)) return;
        for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
          if (entry.name.startsWith('.')) continue;
          const childRel = `${dirRel}/${entry.name}`;
          const childAbs = path.resolve(__dirname, childRel);
          if (!childAbs.startsWith(__dirname + path.sep)) continue;
          if (entry.isDirectory()) {
            addDirRecursive(childRel);
          } else if (entry.isFile()) {
            zip.file(childRel, fs.readFileSync(childAbs));
          }
        }
      };

      addDirRecursive('src');
      addDirRecursive('public');

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="nada-music-player-github.zip"');
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Gagal membuat arsip ZIP proyek.' });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NADA server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
