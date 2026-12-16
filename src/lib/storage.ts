import { AppSettings, Note } from '../types/note';
import { formatDateYYYYMMDD } from './reminderEngine';

const SETTINGS_KEY = 'renknot_settings_v1';
const NOTES_KEY_PREFIX = 'renknot_notes_v1_';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  viewMode: 'grid',
  sortBy: 'updated',
  linedPaper: true,
  fontSize: 'base',
  moveCheckedToBottom: true,
  alarmTone: 'chime',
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

export function getNotesStorageKey(accountEmail?: string | null): string {
  const normalized = accountEmail ? accountEmail.trim().toLowerCase() : 'local';
  return `${NOTES_KEY_PREFIX}${normalized}`;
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
        'Notlarınızı iç renklerine göre ayırabilir, üst menüden "Renklere Göre Ayır" görünümünü açabilir ve karanlık temaya geçebilirsiniz.\n\nHer nota özel saat, gün ve "İptal Edene Kadar" tekrarlayan kalıcı hatırlatıcı ekleyebilirsiniz.',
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
        { id: 'item_3', text: 'Notları Google Drive’a yedekle', checked: false },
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
  const key = getNotesStorageKey(accountEmail);
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      const starters = createStarterNotes();
      localStorage.setItem(key, JSON.stringify(starters));
      return starters;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNotes(accountEmail: string | null | undefined, notes: Note[]) {
  const key = getNotesStorageKey(accountEmail);
  try {
    localStorage.setItem(key, JSON.stringify(notes));
  } catch {
    // ignore storage quota errors
  }
}
