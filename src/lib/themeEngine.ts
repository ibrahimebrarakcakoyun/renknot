import { CSSProperties } from 'react';
import { AppSettings, ThemePresetId, WallpaperPresetId } from '../types/note';
import {
  deleteAttachmentBlob,
  getAttachmentBlob,
  saveAttachmentBlob,
} from './attachmentStore';

export const CUSTOM_WALLPAPER_BLOB_ID = 'renknot_custom_wallpaper_v1';
export const MAX_WALLPAPER_BYTES = 10 * 1024 * 1024; // 10 MB

export interface ThemePresetDefinition {
  id: ThemePresetId;
  accent: string;
  lightTint: string;
  darkTint: string;
  previewSwatches: [string, string];
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'classic',
    accent: '#F59E0B',
    lightTint: '#FAF9F6',
    darkTint: '#000000',
    previewSwatches: ['#F59E0B', '#FDE68A'],
  },
  {
    id: 'ocean',
    accent: '#0EA5E9',
    lightTint: '#F2F8FC',
    darkTint: '#020810',
    previewSwatches: ['#0EA5E9', '#7DD3FC'],
  },
  {
    id: 'forest',
    accent: '#10B981',
    lightTint: '#F2FAF6',
    darkTint: '#020A07',
    previewSwatches: ['#10B981', '#6EE7B7'],
  },
  {
    id: 'sunset',
    accent: '#F97316',
    lightTint: '#FCF5F0',
    darkTint: '#0C0402',
    previewSwatches: ['#F97316', '#FDA4AF'],
  },
  {
    id: 'lavender',
    accent: '#8B5CF6',
    lightTint: '#F6F3FC',
    darkTint: '#07040F',
    previewSwatches: ['#8B5CF6', '#C4B5FD'],
  },
  {
    id: 'midnight',
    accent: '#3B82F6',
    lightTint: '#F3F6FB',
    darkTint: '#02050D',
    previewSwatches: ['#3B82F6', '#93C5FD'],
  },
  {
    id: 'custom',
    accent: '#EC4899',
    lightTint: '#FAF9F6',
    darkTint: '#000000',
    previewSwatches: ['#EC4899', '#8B5CF6'],
  },
];

export const WALLPAPER_PRESETS: WallpaperPresetId[] = [
  'none',
  'dots',
  'grid',
  'aurora',
  'warm-glow',
  'ocean-wave',
  'forest-mist',
  'custom',
];

export function resolveAccentColor(settings: AppSettings): string {
  const preset = settings.themePreset ?? 'classic';
  if (preset === 'custom') {
    return settings.customAccentColor || '#F59E0B';
  }
  return (
    THEME_PRESETS.find((p) => p.id === preset)?.accent ||
    settings.customAccentColor ||
    '#F59E0B'
  );
}

export function resolveBackgroundTint(settings: AppSettings): string {
  if (settings.customBgColor && settings.customBgColor.trim()) {
    return settings.customBgColor.trim();
  }
  const preset = THEME_PRESETS.find((p) => p.id === (settings.themePreset ?? 'classic'));
  if (!preset || preset.id === 'classic') {
    return settings.theme === 'dark' ? '#000000' : '#FAF9F6';
  }
  return settings.theme === 'dark' ? preset.darkTint : preset.lightTint;
}

export function getWallpaperCssStyle(
  preset: WallpaperPresetId | undefined,
  isDark: boolean,
  customUrl?: string | null
): CSSProperties {
  switch (preset) {
    case 'dots':
      return {
        backgroundImage: isDark
          ? 'radial-gradient(rgba(255,255,255,0.28) 1.2px, transparent 1.2px)'
          : 'radial-gradient(rgba(28,25,23,0.24) 1.2px, transparent 1.2px)',
        backgroundSize: '22px 22px',
      };
    case 'grid':
      return {
        backgroundImage: isDark
          ? 'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)'
          : 'linear-gradient(to right, rgba(28,25,23,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(28,25,23,0.12) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      };
    case 'aurora':
      return {
        backgroundImage: isDark
          ? 'radial-gradient(circle at 15% 20%, rgba(16,185,129,0.55), transparent 45%), radial-gradient(circle at 80% 25%, rgba(56,189,248,0.5), transparent 45%), radial-gradient(circle at 50% 85%, rgba(139,92,246,0.5), transparent 50%)'
          : 'radial-gradient(circle at 15% 20%, rgba(16,185,129,0.35), transparent 45%), radial-gradient(circle at 80% 25%, rgba(56,189,248,0.35), transparent 45%), radial-gradient(circle at 50% 85%, rgba(139,92,246,0.32), transparent 50%)',
      };
    case 'warm-glow':
      return {
        backgroundImage: isDark
          ? 'radial-gradient(circle at 20% 25%, rgba(245,158,11,0.5), transparent 48%), radial-gradient(circle at 85% 75%, rgba(244,63,94,0.42), transparent 48%)'
          : 'radial-gradient(circle at 20% 25%, rgba(251,191,36,0.42), transparent 50%), radial-gradient(circle at 85% 75%, rgba(251,113,133,0.32), transparent 50%)',
      };
    case 'ocean-wave':
      return {
        backgroundImage: isDark
          ? 'linear-gradient(135deg, rgba(14,165,233,0.42) 0%, rgba(30,58,138,0.48) 55%, rgba(13,148,136,0.38) 100%)'
          : 'linear-gradient(135deg, rgba(186,230,253,0.85) 0%, rgba(125,211,252,0.55) 50%, rgba(153,246,228,0.65) 100%)',
      };
    case 'forest-mist':
      return {
        backgroundImage: isDark
          ? 'linear-gradient(160deg, rgba(6,78,59,0.65) 0%, rgba(17,24,39,0.4) 55%, rgba(20,83,45,0.55) 100%)'
          : 'linear-gradient(160deg, rgba(209,250,229,0.9) 0%, rgba(236,253,245,0.55) 55%, rgba(167,243,208,0.65) 100%)',
      };
    case 'custom':
      if (customUrl) {
        return {
          backgroundImage: `url("${customUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        };
      }
      return {};
    default:
      return {};
  }
}

export function applyThemeVariables(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const accent = resolveAccentColor(settings);
  const bgTint = resolveBackgroundTint(settings);
  root.style.setProperty('--renknot-accent', accent);
  root.style.setProperty('--renknot-bg-tint', bgTint);
}

export async function saveCustomWallpaper(file: File): Promise<string> {
  if (file.size > MAX_WALLPAPER_BYTES) {
    throw new Error('WALLPAPER_TOO_LARGE');
  }
  await saveAttachmentBlob(CUSTOM_WALLPAPER_BLOB_ID, file);
  return URL.createObjectURL(file);
}

export async function loadCustomWallpaperUrl(): Promise<string | null> {
  const blob = await getAttachmentBlob(CUSTOM_WALLPAPER_BLOB_ID);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}

export async function removeCustomWallpaper(): Promise<void> {
  await deleteAttachmentBlob(CUSTOM_WALLPAPER_BLOB_ID);
}
