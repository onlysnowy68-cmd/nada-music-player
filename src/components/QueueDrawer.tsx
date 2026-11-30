import { Trash2, X } from 'lucide-react';
import { Track } from '../types/music';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface QueueDrawerProps {
  isOpen: boolean;
  currentTrack: Track | null;
  queue: Track[];
  accentHex?: string;
  onClose: () => void;
  onPlayTrack: (track: Track) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
}

export function QueueDrawer({
  isOpen,
  currentTrack,
  queue,
  accentHex = '#F59E0B',
  onClose,
  onPlayTrack,
  onRemoveFromQueue,
  onClearQueue,
}: QueueDrawerProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Antrean lagu"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm h-full bg-white dark:bg-[#13151A] text-zinc-900 dark:text-zinc-100 border-l border-zinc-200 dark:border-[#262932] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 h-16 border-b border-zinc-200 dark:border-[#262932] shrink-0">
          <h2 className="font-display text-base font-bold">Antrean Putar</h2>
          <div className="flex items-center gap-1">
            {queue.length > 0 && (
              <button
                type="button"
                onClick={onClearQueue}
                className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white rounded"
              >
                Bersihkan
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup antrean"
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {currentTrack && (
            <div>
              <div className="text-xs font-semibold text-zinc-500 mb-2">Sedang Diputar</div>
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-black/[0.04] dark:bg-[#191C24] border border-zinc-200 dark:border-[#2C303C]">
                <CoverArt
                  src={currentTrack.coverUrl}
                  title={currentTrack.title}
                  accentHex={accentHex}
                  sizeClass="w-10 h-10"
                  roundedClass="rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate" style={{ color: accentHex }}>
                    {currentTrack.title}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {currentTrack.artist}
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-zinc-500">
                  {formatTime(currentTrack.duration)}
                </span>
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-zinc-500 mb-2">
              Selanjutnya ({queue.length})
            </div>
            {queue.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-zinc-300 dark:border-[#262932] rounded-xl">
                Antrean kosong.
              </p>
            ) : (
              <div className="space-y-1">
                {queue.map((item, idx) => (
                  <div
                    key={`${item.id}-${idx}`}
                    className="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-black/5 dark:hover:bg-[#191C24]"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrack(item)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <CoverArt
                        src={item.coverUrl}
                        title={item.title}
                        accentHex={accentHex}
                        sizeClass="w-9 h-9"
                        roundedClass="rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{item.title}</div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                          {item.artist}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFromQueue(idx)}
                      aria-label="Hapus dari antrean"
                      className="p-1.5 text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
