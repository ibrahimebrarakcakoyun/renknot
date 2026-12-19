import {
  AppSettings,
  Note,
  NoteReminder,
  QuickReminderPreset,
  QuickSaveMode,
} from '../types/note';
import {
  formatDateYYYYMMDD,
  formatTimeHHMM,
  getNextTriggerDate,
  parseTimeHHMM,
} from './reminderEngine';

export interface QuickReminderOption {
  id: QuickReminderPreset;
  label: string;
  shortLabel: string;
  getTimeHint: (settings: AppSettings, now?: Date) => string;
}

export const QUICK_REMINDER_OPTIONS: QuickReminderOption[] = [
  {
    id: 'none',
    label: 'Hatırlatıcı Yok',
    shortLabel: 'Yok',
    getTimeHint: () => 'Sadece kaydet',
  },
  {
    id: 'plus1h',
    label: '+1 Saat',
    shortLabel: '+1 sa',
    getTimeHint: (_s, now = new Date()) =>
      formatTimeHHMM(computeQuickPresetTargetDate('plus1h', _s, now) || now),
  },
  {
    id: 'plus3h',
    label: '+3 Saat',
    shortLabel: '+3 sa',
    getTimeHint: (_s, now = new Date()) =>
      formatTimeHHMM(computeQuickPresetTargetDate('plus3h', _s, now) || now),
  },
  {
    id: 'plus6h',
    label: '+6 Saat',
    shortLabel: '+6 sa',
    getTimeHint: (_s, now = new Date()) =>
      formatTimeHHMM(computeQuickPresetTargetDate('plus6h', _s, now) || now),
  },
  {
    id: 'morning',
    label: 'Sabah',
    shortLabel: 'Sabah',
    getTimeHint: (s) => s.morningTime || '09:00',
  },
  {
    id: 'evening',
    label: 'Akşam',
    shortLabel: 'Akşam',
    getTimeHint: (s) => s.eveningTime || '20:00',
  },
  {
    id: 'tomorrowSame',
    label: 'Yarın Aynı Saat',
    shortLabel: 'Yarın',
    getTimeHint: (_s, now = new Date()) => formatTimeHHMM(now),
  },
];

export function computeQuickPresetTargetDate(
  preset: QuickReminderPreset,
  settings: AppSettings,
  baseDate: Date = new Date()
): Date | null {
  if (preset === 'none') return null;

  const target = new Date(baseDate.getTime());

  if (preset === 'plus1h') {
    target.setTime(baseDate.getTime() + 60 * 60_000);
    target.setSeconds(0, 0);
    return target;
  }

  if (preset === 'plus3h') {
    target.setTime(baseDate.getTime() + 3 * 60 * 60_000);
    target.setSeconds(0, 0);
    return target;
  }

  if (preset === 'plus6h') {
    target.setTime(baseDate.getTime() + 6 * 60 * 60_000);
    target.setSeconds(0, 0);
    return target;
  }

  if (preset === 'morning') {
    const { hours, minutes } = parseTimeHHMM(settings.morningTime || '09:00');
    target.setHours(hours, minutes, 0, 0);
    if (target.getTime() <= baseDate.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    return target;
  }

  if (preset === 'evening') {
    const { hours, minutes } = parseTimeHHMM(settings.eveningTime || '20:00');
    target.setHours(hours, minutes, 0, 0);
    if (target.getTime() <= baseDate.getTime()) {
      target.setDate(target.getDate() + 1);
    }
    return target;
  }

  if (preset === 'tomorrowSame') {
    target.setDate(target.getDate() + 1);
    target.setSeconds(0, 0);
    return target;
  }

  return null;
}

export function createQuickReminderFromPreset(
  preset: QuickReminderPreset,
  settings: AppSettings,
  baseDate: Date = new Date()
): NoteReminder | null {
  const target = computeQuickPresetTargetDate(preset, settings, baseDate);
  if (!target) return null;

  return {
    id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    enabled: true,
    scheduleType: 'once',
    date: formatDateYYYYMMDD(target),
    time: formatTimeHHMM(target),
    weekdays: [target.getDay()],
    monthDay: target.getDate(),
    intervalMinutes: 60,
    persistUntilCanceled: settings.quickPersistAlarm,
    nagIntervalMinutes: 5,
    soundEnabled: true,
    isRinging: false,
    ringCount: 0,
    lastTriggeredAt: null,
    snoozedUntil: null,
    canceledAt: null,
  };
}

export function formatQuickSaveModeLabel(mode: QuickSaveMode): string {
  switch (mode) {
    case 'text':
      return 'Yazılı Not (Metne Çevir)';
    case 'both':
      return 'Ses + Yazılı Not';
    case 'voice':
    default:
      return 'Ses Notu';
  }
}

export function formatQuickPresetSummary(
  preset: QuickReminderPreset,
  settings: AppSettings,
  baseDate: Date = new Date()
): string | null {
  const target = computeQuickPresetTargetDate(preset, settings, baseDate);
  if (!target) return null;
  const option = QUICK_REMINDER_OPTIONS.find((o) => o.id === preset);
  const timeStr = formatTimeHHMM(target);
  const dateStr = target.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
  });
  return `${option?.label ?? ''} (${dateStr} ${timeStr})`.trim();
}

export interface NativeLaunchPayload {
  quickVoice?: boolean;
  preset?: QuickReminderPreset;
  openNoteId?: string;
}

