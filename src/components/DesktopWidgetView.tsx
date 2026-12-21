import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Mic, Plus, X } from 'lucide-react';
import { Note } from '../types/note';
import { getNoteColorTheme } from '../lib/colors';
import { getAutoTitleForNote } from '../lib/noteTitle';
import { getTranslations } from '../lib/i18n';
import { getUiStrings } from '../lib/uiStrings';
import { loadNotes, loadSettings } from '../lib/storage';
import {
  sendDesktopWidgetAction,
  setDesktopWidgetEnabled,
  subscribeDesktopNotesUpdated,
} from '../lib/desktopControls';

/**
 * Compact, always-on-top Windows desktop widget rendered inside its own
 * frameless Electron BrowserWindow (`/?desktopWidget=1`).
 * Stays visible over all windows until explicitly closed by the user.
 */
export const DesktopWidgetView: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>(() => loadNotes());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadSettings().theme);
  const [language, setLanguage] = useState(() => loadSettings().language);
  const t = getTranslations(language);
  const u = getUiStrings(language);

  useEffect(() => {
    const refresh = () => {
      setNotes(loadNotes());
      const s = loadSettings();
      setTheme(s.theme);
      setLanguage(s.language);
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('renknot_')) {
        refresh();
      }
    };
    window.addEventListener('storage', onStorage);
    const unsubIpc = subscribeDesktopNotesUpdated(refresh);
    const interval = window.setInterval(refresh, 4000);
    return () => {
      window.removeEventListener('storage', onStorage);
      unsubIpc();
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const activeNotes = useMemo(() => {
    return notes
      .filter((n) => !n.trashed && !n.archived)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      })
      .slice(0, 6);
  }, [notes]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#fafaf9] dark:bg-black text-stone-900 dark:text-stone-100 border border-stone-300/80 dark:border-white/15 rounded-xl overflow-hidden shadow-2xl select-none">
      {/* Draggable Header Bar */}
      <div
        className="h-10 px-3 bg-stone-900 dark:bg-black dark:border-b dark:border-white/10 text-stone-50 flex items-center justify-between gap-2 shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-md bg-amber-400 text-stone-950 text-[11px] font-bold flex items-center justify-center shrink-0">
            R
          </span>
          <span className="font-display font-bold text-xs truncate">RenkNot</span>
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button
            type="button"
            onClick={() => void sendDesktopWidgetAction({ action: 'open-main' })}
            title={t.widgetOpenMain}
            className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void setDesktopWidgetEnabled(false)}
            title={t.widgetClose}
            className="w-7 h-7 rounded-lg hover:bg-rose-600/80 flex items-center justify-center transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="p-2.5 grid grid-cols-2 gap-2 border-b border-stone-200 dark:border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => void sendDesktopWidgetAction({ action: 'new-note' })}
          className="min-h-[36px] px-2.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.widgetNewNote}</span>
        </button>
        <button
          type="button"
          onClick={() => void sendDesktopWidgetAction({ action: 'quick-voice' })}
          className="min-h-[36px] px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          <Mic className="w-3.5 h-3.5" />
          <span>{t.widgetQuickVoice}</span>
        </button>
      </div>

      {/* Compact Recent / Pinned Notes List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {activeNotes.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center px-4 text-xs text-stone-500 dark:text-stone-400">
            {t.widgetEmpty}
          </div>
        ) : (
          activeNotes.map((note) => {
            const color = getNoteColorTheme(note.color);
            const displayTitle =
              note.lockedPin
                ? t.lockedNote
                : getAutoTitleForNote(note) || t.untitledNote;
            const snippet = note.lockedPin
              ? u.widgetLockedHint
              : note.type === 'checklist'
              ? u.widgetCompletedCount(
                  note.items.filter((i) => i.checked).length,
                  note.items.length
                )
              : note.content.replace(/\s+/g, ' ').trim();

            return (
              <button
                key={note.id}
                type="button"
                onClick={() =>
                  void sendDesktopWidgetAction({ action: 'open-note', noteId: note.id })
                }
                className={`w-full text-left p-2.5 rounded-xl border transition-transform hover:-translate-y-0.5 ${color.surfaceLight} ${color.surfaceDark} ${color.borderLight} ${color.borderDark}`}
              >
                <p
                  className={`font-display font-bold text-xs truncate ${color.textLight} ${color.textDark}`}
                >
                  {note.pinned ? '📌 ' : ''}
                  {displayTitle}
                </p>
                {snippet && (
                  <p
                    className={`text-[11px] line-clamp-2 mt-0.5 leading-snug ${color.mutedLight} ${color.mutedDark}`}
                  >
                    {snippet}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
