import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FolderGit2,
  Globe,
  Image as ImageIcon,
  Monitor,
  Moon,
  Palette,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { NADA_THEMES } from '../data/themes';
import { EQ_PRESETS } from '../data/tracks';
import { usePWAInstall } from '../hooks/usePwaStatus';
import { getTranslations } from '../i18n/translations';
import {
  AppearanceMode,
  AudioQuality,
  AudioSettings,
  CustomThemeConfig,
  LanguageCode,
  PlaybackSettings,
  ThemeDefinition,
  ThemeId,
} from '../types/music';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: 'appearance' | 'wallpaper' | 'audio' | 'playback' | 'language' | 'github';
  appearanceMode: AppearanceMode;
  themeId: ThemeId;
  activeTheme: ThemeDefinition;
  customTheme: CustomThemeConfig;
  audioSettings: AudioSettings;
  playbackSettings: PlaybackSettings;
  langMode: 'auto' | LanguageCode;
  resolvedLang: LanguageCode;
  jamendoClientId: string;
  sleepRemainingMin: number | null;
  onClose: () => void;
  onChangeAppearance: (mode: AppearanceMode) => void;
  onChangeTheme: (id: ThemeId) => void;
  onChangeCustomTheme: (cfg: CustomThemeConfig) => void;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onChangePlaybackSettings: (next: PlaybackSettings) => void;
  onStartSleepTimer: (minutes: number | null) => void;
  onChangeLangMode: (mode: 'auto' | LanguageCode) => void;
  onChangeJamendoKey: (key: string) => void;
  onLoadTestSynth: () => void;
}

