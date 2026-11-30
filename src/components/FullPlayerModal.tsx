import { useState } from 'react';
import {
  ChevronDown,
  Clock,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import {
  LanguageCode,
  RepeatMode,
  ThemeDefinition,
  Track,
  WallpaperSlotConfig,
} from '../types/music';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';
import { LyricsView } from './LyricsView';
import { ThemeBackdrop } from './ThemeBackdrop';

interface FullPlayerModalProps {
  isOpen: boolean;
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  isLiked: boolean;
  isOnline: boolean;
  isDark: boolean;
  lang: LanguageCode;
  theme: ThemeDefinition;
  playerWallpaper?: WallpaperSlotConfig;
  sleepRemainingMin: number | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: (trackId: string) => void;
  onOpenQueue: () => void;
  onOpenAudioSettings: () => void;
  onShareTrack: (track: Track) => void;
}

export function FullPlayerModal({
  isOpen,
  track,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  isLiked,
  isOnline,
  isDark,
  lang,
  theme,
  playerWallpaper,
  sleepRemainingMin,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onOpenQueue,
  onOpenAudioSettings,
  onShareTrack,
}: FullPlayerModalProps) {
  const [mode, setMode] = useState<'cover' | 'lyrics'>('cover');
  const t = getTranslations(lang);

  if (!isOpen || !track) return null;

  const safeDur = duration > 0 ? duration : 1;
  const pct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={track.title}
      className="fixed inset-0 z-50 flex flex-col bg-zinc-50 dark:bg-[#0B0C10] text-zinc-900 dark:text-zinc-100 overflow-hidden"
    >
      {/* Ambient Background (Full Cover Blur or Custom Player Wallpaper) */}
      <ThemeBackdrop
        theme={theme}
        isDark={isDark}
        wallpaper={playerWallpaper}
        coverFallbackUrl={track.coverUrl}
      />
      <div
        className="absolute inset-0 bg-gradient-to-b from-white/75 via-white/85 to-white/95 dark:from-black/55 dark:via-[#0B0C10]/80 dark:to-[#0B0C10]/95 pointer-events-none z-0"
        aria-hidden="true"
      />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-4 sm:px-8 h-16 shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Kecilkan pemutar"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        {/* 2-Mode Switch: Cover / Lyrics */}
        <div className="flex items-center gap-1 p-1 rounded-full bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10">
          <button
            type="button"
            onClick={() => setMode('cover')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
              mode === 'cover'
                ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {t.coverMode}
          </button>
          <button
            type="button"
            onClick={() => setMode('lyrics')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
              mode === 'lyrics'
                ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-100 shadow-sm'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {t.lyricsMode}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onShareTrack(track)}
          aria-label={t.share}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <Share2 className="w-5 h-5" />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col max-w-2xl w-full mx-auto px-6 pb-6 pt-2 min-h-0">
        {mode === 'cover' ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 min-h-0">
            <div
              className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-3xl overflow-hidden shadow-2xl transition-transform duration-500"
              style={{
                boxShadow: `0 24px 60px -12px ${theme.playerGlow}`,
                transform: isPlaying ? 'scale(1)' : 'scale(0.95)',
              }}
            >
              <CoverArt
                src={track.coverUrl}
                title={track.title}
                accentHex={theme.accentHex}
                sizeClass="w-full h-full"
                roundedClass="rounded-3xl"
              />
            </div>

            <div className="w-full flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="font-display text-2xl sm:text-3xl font-bold truncate">
                  {track.title}
                </h2>
                <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 truncate mt-1">
                  {track.artist} · {track.album}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {track.isOnline
                    ? `${track.onlineSource?.toUpperCase() || 'ONLINE'} · ${
                        track.isPreviewOnly ? t.previewBadge : t.fullStreamBadge
                      }`
                    : `${track.formatLabel || 'LOKAL'} · Offline`}
                  {sleepRemainingMin !== null ? ` · Sleep ${sleepRemainingMin}m` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleLike(track.id)}
                aria-label="Sukai lagu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <Heart
                  className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`}
                  style={isLiked ? { color: theme.accentHex } : undefined}
                />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center gap-3 pb-3 shrink-0">
              <CoverArt
                src={track.coverUrl}
                title={track.title}
                accentHex={theme.accentHex}
                sizeClass="w-11 h-11"
                roundedClass="rounded-xl"
              />
              <div className="min-w-0 flex-1">
                <div className="font-display text-base font-bold truncate">{track.title}</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {track.artist}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleLike(track.id)}
                aria-label="Sukai lagu"
                className="p-2"
              >
                <Heart
                  className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`}
                  style={isLiked ? { color: theme.accentHex } : undefined}
                />
              </button>
            </div>
            <LyricsView
              track={track}
              currentTime={currentTime}
              isOnline={isOnline}
              lang={lang}
              accentHex={theme.accentHex}
              onSeek={onSeek}
            />
          </div>
        )}

        {/* Scrubber + Controls Footer */}
        <div className="pt-4 space-y-4 shrink-0">
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={safeDur}
              step={0.5}
              value={Math.min(currentTime, safeDur)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Posisi lagu"
              className="nada-range w-full"
              style={{
                background: `linear-gradient(to right, ${theme.accentHex} ${pct}%, rgba(113,113,122,0.3) ${pct}%)`,
                height: '5px',
                borderRadius: '9999px',
              }}
            />
            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Acak"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
              style={shuffle ? { color: theme.accentHex } : undefined}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Sebelumnya"
              className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            >
              <SkipBack className="w-7 h-7" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Jeda' : 'Putar'}
              style={{ backgroundColor: theme.accentHex }}
              className="w-16 h-16 rounded-full text-zinc-950 flex items-center justify-center shadow-xl active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-zinc-950" />
              ) : (
                <Play className="w-7 h-7 fill-zinc-950 ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Berikutnya"
              className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            >
              <SkipForward className="w-7 h-7" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label="Ulangi"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
              style={repeatMode !== 'off' ? { color: theme.accentHex } : undefined}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-5 h-5" />
              ) : (
                <Repeat className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Quick Bottom Actions */}
          <div className="flex items-center justify-around pt-1">
            <button
              type="button"
              onClick={() => setMode(mode === 'cover' ? 'lyrics' : 'cover')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            >
              <span>{t.lyricsMode}</span>
            </button>
            <button
              type="button"
              onClick={onOpenQueue}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ListMusic className="w-4 h-4" />
              <span>{t.queue}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAudioSettings}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.audioControls}</span>
            </button>
            {sleepRemainingMin !== null && (
              <span className="flex items-center gap-1 text-xs font-mono tabular-nums opacity-75">
                <Clock className="w-3.5 h-3.5" />
                {sleepRemainingMin}m
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
