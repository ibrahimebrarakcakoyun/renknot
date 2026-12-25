import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GripVertical,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { AppLanguage, Note, NoteColorId } from '../types/note';
import { getNoteColorTheme, NOTE_COLORS } from '../lib/colors';
import { getFeatureStrings } from '../lib/featureStrings';
import { getTranslations } from '../lib/i18n';
import { getUiStrings } from '../lib/uiStrings';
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
  language?: AppLanguage;
  onOpenNote: (note: Note) => void;
  onCreateNoteForDate: (dateStr: string) => void;
  onCreateQuickNoteOnDate?: (title: string, color: NoteColorId, dateStr: string) => void;
  onMoveNoteToDate?: (noteId: string, dateStr: string) => void;
  onRefreshPermissions: () => Promise<void>;
}

type PendingCalendarAction =
  | { type: 'create'; payload: CreateCalendarEventInput }
  | { type: 'delete'; event: GoogleCalendarEvent }
  | null;

export const CalendarView: React.FC<CalendarViewProps> = ({
  notes,
  accessToken,
  language,
  onOpenNote,
  onCreateNoteForDate,
  onCreateQuickNoteOnDate,
  onMoveNoteToDate,
  onRefreshPermissions,
}) => {
  const t = getTranslations(language);
  const u = getUiStrings(language);
  const f = getFeatureStrings(language);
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

  // Quick note drag & drop state
  const [quickDraftText, setQuickDraftText] = useState('');
  const [quickDraftColor, setQuickDraftColor] = useState<NoteColorId>('yellow');
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null);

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
        setCalendarError(u.calAuthNeeded);
      } else {
        setCalendarError(
          err instanceof Error ? err.message : u.calLoadFailed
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
      setCalendarError(u.calConnectFirst);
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
        setCalendarError(u.calAuthNeeded);
      } else {
        setCalendarError(
          err instanceof Error ? err.message : u.calActionFailed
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
          title: u.calConfirmAddTitle,
          description: `"${pendingAction.payload.summary}" · ${pendingAction.payload.date
            .split('-')
            .reverse()
            .join('.')} ${
            pendingAction.payload.allDay || !pendingAction.payload.time
              ? `(${u.calAllDay})`
              : pendingAction.payload.time
          }`,
          confirmLabel: u.calConfirmAddBtn,
          variant: 'primary' as const,
        }
      : {
          open: true,
          title: u.calConfirmDeleteTitle,
          description: `"${pendingAction.event.summary || u.calUntitledEvent}"`,
          confirmLabel: u.calConfirmDeleteBtn,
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
          <div className="rounded-xl px-4 py-3 border bg-stone-50 dark:bg-[#090909] border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>{t.localCalendarBanner}</span>
            <button
              type="button"
              onClick={onRefreshPermissions}
              className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 font-semibold whitespace-nowrap shrink-0"
            >
              {t.connectGoogleCalendar}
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
                {t.refreshCalendarAuth}
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Monthly Grid */}
          <div className="lg:col-span-7 xl:col-span-8 rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/10 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
                  {t.months[month]} {year}
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {t.calendarLegend}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={fetchGoogleEvents}
                  disabled={loadingEvents}
                  title={t.refreshCalendar}
                  className="p-2 rounded-lg border border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingEvents ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={goToday}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-white/15 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                >
                  {t.today}
                </button>
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label={t.prevMonth}
                  className="p-2 rounded-lg border border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label={t.nextMonth}
                  className="p-2 rounded-lg border border-stone-200 dark:border-white/15 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Draggable Note Composer */}
            {onCreateQuickNoteOnDate && (
              <div
                data-tour="calendar-quick-note"
                className="mb-4 p-3 rounded-xl bg-stone-50 dark:bg-black/60 border border-stone-200 dark:border-white/10 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-display font-bold text-stone-800 dark:text-stone-200">
                    {f.quickCalComposerTitle}
                  </span>
                  <div className="flex items-center gap-1">
                    {NOTE_COLORS.slice(0, 7).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setQuickDraftColor(c.id)}
                        aria-label={c.name}
                        className={`w-4 h-4 rounded-full border transition-transform ${
                          quickDraftColor === c.id
                            ? 'scale-125 border-stone-900 dark:border-white'
                            : 'border-black/10 opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c.swatch }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={quickDraftText}
                    onChange={(e) => setQuickDraftText(e.target.value)}
                    placeholder={f.quickCalPlaceholder}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white dark:bg-[#0d0d10] border border-stone-200 dark:border-white/15 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <div
                      draggable={Boolean(quickDraftText.trim())}
                      onDragStart={(e) => {
                        if (!quickDraftText.trim()) return;
                        e.dataTransfer.setData(
                          'application/x-renknot-quick',
                          JSON.stringify({
                            title: quickDraftText.trim(),
                            color: quickDraftColor,
                          })
                        );
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 select-none transition-opacity ${
                        quickDraftText.trim()
                          ? 'cursor-grab active:cursor-grabbing border-amber-400 bg-amber-100/80 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200'
                          : 'opacity-45 cursor-not-allowed border-stone-200 dark:border-white/10 text-stone-500'
                      }`}
                      title={f.quickCalDragHint}
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                      <span>{f.quickCalDragHint}</span>
                    </div>
                    <button
                      type="button"
                      disabled={!quickDraftText.trim()}
                      onClick={() => {
                        if (!quickDraftText.trim()) return;
                        onCreateQuickNoteOnDate(
                          quickDraftText.trim(),
                          quickDraftColor,
                          selectedDateStr
                        );
                        setStatusNotice(f.quickCalCreatedToast(selectedDateStr.split('-').reverse().join('.')));
                        setQuickDraftText('');
                      }}
                      className="px-3 py-2 rounded-lg bg-stone-900 dark:bg-amber-400 disabled:opacity-40 text-white dark:text-stone-950 text-xs font-semibold whitespace-nowrap"
                    >
                      {f.quickCalAddSelected}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-7 gap-1 mb-1">
              {t.weekdaysMonFirst.map((day) => (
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

                const isDragTarget = dragOverDateStr === cell.dateStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedDateStr(cell.dateStr);
                      setShowAddEventForm(false);
                    }}
                    onDragOver={(e) => {
                      if (
                        e.dataTransfer.types.includes('application/x-renknot-quick') ||
                        e.dataTransfer.types.includes('application/x-renknot-note')
                      ) {
                        e.preventDefault();
                        setDragOverDateStr(cell.dateStr);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverDateStr === cell.dateStr) {
                        setDragOverDateStr(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverDateStr(null);
                      const quickRaw = e.dataTransfer.getData('application/x-renknot-quick');
                      const noteId = e.dataTransfer.getData('application/x-renknot-note');
                      if (quickRaw && onCreateQuickNoteOnDate) {
                        try {
                          const parsed = JSON.parse(quickRaw) as {
                            title?: string;
                            color?: NoteColorId;
                          };
                          if (parsed.title?.trim()) {
                            onCreateQuickNoteOnDate(
                              parsed.title.trim(),
                              parsed.color || 'yellow',
                              cell.dateStr
                            );
                            setSelectedDateStr(cell.dateStr);
                            setQuickDraftText('');
                            setStatusNotice(
                              f.quickCalCreatedToast(cell.dateStr.split('-').reverse().join('.'))
                            );
                          }
                        } catch {
                          // ignore malformed drag data
                        }
                      } else if (noteId && onMoveNoteToDate) {
                        onMoveNoteToDate(noteId, cell.dateStr);
                        setSelectedDateStr(cell.dateStr);
                        setStatusNotice(
                          f.quickCalMovedToast(cell.dateStr.split('-').reverse().join('.'))
                        );
                      }
                    }}
                    className={`min-h-[76px] sm:min-h-[86px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isDragTarget
                        ? 'border-amber-500 border-dashed ring-2 ring-amber-400/50 bg-amber-100/80 dark:bg-amber-900/40 scale-[1.02]'
                        : isSelected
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
          <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/10 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-stone-500 dark:text-stone-400">{t.dateLabel}</p>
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
                    <span>{t.newEventLabel}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCreateNoteForDate(selectedDateStr)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-400 text-white dark:text-stone-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.newNoteForDay}</span>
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
                  {t.newEventLabel}
                </p>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder={t.noteTitlePlaceholder}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-200 dark:border-white/15 text-xs text-stone-900 dark:text-stone-100"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-stone-700 dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={eventAllDay}
                      onChange={(e) => setEventAllDay(e.target.checked)}
                    />
                    <span>{t.allLabel}</span>
                  </label>
                  {!eventAllDay && (
                    <input
                      type="time"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-200 dark:border-white/15 text-xs font-mono"
                    />
                  )}
                </div>
                <textarea
                  rows={2}
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  placeholder={t.noteBodyPlaceholder}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0d0d0f] border border-stone-200 dark:border-white/15 text-xs text-stone-900 dark:text-stone-100"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddEventForm(false)}
                    className="px-3 py-1.5 rounded-lg text-xs text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-white/10"
                  >
                    {t.discard}
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                  >
                    {t.addToGoogleCalendar}
                  </button>
                </div>
              </form>
            )}

            {/* Google Calendar Events Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-display font-semibold text-xs text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>{t.calendar} ({selectedDayEvents.length})</span>
                </h4>
              </div>

              {loadingEvents ? (
                <div className="h-14 rounded-xl bg-stone-100 dark:bg-white/10 animate-pulse" />
              ) : selectedDayEvents.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-2">
                  {t.noEventsForDay}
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
                          {ev.summary || u.calUntitledEvent}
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
                            title={u.calOpenInGoogle}
                            className="p-1.5 rounded-lg text-sky-700 dark:text-sky-300 hover:bg-sky-200/60 dark:hover:bg-sky-800/50"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingAction({ type: 'delete', event: ev })}
                          title={t.deleteLabel}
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
                RenkNot {t.notes} & {t.reminders} ({selectedDayNotes.length})
              </h4>

              {selectedDayNotes.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 py-2">
                  {t.noEventsForDay}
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
                        draggable={Boolean(onMoveNoteToDate)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-renknot-note', n.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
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
                                className={`font-display font-bold text-sm truncate flex items-center gap-1 ${color.textLight} ${color.textDark}`}
                              >
                                {onMoveNoteToDate && (
                                  <GripVertical className="w-3.5 h-3.5 opacity-45 shrink-0 cursor-grab" />
                                )}
                                <span className="truncate">{n.title.trim() || t.untitledNote}</span>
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
                                ? `${n.items.filter((i) => i.checked).length}/${n.items.length}`
                                : n.content.trim() || t.emptyNotePlaceholder}
                            </p>
                          </div>

                          <div className="pt-1 border-t border-black/5 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                            {onMoveNoteToDate && (
                              <input
                                type="date"
                                value={n.reminder?.date || selectedDateStr}
                                onChange={(e) => {
                                  const nextDate = e.target.value;
                                  if (nextDate) {
                                    onMoveNoteToDate(n.id, nextDate);
                                    setSelectedDateStr(nextDate);
                                    setStatusNotice(
                                      f.quickCalMovedToast(nextDate.split('-').reverse().join('.'))
                                    );
                                  }
                                }}
                                title={f.quickCalMoveToDate}
                                aria-label={f.quickCalMoveToDate}
                                className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[10px] font-mono border-0"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => handleRequestExportNoteToCalendar(n)}
                              className={`text-[11px] font-semibold flex items-center gap-1 hover:underline ml-auto ${color.textLight} ${color.textDark}`}
                            >
                              <CalendarPlus className="w-3 h-3" />
                              <span>{t.addToGoogleCalendar}</span>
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
        language={language}
        variant={confirmDialogConfig.variant}
        busy={mutatingCalendar}
        onConfirm={executeCalendarMutation}
        onCancel={() => !mutatingCalendar && setPendingAction(null)}
      />
    </>
  );
};
