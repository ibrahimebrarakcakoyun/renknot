import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  ChevronRight,
  FolderKanban,
  GitBranch,
  HelpCircle,
  MapPin,
  Palette,
  Paperclip,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
  ZoomIn,
} from 'lucide-react';
import { AppLanguage, ViewMode } from '../types/note';
import {
  getGuideUiStrings,
  GUIDE_STEPS,
  GuideActionType,
  GuideIconName,
  GuideStepDefinition,
} from '../lib/appGuide';
import { resolveLanguage } from '../lib/i18n';

interface AppGuideTourProps {
  open: boolean;
  mode: 'full' | 'whats-new';
  versionName: string;
  language?: AppLanguage;
  /** Highlighted step IDs considered "new" for the current update */
  newStepIds: string[];
  dontShowAgain: boolean;
  onDontShowAgainChange: (checked: boolean) => void;
  onSwitchViewMode: (viewMode: ViewMode) => void;
  onRunAction: (action: GuideActionType) => void;
  onSwitchMode: (mode: 'full' | 'whats-new') => void;
  onComplete: (seenStepIds: string[], dontShowAgain: boolean) => void;
  onClose: (seenStepIds: string[], dontShowAgain: boolean) => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function renderStepIcon(name: GuideIconName, className: string) {
  switch (name) {
    case 'plus':
      return <Plus className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'sliders':
      return <SlidersHorizontal className={className} />;
    case 'projects':
      return <FolderKanban className={className} />;
    case 'diagrams':
      return <GitBranch className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'calendar':
      return <Calendar className={className} />;
    case 'paperclip':
      return <Paperclip className={className} />;
    case 'zoom':
      return <ZoomIn className={className} />;
    case 'palette':
      return <Palette className={className} />;
    case 'bell':
      return <Bell className={className} />;
    case 'settings':
      return <Settings className={className} />;
    case 'help':
    default:
      return <HelpCircle className={className} />;
  }
}

function findVisibleTarget(selector: string, fallbackSelector?: string): HTMLElement | null {
  const tryMatch = (sel: string): HTMLElement | null => {
    const nodes = Array.from(document.querySelectorAll(sel));
    for (const node of nodes) {
      if (!(node instanceof HTMLElement)) continue;
      const rect = node.getBoundingClientRect();
      const style = window.getComputedStyle(node);
      if (
        rect.width > 4 &&
        rect.height > 4 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.opacity !== '0'
      ) {
        return node;
      }
    }
    return null;
  };
  return tryMatch(selector) || (fallbackSelector ? tryMatch(fallbackSelector) : null);
}

export const AppGuideTour: React.FC<AppGuideTourProps> = ({
  open,
  mode,
  versionName,
  language,
  newStepIds,
  dontShowAgain,
  onDontShowAgainChange,
  onSwitchViewMode,
  onRunAction,
  onSwitchMode,
  onComplete,
  onClose,
}) => {
  const lang = resolveLanguage(language);
  const ui = getGuideUiStrings(lang);

  const newStepSet = useMemo(() => new Set(newStepIds), [newStepIds]);

  const activeSteps: GuideStepDefinition[] = useMemo(() => {
    if (mode === 'whats-new' && newStepIds.length > 0) {
      const filtered = GUIDE_STEPS.filter((s) => newStepSet.has(s.id));
      if (filtered.length > 0) return filtered;
    }
    return GUIDE_STEPS;
  }, [mode, newStepIds, newStepSet]);

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

  // Reset to step 0 when tour opens or mode changes
  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open, mode]);

  const currentStep = activeSteps[Math.min(stepIndex, activeSteps.length - 1)] ?? null;

  // Ensure the live view behind the spotlight matches the step's workspace
  useEffect(() => {
    if (!open || !currentStep?.viewMode) return;
    onSwitchViewMode(currentStep.viewMode);
  }, [open, currentStep?.id, currentStep?.viewMode, onSwitchViewMode]);

  const updateTargetMeasurement = useCallback(() => {
    if (!open || !currentStep) {
      setTargetRect(null);
      return;
    }
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el = findVisibleTarget(currentStep.selector, currentStep.fallbackSelector);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 6;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [open, currentStep]);

  // Measure target element after switching views & on resize/scroll
  useLayoutEffect(() => {
    if (!open || !currentStep) return;

    const el = findVisibleTarget(currentStep.selector, currentStep.fallbackSelector);
    if (el) {
      try {
        const r = el.getBoundingClientRect();
        if (r.top < 12 || r.bottom > window.innerHeight - 12) {
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      } catch {
        // ignore scroll errors
      }
    }

    updateTargetMeasurement();
    const t1 = window.setTimeout(updateTargetMeasurement, 90);
    const t2 = window.setTimeout(updateTargetMeasurement, 240);
    const t3 = window.setTimeout(updateTargetMeasurement, 480);

    const onResizeOrScroll = () => updateTargetMeasurement();
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, { passive: true, capture: true });

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, { capture: true });
    };
  }, [open, currentStep, updateTargetMeasurement]);

  const collectedSeenIds = useMemo(
    () => activeSteps.slice(0, stepIndex + 1).map((s) => s.id),
    [activeSteps, stepIndex]
  );

  const handleNext = useCallback(() => {
    if (stepIndex >= activeSteps.length - 1) {
      onComplete(
        activeSteps.map((s) => s.id),
        dontShowAgain
      );
      return;
    }
    setStepIndex((i) => Math.min(activeSteps.length - 1, i + 1));
  }, [stepIndex, activeSteps, onComplete, dontShowAgain]);

  const handleBack = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleClose = useCallback(() => {
    onClose(collectedSeenIds, dontShowAgain);
  }, [onClose, collectedSeenIds, dontShowAgain]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose, handleNext, handleBack]);

  if (!open || !currentStep) return null;

  const copy = currentStep.copy[lang] ?? currentStep.copy.tr;
  const isNew = newStepSet.has(currentStep.id);
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === activeSteps.length - 1;
  const isMobile = viewport.width < 640;

  // Smart coachmark placement inside viewport
  const cardWidth = isMobile ? viewport.width - 24 : 380;
  const estimatedCardHeight = 320;
  let cardStyle: React.CSSProperties = {};
  let pointerSide: 'top' | 'bottom' | null = null;

  if (isMobile) {
    // On mobile, place card at opposite half of the screen so the glowing button is always clearly visible
    const targetInBottomHalf =
      targetRect && targetRect.top + targetRect.height / 2 > viewport.height * 0.52;
    cardStyle = targetInBottomHalf
      ? {
          top: 'max(14px, env(safe-area-inset-top))',
          left: 12,
          right: 12,
        }
      : {
          bottom: 'max(14px, env(safe-area-inset-bottom))',
          left: 12,
          right: 12,
        };
  } else if (targetRect) {
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const placeBelow = spaceBelow >= estimatedCardHeight || spaceBelow >= spaceAbove;

    let left = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    left = Math.max(16, Math.min(viewport.width - cardWidth - 16, left));

    if (placeBelow) {
      const top = Math.min(
        viewport.height - estimatedCardHeight - 16,
        targetRect.top + targetRect.height + 16
      );
      cardStyle = { top: Math.max(16, top), left, width: cardWidth };
      pointerSide = 'top';
    } else {
      const bottom = Math.min(
        viewport.height - 16,
        viewport.height - targetRect.top + 16
      );
      cardStyle = { bottom: Math.max(16, bottom), left, width: cardWidth };
      pointerSide = 'bottom';
    }
  } else {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardWidth,
    };
  }

  // SVG cutout mask dimensions
  const radius = 14;

  return (
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      {/* Dimmed backdrop with smooth cutout around the real UI element */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={handleClose}
        aria-hidden="true"
      >
        <defs>
          <mask id="renknot-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={radius}
                ry={radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.72)"
          mask="url(#renknot-spotlight-mask)"
        />
      </svg>

      {/* Glowing pulsing spotlight ring directly over the real button */}
      {targetRect && (
        <div
          className="fixed pointer-events-none transition-all duration-300 ease-out rounded-2xl"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow:
              '0 0 0 3px #F59E0B, 0 0 0 7px rgba(245, 158, 11, 0.25), 0 0 28px rgba(245, 158, 11, 0.55)',
          }}
        >
          <span className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-amber-400 border-2 border-black animate-ping opacity-80" />
          <span className="absolute -top-2 -right-2 w-4 h-4 rounded-full bg-amber-400 border-2 border-black" />
        </div>
      )}

      {/* Floating Coachmark Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={cardStyle}
        className="fixed z-[95] rounded-2xl bg-white dark:bg-[#09090b] border border-stone-200 dark:border-amber-400/40 shadow-2xl p-4 sm:p-5 text-stone-900 dark:text-stone-100 transition-all duration-300 ease-out"
      >
        {/* Subtle directional indicator dot on desktop */}
        {pointerSide && targetRect && (
          <div
            aria-hidden="true"
            className={`hidden sm:block absolute w-3 h-3 rotate-45 bg-white dark:bg-[#09090b] border-stone-200 dark:border-amber-400/40 ${
              pointerSide === 'top'
                ? '-top-1.5 border-l border-t'
                : '-bottom-1.5 border-r border-b'
            }`}
            style={{
              left: Math.max(
                20,
                Math.min(
                  cardWidth - 32,
                  targetRect.left +
                    targetRect.width / 2 -
                    (typeof cardStyle.left === 'number' ? cardStyle.left : 0) -
                    6
                )
              ),
            }}
          />
        )}

        {/* Mode bar (Whats New vs Full Guide) */}
        {newStepIds.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-100 dark:border-white/10">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-display font-bold text-amber-700 dark:text-amber-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{ui.whatsNewBanner(versionName, newStepIds.length)}</span>
            </span>
            {mode === 'whats-new' ? (
              <button
                type="button"
                onClick={() => onSwitchMode('full')}
                className="text-[11px] font-semibold text-stone-600 dark:text-stone-300 hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-2"
              >
                {ui.showAllSteps(GUIDE_STEPS.length)}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSwitchMode('whats-new')}
                className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline underline-offset-2"
              >
                {ui.showNewOnly(newStepIds.length)}
              </button>
            )}
          </div>
        )}

        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-stone-950 flex items-center justify-center shrink-0 shadow-sm">
              {renderStepIcon(currentStep.icon, 'w-5 h-5')}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                {isNew ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[10px] font-extrabold tracking-wide">
                    {ui.badgeNew} · v{currentStep.sinceVersion}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 text-[10px] font-bold tracking-wide">
                    {ui.badgeGuide}
                  </span>
                )}
                <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400">
                  {stepIndex + 1} / {activeSteps.length}
                </span>
              </div>
              <h3 className="font-display font-bold text-sm sm:text-base leading-snug text-stone-900 dark:text-stone-50">
                {copy.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={ui.close}
            className="p-1.5 -mr-1 -mt-1 rounded-lg text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Location Line */}
        <div className="mt-3 px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-center gap-2 text-[11px] sm:text-xs font-medium text-stone-700 dark:text-stone-200">
          <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span className="truncate">
            <span className="font-semibold text-stone-500 dark:text-stone-400 mr-1">
              {ui.whereLabel}:
            </span>
            {copy.where}
          </span>
        </div>

        {/* Body Copy */}
        <div className="mt-3 space-y-2 text-xs sm:text-[13px] leading-relaxed text-stone-700 dark:text-stone-300">
          <p>{copy.description}</p>
          <p className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400">
            {copy.actionHint}
          </p>
        </div>

        {/* Optional Live Action Button */}
        {currentStep.actionType && copy.actionLabel && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => {
                const act = currentStep.actionType!;
                onClose(collectedSeenIds, dontShowAgain);
                onRunAction(act);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <span>{copy.actionLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Progress Dots */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {activeSteps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`${idx + 1} / ${activeSteps.length}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-5 bg-amber-400'
                  : idx < stepIndex
                  ? 'w-2 bg-amber-400/50'
                  : 'w-1.5 bg-stone-300 dark:bg-white/20'
              }`}
            />
          ))}
        </div>

        {/* Footer: "Don't show again" + Prev / Next */}
        <div className="mt-4 pt-3 border-t border-stone-200 dark:border-white/10 space-y-3">
          <label className="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => onDontShowAgainChange(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-stone-300 dark:border-white/25 accent-amber-500 cursor-pointer shrink-0"
            />
            <span className="leading-tight">
              <span className="block text-xs font-semibold text-stone-800 dark:text-stone-200">
                {ui.dontShowAgain}
              </span>
              <span className="block text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                {ui.dontShowHint}
              </span>
            </span>
          </label>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-2.5 py-2 rounded-lg text-xs font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
            >
              {ui.skip}
            </button>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-white/5 hover:bg-stone-100 dark:hover:bg-white/10 text-xs font-semibold flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{ui.back}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-stone-900 dark:bg-amber-400 hover:opacity-90 text-white dark:text-stone-950 font-display font-bold text-xs flex items-center gap-1.5 transition-opacity"
              >
                <span>{isLast ? ui.finish : ui.next}</span>
                {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
