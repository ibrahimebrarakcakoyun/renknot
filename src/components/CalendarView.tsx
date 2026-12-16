import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Note } from '../types/note';
import { getNoteColorTheme } from '../lib/colors';
import { doesReminderOccurOnDate, formatDateYYYYMMDD } from '../lib/reminderEngine';
import {
  CalendarAuthExpiredError,
  createCalendarEvent,
  CreateCalendarEventInput,
  deleteCalendarEvent,
  formatCalendarEventTime,
  getCalendarEventDateStr,
  GoogleCalendarEvent,
  listMonthCalendarEvents,
} from '../lib/googleCalendar';
import { ConfirmDialog } from './ConfirmDialog';

interface CalendarViewProps {
  notes: Note[];
  accessToken: string | null;
  onOpenNote: (note: Note) => void;
  onCreateNoteForDate: (dateStr: string) => void;
  onRefreshPermissions: () => Promise<void>;
}

const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const WEEKDAYS_MON_FIRST = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

type PendingCalendarAction =
  | { type: 'create'; payload: CreateCalendarEventInput }
  | { type: 'delete'; event: GoogleCalendarEvent }
  | null;

export const CalendarView: React.FC<CalendarViewProps> = ({
  notes,
  accessToken,
  onOpenNote,
  onCreateNoteForDate,
  onRefreshPermissions,
}) => {
  const todayStr = formatDateYYYYMMDD(new Date());
  const [cursorDate, setCursorDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  // Google Calendar state
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [needsCalendarAuth, setNeedsCalendarAuth] = useState(false);

  // New Google Calendar event form
  const [showAddEventForm, setShowAddEventForm] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventAllDay, setEventAllDay] = useState(false);
  const [eventTime, setEventTime] = useState('10:00');
  const [eventDescription, setEventDescription] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingCalendarAction>(null);
  const [mutatingCalendar, setMutatingCalendar] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  const fetchGoogleEvents = useCallback(async () => {
    if (!accessToken) {
      setGoogleEvents([]);
      setCalendarError(null);
      setNeedsCalendarAuth(false);
      return;
    }
    setLoadingEvents(true);
    setCalendarError(null);
    setNeedsCalendarAuth(false);
    try {
      const items = await listMonthCalendarEvents(accessToken, year, month);
      setGoogleEvents(items);
    } catch (err) {
      if (err instanceof CalendarAuthExpiredError) {
        setNeedsCalendarAuth(true);
        setCalendarError(
          'Google Takvim etkinliklerini görüntülemek için Google hesabınızdan takvim iznini yenileyin.'
        );
      } else {
        setCalendarError(
          err instanceof Error ? err.message : 'Google Takvim etkinlikleri yüklenemedi.'
        );
      }
    } finally {
      setLoadingEvents(false);
    }
  }, [accessToken, year, month]);

  useEffect(() => {
    fetchGoogleEvents();
  }, [fetchGoogleEvents]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < startOffset; i++) {
      const prevDate = new Date(year, month, 1 - (startOffset - i));
      cells.push({
        dateStr: formatDateYYYYMMDD(prevDate),
        dayNum: prevDate.getDate(),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const curr = new Date(year, month, d);
      cells.push({
        dateStr: formatDateYYYYMMDD(curr),
        dayNum: d,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - startOffset - daysInMonth + 1;
      const nextDate = new Date(year, month + 1, nextIdx);
      cells.push({
        dateStr: formatDateYYYYMMDD(nextDate),
        dayNum: nextDate.getDate(),
        inMonth: false,
      });
    }
    return cells;
  }, [year, month]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashed), [notes]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, GoogleCalendarEvent[]>();
    for (const ev of googleEvents) {
      const dStr = getCalendarEventDateStr(ev);
      if (!dStr) continue;
      const list = map.get(dStr) ?? [];
      list.push(ev);
      map.set(dStr, list);
    }
    return map;
  }, [googleEvents]);

  const getNotesForDate = (dateStr: string) => {
    return activeNotes.filter((n) => {
      const updatedDate = formatDateYYYYMMDD(new Date(n.updatedAt));
      const createdDate = formatDateYYYYMMDD(new Date(n.createdAt));
      const hasReminder = n.reminder?.enabled && doesReminderOccurOnDate(n.reminder, dateStr);
      return updatedDate === dateStr || createdDate === dateStr || hasReminder;
    });
  };

  const selectedDayNotes = useMemo(
    () => getNotesForDate(selectedDateStr),
    [selectedDateStr, activeNotes]
  );

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDateStr) ?? [],
    [selectedDateStr, eventsByDate]
  );

  const goPrevMonth = () => setCursorDate(new Date(year, month - 1, 1));
  const goNextMonth = () => setCursorDate(new Date(year, month + 1, 1));
  const goToday = () => {
    const now = new Date();
    setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateStr(formatDateYYYYMMDD(now));
  };

  const handleRequestAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    setPendingAction({
      type: 'create',
      payload: {
        summary: eventTitle.trim(),
        description: eventDescription.trim(),
        date: selectedDateStr,
        time: eventAllDay ? undefined : eventTime,
        allDay: eventAllDay,
      },
    });
  };

  const handleRequestExportNoteToCalendar = (note: Note) => {
    if (!accessToken) {
      setCalendarError('Notu Google Takvime aktarmak için önce Google hesabınızı bağlayın.');
      setNeedsCalendarAuth(true);
      return;
    }
    const desc =
      note.type === 'checklist'
        ? note.items.map((i) => `${i.checked ? '[x]' : '[ ]'} ${i.text}`).join('\n')
        : note.content;
    setPendingAction({
      type: 'create',
      payload: {
        summary: note.title.trim() || 'RenkNot Notu',
        description: desc,
        date: selectedDateStr,
        time: note.reminder?.enabled ? note.reminder.time : undefined,
        allDay: !note.reminder?.enabled,
      },
    });
  };

  const executeCalendarMutation = async () => {
    if (!pendingAction || !accessToken) return;
    setMutatingCalendar(true);
    setCalendarError(null);
    setStatusNotice(null);

    try {
      if (pendingAction.type === 'create') {
        const created = await createCalendarEvent(accessToken, pendingAction.payload);
        setGoogleEvents((prev) => [...prev, created]);
        setShowAddEventForm(false);
        setEventTitle('');
        setEventDescription('');
        setStatusNotice(`"${created.summary || 'Etkinlik'}" Google Takviminize eklendi.`);
      } else if (pendingAction.type === 'delete') {
        await deleteCalendarEvent(accessToken, pendingAction.event.id);
        setGoogleEvents((prev) => prev.filter((ev) => ev.id !== pendingAction.event.id));
        setStatusNotice(
          `"${pendingAction.event.summary || 'Etkinlik'}" Google Takvimden silindi.`
        );
      }
      setPendingAction(null);
    } catch (err) {
      if (err instanceof CalendarAuthExpiredError) {
        setPendingAction(null);
        setNeedsCalendarAuth(true);
        setCalendarError(
          'Google Takvim izni süresi doldu. Lütfen tekrar Google hesabınızı onaylayın.'
        );
      } else {
        setCalendarError(
          err instanceof Error ? err.message : 'Google Takvim işlemi tamamlanamadı.'
        );
        setPendingAction(null);
      }
    } finally {
      setMutatingCalendar(false);
    }
  };

  const confirmDialogConfig = pendingAction
    ? pendingAction.type === 'create'
      ? {
          open: true,
          title: 'Google Takvime Etkinlik Eklensin mi?',
          description: `"${pendingAction.payload.summary}" etkinliği ${pendingAction.payload.date
            .split('-')
            .reverse()
            .join('.')} ${
            pendingAction.payload.allDay || !pendingAction.payload.time
              ? '(Tüm gün)'
              : `saat ${pendingAction.payload.time}`
          } olarak birincil Google Takviminize eklenecektir.`,
          confirmLabel: 'Takvime Ekle',
          variant: 'primary' as const,
        }
      : {
          open: true,
          title: 'Google Takvim Etkinliği Silinsin mi?',
          description: `"${
            pendingAction.event.summary || 'Etkinlik'
          }" kalıcı olarak Google Takviminizden silinecektir.`,
          confirmLabel: 'Takvimden Sil',
          variant: 'danger' as const,
        }
    : {
        open: false,
        title: '',
        description: '',
        confirmLabel: '',
        variant: 'primary' as const,
      };

  return (
    <>
      <div className="space-y-4">
        {/* Google Calendar Sync Status / Optional Connect Strip */}
        {!accessToken && !calendarError && (
          <div className="rounded-xl px-4 py-3 border bg-stone-50 dark:bg-stone-900/60 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>
              Yerel Takvim Modu — Notlarınız ve hatırlatıcılarınız takvimde görünüyor. İsterseniz Google Takvim etkinliklerinizi de bağlayabilirsiniz.
            </span>
            <button
              type="button"
              onClick={onRefreshPermissions}
              className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 font-semibold whitespace-nowrap shrink-0"
            >
              Google Takvim’i Bağla
            </button>
          </div>
        )}

        {(calendarError || statusNotice) && (
          <div
            className={`rounded-xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3 text-xs ${
              calendarError
                ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-700/50 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            <span>{calendarError || statusNotice}</span>
            {needsCalendarAuth && (
              <button
                type="button"
                onClick={onRefreshPermissions}
                className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 font-semibold whitespace-nowrap shrink-0"
              >
                Google Takvim İznini Yenile
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Monthly Grid */}
          <div className="lg:col-span-7 xl:col-span-8 rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
                  {MONTH_NAMES_TR[month]} {year}
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Renkli noktalar: RenkNot notları · Mavi çizgi: Google Takvim etkinlikleri
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={fetchGoogleEvents}
                  disabled={loadingEvents}
                  title="Google Takvimi Yenile"
                  className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingEvents ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  Bugün
                </button>
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Önceki Ay"
                  className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Sonraki Ay"
                  className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS_MON_FIRST.map((day) => (
                <div
                  key={day}
                  className="py-1.5 text-center text-xs font-semibold text-stone-500 dark:text-stone-400"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const dayNotes = getNotesForDate(cell.dateStr);
                const dayEvents = eventsByDate.get(cell.dateStr) ?? [];
                const isSelected = cell.dateStr === selectedDateStr;
                const isToday = cell.dateStr === todayStr;
                const hasReminder = dayNotes.some(
                  (n) => n.reminder?.enabled && doesReminderOccurOnDate(n.reminder, cell.dateStr)
                );

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedDateStr(cell.dateStr);
                      setShowAddEventForm(false);
                    }}
                    className={`min-h-[76px] sm:min-h-[86px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-stone-900 dark:border-amber-400 bg-amber-50/70 dark:bg-amber-500/10'
                        : 'border-stone-100 dark:border-stone-800/80 hover:bg-stone-50 dark:hover:bg-stone-800/40'
                    } ${!cell.inMonth ? 'opacity-40' : ''}`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`font-mono tabular-nums text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                          isToday
                            ? 'bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950'
                            : 'text-stone-800 dark:text-stone-200'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {hasReminder && (
                        <Bell className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                    </div>

                    <div className="space-y-1 w-full">
                      {dayEvents.length > 0 && (
                        <div className="text-[10px] font-medium text-sky-700 dark:text-sky-300 truncate bg-sky-100/90 dark:bg-sky-950/60 px-1.5 py-0.5 rounded-sm">
                          {dayEvents[0].summary || 'Etkinlik'}
                          {dayEvents.length > 1 ? ` +${dayEvents.length - 1}` : ''}
                        </div>
                      )}

                      {dayNotes.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {dayNotes.slice(0, 4).map((n) => (
                            <span
                              key={n.id}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: getNoteColorTheme(n.color).swatch }}
                            />
                          ))}
                          {dayNotes.length > 4 && (
                            <span className="text-[10px] font-mono text-stone-500 dark:text-stone-400 leading-none">
                              +{dayNotes.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Side Panel */}
          <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-white dark:bg-[#171a21] border border-stone-200 dark:border-stone-800 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-stone-500 dark:text-stone-400">Seçili Gün</p>
                <h3 className="font-display font-bold text-base text-stone-900 dark:text-stone-100 font-mono tabular-nums">
                  {selectedDateStr.split('-').reverse().join('.')}
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {accessToken && (
                  <button
                    type="button"
                    onClick={() => setShowAddEventForm((v) => !v)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>Takvim Etkinliği</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCreateNoteForDate(selectedDateStr)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Not Ekle</span>
                </button>
              </div>
            </div>

            {/* Inline Create Google Calendar Event Form */}
            {showAddEventForm && (
              <form
                onSubmit={handleRequestAddEvent}
                className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 space-y-3"
              >
                <p className="font-display font-semibold text-xs text-sky-900 dark:text-sky-200">
                  Yeni Google Takvim Etkinliği
                </p>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Etkinlik başlığı..."
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-stone-700 dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={eventAllDay}
                      onChange={(e) => setEventAllDay(e.target.checked)}
                    />
                    <span>Tüm gün</span>
                  </label>
                  {!eventAllDay && (
                    <input
                      type="time"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-xs font-mono"
                    />
                  )}
                </div>
                <textarea
                  rows={2}
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  placeholder="Açıklama (isteğe bağlı)..."
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-xs text-stone-900 dark:text-stone-100"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddEventForm(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                  >
                    Google Takvime Ekle
                  </button>
                </div>
              </form>
            )}

            {/* Google Calendar Events Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-display font-semibold text-xs text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>Google Takvim Etkinlikleri ({selectedDayEvents.length})</span>
                </h4>
              </div>

              {loadingEvents ? (
                <div className="h-14 rounded-xl bg-stone-100 dark:bg-stone-800/60 animate-pulse" />
              ) : selectedDayEvents.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-2">
                  Bu gün için Google Takvim etkinliği yok.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-xl bg-sky-50/80 dark:bg-[#112233] border border-sky-200/80 dark:border-sky-500/30 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-display font-semibold text-sm text-stone-900 dark:text-sky-50 truncate">
                          {ev.summary || 'Başlıksız Etkinlik'}
                        </p>
                        <p className="text-xs text-sky-800/80 dark:text-sky-200/75 font-mono tabular-nums">
                          {formatCalendarEventTime(ev)}
                          {ev.location ? ` · ${ev.location}` : ''}
                        </p>
                        {ev.description && (
                          <p className="text-xs text-stone-600 dark:text-sky-100/70 line-clamp-2 pt-0.5">
                            {ev.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noreferrer"
                            title="Google Takvimde Aç"
                            className="p-1.5 rounded-lg text-sky-700 dark:text-sky-300 hover:bg-sky-200/60 dark:hover:bg-sky-800/50"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingAction({ type: 'delete', event: ev })}
                          title="Google Takvimden Sil"
                          className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* RenkNot Notes Section */}
            <div className="space-y-2.5 pt-3 border-t border-stone-200 dark:border-stone-800">
              <h4 className="font-display font-semibold text-xs text-stone-700 dark:text-stone-300">
                RenkNot Notları & Hatırlatıcıları ({selectedDayNotes.length})
              </h4>

              {selectedDayNotes.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-2">
                  Bu tarih için kayıtlı not veya hatırlatıcı yok.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayNotes.map((n) => {
                    const color = getNoteColorTheme(n.color);
                    const reminderToday =
                      n.reminder?.enabled && doesReminderOccurOnDate(n.reminder, selectedDateStr);
                    return (
                      <div
                        key={n.id}
                        className={`rounded-xl border overflow-hidden ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark}`}
                      >
                        <div className={`h-2 ${color.headerLight} ${color.headerDark}`} />
                        <div className="p-3 space-y-2">
                          <div
                            onClick={() => onOpenNote(n)}
                            className="cursor-pointer space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`font-display font-bold text-sm truncate ${color.textLight} ${color.textDark}`}
                              >
                                {n.title.trim() || 'Başlıksız Not'}
                              </span>
                              {reminderToday && (
                                <span
                                  className={`text-xs font-mono tabular-nums flex items-center gap-1 shrink-0 ${color.mutedLight} ${color.mutedDark}`}
                                >
                                  <Bell className="w-3 h-3" />
                                  {n.reminder?.time}
                                </span>
                              )}
                            </div>
                            <p className={`text-xs truncate ${color.mutedLight} ${color.mutedDark}`}>
                              {n.type === 'checklist'
                                ? `${n.items.filter((i) => i.checked).length}/${n.items.length} madde`
                                : n.content.trim() || 'Boş not'}
                            </p>
                          </div>

                          <div className="pt-1 border-t border-black/5 dark:border-white/10 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRequestExportNoteToCalendar(n)}
                              className={`text-[11px] font-semibold flex items-center gap-1 hover:underline ${color.textLight} ${color.textDark}`}
                            >
                              <CalendarPlus className="w-3 h-3" />
                              <span>Google Takvime Aktar</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDialogConfig.open}
        title={confirmDialogConfig.title}
        description={confirmDialogConfig.description}
        confirmLabel={confirmDialogConfig.confirmLabel}
        variant={confirmDialogConfig.variant}
        busy={mutatingCalendar}
        onConfirm={executeCalendarMutation}
        onCancel={() => !mutatingCalendar && setPendingAction(null)}
      />
    </>
  );
};
