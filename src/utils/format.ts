export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTotalDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs} jam ${remMins} mnt`;
  }
  return `${mins} menit`;
}

export function parseAudioFileName(fileName: string): { title: string; artist: string } {
  const clean = fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashSplit = clean.split(' - ');
  if (dashSplit.length >= 2) {
    return {
      artist: dashSplit[0].trim() || 'Artis Lokal',
      title: dashSplit.slice(1).join(' - ').trim() || clean,
    };
  }
  return {
    title: clean || 'Audio Tanpa Judul',
    artist: 'Berkas Lokal',
  };
}
