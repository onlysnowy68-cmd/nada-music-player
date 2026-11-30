import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  Edit2,
  Flame,
  Heart,
  ListMusic,
  Plus,
  Share2,
  Shuffle,
  Sparkles,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import {
  LanguageCode,
  Playlist,
  SmartPlaylistId,
  ThemeDefinition,
  Track,
} from '../types/music';
import { formatTime } from '../utils/format';
import { CoverArt } from './CoverArt';

interface PlaylistsViewProps {
  tracks: Track[];
  likedIds: string[];
  playlists: Playlist[];
  lang: LanguageCode;
  theme: ThemeDefinition;
  currentTrackId: string | null;
  onCreatePlaylist: (name: string) => void;
  onRenamePlaylist: (id: string, name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onReorderPlaylistTrack: (playlistId: string, index: number, dir: -1 | 1) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onPlayTrackList: (tracks: Track[], shuffle: boolean, startIndex?: number) => void;
  onSharePlaylist: (name: string, items: Track[]) => void;
}

export function PlaylistsView({
  tracks,
  likedIds,
  playlists,
  lang,
  theme,
  currentTrackId,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onReorderPlaylistTrack,
  onRemoveTrackFromPlaylist,
  onPlayTrackList,
  onSharePlaylist,
}: PlaylistsViewProps) {
  const t = getTranslations(lang);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNameVal, setEditNameVal] = useState('');

  // 6 Dynamic Smart Playlists
  const smartPlaylists = useMemo(() => {
    const favorites = tracks.filter((tr) => likedIds.includes(tr.id));
    const recentAdded = [...tracks].sort((a, b) => b.addedAt - a.addedAt).slice(0, 30);
    const recentPlayed = [...tracks]
      .filter((tr) => Boolean(tr.lastPlayedAt))
      .sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0))
      .slice(0, 30);
    const topTracks = [...tracks]
      .filter((tr) => tr.playCount > 0)
      .sort((a, b) => b.playCount - a.playCount)
      .slice(0, 20);
    const mostPlayed = [...tracks]
      .filter((tr) => tr.playCount >= 2)
      .sort((a, b) => b.playCount - a.playCount);
    const rarelyPlayed = [...tracks]
      .filter((tr) => tr.playCount <= 1)
      .sort((a, b) => a.playCount - b.playCount);

