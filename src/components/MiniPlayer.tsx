import { Pause, Play, SkipForward } from 'lucide-react';
import { Track } from '../types/music';
import { CoverArt } from './CoverArt';

interface MiniPlayerProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  accentHex: string;
  onOpenFullPlayer: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  currentTime,
  duration,
  accentHex,
  onOpenFullPlayer,
  onTogglePlay,
  onNext,
}: MiniPlayerProps) {
  if (!track) return null;

  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="relative bg-white/95 dark:bg-[#15171D]/95 backdrop-blur-md border-t border-zinc-200 dark:border-[#262932] shrink-0">
      {/* Subtle top hairline progress */}
      <div className="h-[2px] w-full bg-zinc-200 dark:bg-zinc-800">
        <div
          className="h-full transition-[width] duration-200"
          style={{ width: `${pct}%`, backgroundColor: accentHex }}
        />
      </div>

      <div className="h-14 px-3 sm:px-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenFullPlayer}
          className="flex items-center gap-3 min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-amber-500 rounded-lg"
        >
          <CoverArt
            src={track.coverUrl}
            title={track.title}
            accentHex={accentHex}
            sizeClass="w-10 h-10"
            roundedClass="rounded-xl"
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {track.title}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {track.artist}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Jeda' : 'Putar'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-900 dark:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/10"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Lagu berikutnya"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