export function SettingsModal({
  isOpen,
  initialTab = 'appearance',
  appearanceMode,
  themeId,
  activeTheme,
  customTheme,
  audioSettings,
  playbackSettings,
  langMode,
  resolvedLang,
  jamendoClientId,
  sleepRemainingMin,
  onClose,
  onChangeAppearance,
  onChangeTheme,
  onChangeCustomTheme,
  onChangeAudioSettings,
  onChangePlaybackSettings,
  onStartSleepTimer,
  onChangeLangMode,
  onChangeJamendoKey,
  onLoadTestSynth,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'appearance' | 'wallpaper' | 'audio' | 'playback' | 'language' | 'github'>(
    initialTab
  );
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const homeImgRef = useRef<HTMLInputElement | null>(null);
  const playerImgRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setZipError(null);
    }
  }, [isOpen, initialTab]);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const t = getTranslations(resolvedLang);

  if (!isOpen) return null;

  const handlePickWallpaper = (slot: 'homeWallpaper' | 'playerWallpaper', file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeCustomTheme({
          ...customTheme,
          [slot]: {
            ...customTheme[slot],
            imageDataUrl: reader.result,
          },
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadGithubZip = async () => {
    setDownloadingZip(true);
    setZipError(null);
    try {
      const res = await fetch('/api/export-project-zip');
      if (!res.ok) {
        throw new Error('Gagal mengunduh arsip proyek.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'nada-music-player-github.zip';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setZipError('Gagal mengunduh file ZIP. Pastikan server berjalan.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const tabs = [
    { id: 'appearance' as const, label: t.tabAppearance, icon: Palette },
    { id: 'wallpaper' as const, label: t.tabWallpaper, icon: ImageIcon },
    { id: 'audio' as const, label: t.tabAudio, icon: Sliders },
    { id: 'playback' as const, label: t.tabPlayback, icon: PlayCircle },
    { id: 'language' as const, label: t.tabLanguage, icon: Globe },
    {
      id: 'github' as const,
      label: resolvedLang === 'id' ? 'Ekspor GitHub' : 'GitHub Export',
      icon: FolderGit2,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
    >
      <div className="w-full sm:max-w-3xl h-[92vh] sm:h-[85vh] bg-white dark:bg-[#13151B] text-zinc-900 dark:text-zinc-100 rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-[#262932] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-zinc-200 dark:border-[#262932] shrink-0">
          <h2 className="font-display text-lg font-bold">{t.settingsTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-zinc-200 dark:border-[#262932] overflow-x-auto shrink-0">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5'
                }`}
                style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* 1. APPEARANCE & 15 THEMES */}
          {tab === 'appearance' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-sm font-semibold mb-3">{t.appearanceMode}</h3>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'dark', label: t.modeDark, icon: Moon },
                      { id: 'light', label: t.modeLight, icon: Sun },
                      { id: 'auto', label: t.modeAuto, icon: Monitor },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = appearanceMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeAppearance(m.id)}
                        className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'border-transparent text-zinc-950'
                            : 'border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#181B22] text-zinc-700 dark:text-zinc-300'
                        }`}
                        style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold mb-3">{t.visualThemes}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {NADA_THEMES.map((th) => {
                    const active = themeId === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => onChangeTheme(th.id)}
                        className={`relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all ${
                          active
                            ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-[#13151B]'
                            : 'border-zinc-200 dark:border-[#262932] hover:border-zinc-400 dark:hover:border-zinc-600'
                        }`}
                        style={{
                          background: th.darkBgGradient,
                          borderColor: active ? th.accentHex : undefined,
                          boxShadow: active ? `0 0 0 1px ${th.accentHex}` : undefined,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className="w-6 h-6 rounded-full shrink-0"
                            style={{ backgroundColor: th.accentHex }}
                          />
                          <span
                            className="w-3 h-3 rounded-full shrink-0 opacity-75"
                            style={{ backgroundColor: th.secondaryHex }}
                          />
                        </div>
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {resolvedLang === 'id' ? th.nameId : th.nameEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. CUSTOM WALLPAPER */}
          {tab === 'wallpaper' && (
            <div className="space-y-6">
              {(
                [
                  { key: 'homeWallpaper' as const, title: t.homeWallpaper, ref: homeImgRef },
                  { key: 'playerWallpaper' as const, title: t.playerWallpaper, ref: playerImgRef },
                ] as const
              ).map((slot) => {
                const cfg = customTheme[slot.key];
                return (
                  <div
                    key={slot.key}
                    className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-sm font-semibold">{slot.title}</h3>
                      <div className="flex items-center gap-2">
                        <input
                          ref={slot.ref}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handlePickWallpaper(slot.key, f);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => slot.ref.current?.click()}
                          style={{ backgroundColor: activeTheme.accentHex }}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg text-zinc-950"
                        >
                          {t.pickImage}
                        </button>
                        {cfg.imageDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              onChangeCustomTheme({
                                ...customTheme,
                                [slot.key]: { ...cfg, imageDataUrl: undefined },
                              })
                            }
                            aria-label={t.clearImage}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {cfg.imageDataUrl && (
                      <div className="h-28 rounded-xl overflow-hidden border border-black/10 dark:border-white/10">
                        <img
                          src={cfg.imageDataUrl}
                          alt={slot.title}
                          className="w-full h-full object-cover"
                          style={{
                            opacity: cfg.opacity,
                            filter: `blur(${cfg.blur}px) brightness(${cfg.brightness}%)`,
                          }}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <label className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span>{t.opacity}</span>
                          <span className="font-mono tabular-nums">
                            {Math.round(cfg.opacity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.05}
                          max={1}
                          step={0.05}
                          value={cfg.opacity}
                          onChange={(e) =>
                            onChangeCustomTheme({
                              ...customTheme,
                              [slot.key]: { ...cfg, opacity: Number(e.target.value) },
                            })
                          }
                          className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                        />
                      </label>

                      <label className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span>{t.blur}</span>
                          <span className="font-mono tabular-nums">{cfg.blur} px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={24}
                          step={1}
                          value={cfg.blur}
                          onChange={(e) =>
                            onChangeCustomTheme({
                              ...customTheme,
                              [slot.key]: { ...cfg, blur: Number(e.target.value) },
                            })
                          }
                          className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                        />
                      </label>

                      <label className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span>{t.brightness}</span>
                          <span className="font-mono tabular-nums">{cfg.brightness}%</span>
                        </div>
                        <input
                          type="range"
                          min={40}
                          max={130}
                          step={5}
                          value={cfg.brightness}
                          onChange={(e) =>
                            onChangeCustomTheme({
                              ...customTheme,
                              [slot.key]: { ...cfg, brightness: Number(e.target.value) },
                            })
                          }
                          className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 3. AUDIO & EQUALIZER */}
          {tab === 'audio' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-sm font-semibold">{t.eqManual}</h3>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAudioSettings({
                      ...audioSettings,
                      eqPresetId: 'flat',
                      eqBands: audioSettings.eqBands.map((b) => ({ ...b, gain: 0 })),
                      bassBoostDb: 0,
                      volumeBoost: 1,
                      balance: 0,
                    })
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-[#262932]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* EQ Presets */}
              <div className="flex flex-wrap gap-2">
                {EQ_PRESETS.map((preset) => {
                  const active = audioSettings.eqPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onChangeAudioSettings({
                          ...audioSettings,
                          eqPresetId: preset.id,
                          eqBands: audioSettings.eqBands.map((b, i) => ({
                            ...b,
                            gain: preset.gains[i],
                          })),
                        })
                      }
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors ${
                        active
                          ? 'border-transparent text-zinc-950'
                          : 'border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#181B22]'
                      }`}
                      style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
                    >
                      {resolvedLang === 'id' ? preset.nameId : preset.nameEn}
                    </button>
                  );
                })}
              </div>

              {/* 5-Band Sliders */}
              <div className="grid grid-cols-5 gap-3 p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22]">
                {audioSettings.eqBands.map((band, idx) => {
                  const pct = ((band.gain + 12) / 24) * 100;
                  return (
                    <div key={band.label} className="flex flex-col items-center gap-2">
                      <span
                        className="text-xs font-mono tabular-nums font-semibold"
                        style={{ color: activeTheme.accentHex }}
                      >
                        {band.gain > 0 ? `+${band.gain}` : band.gain}dB
                      </span>
                      <div className="relative h-36 w-8 flex items-center justify-center">
                        <div className="w-1.5 h-full bg-zinc-300 dark:bg-zinc-700 rounded-full relative overflow-hidden">
                          <div
                            className="absolute bottom-0 left-0 right-0 rounded-full"
                            style={{ height: `${pct}%`, backgroundColor: activeTheme.accentHex }}
                          />
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={band.gain}
                          aria-label={band.label}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onChangeAudioSettings({
                              ...audioSettings,
                              eqPresetId: null,
                              eqBands: audioSettings.eqBands.map((b, i) =>
                                i === idx ? { ...b, gain: val } : b
                              ),
                            });
                          }}
                          style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                        {band.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Bass Boost, Volume Booster, Stereo Balance */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22]">
                <label className="space-y-2 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{t.bassBoost}</span>
                    <span className="font-mono tabular-nums">+{audioSettings.bassBoostDb} dB</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={audioSettings.bassBoostDb}
                    onChange={(e) =>
                      onChangeAudioSettings({
                        ...audioSettings,
                        bassBoostDb: Number(e.target.value),
                      })
                    }
                    className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                  />
                </label>

                <label className="space-y-2 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{t.volumeBooster}</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(audioSettings.volumeBoost * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2}
                    step={0.1}
                    value={audioSettings.volumeBoost}
                    onChange={(e) =>
                      onChangeAudioSettings({
                        ...audioSettings,
                        volumeBoost: Number(e.target.value),
                      })
                    }
                    className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                  />
                </label>

                <label className="space-y-2 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{t.stereoBalance}</span>
                    <span className="font-mono tabular-nums">
                      {audioSettings.balance === 0
                        ? 'C'
                        : audioSettings.balance < 0
                        ? `L ${Math.abs(Math.round(audioSettings.balance * 100))}%`
                        : `R ${Math.round(audioSettings.balance * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.1}
                    value={audioSettings.balance}
                    onChange={(e) =>
                      onChangeAudioSettings({
                        ...audioSettings,
                        balance: Number(e.target.value),
                      })
                    }
                    className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                  />
                </label>
              </div>

              {/* Audio Quality */}
              <div>
                <h3 className="font-display text-sm font-semibold mb-2.5">{t.audioQuality}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'high', label: t.qualityHigh },
                      { id: 'medium', label: t.qualityMedium },
                      { id: 'low', label: t.qualityLow },
                    ] as Array<{ id: AudioQuality; label: string }>
                  ).map((q) => {
                    const active = audioSettings.quality === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => onChangeAudioSettings({ ...audioSettings, quality: q.id })}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'border-transparent text-zinc-950'
                            : 'border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#181B22]'
                        }`}
                        style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-200 dark:border-[#262932] flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Ingin menguji equalizer tanpa file MP3?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onLoadTestSynth();
                    onClose();
                  }}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-zinc-300 dark:border-[#2C303C] hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
                >
                  Muat Audio Uji Coba
                </button>
              </div>
            </div>
          )}

          {/* 4. PLAYBACK & SLEEP TIMER */}
          {tab === 'playback' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold">{t.crossfade}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      Memudar perlahan saat berpindah ke lagu berikutnya
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={playbackSettings.crossfadeEnabled}
                    onClick={() =>
                      onChangePlaybackSettings({
                        ...playbackSettings,
                        crossfadeEnabled: !playbackSettings.crossfadeEnabled,
                      })
                    }
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      playbackSettings.crossfadeEnabled
                        ? 'text-zinc-950'
                        : 'bg-zinc-300 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                    }`}
                    style={
                      playbackSettings.crossfadeEnabled
                        ? { backgroundColor: activeTheme.accentHex }
                        : undefined
                    }
                  >
                    {playbackSettings.crossfadeEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                {playbackSettings.crossfadeEnabled && (
                  <label className="block space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span>{t.crossfadeDuration}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {playbackSettings.crossfadeSeconds} detik
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={12}
                      step={1}
                      value={playbackSettings.crossfadeSeconds}
                      onChange={(e) =>
                        onChangePlaybackSettings({
                          ...playbackSettings,
                          crossfadeSeconds: Number(e.target.value),
                        })
                      }
                      className="nada-range w-full bg-zinc-300 dark:bg-zinc-700 rounded-full"
                    />
                  </label>
                )}
              </div>

              <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">{t.gapless}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Transisi langsung tanpa jeda antar lagu album
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={playbackSettings.gaplessEnabled}
                  onClick={() =>
                    onChangePlaybackSettings({
                      ...playbackSettings,
                      gaplessEnabled: !playbackSettings.gaplessEnabled,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                    playbackSettings.gaplessEnabled
                      ? 'text-zinc-950'
                      : 'bg-zinc-300 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                  }`}
                  style={
                    playbackSettings.gaplessEnabled
                      ? { backgroundColor: activeTheme.accentHex }
                      : undefined
                  }
                >
                  {playbackSettings.gaplessEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Sleep Timer */}
              <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{t.sleepTimer}</span>
                  {sleepRemainingMin !== null && (
                    <span
                      className="text-xs font-mono tabular-nums font-semibold"
                      style={{ color: activeTheme.accentHex }}
                    >
                      Sisa {sleepRemainingMin} menit
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {[null, 15, 30, 45, 60].map((mins) => {
                    const active = playbackSettings.sleepTimerMinutes === mins;
                    return (
                      <button
                        key={String(mins)}
                        type="button"
                        onClick={() => onStartSleepTimer(mins)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                          active
                            ? 'border-transparent text-zinc-950'
                            : 'border-zinc-200 dark:border-[#262932] bg-white dark:bg-[#13151B]'
                        }`}
                        style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
                      >
                        {mins === null ? t.sleepOff : `${mins} mnt`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 5. LANGUAGE, PWA INSTALL & LEGAL API KEYS */}
          {tab === 'language' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-sm font-semibold mb-2.5">{t.languageLabel}</h3>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'auto', label: t.langAuto },
                      { id: 'id', label: 'Bahasa Indonesia' },
                      { id: 'en', label: 'English' },
                    ] as const
                  ).map((item) => {
                    const active = langMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeLangMode(item.id)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                          active
                            ? 'border-transparent text-zinc-950'
                            : 'border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#181B22]'
                        }`}
                        style={active ? { backgroundColor: activeTheme.accentHex } : undefined}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PWA Install Section */}
              {!isInstalled && (isInstallable || isIOS) && (
                <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold">Pasang NADA di Perangkat</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      Jalankan sebagai aplikasi standalone offline di Android & Desktop
                    </div>
                  </div>
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={() => void install()}
                      style={{ backgroundColor: activeTheme.accentHex }}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl text-zinc-950 shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      <span>{t.installApp}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowIosGuide((p) => !p)}
                      className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-zinc-300 dark:border-[#2C303C]"
                    >
                      Panduan iOS
                    </button>
                  )}
                </div>
              )}

              {showIosGuide && (
                <div className="p-3.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs space-y-1">
                  <p>1. Ketuk tombol Share di browser Safari.</p>
                  <p>2. Pilih &quot;Add to Home Screen&quot; untuk memasang NADA.</p>
                </div>
              )}

              {/* Legal API Configuration */}
              <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-4">
                <div>
                  <h3 className="font-display text-sm font-semibold">{t.apiConfigTitle}</h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    {t.jamendoKeyHint}
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-zinc-200 dark:border-[#262932]">
                    <span className="font-medium">LRCLIB (Lirik Tersinkronisasi LRC)</span>
                    <span className="text-emerald-500 font-semibold">Aktif · Gratis Tanpa Key</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-zinc-200 dark:border-[#262932]">
                    <span className="font-medium">Audius & iTunes Search API</span>
                    <span className="text-emerald-500 font-semibold">Aktif · Gratis Tanpa Key</span>
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium">{t.jamendoKeyLabel}</span>
                  <input
                    type="password"
                    value={jamendoClientId}
                    onChange={(e) => onChangeJamendoKey(e.target.value)}
                    placeholder="Masukkan Client ID Jamendo (opsional)..."
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white dark:bg-[#0D0E11] border border-zinc-300 dark:border-[#2C303C] focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {/* 6. GITHUB EXPORT & TUTORIAL */}
          {tab === 'github' && (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-bold">
                    Unduh Source Code NADA (.ZIP)
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Berisi seluruh kode sumber bersih (src/, public/, server.ts, package.json, README.md, .gitignore) tanpa node_modules atau kunci rahasia.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={() => void handleDownloadGithubZip()}
                  style={{ backgroundColor: activeTheme.accentHex }}
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold text-zinc-950 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {downloadingZip ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {downloadingZip ? 'Menyiapkan ZIP...' : 'Download File GitHub (.zip)'}
                  </span>
                </button>
              </div>

              {zipError && <p className="text-xs text-red-500">{zipError}</p>}

              {/* Tutorial Upload ke GitHub (Cara Web & Cara Terminal) */}
              <div className="space-y-4">
                <h3 className="font-display text-sm font-bold">
                  Tutorial Upload ke GitHub
                </h3>

                <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-2.5 text-xs leading-relaxed">
                  <div className="font-display text-sm font-semibold">
                    Cara 1: Upload Langsung via Website GitHub (Tanpa Coding)
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-zinc-600 dark:text-zinc-300">
                    <li>Klik tombol <strong>Download File GitHub (.zip)</strong> di atas lalu ekstrak (unzip) file tersebut di folder perangkatmu.</li>
                    <li>Buka <strong>github.com</strong> → login → klik ikon <strong>+</strong> di pojok kanan atas → pilih <strong>New repository</strong>.</li>
                    <li>Beri nama repositori (misal: <code className="font-mono">nada-music-player</code>), pilih Public atau Private, lalu klik <strong>Create repository</strong>.</li>
                    <li>Di halaman repositori baru, klik link <strong>uploading an existing file</strong>.</li>
                    <li>Seret seluruh isi folder hasil ekstrak (termasuk folder <code className="font-mono">src</code>, <code className="font-mono">public</code>, dan file <code className="font-mono">package.json</code>) ke area upload.</li>
                    <li>Tulis pesan commit (misal: <code className="font-mono">Initial commit NADA</code>) lalu klik <strong>Commit changes</strong>.</li>
                  </ol>
                </div>

                <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-2.5 text-xs leading-relaxed">
                  <div className="font-display text-sm font-semibold">
                    Cara 2: Push via Terminal / Git CLI
                  </div>
                  <pre className="p-3 rounded-xl bg-zinc-900 text-zinc-100 font-mono text-[11px] overflow-x-auto">
{`# 1. Masuk ke folder hasil ekstrak ZIP
cd nada-music-player

# 2. Inisialisasi Git & commit
git init
git add .
git commit -m "Initial commit NADA Music Player"

# 3. Hubungkan ke repo GitHub kamu & push
git branch -M main
git remote add origin https://github.com/USERNAME/nada-music-player.git
git push -u origin main`}
                  </pre>
                </div>

                <div className="p-4 rounded-2xl border border-zinc-200 dark:border-[#262932] bg-zinc-50 dark:bg-[#171A22] space-y-2 text-xs leading-relaxed">
                  <div className="font-display text-sm font-semibold">
                    Cara Build Menjadi APK Android dari GitHub
                  </div>
                  <p className="text-zinc-600 dark:text-zinc-300">
                    Setelah kode berada di GitHub, kamu bisa mengonversi hasil build <code className="font-mono">npm run build</code> (<code className="font-mono">dist/</code>) menjadi aplikasi Android (.apk) menggunakan <strong>Capacitor</strong>:
                  </p>
                  <pre className="p-3 rounded-xl bg-zinc-900 text-zinc-100 font-mono text-[11px] overflow-x-auto">
{`npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init NADA com.nada.player --web-dir dist
npx cap add android
npx cap open android  # lalu Build > Build APK di Android Studio`}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
