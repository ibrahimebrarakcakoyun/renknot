import React from 'react';
import { Bell, BellOff, BellRing, Clock, PauseCircle, Volume2, XCircle } from 'lucide-react';
import { AppLanguage, Note } from '../types/note';
import { getNoteColorTheme } from '../lib/colors';
import {
  formatCountdown,
  formatReminderSummary,
  getNextTriggerDate,
} from '../lib/reminderEngine';
import { getLocaleForLanguage, getLocalizedColorName, getTranslations } from '../lib/i18n';

interface RemindersViewProps {
  notes: Note[];
  nowMs: number;
  language?: AppLanguage;
  onOpenNote: (note: Note) => void;
  onCancelAlarm: (noteId: string) => void;
  onSnoozeAlarm: (noteId: string, minutes: number) => void;
  onToggleReminderEnabled: (noteId: string) => void;
  onTestSound: () => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  notes,
  nowMs,
  language,
  onOpenNote,
  onCancelAlarm,
  onSnoozeAlarm,
  onToggleReminderEnabled,
  onTestSound,
}) => {
  const t = getTranslations(language);
  const locale = getLocaleForLanguage(language);
  const notesWithReminders = notes.filter((n) => !n.trashed && n.reminder !== null);

  const ringing = notesWithReminders.filter(
    (n) => n.reminder?.enabled && n.reminder?.isRinging
  );
  const activeUpcoming = notesWithReminders
    .filter((n) => n.reminder?.enabled && !n.reminder?.isRinging)
    .sort((a, b) => {
      const nextA = getNextTriggerDate(a.reminder!, nowMs)?.getTime() ?? Infinity;
      const nextB = getNextTriggerDate(b.reminder!, nowMs)?.getTime() ?? Infinity;
      return nextA - nextB;
    });
  const paused = notesWithReminders.filter((n) => !n.reminder?.enabled);

  return (
    <div className="space-y-6">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/10 p-5">
        <div>
          <h2 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">
            {t.reminderCenterTitle}
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-0.5">
            {t.reminderCenterDesc}
          </p>
        </div>

        <button
          type="button"
          onClick={onTestSound}
          className="min-h-[40px] px-4 py-2 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Volume2 className="w-4 h-4" />
          <span>{t.testAlarmSound}</span>
        </button>
      </div>

      {/* Ringing / Active Nagging Alarms */}
      {ringing.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display font-bold text-sm text-rose-600 dark:text-rose-400 flex items-center gap-2">
            <BellRing className="w-4 h-4" />
            <span>
              {t.ringingNowTitle} ({ringing.length})
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ringing.map((note) => {
              const color = getNoteColorTheme(note.color);
              return (
                <div
                  key={note.id}
                  className={`rounded-2xl border-2 overflow-hidden ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark} ring-2 ${color.ringClass}`}
                >
                  <div
                    className={`px-4 py-2 flex items-center justify-between ${color.headerLight} ${color.headerDark}`}
                  >
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <BellRing className="w-3.5 h-3.5" />
                      <span>
                        {t.activeAlarmLabel} · {t.alertNumber(note.reminder?.ringCount || 1)}
                      </span>
                    </span>
                    <span className="text-xs font-mono tabular-nums">{note.reminder?.time}</span>
                  </div>
                  <div className="p-4 space-y-3">
                    <div onClick={() => onOpenNote(note)} className="cursor-pointer">
                      <h4
                        className={`font-display font-bold text-base ${color.textLight} ${color.textDark}`}
                      >
                        {note.title.trim() || t.untitledNote}
                      </h4>
                      <p className={`text-xs mt-1 ${color.mutedLight} ${color.mutedDark}`}>
                        {formatReminderSummary(note.reminder!, language)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onCancelAlarm(note.id)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t.cancelStopAlarm}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSnoozeAlarm(note.id, 5)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/40 border border-black/10 dark:border-white/15 text-xs font-semibold"
                      >
                        {t.snooze5}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSnoozeAlarm(note.id, 15)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/80 dark:bg-black/40 border border-black/10 dark:border-white/15 text-xs font-semibold"
                      >
                        {t.snooze15}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Upcoming Active Reminders */}
      <section className="space-y-3">
        <h3 className="font-display font-bold text-sm text-stone-800 dark:text-stone-200 flex items-center gap-2">
          <Clock className="w-4 h-4" />
          <span>
            {t.scheduledRemindersTitle} ({activeUpcoming.length})
          </span>
        </h3>

        {activeUpcoming.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/10 p-8 text-center text-sm text-stone-500 dark:text-stone-400">
            {t.noActiveRemindersEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeUpcoming.map((note) => {
              const color = getNoteColorTheme(note.color);
              const nextDate = getNextTriggerDate(note.reminder!, nowMs);
              const countdown = formatCountdown(nextDate, nowMs, language);
              return (
                <div
                  key={note.id}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark}`}
                >
                  <div
                    onClick={() => onOpenNote(note)}
                    className={`cursor-pointer px-4 py-2 flex items-center justify-between ${color.headerLight} ${color.headerDark}`}
                  >
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5" />
                      <span>{getLocalizedColorName(note.color, language, true)}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold">
                      {countdown}
                    </span>
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div onClick={() => onOpenNote(note)} className="cursor-pointer space-y-1">
                      <h4
                        className={`font-display font-bold text-base truncate ${color.textLight} ${color.textDark}`}
                      >
                        {note.title.trim() || t.untitledNote}
                      </h4>
                      <p className={`text-xs ${color.mutedLight} ${color.mutedDark}`}>
                        {formatReminderSummary(note.reminder!, language)}
                      </p>
                      {note.reminder?.snoozedUntil && note.reminder.snoozedUntil > nowMs && (
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          {t.snoozedUntil} ·{' '}
                          {new Date(note.reminder.snoozedUntil).toLocaleTimeString(locale, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => onOpenNote(note)}
                        className={`text-xs font-semibold hover:underline ${color.textLight} ${color.textDark}`}
                      >
                        {t.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleReminderEnabled(note.id)}
                        className="px-2.5 py-1 rounded-lg bg-black/10 dark:bg-white/10 hover:bg-black/15 text-xs font-medium flex items-center gap-1"
                      >
                        <BellOff className="w-3 h-3" />
                        <span>{t.cancelTurnOff}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Paused / Disabled Reminders */}
      {paused.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display font-bold text-sm text-stone-500 dark:text-stone-400 flex items-center gap-2">
            <PauseCircle className="w-4 h-4" />
            <span>
              {t.pausedRemindersTitle} ({paused.length})
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paused.map((note) => {
              const color = getNoteColorTheme(note.color);
              return (
                <div
                  key={note.id}
                  className="rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/10 p-4 flex items-center justify-between gap-3"
                >
                  <div onClick={() => onOpenNote(note)} className="cursor-pointer min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color.swatch }}
                      />
                      <h4 className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100 truncate">
                        {note.title.trim() || t.untitledNote}
                      </h4>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 truncate">
                      {formatReminderSummary(note.reminder!, language)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleReminderEnabled(note.id)}
                    className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {t.reopenLabel}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
