export interface GoogleCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  start?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
}

export class CalendarAuthExpiredError extends Error {
  constructor() {
    super('Google Takvim oturum süresi doldu veya izin yenilenmesi gerekiyor.');
    this.name = 'CalendarAuthExpiredError';
  }
}

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

async function ensureOk(res: Response): Promise<Response> {
  if (res.status === 401 || res.status === 403) {
    throw new CalendarAuthExpiredError();
  }
  if (!res.ok) {
    let msg = `Google Takvim hatası (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error?.message) msg = json.error.message;
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }
  return res;
}

export async function listMonthCalendarEvents(
  accessToken: string,
  year: number,
  monthZeroBased: number
): Promise<GoogleCalendarEvent[]> {
  const start = new Date(year, monthZeroBased, 1, 0, 0, 0, 0);
  // Pad range slightly for calendar grid leading/trailing days
  start.setDate(start.getDate() - 7);
  const end = new Date(year, monthZeroBased + 1, 1, 23, 59, 59, 999);
  end.setDate(end.getDate() + 7);

  const params = new URLSearchParams({
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const res = await fetch(`${CALENDAR_API_BASE}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await ensureOk(res);
  const data = await res.json();
  return Array.isArray(data.items) ? data.items : [];
}

export interface CreateCalendarEventInput {
  summary: string;
  description?: string;
  location?: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM (if omitted or allDay true -> all-day event)
  durationMinutes?: number;
  allDay?: boolean;
}

export async function createCalendarEvent(
  accessToken: string,
  input: CreateCalendarEventInput
): Promise<GoogleCalendarEvent> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';

  let bodyPayload: Record<string, unknown>;
  if (input.allDay || !input.time) {
    const [y, m, d] = input.date.split('-').map((n) => parseInt(n, 10));
    const endDay = new Date(y, m - 1, d + 1);
    const endDateStr = `${endDay.getFullYear()}-${String(endDay.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(endDay.getDate()).padStart(2, '0')}`;

    bodyPayload = {
      summary: input.summary.trim() || 'RenkNot Etkinliği',
      description: input.description?.trim() || undefined,
      location: input.location?.trim() || undefined,
      start: { date: input.date },
      end: { date: endDateStr },
    };
  } else {
    const [y, m, d] = input.date.split('-').map((n) => parseInt(n, 10));
    const [hh, mm] = input.time.split(':').map((n) => parseInt(n, 10));
    const startDt = new Date(y, m - 1, d, hh || 9, mm || 0, 0, 0);
    const endDt = new Date(startDt.getTime() + (input.durationMinutes ?? 60) * 60_000);

    bodyPayload = {
      summary: input.summary.trim() || 'RenkNot Etkinliği',
      description: input.description?.trim() || undefined,
      location: input.location?.trim() || undefined,
      start: { dateTime: startDt.toISOString(), timeZone },
      end: { dateTime: endDt.toISOString(), timeZone },
    };
  }

  const res = await fetch(CALENDAR_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(bodyPayload),
  });

  await ensureOk(res);
  return res.json();
}

export async function deleteCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  await ensureOk(res);
}

export function getCalendarEventDateStr(ev: GoogleCalendarEvent): string | null {
  if (ev.start?.date) {
    return ev.start.date; // YYYY-MM-DD
  }
  if (ev.start?.dateTime) {
    const d = new Date(ev.start.dateTime);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return null;
}

export function formatCalendarEventTime(ev: GoogleCalendarEvent): string {
  if (ev.start?.date) return 'Tüm gün';
  if (ev.start?.dateTime) {
    const start = new Date(ev.start.dateTime);
    const startStr = start.toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    if (ev.end?.dateTime) {
      const end = new Date(ev.end.dateTime);
      const endStr = end.toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `${startStr} - ${endStr}`;
    }
    return startStr;
  }
  return '';
}
