export type RepeatMode = 'off' | 'all' | 'one';

export type MainTab =
  | 'for-you'
  | 'songs'
  | 'playlists'
  | 'folders'
  | 'artists'
  | 'albums';

export type ModalOverlay = 'none' | 'settings' | 'recap' | 'online-search';

export type AppearanceMode = 'dark' | 'light' | 'auto';

export type LanguageCode = 'id' | 'en';

export type AudioQuality = 'high' | 'medium' | 'low';

export type ThemeId =
  | 'minimalist'
  | 'anime'
  | 'anime-night'
  | 'nature'
  | 'mountains'
  | 'ocean'
  | 'forest'
  | 'night-city'
  | 'futuristic-city'
  | 'starry-sky'
  | 'galaxy'
  | 'nebula'
  | 'sunset'
  | 'rain'
  | 'cyberpunk';

export interface ThemeDefinition {
  id: ThemeId;
  nameId: string;
  nameEn: string;
  accentHex: string;
  secondaryHex: string;
  darkBgGradient: string;
  lightBgGradient: string;
  playerGlow: string;
  patternType: 'stars' | 'grid' | 'waves' | 'hills' | 'rain' | 'nebula' | 'none';
}

export interface WallpaperSlotConfig {
  imageDataUrl?: string;
  opacity: number; // 0 to 1
  blur: number; // 0 to 24 px
  brightness: number; // 40 to 130 %
}

export interface CustomThemeConfig {
  homeWallpaper: WallpaperSlotConfig;
  playerWallpaper: WallpaperSlotConfig;
}

export interface SynthConfig {
  bpm: number;
  rootMidi: number;
  chords: number[][];
  bassPattern: number[];
  arpPattern: number[];
  waveform: OscillatorType;
  padFilterHz: number;
  hasDrums: boolean;
  mood: 'warm-rhodes' | 'deep-pad' | 'analog-pluck' | 'soft-piano';
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year: number;
  duration: number; // seconds
  coverUrl?: string;
  accentHex: string;
  isLocal: boolean;
  isOnline?: boolean;
  onlineSource?: 'audius' | 'itunes' | 'jamendo';
  isPreviewOnly?: boolean;
  audioUrl?: string;
  folderPath?: string;
  fileName?: string;
  fileSizeBytes?: number;
  fileSizeLabel?: string;
  formatLabel?: string;
  addedAt: number;
  playCount: number;
  lastPlayedAt?: number;
  synthConfig?: SynthConfig;
}

export interface LrcLine {
  time: number; // seconds
  text: string;
}

export interface LyricsRecord {
  trackId: string;
  syncedLyrics: string;
  plainLyrics: string;
  offsetSec: number; // -5 to +5
  source: string;
  updatedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
}

export type SmartPlaylistId =
  | 'smart-favorites'
  | 'smart-recent-added'
  | 'smart-recent-played'
  | 'smart-top-tracks'
  | 'smart-most-played'
  | 'smart-rarely-played';

export interface EqBand {
  frequency: number;
  label: string;
  type: BiquadFilterType;
  gain: number;
}

export interface EqPreset {
  id: string;
  nameId: string;
  nameEn: string;
  gains: [number, number, number, number, number];
}

export interface AudioSettings {
  eqBands: EqBand[];
  eqPresetId: string | null;
  bassBoostDb: number; // 0 to 12
  volumeBoost: number; // 1.0 to 2.0
  balance: number; // -1.0 to 1.0
  quality: AudioQuality;
}

export interface PlaybackSettings {
  crossfadeEnabled: boolean;
  crossfadeSeconds: number; // 1 to 12
  gaplessEnabled: boolean;
  sleepTimerMinutes: number | null; // null = off
}

export interface PlayLogEntry {
  id: string;
  trackId: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  secondsListened: number;
  timestamp: number;
}