export function consumeNativeLaunchPayload(): NativeLaunchPayload | null {
  if (typeof window === 'undefined') return null;

  const validPresets: QuickReminderPreset[] = [
    'none',
    'plus1h',
    'plus3h',
    'plus6h',
    'morning',
    'evening',
    'tomorrowSame',
  ];

  // 1. Check Android native JavaScript interface
  const win = window as unknown as {
    RenkNotAndroidLaunch?: { consumePendingLaunch?: () => string };
    __renknotPendingLaunch?: string;
  };

  let rawJson: string | null = null;
  if (win.RenkNotAndroidLaunch?.consumePendingLaunch) {
    try {
      rawJson = win.RenkNotAndroidLaunch.consumePendingLaunch();
    } catch {
      rawJson = null;
    }
  } else if (win.__renknotPendingLaunch) {
    rawJson = win.__renknotPendingLaunch;
    delete win.__renknotPendingLaunch;
  }

  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        quickVoice?: boolean;
        preset?: string;
        openNoteId?: string;
      };
      const preset = validPresets.includes(parsed.preset as QuickReminderPreset)
        ? (parsed.preset as QuickReminderPreset)
        : undefined;
      if (parsed.quickVoice || parsed.openNoteId || preset) {
        return {
          quickVoice: Boolean(parsed.quickVoice),
          preset,
          openNoteId: parsed.openNoteId || undefined,
        };
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // 2. Fallback: URL query parameters (Web/PWA shortcuts or Electron)
  try {
    const params = new URLSearchParams(window.location.search);
    const qv = params.get('quickVoice') === '1' || params.get('quickVoice') === 'true';
    const rawPreset = params.get('preset') as QuickReminderPreset | null;
    const preset =
      rawPreset && validPresets.includes(rawPreset) ? rawPreset : undefined;
    const openNoteId = params.get('noteId') || undefined;
    if (qv || preset || openNoteId) {
      return { quickVoice: qv, preset, openNoteId };
    }
  } catch {
    // ignore URL parse error
  }

  return null;
}

export function syncAndroidNativeAlarms(notes: Note[]): void {
  if (typeof window === 'undefined') return;
  const bridge = (
    window as unknown as {
      RenkNotAndroidAlarm?: { syncAlarms?: (payloadJson: string) => void };
    }
  ).RenkNotAndroidAlarm;

  if (!bridge?.syncAlarms) return;

  const nowMs = Date.now();
  const upcoming = notes
    .filter((n) => !n.trashed && n.reminder?.enabled)
    .map((note) => {
      const triggerDate = note.reminder ? getNextTriggerDate(note.reminder, nowMs) : null;
      if (!triggerDate) return null;
      const hasVoiceClip = (note.voiceClips?.length ?? 0) > 0;
      const snippet =
        note.title.trim() ||
        (hasVoiceClip
          ? 'Sesli hatırlatmanız var'
          : note.content.trim().slice(0, 80) || 'Zamanlanmış not hatırlatıcısı');
      return {
        noteId: note.id,
        title: hasVoiceClip ? 'Sesli Hatırlatmanız Var' : 'RenkNot Hatırlatıcısı',
        body: snippet,
        triggerAtMs: triggerDate.getTime(),
        soundEnabled: Boolean(note.reminder?.soundEnabled),
        hasVoiceClip,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.triggerAtMs - b.triggerAtMs)
    .slice(0, 25);

  try {
    bridge.syncAlarms(JSON.stringify(upcoming));
  } catch {
    // ignore Android bridge error
  }
}

export function requestAndroidNotificationPermissionIfNeeded(): void {
  if (typeof window === 'undefined') return;
  const bridge = (
    window as unknown as {
      RenkNotAndroidAlarm?: { requestNotificationPermission?: () => void };
    }
  ).RenkNotAndroidAlarm;
  try {
    bridge?.requestNotificationPermission?.();
  } catch {
    // ignore
  }
}

export interface PendingBackgroundVoiceClip {
  id: string;
  mimeType: string;
  durationSec: number;
  createdAt: number;
  dataUrl: string;
}

export function consumePendingBackgroundVoices(): PendingBackgroundVoiceClip[] {
  if (typeof window === 'undefined') return [];
  const bridge = (
    window as unknown as {
      RenkNotAndroidLaunch?: {
        consumePendingBackgroundVoices?: () => string;
      };
    }
  ).RenkNotAndroidLaunch;

  if (!bridge?.consumePendingBackgroundVoices) return [];
  try {
    const raw = bridge.consumePendingBackgroundVoices();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingBackgroundVoiceClip =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.dataUrl === 'string' &&
        item.dataUrl.startsWith('data:')
    );
  } catch {
    return [];
  }
}

export function startAndroidBgVoice(): void {
  if (typeof window === 'undefined') return;
  const bridge = (
    window as unknown as {
      RenkNotAndroidLaunch?: { startBackgroundVoiceRecording?: () => void };
    }
  ).RenkNotAndroidLaunch;
  try {
    bridge?.startBackgroundVoiceRecording?.();
  } catch {
    // ignore
  }
}

export function stopAndroidBgVoice(): void {
  if (typeof window === 'undefined') return;
  const bridge = (
    window as unknown as {
      RenkNotAndroidLaunch?: { stopBackgroundVoiceRecording?: () => void };
    }
  ).RenkNotAndroidLaunch;
  try {
    bridge?.stopBackgroundVoiceRecording?.();
  } catch {
    // ignore
  }
}

