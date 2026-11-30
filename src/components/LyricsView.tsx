import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Edit3,
  Minus,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { loadLyricsFromDb, saveLyricsToDb } from '../audio/localLibraryDb';
import { getTranslations } from '../i18n/translations';
import { LanguageCode, LyricsRecord, Track } from '../types/music';
import { findActiveLrcIndex, parseLrc } from '../utils/lrcParser';

interface LyricsViewProps {
  track: Track;
  currentTime: number;
  isOnline: boolean;
  lang: LanguageCode;
  accentHex: string;
  onSeek: (timeSec: number) => void;
}

export function LyricsView({
  track,
  currentTime,
  isOnline,
  lang,
  accentHex,
  onSeek,
}: LyricsViewProps) {
  const t = getTranslations(lang);
  const [record, setRecord] = useState<LyricsRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual scroll & editing states
  const [manualScrollActive, setManualScrollActive] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editText, setEditText] = useState('');
  const [searchMode, setSearchMode] = useState(false);
  const [customTitle, setCustomTitle] = useState(track.title);
  const [customArtist, setCustomArtist] = useState(track.artist);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const manualScrollTimer = useRef<number | null>(null);

  const fetchLyricsOnline = async (
    trackObj: Track,
    overrideTitle?: string,
    overrideArtist?: string
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        title: overrideTitle ?? trackObj.title,
        artist: overrideArtist ?? trackObj.artist,
        album: trackObj.album,
        duration: String(Math.round(trackObj.duration || 0)),
      });
      const res = await fetch(`/api/lyrics/search?${params.toString()}`);
      if (!res.ok) {
        setErrorMsg(t.lyricsNotFound);
        setLoading(false);
        return;
      }
      const data = (await res.json()) as {
        found?: boolean;
        syncedLyrics?: string;
        plainLyrics?: string;
        source?: string;
        error?: string;
      };

      if (data.found && (data.syncedLyrics || data.plainLyrics)) {
        const newRec: LyricsRecord = {
          trackId: trackObj.id,
          syncedLyrics: data.syncedLyrics || '',
          plainLyrics: data.plainLyrics || '',
          offsetSec: 0,
          source: data.source || 'LRCLIB',
          updatedAt: Date.now(),
        };
        setRecord(newRec);
        await saveLyricsToDb(newRec);
      } else {
        setErrorMsg(data.error || t.lyricsNotFound);
      }
    } catch {
      setErrorMsg(t.lyricsNotFound);
    } finally {
      setLoading(false);
    }
  };

  // Load cached lyrics from IndexedDB first, else auto-fetch when online
  useEffect(() => {
    let active = true;
    setRecord(null);
    setErrorMsg(null);
    setEditMode(false);
    setSearchMode(false);
    setManualScrollActive(false);
    setCustomTitle(track.title);
    setCustomArtist(track.artist);

    void loadLyricsFromDb(track.id).then((cached) => {
      if (!active) return;
      if (cached) {
        setRecord(cached);
      } else if (isOnline) {
        void fetchLyricsOnline(track);
      } else {
        setErrorMsg(t.lyricsNotFound);
      }
    });

    return () => {
      active = false;
    };
  }, [track.id, isOnline]);

  const parsedLrc = useMemo(
    () => (record?.syncedLyrics ? parseLrc(record.syncedLyrics) : []),
    [record?.syncedLyrics]
  );

  const activeLineIdx = useMemo(
    () => findActiveLrcIndex(parsedLrc, currentTime, record?.offsetSec || 0),
    [parsedLrc, currentTime, record?.offsetSec]
  );

  // Auto-scroll to active lyric line unless user scrolled manually
  useEffect(() => {
    if (manualScrollActive || activeLineIdx < 0) return;
    const el = lineRefs.current[activeLineIdx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLineIdx, manualScrollActive]);

  const handleUserScroll = () => {
    setManualScrollActive(true);
    if (manualScrollTimer.current) window.clearTimeout(manualScrollTimer.current);
    manualScrollTimer.current = window.setTimeout(() => {
      setManualScrollActive(false);
    }, 5000);
  };

  const adjustOffset = async (delta: number) => {
    if (!record) return;
    const nextOffset = Math.max(-5, Math.min(5, Number((record.offsetSec + delta).toFixed(2))));
    const updated: LyricsRecord = { ...record, offsetSec: nextOffset, updatedAt: Date.now() };
    setRecord(updated);
    await saveLyricsToDb(updated);
  };

  const handleSaveManualLyrics = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = editText.trim();
    const isLrc = /\[\d{1,3}:\d{2}/.test(trimmed);
    const updated: LyricsRecord = {
      trackId: track.id,
      syncedLyrics: isLrc ? trimmed : '',
      plainLyrics: isLrc ? '' : trimmed,
      offsetSec: record?.offsetSec || 0,
      source: 'Manual',
      updatedAt: Date.now(),
    };
    setRecord(updated);
    setEditMode(false);
    setErrorMsg(null);
    await saveLyricsToDb(updated);
  };

  const handleManualSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchMode(false);
    void fetchLyricsOnline(track, customTitle, customArtist);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar: Offset Sync + Manual Search + Edit */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200/15 dark:border-white/10 shrink-0">
        {parsedLrc.length > 0 ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {t.lyricsSyncOffset}:
            </span>
            <button
              type="button"
              onClick={() => void adjustOffset(-0.25)}
              aria-label="Mundurkan sinkronisasi lirik 0.25 detik"
              className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono tabular-nums min-w-[46px] text-center">
              {(record?.offsetSec || 0) > 0
                ? `+${record?.offsetSec.toFixed(2)}s`
                : `${(record?.offsetSec || 0).toFixed(2)}s`}
            </span>
            <button
              type="button"
              onClick={() => void adjustOffset(0.25)}
              aria-label="Majukan sinkronisasi lirik 0.25 detik"
              className="p-1.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {record?.source ? `Sumber: ${record.source}` : 'Lirik'}
          </span>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearchMode((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>{t.lyricsRetrySearch}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditText(record?.syncedLyrics || record?.plainLyrics || '');
              setEditMode((prev) => !prev);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{t.lyricsManualEdit}</span>
          </button>
        </div>
      </div>

      {/* Manual Search Form */}
      {searchMode && (
        <form
          onSubmit={handleManualSearchSubmit}
          className="mt-3 p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2 shrink-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Judul lagu..."
              className="px-3 py-2 text-xs rounded-lg bg-white/80 dark:bg-black/40 border border-black/10 dark:border-white/15 focus:outline-none"
            />
            <input
              type="text"
              value={customArtist}
              onChange={(e) => setCustomArtist(e.target.value)}
              placeholder="Nama artis..."
              className="px-3 py-2 text-xs rounded-lg bg-white/80 dark:bg-black/40 border border-black/10 dark:border-white/15 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSearchMode(false)}
              className="px-3 py-1.5 text-xs rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              style={{ backgroundColor: accentHex }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg text-zinc-950"
            >
              {t.searchOnlineBtn}
            </button>
          </div>
        </form>
      )}

      {/* Manual Edit Form */}
      {editMode ? (
        <form onSubmit={handleSaveManualLyrics} className="mt-4 flex-1 flex flex-col gap-3 min-h-0">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Tempel format LRC (contoh: [00:14.20] Baris lirik) untuk sinkronisasi otomatis, atau teks lirik biasa.
          </p>
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            placeholder="[00:12.00] Contoh baris lirik tersinkronisasi..."
            className="flex-1 min-h-[220px] w-full p-3 text-sm font-mono rounded-xl bg-white/80 dark:bg-black/40 border border-black/10 dark:border-white/15 focus:outline-none resize-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditMode(false)}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-black/10 dark:border-white/15"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              style={{ backgroundColor: accentHex }}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-zinc-950"
            >
              {t.save}
            </button>
          </div>
        </form>
      ) : (
        <div
          ref={containerRef}
          onWheel={handleUserScroll}
          onTouchMove={handleUserScroll}
          className="relative flex-1 overflow-y-auto py-8 space-y-4 min-h-0"
        >
          {loading && (
            <div className="py-16 text-center space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto opacity-70" />
              <p className="text-sm opacity-75">{t.lyricsSearching}</p>
            </div>
          )}

          {!loading && parsedLrc.length > 0 && (
            <div className="space-y-4 px-2">
              {parsedLrc.map((line, idx) => {
                const isActive = idx === activeLineIdx;
                const isPast = activeLineIdx >= 0 && idx < activeLineIdx;
                return (
                  <button
                    key={`${line.time}-${idx}`}
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => {
                      onSeek(Math.max(0, line.time - (record?.offsetSec || 0)));
                      setManualScrollActive(false);
                    }}
                    className={`w-full text-left transition-all duration-300 ease-out rounded-xl px-3 py-1.5 block ${
                      isActive
                        ? 'text-xl sm:text-2xl font-bold scale-[1.02] origin-left'
                        : isPast
                        ? 'text-base sm:text-lg opacity-45 hover:opacity-80'
                        : 'text-base sm:text-lg opacity-65 hover:opacity-95'
                    }`}
                    style={isActive ? { color: accentHex } : undefined}
                  >
                    {line.text}
                  </button>
                );
              })}
            </div>
          )}

          {!loading && parsedLrc.length === 0 && record?.plainLyrics && (
            <div className="space-y-3 px-2">
              <p className="text-xs opacity-60">{t.lyricsPlainNotice}</p>
              <div className="whitespace-pre-line text-base sm:text-lg leading-relaxed opacity-90">
                {record.plainLyrics}
              </div>
            </div>
          )}

          {!loading && !record?.syncedLyrics && !record?.plainLyrics && (
            <div className="py-14 text-center space-y-4">
              <p className="text-sm opacity-75">{errorMsg || t.lyricsNotFound}</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {isOnline && (
                  <button
                    type="button"
                    onClick={() => void fetchLyricsOnline(track)}
                    className="px-4 py-2 text-xs font-medium rounded-xl bg-black/10 dark:bg-white/10 hover:bg-black/15 dark:hover:bg-white/20"
                  >
                    {t.lyricsRetrySearch}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditText('');
                    setEditMode(true);
                  }}
                  style={{ backgroundColor: accentHex }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-zinc-950"
                >
                  {t.lyricsManualEdit}
                </button>
              </div>
            </div>
          )}

          {manualScrollActive && parsedLrc.length > 0 && activeLineIdx >= 0 && (
            <button
              type="button"
              onClick={() => {
                setManualScrollActive(false);
                lineRefs.current[activeLineIdx]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center',
                });
              }}
              style={{ backgroundColor: accentHex }}
              className="sticky bottom-2 mx-auto flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-zinc-950 shadow-lg"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>{t.lyricsReturnActive}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
