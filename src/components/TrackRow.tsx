import { useState } from 'react';
import { Heart, ListPlus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { Playlist, Track } from '../types/music';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface TrackRowProps {
  track: Track;
  index: number;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  playlists: Playlist[];
  accentHex?: string;
  onPlayToggle: (track: Track) => void;
  onToggleLike: (trackId: string) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onRemoveLocalTrack?: (trackId: string) => void;
}

export function TrackRow({
  track,
  index,
  isCurrent,
  isPlaying,
  isLiked,
  playlists,
  accentHex = '#F59E0B',
  onPlayToggle,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveLocalTrack,
}: TrackRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div
      className={`group relative grid grid-cols-[36px_1fr_auto] md:grid-cols-[40px_2fr_1.2fr_1fr_68px_108px] items-center gap-3 px-3 sm:px-4 py-2 rounded-xl transition-colors border ${
        isCurrent
          ? 'bg-black/[0.04] dark:bg-[#191C24] border-zinc-300 dark:border-[#2C303C]'
          : 'border-transparent hover:bg-black/[0.03] dark:hover:bg-[#15181F] hover:border-zinc-200 dark:hover:border-[#22252E]'
      }`}
    >
      <div className="flex items-center justify-center">
        <button
          type="button"
          onClick={() => onPlayToggle(track)}
          aria-label={isCurrent && isPlaying ? `Jeda ${track.title}` : `Putar ${track.title}`}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          {isCurrent && isPlaying ? (
            <>
              <span className="group-hover:hidden flex items-end gap-0.5 h-3.5">
                <span className="w-0.5 h-3 animate-pulse" style={{ backgroundColor: accentHex }} />
                <span className="w-0.5 h-2" style={{ backgroundColor: accentHex }} />
                <span className="w-0.5 h-3.5 animate-pulse" style={{ backgroundColor: accentHex }} />
              </span>
              <Pause
                className="hidden group-hover:block w-4 h-4 fill-current"
                style={{ color: accentHex }}
              />
            </>
          ) : (
            <>
              <span
                className="group-hover:hidden text-xs font-mono tabular-nums"
                style={isCurrent ? { color: accentHex, fontWeight: 600 } : undefined}
              >
                {String(index + 1).padStart(2, '0')}
              </span>
              <Play className="hidden group-hover:block w-4 h-4 fill-current" />
            </>
          )}
        </button>
      </div>

      <button
        type="button"
        onClick={() => onPlayToggle(track)}
        className="flex items-center gap-3 min-w-0 text-left rounded-lg"
      >
        <CoverArt
          src={track.coverUrl}
          title={track.title}
          accentHex={accentHex}
          sizeClass="w-10 h-10"
          roundedClass="rounded-xl"
        />
        <div className="min-w-0">
          <div
            className="text-sm font-semibold truncate"
            style={isCurrent ? { color: accentHex } : undefined}
          >
            {track.title}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
            {track.artist}
            {track.formatLabel ? ` · ${track.formatLabel}` : ''}
            {track.isOnline ? ` · ${track.onlineSource?.toUpperCase() || 'ONLINE'}` : ''}
          </div>
        </div>
      </button>

      <div className="hidden md:block text-xs text-zinc-500 dark:text-zinc-400 truncate pr-2">
        {track.album}
      </div>

      <div className="hidden md:flex items-center gap-1.5 text-xs text-zinc-500 truncate">
        <span>{track.genre}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">{track.year}</span>
      </div>

      <div className="hidden md:block text-right text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
        {formatTime(track.duration)}
      </div>

      <div className="flex items-center justify-end gap-0.5 relative">
        <button
          type="button"
          onClick={() => onToggleLike(track.id)}
          aria-label={isLiked ? 'Hapus favorit' : 'Tambah favorit'}
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          style={isLiked ? { color: accentHex } : undefined}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => onAddToQueue(track)}
          aria-label="Tambah ke antrean"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Opsi playlist"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          <Plus className="w-4 h-4" />
        </button>

        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-zinc-200 dark:border-[#2C303C] bg-white dark:bg-[#16181F] shadow-xl py-1.5">
              <div className="px-3 py-1 text-[11px] font-medium text-zinc-500">
                Tambah ke Playlist
              </div>
              {playlists.length === 0 && (
                <div className="px-3 py-2 text-xs text-zinc-400">Belum ada playlist</div>
              )}
              {playlists.map((pl) => {
                const alreadyIn = pl.trackIds.includes(track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      onAddToPlaylist(pl.id, track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs text-left hover:bg-zinc-100 dark:hover:bg-[#222631]"
                  >
                    <span className="truncate">{pl.name}</span>
                    {alreadyIn && (
                      <span className="text-[11px] font-semibold" style={{ color: accentHex }}>
                        Ada
                      </span>
                    )}
                  </button>
                );
              })}
              {track.isLocal && onRemoveLocalTrack && (
                <div className="mt-1 pt-1 border-t border-zinc-200 dark:border-[#262932]">
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveLocalTrack(track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left text-red-500 hover:bg-zinc-100 dark:hover:bg-[#222631]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus dari NADA</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
