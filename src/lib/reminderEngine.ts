import { AppLanguage, Note, NoteReminder } from '../types/note';
import { getTranslations } from './i18n';

export const WEEKDAY_LABELS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const WEEKDAY_LABELS_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Pzt -> Paz

export function parseTimeHHMM(timeStr: string): { hours: number; minutes: number } {
  const [h, m] = timeStr.split(':').map((n) => parseInt(n, 10));
  return {
    hours: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9,
    minutes: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
  };
}

export function formatDateYYYYMMDD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTimeHHMM(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function createDefaultReminder(): NoteReminder {
  const now = new Date();
  const target = new Date(now.getTime() + 60 * 60 * 1000);
  target.setSeconds(0, 0);
  return {
    id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    enabled: true,
    scheduleType: 'daily',
    date: formatDateYYYYMMDD(target),
    time: formatTimeHHMM(target),
    weekdays: [1, 2, 3, 4, 5],
    monthDay: target.getDate(),
    intervalMinutes: 30,
    persistUntilCanceled: true,
    nagIntervalMinutes: 5,
    soundEnabled: true,
    isRinging: false,
    ringCount: 0,
    lastTriggeredAt: null,
    snoozedUntil: null,
    canceledAt: null,
  };
}

/**
 * Returns the latest scheduled timestamp <= `nowMs` that the reminder should have fired on,
 * or null if no scheduled occurrence has arrived yet.
 */
export function getLatestScheduledOccurrence(reminder: NoteReminder, nowMs: number): number | null {
  const now = new Date(nowMs);
  const { hours, minutes } = parseTimeHHMM(reminder.time);

  if (reminder.scheduleType === 'once') {
    const [y, m, d] = reminder.date.split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d) return null;
    const occ = new Date(y, m - 1, d, hours, minutes, 0, 0).getTime();
    return occ <= nowMs ? occ : null;
  }

  if (reminder.scheduleType === 'daily') {
    const todayOcc = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours,
      minutes,
      0,
      0
    );
    if (todayOcc.getTime() <= nowMs) {
      return todayOcc.getTime();
    }
    const yesterday = new Date(todayOcc);
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.getTime();
  }

  if (reminder.scheduleType === 'weekly') {
    const days = reminder.weekdays.length > 0 ? reminder.weekdays : [now.getDay()];
    for (let offset = 0; offset <= 7; offset++) {
      const candidate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - offset,
        hours,
        minutes,
        0,
        0
      );
      if (days.includes(candidate.getDay()) && candidate.getTime() <= nowMs) {
        return candidate.getTime();
      }
    }
    return null;
  }

  if (reminder.scheduleType === 'monthly') {
    const targetDay = Math.max(1, Math.min(31, reminder.monthDay || 1));
    for (let mOffset = 0; mOffset <= 2; mOffset++) {
      const ref = new Date(now.getFullYear(), now.getMonth() - mOffset, 1);
      const maxDays = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
      const clampedDay = Math.min(targetDay, maxDays);
      const candidate = new Date(ref.getFullYear(), ref.getMonth(), clampedDay, hours, minutes, 0, 0);
      if (candidate.getTime() <= nowMs) {
        return candidate.getTime();
      }
    }
    return null;
  }

  if (reminder.scheduleType === 'interval') {
    const intervalMs = Math.max(1, reminder.intervalMinutes) * 60_000;
    const [y, m, d] = reminder.date.split('-').map((n) => parseInt(n, 10));
    const startBase =
      y && m && d
        ? new Date(y, m - 1, d, hours, minutes, 0, 0).getTime()
        : nowMs - intervalMs;
    if (nowMs < startBase) return null;
    const steps = Math.floor((nowMs - startBase) / intervalMs);
    return startBase + steps * intervalMs;
  }

  return null;
}

/**
 * Computes the next upcoming scheduled timestamp strictly > `nowMs` (or null for finished 'once').
 */
export function getNextTriggerDate(reminder: NoteReminder, nowMs: number = Date.now()): Date | null {
  if (!reminder.enabled) return null;

  if (reminder.snoozedUntil && reminder.snoozedUntil > nowMs) {
    return new Date(reminder.snoozedUntil);
  }

  if (reminder.isRinging && reminder.persistUntilCanceled && reminder.lastTriggeredAt) {
    const nextNag = reminder.lastTriggeredAt + Math.max(1, reminder.nagIntervalMinutes) * 60_000;
    return new Date(Math.max(nowMs, nextNag));
  }

  const now = new Date(nowMs);
  const { hours, minutes } = parseTimeHHMM(reminder.time);

  if (reminder.scheduleType === 'once') {
    const [y, m, d] = reminder.date.split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d) return null;
    const target = new Date(y, m - 1, d, hours, minutes, 0, 0);
    return target.getTime() > nowMs ? target : null;
  }

  if (reminder.scheduleType === 'daily') {
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    if (candidate.getTime() <= nowMs) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate;
  }

  if (reminder.scheduleType === 'weekly') {
    const days = reminder.weekdays.length > 0 ? reminder.weekdays : [now.getDay()];
    for (let offset = 0; offset <= 7; offset++) {
      const candidate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offset,
        hours,
        minutes,
        0,
        0
      );
      if (days.includes(candidate.getDay()) && candidate.getTime() > nowMs) {
        return candidate;
      }
    }
    return null;
  }

  if (reminder.scheduleType === 'monthly') {
    const targetDay = Math.max(1, Math.min(31, reminder.monthDay || 1));
    for (let mOffset = 0; mOffset <= 2; mOffset++) {
      const ref = new Date(now.getFullYear(), now.getMonth() + mOffset, 1);
      const maxDays = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
      const clampedDay = Math.min(targetDay, maxDays);
      const candidate = new Date(ref.getFullYear(), ref.getMonth(), clampedDay, hours, minutes, 0, 0);
      if (candidate.getTime() > nowMs) {
        return candidate;
      }
    }
    return null;
  }

  if (reminder.scheduleType === 'interval') {
    const intervalMs = Math.max(1, reminder.intervalMinutes) * 60_000;
    const [y, m, d] = reminder.date.split('-').map((n) => parseInt(n, 10));
    const startBase =
      y && m && d
        ? new Date(y, m - 1, d, hours, minutes, 0, 0).getTime()
        : nowMs;
    if (startBase > nowMs) {
      return new Date(startBase);
    }
    const steps = Math.floor((nowMs - startBase) / intervalMs) + 1;
    return new Date(startBase + steps * intervalMs);
  }

  return null;
}

