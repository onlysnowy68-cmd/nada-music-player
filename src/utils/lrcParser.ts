import { LrcLine } from '../types/music';

const LRC_TIME_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(lrcText: string): LrcLine[] {
  if (!lrcText || !lrcText.trim()) return [];
  const lines: LrcLine[] = [];

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(LRC_TIME_RE)];
    if (matches.length === 0) continue;

    const text = rawLine.replace(LRC_TIME_RE, '').trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const fracStr = m[3] || '0';
      const frac =
        fracStr.length === 3
          ? Number(fracStr) / 1000
          : fracStr.length === 2
          ? Number(fracStr) / 100
          : Number(fracStr) / 10;

      const time = mins * 60 + secs + frac;
      if (Number.isFinite(time)) {
        lines.push({ time, text });
      }
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

export function findActiveLrcIndex(
  lines: LrcLine[],
  currentTime: number,
  offsetSec = 0
): number {
  if (lines.length === 0) return -1;
  const adjustedTime = currentTime + offsetSec;
  let activeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= adjustedTime + 0.12) {
      activeIdx = i;
    } else {
      break;
    }
  }
  return activeIdx;
}
