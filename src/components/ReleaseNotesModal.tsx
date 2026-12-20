import React, { useEffect } from 'react';
import { Settings, Sparkles, X } from 'lucide-react';
import { AppLanguage } from '../types/note';
import { getTranslations } from '../lib/i18n';

const SEEN_RELEASE_KEY = 'renknot_last_seen_release_notes_v1';

export function computeReleaseNotesSignature(
  versionName: string,
  markdownText: string
): string {
  const normalized = (markdownText || '').trim();
  let hash = 5381;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) + hash + normalized.charCodeAt(i)) >>> 0;
  }
  return `${versionName.trim()}::${hash.toString(36)}`;
}

export function hasSeenReleaseNotes(signature: string): boolean {
  try {
    return localStorage.getItem(SEEN_RELEASE_KEY) === signature;
  } catch {
    return false;
  }
}

export function markReleaseNotesSeen(signature: string): void {
  try {
    localStorage.setItem(SEEN_RELEASE_KEY, signature);
  } catch {
    // ignore storage quota errors
  }
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-stone-900 dark:text-stone-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

interface ReleaseNotesContentProps {
  markdown: string;
  size?: 'compact' | 'fullscreen';
}

export const ReleaseNotesContent: React.FC<ReleaseNotesContentProps> = ({
  markdown,
  size = 'compact',
}) => {
  const isFull = size === 'fullscreen';

  return (
    <div
      className={`${
        isFull ? 'space-y-2.5 text-sm sm:text-[15px]' : 'space-y-2 text-[13px]'
      } text-stone-700 dark:text-stone-300 leading-relaxed break-words [overflow-wrap:anywhere]`}
    >
      {markdown.split('\n').map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className={isFull ? 'h-1.5' : 'h-1'} />;
        }
        if (line === '---') {
          return (
            <hr
              key={idx}
              className={`${
                isFull ? 'my-5' : 'my-3'
              } border-stone-200 dark:border-stone-800`}
            />
          );
        }
        if (line.startsWith('### ') || line.startsWith('## ')) {
          const heading = line.replace(/^#{2,3}\s+/, '');
          return (
            <h3
              key={idx}
              className={`font-display font-bold flex items-center gap-2 text-stone-950 dark:text-stone-50 ${
                isFull ? 'text-lg sm:text-xl pt-2 pb-1' : 'text-sm pt-2 pb-0.5'
              }`}
            >
              <span
                aria-hidden="true"
                className={`rounded-full bg-amber-500 shrink-0 ${
                  isFull ? 'w-1.5 h-5' : 'w-1 h-4'
                }`}
              />
              <span>{heading}</span>
            </h3>
          );
        }
        if (line.startsWith('**') && line.endsWith('**')) {
          return (
            <p
              key={idx}
              className={`font-display font-bold text-stone-900 dark:text-stone-100 ${
                isFull ? 'text-sm sm:text-base pt-2.5' : 'text-[13px] pt-1.5'
              }`}
            >
              {line.slice(2, -2)}
            </p>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span
                aria-hidden="true"
                className={`rounded-full bg-amber-500 dark:bg-amber-400 shrink-0 ${
                  isFull ? 'w-1.5 h-1.5 mt-2.5' : 'w-1.5 h-1.5 mt-2'
                }`}
              />
              <span className="min-w-0 flex-1 break-words">
                {renderInlineBold(line.slice(2))}
              </span>
            </div>
          );
        }
        return (
          <p key={idx} className="break-words">
            {renderInlineBold(line)}
          </p>
        );
      })}
    </div>
  );
};

interface ReleaseNotesModalProps {
  open: boolean;
  versionName: string;
  language?: AppLanguage;
  markdown: string;
  onClose: () => void;
  onOpenSettings: () => void;
}

export const ReleaseNotesModal: React.FC<ReleaseNotesModalProps> = ({
  open,
  versionName,
  language,
  markdown,
  onClose,
  onOpenSettings,
}) => {
  const t = getTranslations(language);
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const onAndroidBack = (ev: Event) => {
      ev.preventDefault();
      onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('renknot:android-back', onAndroidBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('renknot:android-back', onAndroidBack);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-[#fafaf9] dark:bg-[#000000] text-stone-900 dark:text-stone-100"
      role="dialog"
      aria-modal="true"
      aria-labelledby="release-notes-fullscreen-title"
    >
      {/* Top Safe Header */}
      <header className="shrink-0 border-b border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-[#070707]/95 backdrop-blur-sm pt-[max(env(safe-area-inset-top),0px)]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 stroke-[2.25]" />
            </div>
            <div className="min-w-0">
              <h1
                id="release-notes-fullscreen-title"
                className="font-display font-bold text-lg sm:text-xl leading-tight truncate"
              >
                {t.updatedTitle} · v{versionName}
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                {t.updatedSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-10 h-10 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-black hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center text-stone-700 dark:text-stone-200 shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Spacious Vertically Scrollable Body */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-6 sm:py-8">
          <ReleaseNotesContent markdown={markdown} size="fullscreen" />
        </div>
      </main>

      {/* Sticky Safe Footer */}
      <footer className="shrink-0 border-t border-stone-200 dark:border-white/10 bg-white/95 dark:bg-black/95 backdrop-blur-sm pb-[max(env(safe-area-inset-bottom),0px)]">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 py-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#090909] hover:bg-stone-100 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-200 flex items-center justify-center gap-2 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>{t.showInSettings}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-stone-900 dark:bg-amber-400 hover:opacity-90 text-white dark:text-stone-950 font-display font-bold text-sm transition-opacity"
          >
            {t.letsStart}
          </button>
        </div>
      </footer>
    </div>
  );
};
