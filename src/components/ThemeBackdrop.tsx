import { ThemeDefinition, WallpaperSlotConfig } from '../types/music';

interface ThemeBackdropProps {
  theme: ThemeDefinition;
  isDark: boolean;
  wallpaper?: WallpaperSlotConfig;
  coverFallbackUrl?: string;
}

export function ThemeBackdrop({
  theme,
  isDark,
  wallpaper,
  coverFallbackUrl,
}: ThemeBackdropProps) {
  const hasCustomImage = Boolean(wallpaper?.imageDataUrl);
  const bgUrl = wallpaper?.imageDataUrl || coverFallbackUrl;
  const opacity = wallpaper?.imageDataUrl ? wallpaper.opacity : coverFallbackUrl ? 0.28 : 0;
  const blur = wallpaper?.imageDataUrl ? wallpaper.blur : coverFallbackUrl ? 28 : 0;
  const brightness = wallpaper?.imageDataUrl ? wallpaper.brightness : 75;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0" aria-hidden="true">
      {/* Custom / Cover Wallpaper Layer */}
      {bgUrl && (
        <img
          src={bgUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-opacity duration-300"
          style={{
            opacity,
            filter: `blur(${blur}px) brightness(${brightness}%)`,
            transform: blur > 0 ? 'scale(1.08)' : undefined,
          }}
        />
      )}

      {/* Theme Gradient Wash */}
      {!hasCustomImage && (
        <div
          className="absolute inset-0"
          style={{
            background: isDark ? theme.darkBgGradient : theme.lightBgGradient,
          }}
        />
      )}

      {/* Subtle SVG Atmospheric Pattern */}
      {!hasCustomImage && theme.patternType === 'stars' && (
        <svg className="absolute inset-0 w-full h-full opacity-25" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="nada-stars" width="120" height="120" patternUnits="userSpaceOnUse">
              <circle cx="20" cy="24" r="1.2" fill={theme.accentHex} />
              <circle cx="88" cy="40" r="0.9" fill={theme.secondaryHex} />
              <circle cx="54" cy="92" r="1.4" fill="currentColor" opacity="0.5" />
              <circle cx="105" cy="100" r="1" fill={theme.accentHex} opacity="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#nada-stars)" />
        </svg>
      )}

      {!hasCustomImage && theme.patternType === 'grid' && (
        <svg className="absolute inset-0 w-full h-full opacity-[0.07]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="nada-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke={theme.accentHex} strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#nada-grid)" />
        </svg>
      )}

      {!hasCustomImage && theme.patternType === 'rain' && (
        <svg className="absolute inset-0 w-full h-full opacity-[0.12]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="nada-rain" width="48" height="64" patternUnits="userSpaceOnUse">
              <line x1="12" y1="6" x2="8" y2="26" stroke={theme.accentHex} strokeWidth="1" />
              <line x1="36" y1="28" x2="32" y2="48" stroke={theme.secondaryHex} strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#nada-rain)" />
        </svg>
      )}
    </div>
  );
}
