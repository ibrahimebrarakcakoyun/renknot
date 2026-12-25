import { AppSettings, Diagram, Note, Project } from '../types/note';
import { formatDateYYYYMMDD } from './reminderEngine';

const SETTINGS_KEY = 'renknot_settings_v1';
const NOTES_KEY_PREFIX = 'renknot_notes_v1_';

export const PRESET_CATEGORIES = [
  'Hızlı Ses',
  'Genel',
  'İş',
  'Alışveriş',
  'Fikir',
  'Sağlık',
  'Kişisel',
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  language: 'tr',
  viewMode: 'grid',
  sortBy: 'updated',
  linedPaper: true,
  fontSize: 'base',
  moveCheckedToBottom: true,
  alarmTone: 'chime',
  quickSaveMode: 'voice',
  quickDefaultColor: 'purple',
  quickDefaultCategory: 'Hızlı Ses',
  quickDecisionSeconds: 5,
  morningTime: '09:00',
  eveningTime: '20:00',
  quickPersistAlarm: true,
  autoGoogleSync: true,
  lastGoogleSyncAt: null,
  customCategories: [],
  githubRepo: (import.meta.env.VITE_GITHUB_REPO || '').trim(),
  autoCheckUpdates: true,
  autoTitleFromContent: true,
  desktopWidgetEnabled: false,
  desktopAutoStart: false,
  themePreset: 'classic',
  customAccentColor: '#F59E0B',
  customBgColor: '',
  wallpaperPreset: 'none',
  hasCustomWallpaper: false,
  wallpaperOpacity: 35,
  wallpaperBlur: 0,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function getNotesStorageKey(_accountEmail?: string | null): string {
  return `${NOTES_KEY_PREFIX}local`;
}

export function createStarterNotes(): Note[] {
  const now = Date.now();
  const today = formatDateYYYYMMDD(new Date(now));

  return [
    {
      id: 'starter_welcome',
      type: 'text',
      title: 'RenkNot’a Hoş Geldiniz',
      content:
        'Notlarınızı iç renklerine göre ayırabilir, üst menüden "Renk Grupları" görünümünü açabilir ve karanlık temaya geçebilirsiniz.\n\nGoogle hesabınızı bağlamadan da tüm notlarınızı, sesli kayıtlarınızı ve kalıcı hatırlatıcılarınızı cihazınızda güvenle tutabilirsiniz.',
      items: [],
      color: 'yellow',
      pinned: true,
      archived: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 3600_000,
      updatedAt: now - 1800_000,
      reminder: null,
    },
    {
      id: 'starter_checklist',
      type: 'checklist',
      title: 'Haftalık Alışveriş & İşler',
      content: '',
      items: [
        { id: 'item_1', text: 'Kahve çekirdeği ve süt al', checked: true },
        { id: 'item_2', text: 'Fatura ödemelerini kontrol et', checked: false },
        { id: 'item_3', text: 'İsteğe bağlı: Notları Google Drive veya JSON ile yedekle', checked: false },
      ],
      color: 'green',
      pinned: false,
      archived: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 7200_000,
      updatedAt: now - 900_000,
      reminder: null,
    },
    {
      id: 'starter_reminder_example',
      type: 'text',
      title: 'Su İçme ve Mola Hatırlatıcısı',
      content:
        'Bu örnek notta kalıcı hatırlatıcı düzenini görebilirsiniz. Saat, gün veya tekrar aralığını dilediğiniz gibi düzenleyip açabilirsiniz.',
      items: [],
      color: 'blue',
      pinned: false,
      archived: false,
      trashed: false,
      trashedAt: null,
      createdAt: now - 10800_000,
      updatedAt: now - 600_000,
      reminder: {
        id: 'rem_starter_1',
        enabled: false,
        scheduleType: 'weekly',
        date: today,
        time: '10:30',
        weekdays: [1, 2, 3, 4, 5],
        monthDay: 16,
        intervalMinutes: 60,
        persistUntilCanceled: true,
        nagIntervalMinutes: 5,
        soundEnabled: true,
        isRinging: false,
        ringCount: 0,
        lastTriggeredAt: null,
        snoozedUntil: null,
        canceledAt: null,
      },
    },
  ];
}

export function loadNotes(accountEmail?: string | null): Note[] {
  const localKey = getNotesStorageKey();
  try {
    const rawLocal = localStorage.getItem(localKey);
    const localNotes: Note[] | null = rawLocal !== null ? JSON.parse(rawLocal) : null;

    // Migrate any legacy email-scoped notes into the unified local notebook if present
    if (accountEmail) {
      const legacyKey = `${NOTES_KEY_PREFIX}${accountEmail.trim().toLowerCase()}`;
      const rawLegacy = localStorage.getItem(legacyKey);
      if (rawLegacy) {
        const legacyNotes = JSON.parse(rawLegacy);
        if (Array.isArray(legacyNotes) && legacyNotes.length > 0) {
          const merged = new Map<string, Note>();
          for (const n of Array.isArray(localNotes) ? localNotes : []) {
            merged.set(n.id, n);
          }
          for (const n of legacyNotes) {
            const prev = merged.get(n.id);
            if (!prev || n.updatedAt > prev.updatedAt) {
              merged.set(n.id, n);
            }
          }
          const result = Array.from(merged.values());
          localStorage.setItem(localKey, JSON.stringify(result));
          return result;
        }
      }
    }

    if (localNotes === null) {
      const starters = createStarterNotes();
      localStorage.setItem(localKey, JSON.stringify(starters));
      return starters;
    }
    return Array.isArray(localNotes) ? localNotes : [];
  } catch {
    return [];
  }
}

export function saveNotes(_accountEmail: string | null | undefined, notes: Note[]) {
  const key = getNotesStorageKey();
  try {
    localStorage.setItem(key, JSON.stringify(notes));
  } catch {
    // ignore storage quota errors
  }
}

const DELETED_NOTES_KEY = 'renknot_deleted_notes_v1';
const DELETED_RETENTION_MS = 60 * 24 * 60 * 60 * 1000; // 60 days

export function loadDeletedNoteIds(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DELETED_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== 'object') return {};
    const cutoff = Date.now() - DELETED_RETENTION_MS;
    const cleaned: Record<string, number> = {};
    for (const [id, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && ts > cutoff) {
        cleaned[id] = ts;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export function saveDeletedNoteIds(deletedIds: Record<string, number>) {
  try {
    const cutoff = Date.now() - DELETED_RETENTION_MS;
    const pruned: Record<string, number> = {};
    for (const [id, ts] of Object.entries(deletedIds)) {
      if (typeof ts === 'number' && ts > cutoff) {
        pruned[id] = ts;
      }
    }
    localStorage.setItem(DELETED_NOTES_KEY, JSON.stringify(pruned));
  } catch {
    // ignore storage quota errors
  }
}

const PROJECTS_KEY = 'renknot_projects_v1';
const DIAGRAMS_KEY = 'renknot_diagrams_v1';

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjects(projects: Project[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore storage quota errors
  }
}

export function loadDiagrams(): Diagram[] {
  try {
    const raw = localStorage.getItem(DIAGRAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDiagrams(diagrams: Diagram[]): void {
  try {
    localStorage.setItem(DIAGRAMS_KEY, JSON.stringify(diagrams));
  } catch {
    // ignore storage quota errors
  }
}