    return [
      { id: 'smart-favorites' as SmartPlaylistId, name: t.smartFavorites, icon: Heart, items: favorites },
      { id: 'smart-recent-added' as SmartPlaylistId, name: t.smartRecentAdded, icon: Sparkles, items: recentAdded },
      { id: 'smart-recent-played' as SmartPlaylistId, name: t.smartRecentPlayed, icon: Clock, items: recentPlayed },
      { id: 'smart-top-tracks' as SmartPlaylistId, name: t.smartTopTracks, icon: Flame, items: topTracks },
      { id: 'smart-most-played' as SmartPlaylistId, name: t.smartMostPlayed, icon: ListMusic, items: mostPlayed },
      { id: 'smart-rarely-played' as SmartPlaylistId, name: t.smartRarelyPlayed, icon: TrendingDown, items: rarelyPlayed },
    ];
  }, [tracks, likedIds, t]);

  const activeSmart = smartPlaylists.find((s) => s.id === selectedId);
  const activeCustom = playlists.find((p) => p.id === selectedId);

  const activeCustomTracks = useMemo(() => {
    if (!activeCustom) return [];
    return activeCustom.trackIds
      .map((id) => tracks.find((tr) => tr.id === id))
      .filter((tr): tr is Track => Boolean(tr));
  }, [activeCustom, tracks]);

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewName('');
    setShowCreate(false);
  };

  // Detail View for Selected Playlist
  if (activeSmart || activeCustom) {
    const title = activeSmart ? activeSmart.name : activeCustom!.name;
    const items = activeSmart ? activeSmart.items : activeCustomTracks;

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.navPlaylists}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSharePlaylist(title, items)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-[#262932]"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t.share}</span>
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => onPlayTrackList(items, true)}
              style={{ backgroundColor: theme.accentHex }}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-zinc-950 disabled:opacity-40"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{t.shufflePlay}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-[#262932]">
          <div>
            <h2 className="font-display text-2xl font-bold">{title}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
              {items.length} lagu
            </p>
          </div>
          {activeCustom && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditingId(activeCustom.id);
                  setEditNameVal(activeCustom.name);
                }}
                aria-label={t.rename}
                className="p-2 rounded-xl border border-zinc-200 dark:border-[#262932]"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePlaylist(activeCustom.id);
                  setSelectedId(null);
                }}
                aria-label={t.delete}
                className="p-2 rounded-xl border border-zinc-200 dark:border-[#262932] text-red-500"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {activeCustom && editingId === activeCustom.id && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editNameVal.trim()) {
                onRenamePlaylist(activeCustom.id, editNameVal.trim());
                setEditingId(null);
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={editNameVal}
              onChange={(e) => setEditNameVal(e.target.value)}
              className="flex-1 px-3 py-2 text-sm rounded-xl bg-zinc-100 dark:bg-[#181B22] border border-zinc-300 dark:border-[#2C303C]"
            />
            <button
              type="submit"
              style={{ backgroundColor: theme.accentHex }}
              className="px-4 py-2 text-xs font-semibold rounded-xl text-zinc-950"
            >
              {t.save}
            </button>
          </form>
        )}

        {items.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-zinc-300 dark:border-[#262932] rounded-2xl text-sm text-zinc-500">
            Belum ada lagu di playlist ini.
          </div>
        ) : (
          <div className="space-y-1.5">
            {items.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-colors ${
                  currentTrackId === item.id
                    ? 'bg-black/5 dark:bg-[#1B1E26] border-zinc-300 dark:border-[#2E3340]'
                    : 'border-transparent hover:bg-black/5 dark:hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlayTrackList(items, false, idx)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <CoverArt
                    src={item.coverUrl}
                    title={item.title}
                    accentHex={theme.accentHex}
                    sizeClass="w-11 h-11"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0">
                    <div
                      className="text-sm font-semibold truncate"
                      style={currentTrackId === item.id ? { color: theme.accentHex } : undefined}
                    >
                      {item.title}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {item.artist} · {formatTime(item.duration)}
                    </div>
                  </div>
                </button>

                {activeCustom && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onReorderPlaylistTrack(activeCustom.id, idx, -1)}
                      aria-label="Naikkan urutan"
                      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => onReorderPlaylistTrack(activeCustom.id, idx, 1)}
                      aria-label="Turunkan urutan"
                      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveTrackFromPlaylist(activeCustom.id, item.id)}
                      aria-label="Hapus dari playlist"
                      className="p-2 rounded-lg text-zinc-500 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 6 Smart Playlists */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">{t.smartPlaylistsTitle}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {smartPlaylists.map((sp) => {
            const Icon = sp.icon;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSelectedId(sp.id)}
                className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]/90 hover:border-zinc-400 dark:hover:border-zinc-600 text-left transition-colors space-y-2.5"
              >
                <Icon className="w-5 h-5" style={{ color: theme.accentHex }} />
                <div>
                  <div className="font-display text-sm font-bold truncate">{sp.name}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
                    {sp.items.length} lagu
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom User Playlists */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">{t.customPlaylistsTitle}</h2>
          <button
            type="button"
            onClick={() => setShowCreate((prev) => !prev)}
            style={{ backgroundColor: theme.accentHex }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-950 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{t.createPlaylist}</span>
          </button>
        </div>

        {showCreate && (
          <form onSubmit={handleCreateSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t.playlistNamePlaceholder}
              autoFocus
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-white dark:bg-[#16181F] border border-zinc-300 dark:border-[#2C303C] focus:outline-none"
            />
            <button
              type="submit"
              style={{ backgroundColor: theme.accentHex }}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl text-zinc-950"
            >
              {t.save}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {playlists.map((pl) => {
            const firstTrack = tracks.find((tr) => tr.id === pl.trackIds[0]);
            return (
              <div
                key={pl.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-white/80 dark:bg-[#15171D]/90"
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(pl.id)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <CoverArt
                    src={firstTrack?.coverUrl}
                    title={pl.name}
                    accentHex={theme.accentHex}
                    sizeClass="w-12 h-12"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold truncate">{pl.name}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                      {pl.trackIds.length} lagu
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(pl.id)}
                  aria-label={`${t.delete} ${pl.name}`}
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
