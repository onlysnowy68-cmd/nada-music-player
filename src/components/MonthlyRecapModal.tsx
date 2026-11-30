import { useMemo } from 'react';
import { Award, BarChart3, Clock, Disc3, Music2, ShieldCheck, User, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { LanguageCode, PlayLogEntry, ThemeDefinition, Track } from '../types/music';

interface MonthlyRecapModalProps {
  isOpen: boolean;
  logs: PlayLogEntry[];
  tracks: Track[];
  lang: LanguageCode;
  theme: ThemeDefinition;
  onClose: () => void;
}

export function MonthlyRecapModal({
  isOpen,
  logs,
  tracks,
  lang,
  theme,
  onClose,
}: MonthlyRecapModalProps) {
  const t = getTranslations(lang);

  const stats = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const prevDate = new Date(curYear, curMonth - 1, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth();

    const curLogs = logs.filter((l) => {
      const d = new Date(l.timestamp);
      return d.getFullYear() === curYear && d.getMonth() === curMonth;
    });

    const prevLogs = logs.filter((l) => {
      const d = new Date(l.timestamp);
      return d.getFullYear() === prevYear && d.getMonth() === prevMonth;
    });

    const curTotalSec = curLogs.reduce((sum, l) => sum + l.secondsListened, 0);
    const prevTotalSec = prevLogs.reduce((sum, l) => sum + l.secondsListened, 0);

    const deltaPct =
      prevTotalSec > 0
        ? Math.round(((curTotalSec - prevTotalSec) / prevTotalSec) * 100)
        : curTotalSec > 0
        ? 100
        : 0;

    const countBy = (getter: (l: PlayLogEntry) => string) => {
      const map = new Map<string, number>();
      curLogs.forEach((l) => {
        const key = getter(l);
        if (!key) return;
        map.set(key, (map.get(key) || 0) + Math.max(1, l.secondsListened));
      });
      let topKey = '—';
      let topVal = -1;
      for (const [k, v] of map.entries()) {
        if (v > topVal) {
          topVal = v;
          topKey = k;
        }
      }
      return topKey;
    };

    // Fallback to track playCounts if user has played tracks in current session
    const topTrackFromTracks = [...tracks].sort((a, b) => b.playCount - a.playCount)[0];

    const topTrack =
      curLogs.length > 0
        ? countBy((l) => l.title)
        : topTrackFromTracks && topTrackFromTracks.playCount > 0
        ? topTrackFromTracks.title
        : '—';

    const topArtist =
      curLogs.length > 0
        ? countBy((l) => l.artist)
        : topTrackFromTracks && topTrackFromTracks.playCount > 0
        ? topTrackFromTracks.artist
        : '—';

    const topAlbum =
      curLogs.length > 0
        ? countBy((l) => l.album)
        : topTrackFromTracks && topTrackFromTracks.playCount > 0
        ? topTrackFromTracks.album
        : '—';

    const topGenre =
      curLogs.length > 0
        ? countBy((l) => l.genre)
        : topTrackFromTracks && topTrackFromTracks.playCount > 0
        ? topTrackFromTracks.genre
        : '—';

    // Last 7 days bar chart
    const dailyMinutes: Array<{ label: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dayLogs = logs.filter((l) => {
        const ld = new Date(l.timestamp);
        return (
          ld.getDate() === d.getDate() &&
          ld.getMonth() === d.getMonth() &&
          ld.getFullYear() === d.getFullYear()
        );
      });
      const mins = Math.round(dayLogs.reduce((s, l) => s + l.secondsListened, 0) / 60);
      const label = d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
        weekday: 'short',
      });
      dailyMinutes.push({ label, minutes: mins });
    }

    const maxMin = Math.max(1, ...dailyMinutes.map((d) => d.minutes));

    return {
      totalMinutes: Math.round(curTotalSec / 60),
      tracksPlayedCount: curLogs.length,
      deltaPct,
      topTrack,
      topArtist,
      topAlbum,
      topGenre,
      dailyMinutes,
      maxMin,
    };
  }, [logs, tracks, lang]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.recapTitle}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-[#262932] bg-white dark:bg-[#0F1116] text-zinc-900 dark:text-zinc-100 flex flex-col overflow-hidden shadow-2xl"
        style={{ backgroundImage: theme.darkBgGradient }}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b border-black/10 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5" style={{ color: theme.accentHex }} />
            <h2 className="font-display text-lg font-bold">{t.recapTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rekap"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
              {t.recapSubtitle}
            </p>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
              <ShieldCheck className="w-4 h-4" />
              {t.adFreeBadge}
            </span>
          </div>

          {/* Primary Wrapped Hero Metrics */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <Clock className="w-4 h-4" style={{ color: theme.accentHex }} />
                <span>{t.totalListenTime}</span>
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold font-mono tabular-nums mt-2">
                {stats.totalMinutes} mnt
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono tabular-nums">
                {stats.deltaPct >= 0 ? `+${stats.deltaPct}%` : `${stats.deltaPct}%`} {t.vsLastMonth}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <Music2 className="w-4 h-4" style={{ color: theme.accentHex }} />
                <span>{t.tracksPlayed}</span>
              </div>
              <div className="font-display text-2xl sm:text-3xl font-extrabold font-mono tabular-nums mt-2">
                {stats.tracksPlayedCount}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {tracks.length} total koleksi
              </div>
            </div>
          </div>

          {/* Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{t.topTrack}</div>
              <div className="font-display text-base font-bold truncate mt-1">
                {stats.topTrack}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <User className="w-3.5 h-3.5" />
                <span>{t.topArtist}</span>
              </div>
              <div className="font-display text-base font-bold truncate mt-1">
                {stats.topArtist}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                <Disc3 className="w-3.5 h-3.5" />
                <span>{t.topAlbum}</span>
              </div>
              <div className="font-display text-base font-bold truncate mt-1">
                {stats.topAlbum}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{t.topGenre}</div>
              <div className="font-display text-base font-bold truncate mt-1">
                {stats.topGenre}
              </div>
            </div>
          </div>

          {/* 7-Day Listening Activity Chart */}
          <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/[0.05] border border-black/10 dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <BarChart3 className="w-4 h-4" style={{ color: theme.accentHex }} />
              <span>{t.dailyActivity}</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
              {stats.dailyMinutes.map((day) => {
                const hPct = Math.max(8, Math.round((day.minutes / stats.maxMin) * 100));
                return (
                  <div key={day.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono tabular-nums text-zinc-500">
                      {day.minutes}
                    </span>
                    <div
                      className="w-full max-w-[28px] rounded-t-lg transition-all"
                      style={{
                        height: `${hPct}%`,
                        backgroundColor: day.minutes > 0 ? theme.accentHex : 'rgba(113,113,122,0.25)',
                      }}
                    />
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
