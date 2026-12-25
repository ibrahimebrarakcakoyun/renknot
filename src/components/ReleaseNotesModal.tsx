import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  History,
  Layers,
  Mic,
  MonitorSmartphone,
  Settings,
  ShieldCheck,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import { AppLanguage } from '../types/note';
import { getTranslations } from '../lib/i18n';
import {
  FeatureCategoryIcon,
  getGeneralFeatures,
} from '../lib/generalFeatures';

const SEEN_RELEASE_KEY = 'renknot_last_seen_release_notes_v1';

export type ReleaseNotesTab = 'changelog' | 'features';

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

/**
 * Combines remote release notes (if rich and not already included in local history)
 * above the full local changelog so users always see every version from newest to oldest.
 */
export function mergeReleaseNotesWithHistory(
  remoteNotes: string | undefined | null,
  localHistory: string
): string {
  const cleanRemote = (remoteNotes || '').trim();
  const cleanLocal = (localHistory || '').trim();
  if (!cleanRemote) return cleanLocal;
  if (!cleanLocal) return cleanRemote;

  // Ignore remote notes that are just a title/heading without any real bullet or body text
  const contentLines = cleanRemote
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && l !== '---' && !/^#{1,3}\s+/.test(l) && !/^RenkNot\s+v\d/i.test(l));
  if (contentLines.length === 0) return cleanLocal;

  const remoteVersionMatch = cleanRemote.match(/v\d+\.\d+\.\d+/i);
  if (remoteVersionMatch) {
    const versionToken = remoteVersionMatch[0].toLowerCase();
    const localHasVersion = cleanLocal.toLowerCase().includes(versionToken);
    if (localHasVersion) {
      // Remote already exists inside full history — prefer complete ordered history
      return cleanLocal;
    }
  }

  return `${cleanRemote}\n\n---\n\n${cleanLocal}`;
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

interface ReleaseSection {
  heading: string | null;
  lines: string[];
}

function parseReleaseSections(markdown: string): ReleaseSection[] {
  const sections: ReleaseSection[] = [];
  let current: ReleaseSection | null = null;

  for (const rawLine of markdown.split('\n')) {
    const trimmed = rawLine.trim();
    if (trimmed === '---') {
      continue;
    }
    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      if (current) {
        sections.push(current);
      }
      current = {
        heading: trimmed.replace(/^#{2,3}\s+/, ''),
        lines: [],
      };
      continue;
    }
    if (!current) {
      if (!trimmed) continue;
      current = { heading: null, lines: [trimmed] };
    } else {
      current.lines.push(trimmed);
    }
  }

  if (current) {
    sections.push(current);
  }
  return sections;
}

interface ReleaseNotesContentProps {
  markdown: string;
  size?: 'compact' | 'fullscreen';
  language?: AppLanguage;
}

export const ReleaseNotesContent: React.FC<ReleaseNotesContentProps> = ({
  markdown,
  size = 'compact',
  language,
}) => {
  const t = getTranslations(language);
  const isFull = size === 'fullscreen';
  const sections = useMemo(() => parseReleaseSections(markdown), [markdown]);

  if (sections.length === 0) return null;

  return (
    <div className={isFull ? 'space-y-4' : 'space-y-3'}>
      <p className="text-xs text-stone-500 dark:text-stone-400">
        {t.allVersionsHint}
      </p>

      {sections.map((section, sectionIdx) => {
        const isLatest = sectionIdx === 0 && Boolean(section.heading);
        return (
          <section
            key={sectionIdx}
            className={`rounded-2xl border transition-colors ${
              isLatest
                ? 'border-amber-400/70 dark:border-amber-500/45 bg-amber-50/70 dark:bg-amber-950/20'
                : 'border-stone-200 dark:border-white/10 bg-white dark:bg-[#080808]'
            } ${isFull ? 'p-5 sm:p-6' : 'p-3.5 sm:p-4'}`}
          >
            {section.heading && (
              <div className={`flex flex-wrap items-center justify-between gap-2 ${isFull ? 'mb-3.5' : 'mb-2.5'}`}>
                <h3
                  className={`font-display font-bold flex items-center gap-2 text-stone-950 dark:text-stone-50 ${
                    isFull ? 'text-base sm:text-lg' : 'text-[13.5px]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`rounded-full shrink-0 ${
                      isLatest ? 'bg-amber-500' : 'bg-stone-400 dark:bg-stone-600'
                    } ${isFull ? 'w-1.5 h-5' : 'w-1 h-4'}`}
                  />
                  <span>{section.heading}</span>
                </h3>
                {isLatest && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-display font-bold uppercase tracking-wide shrink-0">
                    {t.latestBadge}
                  </span>
                )}
              </div>
            )}

            <div
              className={`${
                isFull ? 'space-y-2.5 text-sm sm:text-[15px]' : 'space-y-2 text-[13px]'
              } text-stone-700 dark:text-stone-300 leading-relaxed break-words [overflow-wrap:anywhere]`}
            >
              {section.lines.map((line, idx) => {
                if (!line) {
                  return <div key={idx} className={isFull ? 'h-1' : 'h-0.5'} />;
                }
                if (line.startsWith('**') && line.endsWith('**')) {
                  return (
                    <p
                      key={idx}
                      className={`font-display font-bold text-stone-900 dark:text-stone-100 ${
                        isFull ? 'text-sm sm:text-base pt-2' : 'text-[13px] pt-1'
                      }`}
                    >
                      {line.slice(2, -2)}
                    </p>
                  );
                }
                if (line.startsWith('- ')) {
                  return (
                    <div key={idx} className="flex items-start gap-2.5 pl-0.5">
                      <span
                        aria-hidden="true"
                        className={`rounded-full shrink-0 ${
                          isLatest
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-stone-400 dark:bg-stone-500'
                        } ${isFull ? 'w-1.5 h-1.5 mt-2.5' : 'w-1.5 h-1.5 mt-2'}`}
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
          </section>
        );
      })}
    </div>
  );
};

function renderFeatureIcon(icon: FeatureCategoryIcon, className: string) {
  switch (icon) {
    case 'notes':
      return <StickyNote className={className} />;
    case 'voice':
      return <Mic className={className} />;
    case 'alarm':
      return <Bell className={className} />;
    case 'platform':
      return <MonitorSmartphone className={className} />;
    case 'cloud':
      return <ShieldCheck className={className} />;
  }
}

interface GeneralFeaturesContentProps {
  language?: AppLanguage;
  size?: 'compact' | 'fullscreen';
}

export const GeneralFeaturesContent: React.FC<GeneralFeaturesContentProps> = ({
  language,
  size = 'compact',
}) => {
  const t = getTranslations(language);
  const categories = useMemo(() => getGeneralFeatures(language), [language]);
  const isFull = size === 'fullscreen';

  return (
    <div className={isFull ? 'space-y-5' : 'space-y-3.5'}>
      <p className="text-xs text-stone-500 dark:text-stone-400">
        {t.generalFeaturesIntro}
      </p>

      <div className={isFull ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'space-y-3'}>
        {categories.map((cat) => (
          <section
            key={cat.id}
            className={`rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#080808] ${
              isFull ? 'p-5' : 'p-3.5 sm:p-4'
            }`}
          >
            <div className={`flex items-center gap-2.5 ${isFull ? 'mb-3.5' : 'mb-2.5'}`}>
              <span className="w-8 h-8 rounded-xl bg-amber-400/20 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                {renderFeatureIcon(cat.icon, 'w-4 h-4')}
              </span>
              <h3
                className={`font-display font-bold text-stone-950 dark:text-stone-50 ${
                  isFull ? 'text-base' : 'text-[13.5px]'
                }`}
              >
                {cat.title}
              </h3>
            </div>

            <div className={isFull ? 'space-y-3' : 'space-y-2.5'}>
              {cat.items.map((item, idx) => (
                <div key={idx} className="space-y-0.5">
                  <p
                    className={`font-semibold text-stone-900 dark:text-stone-100 ${
                      isFull ? 'text-sm' : 'text-[13px]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p
                    className={`text-stone-600 dark:text-stone-400 leading-relaxed ${
                      isFull ? 'text-xs sm:text-[13px]' : 'text-xs'
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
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
  const [activeTab, setActiveTab] = useState<ReleaseNotesTab>('changelog');

  useEffect(() => {
    if (open) {
      setActiveTab('changelog');
    }
  }, [open]);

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
        <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-4 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-4">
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

          {/* Dedicated Tab Switcher: Version History vs General Features */}
          <div
            role="tablist"
            className="inline-flex w-full sm:w-auto p-1 rounded-xl bg-stone-100 dark:bg-[#111111] border border-stone-200 dark:border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'changelog'}
              onClick={() => setActiveTab('changelog')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-display font-semibold flex items-center justify-center gap-2 transition-colors ${
                activeTab === 'changelog'
                  ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              <History className="w-4 h-4 shrink-0" />
              <span>{t.tabChangelog}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'features'}
              onClick={() => setActiveTab('features')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-display font-semibold flex items-center justify-center gap-2 transition-colors ${
                activeTab === 'features'
                  ? 'bg-white dark:bg-amber-400 text-stone-950 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span>{t.tabGeneralFeatures}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Spacious Vertically Scrollable Body */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-6 sm:py-8">
          {activeTab === 'changelog' ? (
            <ReleaseNotesContent
              markdown={markdown}
              size="fullscreen"
              language={language}
            />
          ) : (
            <GeneralFeaturesContent language={language} size="fullscreen" />
          )}
        </div>
      </main>

      {/* Sticky Safe Footer */}
      <footer className="shrink-0 border-t border-stone-200 dark:border-white/10 bg-white/95 dark:bg-black/95 backdrop-blur-sm pb-[max(env(safe-area-inset-bottom),0px)]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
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
