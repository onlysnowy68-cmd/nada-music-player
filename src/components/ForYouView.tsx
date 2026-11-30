import { FormEvent, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  FolderSearch,
  Globe,
  Pause,
  Play,
  RefreshCw,
  Search,
  WifiOff,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { AudioQuality, LanguageCode, ThemeDefinition, Track } from '../types/music';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface ForYouViewProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  isOnline: boolean;
  lang: LanguageCode;
  theme: ThemeDefinition;
  quality: AudioQuality;
  jamendoClientId: string;
  lastSavedTrack: Track | null;
  lastSavedPosition: number;
  onPlayTrack: (track: Track, resumeSec?: number) => void;
  onSaveOnlineTrack: (track: Track) => void;
  onScanFolder: () => void;
  onPickFiles: () => void;
}

const QUICK_DISCOVERY_TAGS = ['Lo-Fi', 'Indie Indonesia', 'Jazz', 'Acoustic', 'Ambient'];

export function ForYouView({
  tracks,
  currentTrackId,
  isPlaying,
  isOnline,
  lang,
  theme,
  quality,
  jamendoClientId,
  lastSavedTrack,
  lastSavedPosition,
  onPlayTrack,
  onSaveOnlineTrack,
  onScanFolder,
  onPickFiles,
}: ForYouViewProps) {
  const t = getTranslations(lang);
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'audius' | 'itunes' | 'jamendo'>('all');
  const [loading, setLoading] = useState(false);
  const [onlineResults, setOnlineResults] = useState<Track[]>([]);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const recommendedLocal = useMemo(() => {
    const scored = [...tracks].sort((a, b) => {
      const scoreA = a.playCount * 3 + (a.lastPlayedAt ? 2 : 0);
      const scoreB = b.playCount * 3 + (b.lastPlayedAt ? 2 : 0);
      return scoreB - scoreA;
    });
    return scored.slice(0, 6);
  }, [tracks]);

  const executeOnlineSearch = async (searchTerm: string) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return;
    if (!isOnline) {
      setOnlineError(t.onlineOfflineNotice);
      return;
    }

    setLoading(true);
    setOnlineError(null);
    setHasSearched(true);

    try {
      const headers: Record<string, string> = {};
      if (jamendoClientId.trim()) {
        headers['X-Jamendo-Client-Id'] = jamendoClientId.trim();
      }
      const params = new URLSearchParams({
        q: trimmed,
        source: sourceFilter,
        quality,
      });
      const res = await fetch(`/api/online/search?${params.toString()}`, { headers });
      const data = (await res.json()) as {
        error?: string;
        tracks?: Array<{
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
        }>;
      };

      if (!res.ok) {
        setOnlineError(data.error || 'Gagal mencari musik online.');
        setOnlineResults([]);
      } else {
        const mapped: Track[] = (data.tracks || []).map((item) => ({
          id: item.id,
          title: item.title,
          artist: item.artist,
          album: item.album,
          genre: item.genre,
          year: item.year,
          duration: item.duration,
          coverUrl: item.coverUrl,
          accentHex: theme.accentHex,
          isLocal: false,
          isOnline: true,
          onlineSource: item.source,
          isPreviewOnly: item.isPreviewOnly,
          audioUrl: item.audioUrl,
          addedAt: Date.now(),
          playCount: 0,
        }));
        setOnlineResults(mapped);
      }
    } catch {
      setOnlineError(t.onlineOfflineNotice);
      setOnlineResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeOnlineSearch(query);
  };

  return (
    <div className="space-y-8">
      {/* Header + Auto Scan CTA when library is empty */}
      <section className="space-y-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.forYouTitle}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.forYouSubtitle}</p>

        {tracks.length === 0 && (
          <div className="p-5 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/85 dark:bg-[#15171D]/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-display text-base font-bold">{t.noSongsTitle}</div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xl">
                {t.noSongsDesc}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onScanFolder}
                style={{ backgroundColor: theme.accentHex }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-950 whitespace-nowrap"
              >
                <FolderSearch className="w-4 h-4" />
                <span>{t.scanMusic}</span>
              </button>
              <button
                type="button"
                onClick={onPickFiles}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-zinc-300 dark:border-[#2C303C] whitespace-nowrap"
              >
                {t.importFiles}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Resume Last Played Position */}
      {lastSavedTrack && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold">{t.continueListening}</h2>
          <button
            type="button"
            onClick={() => onPlayTrack(lastSavedTrack, lastSavedPosition)}
            className="w-full sm:w-auto min-w-[280px] flex items-center gap-4 p-3.5 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/85 dark:bg-[#15171D]/90 hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors"
          >
            <CoverArt
              src={lastSavedTrack.coverUrl}
              title={lastSavedTrack.title}
              accentHex={theme.accentHex}
              sizeClass="w-14 h-14"
              roundedClass="rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold truncate">{lastSavedTrack.title}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {lastSavedTrack.artist} · {formatTime(lastSavedPosition)} / {formatTime(lastSavedTrack.duration)}
              </div>
            </div>
            <span
              style={{ backgroundColor: theme.accentHex }}
              className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-950 shrink-0"
            >
              <Play className="w-4 h-4 fill-zinc-950 ml-0.5" />
            </span>
          </button>
        </section>
      )}

      {/* Personal Recommendations from Listening Habits */}
      {recommendedLocal.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold">{t.topPickedForYou}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recommendedLocal.map((item) => {
              const active = currentTrackId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPlayTrack(item)}
                  className="flex items-center gap-3 p-3 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]/90 hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors"
                >
                  <CoverArt
                    src={item.coverUrl}
                    title={item.title}
                    accentHex={theme.accentHex}
                    sizeClass="w-12 h-12"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-semibold truncate"
                      style={active ? { color: theme.accentHex } : undefined}
                    >
                      {item.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {item.artist} · {item.playCount}x
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Legal Online Streaming Search */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Globe className="w-4 h-4" style={{ color: theme.accentHex }} />
            <span>{t.onlineDiscovery}</span>
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-[#15171D] border border-zinc-200 dark:border-[#262932]">
            {(['all', 'audius', 'itunes', 'jamendo'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg capitalize transition-colors ${
                  sourceFilter === src
                    ? 'bg-white dark:bg-[#232732] text-zinc-950 dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                {src === 'all' ? 'Semua' : src}
              </button>
            ))}
          </div>
        </div>

        {!isOnline ? (
          <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex items-center gap-3 text-xs">
            <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{t.onlineOfflineNotice}</span>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.onlineSearchPlaceholder}
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-white dark:bg-[#15171D] border border-zinc-200 dark:border-[#262932] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                style={{ backgroundColor: theme.accentHex }}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl text-zinc-950 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : t.searchOnlineBtn}
              </button>
            </form>

            {/* Quick Tag Suggestions */}
            <div className="flex flex-wrap gap-2">
              {QUICK_DISCOVERY_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    setQuery(tag);
                    void executeOnlineSearch(tag);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-xl border border-zinc-200 dark:border-[#262932] bg-white/70 dark:bg-[#15171D]/80 hover:border-zinc-400 dark:hover:border-zinc-600"
                >
                  {tag}
                </button>
              ))}
            </div>

            {onlineError && (
              <p className="text-xs text-red-500">{onlineError}</p>
            )}

            {onlineResults.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {onlineResults.map((track) => {
                  const active = currentTrackId === track.id;
                  const saved = tracks.some((tr) => tr.id === track.id);
                  return (
                    <div
                      key={track.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/85 dark:bg-[#15171D]/90"
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <CoverArt
                          src={track.coverUrl}
                          title={track.title}
                          accentHex={theme.accentHex}
                          sizeClass="w-12 h-12"
                          roundedClass="rounded-xl"
                        />
                        <div className="min-w-0">
                          <div
                            className="text-sm font-semibold truncate"
                            style={active ? { color: theme.accentHex } : undefined}
                          >
                            {track.title}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {track.artist} · {track.onlineSource?.toUpperCase()} ·{' '}
                            {track.isPreviewOnly ? t.previewBadge : formatTime(track.duration)}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSaveOnlineTrack(track)}
                          disabled={saved}
                          title={t.saveToLibrary}
                          aria-label={t.saveToLibrary}
                          className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white disabled:opacity-40"
                        >
                          <BookmarkPlus className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPlayTrack(track)}
                          aria-label={active && isPlaying ? 'Jeda' : 'Putar'}
                          style={{ backgroundColor: theme.accentHex }}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-950"
                        >
                          {active && isPlaying ? (
                            <Pause className="w-4 h-4 fill-zinc-950" />
                          ) : (
                            <Play className="w-4 h-4 fill-zinc-950 ml-0.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {hasSearched && !loading && onlineResults.length === 0 && !onlineError && (
              <p className="text-xs text-zinc-500">
                Tidak ditemukan hasil online untuk kata kunci tersebut.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
