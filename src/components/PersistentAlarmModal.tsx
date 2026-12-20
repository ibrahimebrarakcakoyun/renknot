import React from 'react';
import { BellRing, Clock, ExternalLink, Minimize2, Volume2, XCircle } from 'lucide-react';
import { AppLanguage, Note } from '../types/note';
import { getNoteColorTheme } from '../lib/colors';
import { formatReminderSummary } from '../lib/reminderEngine';
import { getTranslations } from '../lib/i18n';

interface PersistentAlarmModalProps {
  ringingNotes: Note[];
  minimized: boolean;
  language?: AppLanguage;
  onMinimize: () => void;
  onExpand: () => void;
  onCancelAlarm: (noteId: string) => void;
  onSnoozeAlarm: (noteId: string, minutes: number) => void;
  onOpenNote: (note: Note) => void;
  onPlaySound: () => void;
}

export const PersistentAlarmModal: React.FC<PersistentAlarmModalProps> = ({
  ringingNotes,
  minimized,
  language,
  onMinimize,
  onExpand,
  onCancelAlarm,
  onSnoozeAlarm,
  onOpenNote,
  onPlaySound,
}) => {
  const t = getTranslations(language);
  if (ringingNotes.length === 0) return null;

  if (minimized) {
    const first = ringingNotes[0];
    const color = getNoteColorTheme(first.color);
    return (
      <div className="fixed bottom-4 right-4 z-[80] max-w-sm w-[calc(100vw-2rem)]">
        <div
          className={`rounded-2xl border shadow-xl overflow-hidden ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark} ring-2 ${color.ringClass}`}
        >
          <div
            className={`px-4 py-2 flex items-center justify-between ${color.headerLight} ${color.headerDark}`}
          >
            <span className="text-xs font-bold flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5" />
              <span>{t.activeNaggingBanner(ringingNotes.length)}</span>
            </span>
            <button type="button" onClick={onExpand} className="text-xs font-semibold underline">
              {t.expandLabel}
            </button>
          </div>
          <div className="p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p
                className={`font-display font-bold text-sm truncate ${color.textLight} ${color.textDark}`}
              >
                {first.title.trim() || t.untitledNote}
              </p>
              <p className={`text-xs truncate ${color.mutedLight} ${color.mutedDark}`}>
                {t.continuesUntilCanceled}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCancelAlarm(first.id)}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-label={t.reminderTitle}
    >
      <div className="w-full max-w-xl max-h-[88vh] rounded-2xl bg-white dark:bg-[#090909] border border-stone-200 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-stone-900 dark:text-stone-100">
                {t.persistentAlarmShort} ({ringingNotes.length})
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t.continuesUntilCanceled}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onPlaySound}
              title={t.testAlarmSound}
              className="p-2 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onMinimize}
              title={t.minimizeLabel}
              className="p-2 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {ringingNotes.map((note) => {
            const color = getNoteColorTheme(note.color);
            return (
              <div
                key={note.id}
                className={`rounded-2xl border overflow-hidden ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark}`}
              >
                <div
                  className={`px-4 py-2 flex items-center justify-between ${color.headerLight} ${color.headerDark}`}
                >
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">{note.reminder?.time}</span>
                    <span>· {t.alertNumber(note.reminder?.ringCount || 1)}</span>
                  </span>
                  {note.reminder?.persistUntilCanceled && (
                    <span className="text-[11px] font-semibold">
                      {t.everyMinuteShort(note.reminder.nagIntervalMinutes)}
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-3">
                  <div>
                    <h3
                      className={`font-display font-bold text-lg ${color.textLight} ${color.textDark}`}
                    >
                      {note.title.trim() || t.untitledNote}
                    </h3>
                    {note.reminder && (
                      <p className={`text-xs mt-0.5 ${color.mutedLight} ${color.mutedDark}`}>
                        {formatReminderSummary(note.reminder, language)}
                      </p>
                    )}
                    {!note.lockedPin && (
                      <p
                        className={`text-sm mt-2 line-clamp-3 whitespace-pre-line ${color.textLight} ${color.textDark} opacity-90`}
                      >
                        {note.type === 'checklist'
                          ? t.unfinishedItems(note.items.filter((i) => !i.checked).length)
                          : note.content.trim() || t.noContent}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onCancelAlarm(note.id)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{t.cancelStopAlarm}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSnoozeAlarm(note.id, 5)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-black/10 dark:border-white/15 text-xs font-semibold hover:bg-white dark:hover:bg-black/55 transition-colors"
                    >
                      {t.snooze5}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSnoozeAlarm(note.id, 15)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-black/10 dark:border-white/15 text-xs font-semibold hover:bg-white dark:hover:bg-black/55 transition-colors"
                    >
                      {t.snooze15}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onMinimize();
                        onOpenNote(note);
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-black/10 dark:bg-white/10 text-xs font-semibold flex items-center gap-1 hover:bg-black/15 dark:hover:bg-white/15 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t.openNoteLabel}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
