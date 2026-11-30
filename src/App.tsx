import {
  DragEvent,
  InputHTMLAttributes,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Award,
  Disc3,
  Download,
  Folder,
  FolderGit2,
  FolderSearch,
  ListMusic,
  Music2,
  Play,
  RefreshCw,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  Upload,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import {
  appendPlayLogToDb,
  deleteLocalTrackFromDb,
  loadAllPlayLogsFromDb,
  loadDirHandlesFromDb,
  loadLocalTracksFromDb,
  loadLyricsFromDb,
  saveDirHandleToDb,
  saveLyricsToDb,
  updateLocalTrackPlayStats,
} from './audio/localLibraryDb';
import {
  collectFilesFromDirectoryHandle,
  collectFilesFromFileList,
  importScannedAudioItems,
} from './audio/scanner';
import { CollectionViews } from './components/CollectionViews';
import { ForYouView } from './components/ForYouView';
import { FullPlayerModal } from './components/FullPlayerModal';
import { MiniPlayer } from './components/MiniPlayer';
import { MonthlyRecapModal } from './components/MonthlyRecapModal';
import { PlaylistsView } from './components/PlaylistsView';
import { QueueDrawer } from './components/QueueDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ThemeBackdrop } from './components/ThemeBackdrop';
import { TrackRow } from './components/TrackRow';
import { NADA_THEMES } from './data/themes';
import { DEFAULT_EQ_BANDS, TEST_SYNTH_TRACKS } from './data/tracks';
import { useOnlineStatus, usePWAInstall } from './hooks/usePwaStatus';
import { getTranslations } from './i18n/translations';
import {
  AppearanceMode,
  AudioSettings,
  CustomThemeConfig,
  LanguageCode,
  MainTab,
  PlaybackSettings,
  Playlist,
  PlayLogEntry,
  RepeatMode,
  ThemeId,
  Track,
} from './types/music';
import { formatTotalDuration } from './utils/format';

const KEYS = {
  PLAYLISTS: 'nada_v2_playlists',
  LIKED: 'nada_v2_liked',
  SAVED_ONLINE: 'nada_v2_saved_online',
  APPEARANCE: 'nada_v2_appearance',
  THEME: 'nada_v2_theme',
  CUSTOM_THEME: 'nada_v2_custom_theme',
  AUDIO_SETTINGS: 'nada_v2_audio_settings',
  PLAYBACK_SETTINGS: 'nada_v2_playback_settings',
  LANG_MODE: 'nada_v2_lang_mode',
  JAMENDO_KEY: 'nada_v2_jamendo_key',
  LAST_SESSION: 'nada_v2_last_session',
};

type SongSortKey = 'recent' | 'title' | 'artist' | 'most-played' | 'duration';

export default function App() {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Library & Playlists State
  const [tracks, setTracks] = useState<Track[]>(() => {
    try {
      const savedOnline = localStorage.getItem(KEYS.SAVED_ONLINE);
      return savedOnline ? (JSON.parse(savedOnline) as Track[]) : [];
    } catch {
      return [];
    }
  });
  const fingerprintsRef = useRef<Set<string>>(new Set());

  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    try {
      const saved = localStorage.getItem(KEYS.PLAYLISTS);
      return saved ? (JSON.parse(saved) as Playlist[]) : [];
    } catch {
      return [];
    }
  });
  const [likedIds, setLikedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(KEYS.LIKED);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [playLogs, setPlayLogs] = useState<PlayLogEntry[]>([]);

  // Navigation & Search
  const [activeTab, setActiveTab] = useState<MainTab>('for-you');
  const [universalSearch, setUniversalSearch] = useState('');
  const [songOriginFilter, setSongOriginFilter] = useState<'all' | 'local' | 'online'>('all');
  const [songSort, setSongSort] = useState<SongSortKey>('recent');

  // Modals
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<
    'appearance' | 'wallpaper' | 'audio' | 'playback' | 'language' | 'github'
  >('appearance');
  const [recapOpen, setRecapOpen] = useState(false);

  // Appearance, Theme & Language
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>(() => {
    const v = localStorage.getItem(KEYS.APPEARANCE);
    return v === 'light' || v === 'dark' || v === 'auto' ? v : 'dark';
  });
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const v = localStorage.getItem(KEYS.THEME) as ThemeId | null;
    return NADA_THEMES.some((th) => th.id === v) && v ? v : 'minimalist';
  });
  const [customTheme, setCustomTheme] = useState<CustomThemeConfig>(() => {
    try {
      const saved = localStorage.getItem(KEYS.CUSTOM_THEME);
      if (saved) return JSON.parse(saved) as CustomThemeConfig;
    } catch {
      // ignore
    }
    return {
      homeWallpaper: { opacity: 0.35, blur: 6, brightness: 80 },
      playerWallpaper: { opacity: 0.45, blur: 16, brightness: 70 },
    };
  });
  const [langMode, setLangMode] = useState<'auto' | LanguageCode>(() => {
    const v = localStorage.getItem(KEYS.LANG_MODE);
    return v === 'id' || v === 'en' || v === 'auto' ? v : 'auto';
  });
  const [jamendoClientId, setJamendoClientId] = useState<string>(
    () => localStorage.getItem(KEYS.JAMENDO_KEY) || ''
  );

  // Audio DSP & Playback Settings
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => {
    try {
      const saved = localStorage.getItem(KEYS.AUDIO_SETTINGS);
      if (saved) return JSON.parse(saved) as AudioSettings;
    } catch {
      // ignore
    }
    return {
      eqBands: DEFAULT_EQ_BANDS,
      eqPresetId: 'flat',
      bassBoostDb: 0,
      volumeBoost: 1,
      balance: 0,
      quality: 'high',
    };
  });
  const [playbackSettings, setPlaybackSettings] = useState<PlaybackSettings>(() => {
    try {
      const saved = localStorage.getItem(KEYS.PLAYBACK_SETTINGS);
      if (saved) return JSON.parse(saved) as PlaybackSettings;
    } catch {
      // ignore
    }
    return {
      crossfadeEnabled: false,
      crossfadeSeconds: 4,
      gaplessEnabled: true,
      sleepTimerMinutes: null,
    };
  });

  // Playback State
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [manualQueue, setManualQueue] = useState<Track[]>([]);
  const [playbackPool, setPlaybackPool] = useState<Track[]>([]);
  const [lastSavedSession, setLastSavedSession] = useState<{
    trackId: string;
    position: number;
  } | null>(() => {
    try {
      const raw = localStorage.getItem(KEYS.LAST_SESSION);
      return raw ? (JSON.parse(raw) as { trackId: string; position: number }) : null;
    } catch {
      return null;
    }
  });

  // Sleep Timer
  const [sleepEndAt, setSleepEndAt] = useState<number | null>(null);
  const [sleepRemainingMin, setSleepRemainingMin] = useState<number | null>(null);

  // Scanning & Toast
  const [scanningMsg, setScanningMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const filePickerRef = useRef<HTMLInputElement | null>(null);
  const folderPickerRef = useRef<HTMLInputElement | null>(null);

  // Listen time accumulator for Monthly Recap
  const lastLogCheckRef = useRef<{ trackId: string; lastTime: number; accSec: number }>({
    trackId: '',
    lastTime: 0,
    accSec: 0,
  });

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  // Resolve Light / Dark & Language
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark =
    appearanceMode === 'dark' ? true : appearanceMode === 'light' ? false : systemDark;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const resolvedLang: LanguageCode = useMemo(() => {
    if (langMode !== 'auto') return langMode;
    return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en';
  }, [langMode]);

  const t = getTranslations(resolvedLang);

  const activeTheme = useMemo(
    () => NADA_THEMES.find((th) => th.id === themeId) || NADA_THEMES[0],
    [themeId]
  );

  useEffect(() => {
    document.documentElement.style.setProperty('--nada-accent', activeTheme.accentHex);
  }, [activeTheme.accentHex]);

  // Persist Preferences
  useEffect(() => {
    localStorage.setItem(KEYS.PLAYLISTS, JSON.stringify(playlists));
  }, [playlists]);
  useEffect(() => {
    localStorage.setItem(KEYS.LIKED, JSON.stringify(likedIds));
  }, [likedIds]);
  useEffect(() => {
    const onlineOnly = tracks.filter((tr) => tr.isOnline);
    try {
      localStorage.setItem(KEYS.SAVED_ONLINE, JSON.stringify(onlineOnly));
    } catch {
      // ignore
    }
  }, [tracks]);
  useEffect(() => {
    localStorage.setItem(KEYS.APPEARANCE, appearanceMode);
  }, [appearanceMode]);
  useEffect(() => {
    localStorage.setItem(KEYS.THEME, themeId);
  }, [themeId]);
  useEffect(() => {
    try {
      localStorage.setItem(KEYS.CUSTOM_THEME, JSON.stringify(customTheme));
    } catch {
      // ignore quota for large images
    }
  }, [customTheme]);
  useEffect(() => {
    localStorage.setItem(KEYS.AUDIO_SETTINGS, JSON.stringify(audioSettings));
    audioEngine.applyAllEqGains(audioSettings.eqBands.map((b) => b.gain));
    audioEngine.setBassBoost(audioSettings.bassBoostDb);
    audioEngine.setVolumeBoost(audioSettings.volumeBoost);
    audioEngine.setBalance(audioSettings.balance);
  }, [audioSettings]);
  useEffect(() => {
    localStorage.setItem(KEYS.PLAYBACK_SETTINGS, JSON.stringify(playbackSettings));
    audioEngine.setCrossfade(
      playbackSettings.crossfadeEnabled,
      playbackSettings.crossfadeSeconds
    );
  }, [playbackSettings]);
  useEffect(() => {
    localStorage.setItem(KEYS.LANG_MODE, langMode);
  }, [langMode]);
  useEffect(() => {
    localStorage.setItem(KEYS.JAMENDO_KEY, jamendoClientId);
  }, [jamendoClientId]);

  // Startup: Load Local Tracks & Play Logs & Auto-Scan Saved Folder Handles
  useEffect(() => {
    let active = true;
    void (async () => {
      const [{ tracks: savedTracks, fingerprints }, logs] = await Promise.all([
        loadLocalTracksFromDb(),
        loadAllPlayLogsFromDb(),
      ]);
      if (!active) return;

      fingerprintsRef.current = fingerprints;
      setPlayLogs(logs);

      if (savedTracks.length > 0) {
        setTracks((prev) => {
          const onlineTracks = prev.filter((p) => p.isOnline);
          return [...savedTracks, ...onlineTracks];
        });
      }

      // Silently rescan any remembered directory handles for newly added audio files
      const dirHandles = await loadDirHandlesFromDb();
      for (const entry of dirHandles) {
        try {
          const perm = await (entry.handle as unknown as {
            queryPermission: (opts: { mode: string }) => Promise<string>;
          }).queryPermission({ mode: 'read' });
          if (perm === 'granted') {
            const collected = await collectFilesFromDirectoryHandle(entry.handle);
            if (collected.length > 0) {
              const { addedTracks } = await importScannedAudioItems(
                collected,
                fingerprintsRef.current
              );
              if (active && addedTracks.length > 0) {
                setTracks((prev) => [...addedTracks, ...prev]);
              }
            }
          }
        } catch {
          // Ignore permission revocation silently on boot
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Sleep Timer Ticker
  useEffect(() => {
    if (!sleepEndAt) {
      setSleepRemainingMin(null);
      return;
    }
    const tick = () => {
      const diffMs = sleepEndAt - Date.now();
      if (diffMs <= 0) {
        audioEngine.pause();
        setIsPlaying(false);
        setSleepEndAt(null);
        setSleepRemainingMin(null);
        setPlaybackSettings((p) => ({ ...p, sleepTimerMinutes: null }));
        showToast('Sleep timer selesai. Musik dijeda.');
      } else {
        setSleepRemainingMin(Math.ceil(diffMs / 60000));
      }
    };
    tick();
    const id = window.setInterval(tick, 10000);
    return () => window.clearInterval(id);
  }, [sleepEndAt, showToast]);

  // Background auto-fetch lyrics when a track starts playing
  const prefetchLyricsForTrack = useCallback(
    async (track: Track) => {
      if (!isOnline) return;
      const existing = await loadLyricsFromDb(track.id);
      if (existing) return;
      try {
        const params = new URLSearchParams({
          title: track.title,
          artist: track.artist,
          album: track.album,
          duration: String(Math.round(track.duration || 0)),
        });
        const res = await fetch(`/api/lyrics/search?${params.toString()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          found?: boolean;
          syncedLyrics?: string;
          plainLyrics?: string;
          source?: string;
        };
        if (data.found && (data.syncedLyrics || data.plainLyrics)) {
          await saveLyricsToDb({
            trackId: track.id,
            syncedLyrics: data.syncedLyrics || '',
            plainLyrics: data.plainLyrics || '',
            offsetSec: 0,
            source: data.source || 'LRCLIB',
            updatedAt: Date.now(),
          });
        }
      } catch {
        // Silent background fetch
      }
    },
    [isOnline]
  );

  const startPlayingTrack = useCallback(
    async (track: Track, resumeSec = 0, useCrossfade = false) => {
      const now = Date.now();
      const updatedCount = track.playCount + 1;

      setCurrentTrack({ ...track, playCount: updatedCount, lastPlayedAt: now });
      setCurrentTime(resumeSec);
      setDuration(track.duration);
      setIsPlaying(true);

      setTracks((prev) =>
        prev.map((item) =>
          item.id === track.id
            ? { ...item, playCount: updatedCount, lastPlayedAt: now }
            : item
        )
      );

      if (track.isLocal) {
        void updateLocalTrackPlayStats(track.id, updatedCount, now);
      }

      lastLogCheckRef.current = { trackId: track.id, lastTime: resumeSec, accSec: 0 };

      await audioEngine.loadAndPlay(track, resumeSec, useCrossfade);
      audioEngine.applyAllEqGains(audioSettings.eqBands.map((b) => b.gain));
      audioEngine.setBassBoost(audioSettings.bassBoostDb);
      audioEngine.setVolumeBoost(audioSettings.volumeBoost);
      audioEngine.setBalance(audioSettings.balance);

      void prefetchLyricsForTrack(track);
    },
    [audioSettings, prefetchLyricsForTrack]
  );

  const handleTogglePlay = useCallback(async () => {
    if (!currentTrack) return;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      await audioEngine.play();
    }
  }, [currentTrack, isPlaying]);

  const handleNext = useCallback(
    async (autoAdvance = false, fromCrossfade = false) => {
      if (autoAdvance && repeatMode === 'one' && currentTrack) {
        await startPlayingTrack(currentTrack, 0, false);
        return;
      }

      if (manualQueue.length > 0) {
        const [nextItem, ...rest] = manualQueue;
        setManualQueue(rest);
        await startPlayingTrack(nextItem, 0, fromCrossfade || autoAdvance);
        return;
      }

      const pool = playbackPool.length > 0 ? playbackPool : tracks;
      if (pool.length === 0) return;

      const idx = currentTrack ? pool.findIndex((p) => p.id === currentTrack.id) : -1;
      if (shuffle && pool.length > 1) {
        let r = Math.floor(Math.random() * pool.length);
        if (r === idx) r = (idx + 1) % pool.length;
        await startPlayingTrack(pool[r], 0, fromCrossfade || autoAdvance);
        return;
      }

      const nextIdx = idx + 1;
      if (nextIdx >= pool.length) {
        if (repeatMode === 'all' || !autoAdvance) {
          await startPlayingTrack(pool[0], 0, fromCrossfade || autoAdvance);
        } else {
          setIsPlaying(false);
          setCurrentTime(0);
        }
      } else {
        await startPlayingTrack(pool[nextIdx], 0, fromCrossfade || autoAdvance);
      }
    },
    [repeatMode, currentTrack, manualQueue, playbackPool, tracks, shuffle, startPlayingTrack]
  );

  const handlePrev = useCallback(async () => {
    if (currentTime > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const pool = playbackPool.length > 0 ? playbackPool : tracks;
    if (pool.length === 0) return;
    const idx = currentTrack ? pool.findIndex((p) => p.id === currentTrack.id) : 0;
    const prevIdx = idx <= 0 ? pool.length - 1 : idx - 1;
    await startPlayingTrack(pool[prevIdx], 0, false);
  }, [currentTime, playbackPool, tracks, currentTrack, startPlayingTrack]);

  // Wire audio engine callbacks + MediaSession lock screen controls
  useEffect(() => {
    audioEngine.setCallbacks({
      onTimeUpdate: (time, dur) => {
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);

        if (currentTrack) {
          const tracker = lastLogCheckRef.current;
          if (tracker.trackId === currentTrack.id) {
            const delta = time - tracker.lastTime;
            if (delta > 0 && delta < 3) {
              tracker.accSec += delta;
              if (tracker.accSec >= 10) {
                const entry: PlayLogEntry = {
                  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  trackId: currentTrack.id,
                  title: currentTrack.title,
                  artist: currentTrack.artist,
                  album: currentTrack.album,
                  genre: currentTrack.genre,
                  secondsListened: Math.round(tracker.accSec),
                  timestamp: Date.now(),
                };
                tracker.accSec = 0;
                setPlayLogs((prev) => [...prev, entry]);
                void appendPlayLogToDb(entry);
              }
            }
            tracker.lastTime = time;
          }

          // Auto-save last playback position every ~3s
          if (Math.floor(time) % 3 === 0) {
            try {
              const payload = { trackId: currentTrack.id, position: Math.floor(time) };
              localStorage.setItem(KEYS.LAST_SESSION, JSON.stringify(payload));
              setLastSavedSession(payload);
            } catch {
              // ignore
            }
          }
        }
      },
      onEnded: () => void handleNext(true, false),
      onCrossfadeNext: () => void handleNext(true, true),
      onError: (msg) => {
        setIsPlaying(false);
        showToast(msg);
      },
    });

    audioEngine.registerMediaSessionHandlers({
      onPlay: () => void handleTogglePlay(),
      onPause: () => void handleTogglePlay(),
      onPrev: () => void handlePrev(),
      onNext: () => void handleNext(false, false),
    });
  }, [currentTrack, handleNext, handlePrev, handleTogglePlay, showToast]);

  // Auto-Scan Directory via File System Access API (or fallback folder input)
  const handleAutoScanFolder = async () => {
    const picker = (window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;

    if (typeof picker === 'function') {
      try {
        const dirHandle = await picker({ mode: 'read' });
        await saveDirHandleToDb(dirHandle);
        setScanningMsg(`Memindai folder "${dirHandle.name}"...`);
        const collected = await collectFilesFromDirectoryHandle(dirHandle);
        if (collected.length === 0) {
          setScanningMsg(null);
          showToast('Tidak ditemukan file audio di folder tersebut.');
          return;
        }
        const { addedTracks, skippedDuplicates, failedCount } = await importScannedAudioItems(
          collected,
          fingerprintsRef.current,
          (done, total) => setScanningMsg(`Memindai metadata ${done}/${total}...`)
        );
        setScanningMsg(null);
        if (addedTracks.length > 0) {
          setTracks((prev) => [...addedTracks, ...prev]);
          setActiveTab('songs');
        }
        showToast(
          `${addedTracks.length} lagu ditambahkan` +
            (skippedDuplicates > 0 ? `, ${skippedDuplicates} duplikat dilewati` : '') +
            (failedCount > 0 ? `, ${failedCount} gagal` : '')
        );
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        // Fall back to standard folder picker if showDirectoryPicker blocked in iframe
      }
    }

    folderPickerRef.current?.click();
  };

  const handleRescanAll = async () => {
    const handles = await loadDirHandlesFromDb();
    if (handles.length === 0) {
      await handleAutoScanFolder();
      return;
    }

    let totalAdded = 0;
    for (const h of handles) {
      try {
        const perm = await (h.handle as unknown as {
          requestPermission: (opts: { mode: string }) => Promise<string>;
        }).requestPermission({ mode: 'read' });
        if (perm === 'granted') {
          setScanningMsg(`Memindai ulang "${h.name}"...`);
          const items = await collectFilesFromDirectoryHandle(h.handle);
          const { addedTracks } = await importScannedAudioItems(items, fingerprintsRef.current);
          if (addedTracks.length > 0) {
            totalAdded += addedTracks.length;
            setTracks((prev) => [...addedTracks, ...prev]);
          }
        }
      } catch {
        // Continue next folder
      }
    }
    setScanningMsg(null);
    showToast(
      totalAdded > 0
        ? `${totalAdded} lagu baru ditemukan.`
        : 'Semua folder sudah sinkron. Tidak ada lagu baru.'
    );
  };

  const handleFileListImport = async (fileList: FileList) => {
    const items = collectFilesFromFileList(fileList);
    if (items.length === 0) {
      showToast('Tidak ada berkas audio yang didukung (MP3, FLAC, WAV, AAC, M4A, OGG).');
      return;
    }
    setScanningMsg(`Mengimpor ${items.length} berkas audio...`);
    const { addedTracks, skippedDuplicates } = await importScannedAudioItems(
      items,
      fingerprintsRef.current,
      (done, total) => setScanningMsg(`Memproses metadata ${done}/${total}...`)
    );
    setScanningMsg(null);
    if (addedTracks.length > 0) {
      setTracks((prev) => [...addedTracks, ...prev]);
      setActiveTab('songs');
    }
    showToast(
      `${addedTracks.length} lagu ditambahkan` +
        (skippedDuplicates > 0 ? ` (${skippedDuplicates} duplikat dilewati)` : '')
    );
  };

  // Drag & Drop support
  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFileListImport(e.dataTransfer.files);
    }
  };

  // Filtered & Sorted Songs
  const filteredSongs = useMemo(() => {
    let list = tracks;
    if (songOriginFilter === 'local') list = list.filter((tr) => tr.isLocal);
    if (songOriginFilter === 'online') list = list.filter((tr) => tr.isOnline);

    const q = universalSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (tr) =>
          tr.title.toLowerCase().includes(q) ||
          tr.artist.toLowerCase().includes(q) ||
          tr.album.toLowerCase().includes(q) ||
          (tr.folderPath || '').toLowerCase().includes(q) ||
          tr.genre.toLowerCase().includes(q)
      );
    }

    const sorted = [...list];
    if (songSort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    else if (songSort === 'artist') sorted.sort((a, b) => a.artist.localeCompare(b.artist));
    else if (songSort === 'most-played') sorted.sort((a, b) => b.playCount - a.playCount);
    else if (songSort === 'duration') sorted.sort((a, b) => b.duration - a.duration);
    else sorted.sort((a, b) => b.addedAt - a.addedAt);

    return sorted;
  }, [tracks, songOriginFilter, universalSearch, songSort]);

  // Universal search playlist matches
  const matchingPlaylists = useMemo(() => {
    const q = universalSearch.trim().toLowerCase();
    if (!q) return playlists;
    return playlists.filter((p) => p.name.toLowerCase().includes(q));
  }, [playlists, universalSearch]);

  const lastSavedTrack = useMemo(() => {
    if (!lastSavedSession) return null;
    return tracks.find((tr) => tr.id === lastSavedSession.trackId) || null;
  }, [lastSavedSession, tracks]);

  const handlePlayTrackList = (list: Track[], shouldShuffle: boolean, startIdx = 0) => {
    if (list.length === 0) return;
    setPlaybackPool(list);
    setShuffle(shouldShuffle);
    const chosen = shouldShuffle
      ? list[Math.floor(Math.random() * list.length)]
      : list[startIdx] || list[0];
    void startPlayingTrack(chosen, 0, false);
  };

  const handleToggleLike = (id: string) => {
    setLikedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleShare = async (title: string, text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Info disalin ke clipboard.');
    } catch {
      showToast('Tidak dapat menyalin.');
    }
  };

  const folderAttrs = {
    webkitdirectory: '',
    directory: '',
  } as InputHTMLAttributes<HTMLInputElement>;

  const navItems: Array<{ id: MainTab; label: string; icon: typeof Sparkles }> = [
    { id: 'for-you', label: t.navForYou, icon: Sparkles },
    { id: 'songs', label: t.navSongs, icon: Music2 },
    { id: 'playlists', label: t.navPlaylists, icon: ListMusic },
    { id: 'folders', label: t.navFolders, icon: Folder },
    { id: 'artists', label: t.navArtists, icon: User },
    { id: 'albums', label: t.navAlbums, icon: Disc3 },
  ];

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={(e) => e.currentTarget === e.target && setIsDragging(false)}
      onDrop={onDrop}
      className="h-screen w-full flex flex-col bg-zinc-50 dark:bg-[#0D0E11] text-zinc-900 dark:text-zinc-100 overflow-hidden relative"
    >
      {/* Dynamic Theme + Custom Wallpaper Background */}
      <ThemeBackdrop
        theme={activeTheme}
        isDark={isDark}
        wallpaper={customTheme.homeWallpaper}
      />

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6 pointer-events-none">
          <div
            className="p-8 rounded-3xl border-2 border-dashed text-center space-y-2"
            style={{ borderColor: activeTheme.accentHex }}
          >
            <Upload className="w-10 h-10 mx-auto" style={{ color: activeTheme.accentHex }} />
            <p className="font-display text-lg font-bold text-white">
              Lepaskan file atau folder audio di sini
            </p>
          </div>
        </div>
      )}

      {/* Hidden File & Folder Pickers */}
      <input
        ref={filePickerRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFileListImport(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={folderPickerRef}
        type="file"
        accept="audio/*"
        multiple
        {...folderAttrs}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFileListImport(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Main Layout Body */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#12141A]/90 backdrop-blur-md">
          <div className="h-16 px-5 flex items-center justify-between border-b border-zinc-200 dark:border-[#262932] shrink-0">
            <span className="font-display text-xl font-extrabold tracking-tight">
              {t.appName}
            </span>
            <span
              title={isOnline ? t.online : t.offline}
              className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-500" />
              )}
            </span>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                  style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-[#262932] space-y-1">
              <button
                type="button"
                onClick={() => setRecapOpen(true)}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Award className="w-4 h-4 shrink-0" style={{ color: activeTheme.accentHex }} />
                <span className="truncate">{t.monthlyRecap}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsInitialTab('appearance');
                  setSettingsOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.settings}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsInitialTab('github');
                  setSettingsOpen(true);
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <FolderGit2 className="w-4 h-4 shrink-0" style={{ color: activeTheme.accentHex }} />
                <span className="truncate">Ekspor GitHub (.zip)</span>
              </button>
            </div>
          </nav>

          {/* Auto-Scan & PWA Install Actions */}
          <div className="p-4 border-t border-zinc-200 dark:border-[#262932] space-y-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleAutoScanFolder()}
              style={{ backgroundColor: activeTheme.accentHex }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-zinc-950"
            >
              <FolderSearch className="w-4 h-4" />
              <span>{t.scanMusic}</span>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void handleRescanAll()}
                className="flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] font-medium border border-zinc-200 dark:border-[#262932] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.rescanFolder}</span>
              </button>
              <button
                type="button"
                onClick={() => filePickerRef.current?.click()}
                className="flex items-center justify-center gap-1 px-2 py-2 rounded-xl text-[11px] font-medium border border-zinc-200 dark:border-[#262932] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Upload className="w-3 h-3" />
                <span>{t.importFiles}</span>
              </button>
            </div>
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-zinc-300 dark:border-[#2C303C]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.installApp}</span>
              </button>
            )}
          </div>
        </aside>

        {/* Scrollable Content Column */}
        <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          {/* Inline Top Header (Scrolls naturally on mobile so 15% sticky cap is respected) */}
          <header className="px-4 sm:px-8 pt-4 pb-3 border-b border-zinc-200/70 dark:border-[#262932]/80 flex flex-col gap-3 shrink-0 bg-white/60 dark:bg-[#0D0E11]/60 backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              {/* Mobile Brand + Connectivity Status */}
              <div className="flex items-center gap-2.5 lg:hidden">
                <span className="font-display text-lg font-extrabold tracking-tight">
                  {t.appName}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isOnline ? (
                    <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>{isOnline ? t.online : t.offline}</span>
                </span>
              </div>

              {/* Desktop Universal Search */}
              <div className="hidden lg:block relative flex-1 max-w-lg">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={universalSearch}
                  onChange={(e) => {
                    setUniversalSearch(e.target.value);
                    if (activeTab === 'for-you' && e.target.value.trim()) {
                      setActiveTab('songs');
                    }
                  }}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-10 pr-8 py-2 text-sm rounded-xl bg-white/90 dark:bg-[#15171D]/90 border border-zinc-200 dark:border-[#262932] focus:outline-none"
                />
                {universalSearch && (
                  <button
                    type="button"
                    onClick={() => setUniversalSearch('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Top Action Icons (Mobile & Desktop) */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleAutoScanFolder()}
                  aria-label={t.scanMusic}
                  className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]"
                >
                  <FolderSearch className="w-4 h-4" style={{ color: activeTheme.accentHex }} />
                </button>
                <button
                  type="button"
                  onClick={() => setRecapOpen(true)}
                  aria-label={t.monthlyRecap}
                  className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]"
                >
                  <Award className="w-4 h-4" style={{ color: activeTheme.accentHex }} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsInitialTab('github');
                    setSettingsOpen(true);
                  }}
                  aria-label="Download GitHub ZIP & Tutorial"
                  className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D] text-xs font-semibold hover:border-zinc-400 dark:hover:border-zinc-600"
                >
                  <FolderGit2 className="w-4 h-4" style={{ color: activeTheme.accentHex }} />
                  <span className="hidden sm:inline">GitHub (.zip)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsInitialTab('appearance');
                    setSettingsOpen(true);
                  }}
                  aria-label={t.settings}
                  className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]"
                >
                  <Settings className="w-4 h-4" />
                </button>
                {!isInstalled && isInstallable && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="lg:hidden px-3 min-h-[44px] flex items-center gap-1.5 rounded-xl text-xs font-semibold text-zinc-950"
                    style={{ backgroundColor: activeTheme.accentHex }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install</span>
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Universal Search Bar */}
            <div className="lg:hidden relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={universalSearch}
                onChange={(e) => {
                  setUniversalSearch(e.target.value);
                  if (activeTab === 'for-you' && e.target.value.trim()) {
                    setActiveTab('songs');
                  }
                }}
                placeholder={t.searchPlaceholder}
                className="w-full pl-10 pr-8 py-2.5 text-sm rounded-xl bg-white/90 dark:bg-[#15171D]/90 border border-zinc-200 dark:border-[#262932] focus:outline-none"
              />
              {universalSearch && (
                <button
                  type="button"
                  onClick={() => setUniversalSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Scanning Progress Banner */}
            {scanningMsg && (
              <div className="flex items-center gap-2 text-xs font-medium py-1.5 px-3 rounded-xl bg-black/5 dark:bg-white/10">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: activeTheme.accentHex }} />
                <span>{scanningMsg}</span>
              </div>
            )}
          </header>

          {/* Main Tab Content */}
          <div className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
            {activeTab === 'for-you' && (
              <ForYouView
                tracks={tracks}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                isOnline={isOnline}
                lang={resolvedLang}
                theme={activeTheme}
                quality={audioSettings.quality}
                jamendoClientId={jamendoClientId}
                lastSavedTrack={lastSavedTrack}
                lastSavedPosition={lastSavedSession?.position || 0}
                onPlayTrack={(tr, resumeSec = 0) => {
                  if (currentTrack?.id === tr.id && resumeSec === 0) {
                    void handleTogglePlay();
                  } else {
                    setPlaybackPool(tracks.length > 0 ? tracks : [tr]);
                    void startPlayingTrack(tr, resumeSec, false);
                  }
                }}
                onSaveOnlineTrack={(tr) => {
                  setTracks((prev) => (prev.some((x) => x.id === tr.id) ? prev : [tr, ...prev]));
                  showToast(`"${tr.title}" disimpan ke koleksi.`);
                }}
                onScanFolder={() => void handleAutoScanFolder()}
                onPickFiles={() => filePickerRef.current?.click()}
              />
            )}

            {activeTab === 'songs' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-[#262932]">
                  <div>
                    <h1 className="font-display text-2xl font-bold">{t.navSongs}</h1>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
                      {filteredSongs.length} lagu ·{' '}
                      {formatTotalDuration(
                        filteredSongs.reduce((s, tr) => s + tr.duration, 0)
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={filteredSongs.length === 0}
                      onClick={() => handlePlayTrackList(filteredSongs, false)}
                      style={{ backgroundColor: activeTheme.accentHex }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-950 disabled:opacity-40"
                    >
                      <Play className="w-3.5 h-3.5 fill-zinc-950" />
                      <span>{t.playAll}</span>
                    </button>
                    <button
                      type="button"
                      disabled={filteredSongs.length === 0}
                      onClick={() => handlePlayTrackList(filteredSongs, true)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-zinc-300 dark:border-[#2C303C] disabled:opacity-40"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>{t.shufflePlay}</span>
                    </button>
                  </div>
                </div>

                {/* Filter + Sort Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-[#15171D] border border-zinc-200 dark:border-[#262932]">
                    {(
                      [
                        { id: 'all', label: t.allSongs },
                        { id: 'local', label: t.localOnly },
                        { id: 'online', label: t.onlineOnly },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSongOriginFilter(f.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                          songOriginFilter === f.id
                            ? 'bg-white dark:bg-[#232732] text-zinc-950 dark:text-zinc-100 shadow-sm'
                            : 'text-zinc-500'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={songSort}
                    onChange={(e) => setSongSort(e.target.value as SongSortKey)}
                    aria-label={t.sortBy}
                    className="px-3 py-2 text-xs font-medium rounded-xl bg-white dark:bg-[#15171D] border border-zinc-200 dark:border-[#262932] focus:outline-none"
                  >
                    <option value="recent">{t.sortRecent}</option>
                    <option value="title">{t.sortTitle}</option>
                    <option value="artist">{t.sortArtist}</option>
                    <option value="most-played">{t.sortMostPlayed}</option>
                    <option value="duration">{t.sortDuration}</option>
                  </select>
                </div>

                {filteredSongs.length > 0 ? (
                  <div className="space-y-1">
                    {filteredSongs.map((tr, idx) => (
                      <TrackRow
                        key={tr.id}
                        track={tr}
                        index={idx}
                        isCurrent={currentTrack?.id === tr.id}
                        isPlaying={isPlaying}
                        isLiked={likedIds.includes(tr.id)}
                        playlists={playlists}
                        accentHex={activeTheme.accentHex}
                        onPlayToggle={(clicked) => {
                          if (currentTrack?.id === clicked.id) {
                            void handleTogglePlay();
                          } else {
                            setPlaybackPool(filteredSongs);
                            void startPlayingTrack(clicked, 0, false);
                          }
                        }}
                        onToggleLike={handleToggleLike}
                        onAddToQueue={(item) => {
                          setManualQueue((prev) => [...prev, item]);
                          showToast(`"${item.title}" masuk antrean.`);
                        }}
                        onAddToPlaylist={(plId, trackId) => {
                          setPlaylists((prev) =>
                            prev.map((p) =>
                              p.id === plId && !p.trackIds.includes(trackId)
                                ? { ...p, trackIds: [...p.trackIds, trackId] }
                                : p
                            )
                          );
                          showToast('Ditambahkan ke playlist.');
                        }}
                        onRemoveLocalTrack={(id) => {
                          setTracks((prev) => prev.filter((item) => item.id !== id));
                          void deleteLocalTrackFromDb(id);
                          showToast('Lagu dihapus dari NADA.');
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="py-14 px-4 text-center border border-dashed border-zinc-300 dark:border-[#262932] rounded-2xl space-y-4">
                    <div className="font-display text-base font-bold">{t.noSongsTitle}</div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                      {t.noSongsDesc}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAutoScanFolder()}
                        style={{ backgroundColor: activeTheme.accentHex }}
                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-950"
                      >
                        {t.scanMusic}
                      </button>
                      <button
                        type="button"
                        onClick={() => filePickerRef.current?.click()}
                        className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-zinc-300 dark:border-[#2C303C]"
                      >
                        {t.importFiles}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'playlists' && (
              <PlaylistsView
                tracks={tracks}
                likedIds={likedIds}
                playlists={matchingPlaylists}
                lang={resolvedLang}
                theme={activeTheme}
                currentTrackId={currentTrack?.id || null}
                onCreatePlaylist={(name) => {
                  setPlaylists((prev) => [
                    ...prev,
                    {
                      id: `pl-${Date.now()}`,
                      name,
                      description: '',
                      trackIds: [],
                      createdAt: Date.now(),
                    },
                  ]);
                  showToast(`Playlist "${name}" dibuat.`);
                }}
                onRenamePlaylist={(id, name) => {
                  setPlaylists((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, name } : p))
                  );
                }}
                onDeletePlaylist={(id) => {
                  setPlaylists((prev) => prev.filter((p) => p.id !== id));
                  showToast('Playlist dihapus.');
                }}
                onReorderPlaylistTrack={(plId, idx, dir) => {
                  setPlaylists((prev) =>
                    prev.map((p) => {
                      if (p.id !== plId) return p;
                      const next = [...p.trackIds];
                      const target = idx + dir;
                      if (target < 0 || target >= next.length) return p;
                      const tmp = next[idx];
                      next[idx] = next[target];
                      next[target] = tmp;
                      return { ...p, trackIds: next };
                    })
                  );
                }}
                onRemoveTrackFromPlaylist={(plId, trId) => {
                  setPlaylists((prev) =>
                    prev.map((p) =>
                      p.id === plId
                        ? { ...p, trackIds: p.trackIds.filter((id) => id !== trId) }
                        : p
                    )
                  );
                }}
                onPlayTrackList={handlePlayTrackList}
                onSharePlaylist={(name, items) => {
                  const text = `${name} (${items.length} lagu):\n` + items.map((i, n) => `${n + 1}. ${i.title} - ${i.artist}`).join('\n');
                  void handleShare(name, text);
                }}
              />
            )}

            {(activeTab === 'folders' || activeTab === 'artists' || activeTab === 'albums') && (
              <CollectionViews
                mode={activeTab}
                tracks={filteredSongs}
                playlists={playlists}
                likedIds={likedIds}
                currentTrackId={currentTrack?.id || null}
                isPlaying={isPlaying}
                theme={activeTheme}
                onPlayTrack={(clicked) => {
                  if (currentTrack?.id === clicked.id) void handleTogglePlay();
                  else {
                    setPlaybackPool(filteredSongs);
                    void startPlayingTrack(clicked, 0, false);
                  }
                }}
                onPlayList={handlePlayTrackList}
                onToggleLike={handleToggleLike}
                onAddToQueue={(item) => {
                  setManualQueue((prev) => [...prev, item]);
                  showToast(`"${item.title}" masuk antrean.`);
                }}
                onAddToPlaylist={(plId, trackId) => {
                  setPlaylists((prev) =>
                    prev.map((p) =>
                      p.id === plId && !p.trackIds.includes(trackId)
                        ? { ...p, trackIds: [...p.trackIds, trackId] }
                        : p
                    )
                  );
                  showToast('Ditambahkan ke playlist.');
                }}
                onRemoveLocalTrack={(id) => {
                  setTracks((prev) => prev.filter((item) => item.id !== id));
                  void deleteLocalTrackFromDb(id);
                }}
              />
            )}
          </div>
        </main>
      </div>

      {/* Persistent Bottom Mini Player + Mobile 6-Tab Bottom Navigation */}
      <div className="relative z-30 shrink-0">
        <MiniPlayer
          track={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          accentHex={activeTheme.accentHex}
          onOpenFullPlayer={() => setFullPlayerOpen(true)}
          onTogglePlay={() => void handleTogglePlay()}
          onNext={() => void handleNext(false, false)}
        />

        {/* Mobile Bottom Navigation (Compact 58px height) */}
        <nav
          aria-label="Navigasi utama"
          className="lg:hidden grid grid-cols-6 items-center h-[58px] pb-safe bg-white/95 dark:bg-[#12141A]/95 backdrop-blur-md border-t border-zinc-200 dark:border-[#262932]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors"
                style={active ? { color: activeTheme.accentHex } : undefined}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.8} />
                <span className="text-[10px] font-medium tracking-tight mt-0.5 truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-32 lg:bottom-20 right-4 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-semibold shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      {/* Full Screen Player Modal (Cover Mode + Full Lyrics Mode) */}
      <FullPlayerModal
        isOpen={fullPlayerOpen}
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        shuffle={shuffle}
        repeatMode={repeatMode}
        isLiked={currentTrack ? likedIds.includes(currentTrack.id) : false}
        isOnline={isOnline}
        isDark={isDark}
        lang={resolvedLang}
        theme={activeTheme}
        playerWallpaper={customTheme.playerWallpaper}
        sleepRemainingMin={sleepRemainingMin}
        onClose={() => setFullPlayerOpen(false)}
        onTogglePlay={() => void handleTogglePlay()}
        onPrev={() => void handlePrev()}
        onNext={() => void handleNext(false, false)}
        onSeek={(sec) => {
          audioEngine.seek(sec);
          setCurrentTime(sec);
        }}
        onToggleShuffle={() => setShuffle((p) => !p)}
        onCycleRepeat={() =>
          setRepeatMode((p) => (p === 'off' ? 'all' : p === 'all' ? 'one' : 'off'))
        }
        onToggleLike={handleToggleLike}
        onOpenQueue={() => setQueueOpen(true)}
        onOpenAudioSettings={() => {
          setSettingsInitialTab('audio');
          setSettingsOpen(true);
        }}
        onShareTrack={(tr) =>
          void handleShare(tr.title, `Mendengarkan "${tr.title}" oleh ${tr.artist} di NADA`)
        }
      />

      {/* Queue Drawer */}
      <QueueDrawer
        isOpen={queueOpen}
        currentTrack={currentTrack}
        queue={manualQueue.length > 0 ? manualQueue : playbackPool.filter((p) => p.id !== currentTrack?.id)}
        accentHex={activeTheme.accentHex}
        onClose={() => setQueueOpen(false)}
        onPlayTrack={(tr) => void startPlayingTrack(tr, 0, false)}
        onRemoveFromQueue={(idx) => {
          if (manualQueue.length > 0) {
            setManualQueue((prev) => prev.filter((_, i) => i !== idx));
          }
        }}
        onClearQueue={() => {
          setManualQueue([]);
          showToast('Antrean dibersihkan.');
        }}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        initialTab={settingsInitialTab}
        appearanceMode={appearanceMode}
        themeId={themeId}
        activeTheme={activeTheme}
        customTheme={customTheme}
        audioSettings={audioSettings}
        playbackSettings={playbackSettings}
        langMode={langMode}
        resolvedLang={resolvedLang}
        jamendoClientId={jamendoClientId}
        sleepRemainingMin={sleepRemainingMin}
        onClose={() => setSettingsOpen(false)}
        onChangeAppearance={setAppearanceMode}
        onChangeTheme={setThemeId}
        onChangeCustomTheme={setCustomTheme}
        onChangeAudioSettings={setAudioSettings}
        onChangePlaybackSettings={setPlaybackSettings}
        onStartSleepTimer={(mins) => {
          setPlaybackSettings((p) => ({ ...p, sleepTimerMinutes: mins }));
          setSleepEndAt(mins ? Date.now() + mins * 60000 : null);
          showToast(mins ? `Sleep timer disetel ${mins} menit.` : 'Sleep timer dimatikan.');
        }}
        onChangeLangMode={setLangMode}
        onChangeJamendoKey={setJamendoClientId}
        onLoadTestSynth={() => {
          setTracks((prev) =>
            prev.some((x) => x.id === TEST_SYNTH_TRACKS[0].id)
              ? prev
              : [...TEST_SYNTH_TRACKS, ...prev]
          );
          void startPlayingTrack(TEST_SYNTH_TRACKS[0], 0, false);
        }}
      />

      {/* Monthly Wrapped Recap Modal */}
      <MonthlyRecapModal
        isOpen={recapOpen}
        logs={playLogs}
        tracks={tracks}
        lang={resolvedLang}
        theme={activeTheme}
        onClose={() => setRecapOpen(false)}
      />
    </div>
  );
}
