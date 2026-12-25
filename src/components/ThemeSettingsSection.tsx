import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Palette, RotateCcw, Trash2, Upload } from 'lucide-react';
import { AppSettings, ThemePresetId, WallpaperPresetId } from '../types/note';
import { getFeatureStrings } from '../lib/featureStrings';
import {
  getWallpaperCssStyle,
  removeCustomWallpaper,
  resolveAccentColor,
  saveCustomWallpaper,
  THEME_PRESETS,
  WALLPAPER_PRESETS,
} from '../lib/themeEngine';

interface ThemeSettingsSectionProps {
  settings: AppSettings;
  customWallpaperUrl: string | null;
  onChange: (next: AppSettings) => void;
  onCustomWallpaperChange: (url: string | null) => void;
}

export const ThemeSettingsSection: React.FC<ThemeSettingsSectionProps> = ({
  settings,
  customWallpaperUrl,
  onChange,
  onCustomWallpaperChange,
}) => {
  const f = getFeatureStrings(settings.language);
  const isDark = settings.theme === 'dark';
  const fileRef = useRef<HTMLInputElement>(null);
  const [wpNotice, setWpNotice] = useState<string | null>(null);
  const [wpError, setWpError] = useState<string | null>(null);

  const presetLabel = (id: ThemePresetId): string => {
    switch (id) {
      case 'classic':
        return f.presetClassic;
      case 'ocean':
        return f.presetOcean;
      case 'forest':
        return f.presetForest;
      case 'sunset':
        return f.presetSunset;
      case 'lavender':
        return f.presetLavender;
      case 'midnight':
        return f.presetMidnight;
      case 'custom':
        return f.presetCustom;
    }
  };

  const wallpaperLabel = (id: WallpaperPresetId): string => {
    switch (id) {
      case 'none':
        return f.wpNone;
      case 'dots':
        return f.wpDots;
      case 'grid':
        return f.wpGrid;
      case 'aurora':
        return f.wpAurora;
      case 'warm-glow':
        return f.wpWarmGlow;
      case 'ocean-wave':
        return f.wpOceanWave;
      case 'forest-mist':
        return f.wpForestMist;
      case 'custom':
        return f.wpCustom;
    }
  };

  const activePreset = settings.themePreset ?? 'classic';
  const activeWp = settings.wallpaperPreset ?? 'none';
  const accentColor = resolveAccentColor(settings);
  const opacity = settings.wallpaperOpacity ?? 35;
  const blur = settings.wallpaperBlur ?? 0;

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWpError(null);
    setWpNotice(null);
    try {
      const nextUrl = await saveCustomWallpaper(file);
      if (customWallpaperUrl && customWallpaperUrl.startsWith('blob:')) {
        URL.revokeObjectURL(customWallpaperUrl);
      }
      onCustomWallpaperChange(nextUrl);
      onChange({
        ...settings,
        wallpaperPreset: 'custom',
        hasCustomWallpaper: true,
      });
      setWpNotice(f.wallpaperSaved);
    } catch (err) {
      if (err instanceof Error && err.message === 'WALLPAPER_TOO_LARGE') {
        setWpError(f.wallpaperTooLarge);
      } else {
        setWpError(err instanceof Error ? err.message : 'Error');
      }
    }
  };

  const handleRemoveWallpaper = async () => {
    await removeCustomWallpaper();
    if (customWallpaperUrl && customWallpaperUrl.startsWith('blob:')) {
      URL.revokeObjectURL(customWallpaperUrl);
    }
    onCustomWallpaperChange(null);
    onChange({
      ...settings,
      wallpaperPreset: activeWp === 'custom' ? 'none' : activeWp,
      hasCustomWallpaper: false,
    });
  };

  return (
    <div className="rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#090909] p-4 sm:p-5 space-y-5">
      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
          style={{ backgroundColor: accentColor }}
        >
          <Palette className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <h3 className="font-display font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100">
            {f.themeStudioTitle}
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {f.themeStudioDesc}
          </p>
        </div>
      </div>

      {/* Theme Presets */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
          {f.themePresetsLabel}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {THEME_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...settings,
                    themePreset: preset.id,
                    ...(preset.id !== 'custom' ? { customAccentColor: preset.accent } : {}),
                  })
                }
                className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${
                  isSelected
                    ? 'border-stone-900 dark:border-white bg-stone-100 dark:bg-white/10 shadow-sm'
                    : 'border-stone-200 dark:border-white/10 hover:bg-stone-50 dark:hover:bg-white/5'
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full shrink-0 border border-black/10"
                  style={{
                    background: `linear-gradient(135deg, ${preset.previewSwatches[0]}, ${preset.previewSwatches[1]})`,
                  }}
                />
                <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                  {presetLabel(preset.id)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Accent & Background Tint */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-black/40 cursor-pointer">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {f.accentColorLabel}
            </p>
            <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
              {accentColor.toUpperCase()}
            </p>
          </div>
          <input
            type="color"
            value={accentColor}
            onChange={(e) =>
              onChange({
                ...settings,
                themePreset: 'custom',
                customAccentColor: e.target.value,
              })
            }
            className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
          />
        </label>

        <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50/70 dark:bg-black/40">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {f.bgTintLabel}
            </p>
            <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400 truncate">
              {settings.customBgColor ? settings.customBgColor.toUpperCase() : f.bgTintReset}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="color"
              value={settings.customBgColor || (isDark ? '#000000' : '#FAF9F6')}
              onChange={(e) =>
                onChange({
                  ...settings,
                  customBgColor: e.target.value,
                })
              }
              className="w-9 h-9 rounded-lg border-0 bg-transparent cursor-pointer"
            />
            {settings.customBgColor && (
              <button
                type="button"
                onClick={() => onChange({ ...settings, customBgColor: '' })}
                title={f.bgTintReset}
                className="p-2 rounded-lg border border-stone-200 dark:border-white/15 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Wallpaper Gallery */}
      <div className="space-y-2.5 pt-2 border-t border-stone-200 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{f.wallpaperLabel}</span>
          </p>
          <div className="flex items-center gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleUploadWallpaper}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-white text-white dark:text-stone-950 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{f.uploadWallpaper}</span>
            </button>
            {(customWallpaperUrl || settings.hasCustomWallpaper) && (
              <button
                type="button"
                onClick={handleRemoveWallpaper}
                className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{f.removeWallpaper}</span>
              </button>
            )}
          </div>
        </div>

        {wpError && <p className="text-xs text-rose-600 dark:text-rose-400">{wpError}</p>}
        {wpNotice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{wpNotice}</p>}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WALLPAPER_PRESETS.filter((wp) => wp !== 'custom' || Boolean(customWallpaperUrl)).map(
            (wp) => {
              const isSelected = activeWp === wp;
              const previewStyle = getWallpaperCssStyle(wp, isDark, customWallpaperUrl);
              return (
                <button
                  key={wp}
                  type="button"
                  onClick={() => onChange({ ...settings, wallpaperPreset: wp })}
                  className={`rounded-xl overflow-hidden border transition-all text-left ${
                    isSelected
                      ? 'border-stone-900 dark:border-white ring-2 ring-stone-900/20 dark:ring-white/20'
                      : 'border-stone-200 dark:border-white/10 hover:border-stone-400 dark:hover:border-white/30'
                  }`}
                >
                  <div
                    className={`h-14 w-full ${isDark ? 'bg-[#09090b]' : 'bg-[#f5f5f4]'}`}
                    style={previewStyle}
                  />
                  <div className="px-2.5 py-1.5 bg-white dark:bg-[#111113] text-[11px] font-semibold text-stone-800 dark:text-stone-200 truncate">
                    {wallpaperLabel(wp)}
                  </div>
                </button>
              );
            }
          )}
        </div>

        {/* Opacity & Blur Sliders */}
        {activeWp !== 'none' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  {f.wallpaperOpacity}
                </span>
                <span className="font-mono tabular-nums text-stone-500 dark:text-stone-400">
                  {opacity}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={opacity}
                onChange={(e) =>
                  onChange({ ...settings, wallpaperOpacity: Number(e.target.value) })
                }
                className="w-full accent-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-stone-700 dark:text-stone-300">
                  {f.wallpaperBlur}
                </span>
                <span className="font-mono tabular-nums text-stone-500 dark:text-stone-400">
                  {blur}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                value={blur}
                onChange={(e) =>
                  onChange({ ...settings, wallpaperBlur: Number(e.target.value) })
                }
                className="w-full accent-amber-500"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
