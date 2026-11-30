import { EqBand, EqPreset, Track } from '../types/music';

export const DEFAULT_EQ_BANDS: EqBand[] = [
  { frequency: 60, label: '60 Hz', type: 'lowshelf', gain: 0 },
  { frequency: 230, label: '230 Hz', type: 'peaking', gain: 0 },
  { frequency: 910, label: '910 Hz', type: 'peaking', gain: 0 },
  { frequency: 3600, label: '3.6 kHz', type: 'peaking', gain: 0 },
  { frequency: 14000, label: '14 kHz', type: 'highshelf', gain: 0 },
];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', nameId: 'Datar', nameEn: 'Flat', gains: [0, 0, 0, 0, 0] },
  { id: 'warm-bass', nameId: 'Bass Hangat', nameEn: 'Warm Bass', gains: [5, 3, -1, 1, 2] },
  { id: 'vocal', nameId: 'Vokal Jernih', nameEn: 'Clear Vocal', gains: [-2, 0, 4, 3, 1] },
  { id: 'club', nameId: 'Klub Malam', nameEn: 'Club', gains: [6, 3, 0, 3, 5] },
  { id: 'acoustic', nameId: 'Akustik', nameEn: 'Acoustic', gains: [2, 1, 1, 3, 4] },
  { id: 'rock', nameId: 'Rock', nameEn: 'Rock', gains: [4, 2, -1, 3, 5] },
  { id: 'pop', nameId: 'Pop', nameEn: 'Pop', gains: [-1, 2, 4, 2, -1] },
];

// Optional offline synth tracks available only when the user explicitly clicks
// "Muat Audio Uji Coba" inside Audio Settings or Empty State — never auto-injected
// as fake scanned music.
export const TEST_SYNTH_TRACKS: Track[] = [
  {
    id: 'synth-uji-rhodes',
    title: 'Uji Akustik Rhodes (Synth)',
    artist: 'NADA Audio Lab',
    album: 'Kalibrasi Studio',
    genre: 'Lo-Fi',
    year: 2026,
    duration: 120,
    coverUrl: '/src/assets/images/album_cover_studio_sessions_1795992609235.jpg',
    accentHex: '#F59E0B',
    isLocal: true,
    formatLabel: 'SYNTH',
    addedAt: Date.now(),
    playCount: 0,
    synthConfig: {
      bpm: 80,
      rootMidi: 57,
      chords: [
        [57, 60, 64, 67],
        [53, 57, 60, 64],
        [50, 53, 57, 60],
        [52, 55, 59, 62],
      ],
      bassPattern: [0, -1, 0, -1, 0, -1, 7, -1, 0, -1, 0, -1, 5, -1, 7, -1],
      arpPattern: [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 3, 1, 2, 3, 1, 0],
      waveform: 'triangle',
      padFilterHz: 1150,
      hasDrums: true,
      mood: 'warm-rhodes',
    },
  },
];