/**
 * Determines whether a note's reminder needs to ring or re-nag right now.
 */
export function shouldReminderFireNow(reminder: NoteReminder, nowMs: number): boolean {
  if (!reminder.enabled) return false;

  // If snoozed, wait until snooze expires
  if (reminder.snoozedUntil !== null) {
    if (nowMs < reminder.snoozedUntil) {
      return false;
    }
    // Snooze expired -> fire immediately!
    return true;
  }

  // If currently ringing and persistUntilCanceled is active, re-alert every nagIntervalMinutes
  if (reminder.isRinging && reminder.persistUntilCanceled) {
    const nagMs = Math.max(1, reminder.nagIntervalMinutes) * 60_000;
    if (!reminder.lastTriggeredAt || nowMs - reminder.lastTriggeredAt >= nagMs) {
      return true;
    }
    return false;
  }

  const latestOcc = getLatestScheduledOccurrence(reminder, nowMs);
  if (latestOcc === null) return false;

  // Don't re-trigger an occurrence that was already canceled or already handled after that occurrence
  if (reminder.canceledAt && reminder.canceledAt >= latestOcc) {
    return false;
  }
  if (reminder.lastTriggeredAt && reminder.lastTriggeredAt >= latestOcc) {
    return false;
  }

  return true;
}

/**
 * Checks whether a reminder occurs on a given calendar YYYY-MM-DD date.
 */
export function doesReminderOccurOnDate(reminder: NoteReminder, dateStr: string): boolean {
  if (!reminder.enabled) return false;
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return false;
  const targetDate = new Date(y, m - 1, d);

  if (reminder.scheduleType === 'once') {
    return reminder.date === dateStr;
  }
  if (reminder.scheduleType === 'daily' || reminder.scheduleType === 'interval') {
    return dateStr >= reminder.date;
  }
  if (reminder.scheduleType === 'weekly') {
    return dateStr >= reminder.date && reminder.weekdays.includes(targetDate.getDay());
  }
  if (reminder.scheduleType === 'monthly') {
    const maxDays = new Date(y, m, 0).getDate();
    const clampedDay = Math.min(Math.max(1, reminder.monthDay), maxDays);
    return dateStr >= reminder.date && d === clampedDay;
  }
  return false;
}

export function formatReminderSummary(reminder: NoteReminder, lang?: AppLanguage): string {
  const t = getTranslations(lang);
  const timePart = reminder.time;
  let scheduleText = '';
  switch (reminder.scheduleType) {
    case 'once': {
      const [y, m, d] = reminder.date.split('-');
      scheduleText = `${d}.${m}.${y} · ${timePart}`;
      break;
    }
    case 'daily':
      scheduleText = t.summaryDaily(timePart);
      break;
    case 'weekly': {
      const ordered = WEEKDAY_LABELS_ORDER.filter((day) => reminder.weekdays.includes(day));
      const names = ordered.map((d) => t.weekdaysShortSunFirst[d]).join(', ');
      scheduleText = t.summaryWeekly(names, timePart);
      break;
    }
    case 'monthly':
      scheduleText = t.summaryMonthly(reminder.monthDay, timePart);
      break;
    case 'interval':
      scheduleText =
        reminder.intervalMinutes >= 60 && reminder.intervalMinutes % 60 === 0
          ? t.summaryIntervalHours(reminder.intervalMinutes / 60)
          : t.summaryIntervalMins(reminder.intervalMinutes);
      break;
  }

  return reminder.persistUntilCanceled
    ? `${scheduleText} · ${t.summaryUntilCanceled}`
    : scheduleText;
}

export function formatCountdown(target: Date | null, nowMs: number, lang?: AppLanguage): string {
  const t = getTranslations(lang);
  if (!target) return t.notScheduled;
  const diffMs = target.getTime() - nowMs;
  if (diffMs <= 0) return t.nowLabel;
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return t.countdownDaysHours(days, hours);
  if (hours > 0) return t.countdownHoursMins(hours, mins);
  if (mins > 0) return t.countdownMins(mins);
  const secs = Math.max(1, Math.floor(diffMs / 1000));
  return t.countdownSecs(secs);
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function sendBrowserNotification(note: Note) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const title = note.title.trim() || 'RenkNot Hatırlatıcısı';
  const body =
    note.type === 'checklist'
      ? `${note.items.filter((i) => !i.checked).length} tamamlanmamış madde`
      : note.content.trim().slice(0, 140) || 'Zamanlanmış hatırlatıcınız çalıyor.';

  try {
    new Notification(title, {
      body,
      tag: `renknot-${note.id}`,
      requireInteraction: Boolean(note.reminder?.persistUntilCanceled),
    });
  } catch {
    // Ignore if blocked in sandboxed iframe
  }
}
