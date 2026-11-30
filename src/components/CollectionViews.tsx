import { useMemo, useState } from 'react';
import { ArrowLeft, Disc3, Folder, Play, User } from 'lucide-react';
import { ThemeDefinition, Track } from '../types/music';
import { formatTotalDuration } from '../utils/format';
import { CoverArt } from './CoverArt';
import { TrackRow } from './TrackRow';
import { Playlist } from '../types/music';

interface CollectionViewsProps {
  mode: 'folders' | 'artists' | 'albums';
  tracks: Track[];
  playlists: Playlist[];
  likedIds: string[];
  currentTrackId: string | null;
  isPlaying: boolean;
  theme: ThemeDefinition;
  onPlayTrack: (track: Track) => void;
  onPlayList: (list: Track[], shuffle: boolean) => void;
  onToggleLike: (id: string) => void;
  onAddToQueue: (track: Track) => void;
  onAddToPlaylist: (playlistId: string, trackId: string) => void;
  onRemoveLocalTrack: (id: string) => void;
}

export function CollectionViews({
  mode,
  tracks,
  playlists,
  likedIds,
  currentTrackId,
  isPlaying,
  theme,
  onPlayTrack,
  onPlayList,
  onToggleLike,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveLocalTrack,
}: CollectionViewsProps) {
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, Track[]>();
    tracks.forEach((tr) => {
      const key =
        mode === 'folders'
          ? tr.folderPath || (tr.isOnline ? 'Online Streaming' : 'Musik Lokal')
          : mode === 'artists'
          ? tr.artist || 'Artis Tidak Diketahui'
          : tr.album || 'Single';
      const arr = map.get(key) || [];
      arr.push(tr);
      map.set(key, arr);
    });

    return Array.from(map.entries())
      .map(([name, items]) => ({
        name,
        items,
        coverUrl: items.find((i) => i.coverUrl)?.coverUrl,
        totalSeconds: items.reduce((s, i) => s + i.duration, 0),
        subtitle:
          mode === 'albums'
            ? items[0]?.artist || ''
            : `${items.length} lagu · ${formatTotalDuration(
                items.reduce((s, i) => s + i.duration, 0)
              )}`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks, mode]);

  const activeGroup = groups.find((g) => g.name === selectedGroupKey);

  if (activeGroup) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedGroupKey(null)}
            className="flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
          <button
            type="button"
            onClick={() => onPlayList(activeGroup.items, false)}
            style={{ backgroundColor: theme.accentHex }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-950"
          >
            <Play className="w-3.5 h-3.5 fill-zinc-950" />
            <span>Putar Semua</span>
          </button>
        </div>

        <div className="pb-3 border-b border-zinc-200 dark:border-[#262932]">
          <h2 className="font-display text-2xl font-bold truncate">{activeGroup.name}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            {activeGroup.items.length} lagu · {formatTotalDuration(activeGroup.totalSeconds)}
          </p>
        </div>

        <div className="space-y-1">
          {activeGroup.items.map((tr, idx) => (
            <TrackRow
              key={tr.id}
              track={tr}
              index={idx}
              isCurrent={currentTrackId === tr.id}
              isPlaying={isPlaying}
              isLiked={likedIds.includes(tr.id)}
              playlists={playlists}
              accentHex={theme.accentHex}
              onPlayToggle={onPlayTrack}
              onToggleLike={onToggleLike}
              onAddToQueue={onAddToQueue}
              onAddToPlaylist={onAddToPlaylist}
              onRemoveLocalTrack={onRemoveLocalTrack}
            />
          ))}
        </div>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="py-16 text-center border border-dashed border-zinc-300 dark:border-[#262932] rounded-2xl text-sm text-zinc-500">
        Belum ada koleksi lagu. Pindai folder musik atau cari musik online terlebih dahulu.
      </div>
    );
  }

  if (mode === 'albums') {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {groups.map((grp) => (
          <button
            key={grp.name}
            type="button"
            onClick={() => setSelectedGroupKey(grp.name)}
            className="group p-3 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]/90 hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors space-y-2.5"
          >
            <CoverArt
              src={grp.coverUrl}
              title={grp.name}
              accentHex={theme.accentHex}
              sizeClass="w-full aspect-square"
              roundedClass="rounded-xl"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold truncate">{grp.name}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {grp.subtitle} · {grp.items.length} lagu
              </div>
            </div>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {groups.map((grp) => (
        <button
          key={grp.name}
          type="button"
          onClick={() => setSelectedGroupKey(grp.name)}
          className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]/90 hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors"
        >
          <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-[#1E222C] flex items-center justify-center shrink-0">
            {mode === 'folders' ? (
              <Folder className="w-5 h-5" style={{ color: theme.accentHex }} />
            ) : mode === 'artists' ? (
              <User className="w-5 h-5" style={{ color: theme.accentHex }} />
            ) : (
              <Disc3 className="w-5 h-5" style={{ color: theme.accentHex }} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-sm font-bold truncate">{grp.name}</div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {grp.subtitle}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
