import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  LayoutGrid,
  Mail,
  PenSquare,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';

export interface OnboardingTourStep {
  id: string;
  target: string;
  title: string;
  description: string;
  tip: string;
  preferredPlacement: 'right' | 'bottom' | 'left' | 'top';
  icon: typeof Compass;
}

const TOUR_STEPS: OnboardingTourStep[] = [
  {
    id: 'nav-rail',
    target: 'nav-rail',
    title: 'Workspace Navigation Rail',
    description:
      'Switch seamlessly between your Inbox, Archive, Calendar, Contacts, Tasks, Enterprise Admin Console, and System Blueprint — or sign out cleanly from the bottom of the rail.',
    tip: 'Unread mail and open task counts stay live right on the rail.',
    preferredPlacement: 'right',
    icon: LayoutGrid,
  },
  {
    id: 'compose-btn',
    target: 'compose-btn',
    title: 'Compose Encrypted Messages',
    description:
      'Launch the outbound TLS 1.3 composer with built-in Subject Line Assistant, HTML signatures, reusable templates, scheduled delivery, and RFC 3798 read receipt tracking.',
    tip: 'Use Undo Send protection anytime — customize the delay in Mail Settings.',
    preferredPlacement: 'bottom',
    icon: PenSquare,
  },
  {
    id: 'mail-workspace',
    target: 'mail-workspace',
    title: 'Smart Inbox & Reading Pane',
    description:
      'Organize threads faster with Smart Sort priority grouping, AI Quick Category folder recommendations, quick-view hover previews, Bulk Actions, Mute Thread, and Message Recall.',
    tip: 'Hover any thread row for a quick preview, or select multiple threads to batch-organize.',
    preferredPlacement: 'top',
    icon: Mail,
  },
  {
    id: 'window-controls',
    target: 'window-controls',
    title: 'Adaptive Window Fit & Theme',
    description:
      'Click Minimize to auto-size the mailbox frame to match your exact screen profile, or cycle between Light, Dark, and System appearance modes at any time.',
    tip: 'Compose and Profile Settings modals also support adaptive screen-fit minimize.',
    preferredPlacement: 'bottom',
    icon: Sparkles,
  },
  {
    id: 'account-menu',
    target: 'account-menu',
    title: 'Mailbox Profile & Personalization',
    description:
      'Open your account menu to customize reading pane layout, accent colors, HTML email signatures, auto-archive rules, mobile device security, mailbox exports, or sign out.',
    tip: 'You can replay this Onboarding Tour anytime from this profile menu.',
    preferredPlacement: 'bottom',
    icon: SlidersHorizontal,
  },
];

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface OnboardingTourProps {
  userName: string;
  userEmail: string;
  showNavRailStep?: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

export function OnboardingTour({
  userName,
  userEmail,
  showNavRailStep = true,
  onComplete,
  onSkip,
}: OnboardingTourProps) {
  const activeSteps = showNavRailStep
    ? TOUR_STEPS
    : TOUR_STEPS.filter((step) => step.id !== 'nav-rail');
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<HighlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const safeIndex = Math.min(stepIndex, activeSteps.length - 1);
  const currentStep = activeSteps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === activeSteps.length - 1;
  const StepIcon = currentStep.icon;

  const measureTarget = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const el = document.querySelector<HTMLElement>(`[data-tour="${currentStep.target}"]`);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      setTargetRect(null);
      return;
    }

    // For large workspace containers, highlight a clean upper portion so the spotlight frames the inbox cleanly
    const isWorkspaceContainer = currentStep.target === 'mail-workspace';
    const clampedHeight = isWorkspaceContainer
      ? Math.min(rect.height, Math.max(240, vh * 0.42))
      : rect.height;

    const pad = isWorkspaceContainer ? 0 : 6;
    setTargetRect({
      top: Math.max(4, rect.top - pad),
      left: Math.max(4, rect.left - pad),
      width: Math.min(vw - 8, rect.width + pad * 2),
      height: Math.min(vh - 8, clampedHeight + pad * 2),
    });
  }, [currentStep.target]);

  useEffect(() => {
    measureTarget();
    const raf = window.requestAnimationFrame(measureTarget);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [measureTarget]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLast) {
          onComplete();
        } else {
          setStepIndex((i) => Math.min(activeSteps.length - 1, i + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSteps.length, isLast, onComplete, onSkip]);

  // Compute safe popover card coordinates inside viewport bounds
  const cardWidth = Math.min(368, viewport.width - 32);
  const estimatedCardHeight = 270;
  const margin = 16;

  let cardTop = Math.max(margin, (viewport.height - estimatedCardHeight) / 2);
  let cardLeft = Math.max(margin, (viewport.width - cardWidth) / 2);

  if (targetRect) {
    if (currentStep.preferredPlacement === 'right') {
      const rightCandidate = targetRect.left + targetRect.width + 16;
      if (rightCandidate + cardWidth <= viewport.width - margin) {
        cardLeft = rightCandidate;
        cardTop = Math.min(
          viewport.height - estimatedCardHeight - margin,
          Math.max(margin + 56, targetRect.top + 12)
        );
      } else {
        cardLeft = Math.max(margin, (viewport.width - cardWidth) / 2);
        cardTop = Math.min(
          viewport.height - estimatedCardHeight - margin,
          targetRect.top + targetRect.height + 16
        );
      }
    } else if (currentStep.preferredPlacement === 'bottom') {
      cardTop = Math.min(
        viewport.height - estimatedCardHeight - margin,
        targetRect.top + targetRect.height + 14
      );
      cardLeft = Math.min(
        viewport.width - cardWidth - margin,
        Math.max(margin, targetRect.left + targetRect.width - cardWidth)
      );
    } else if (currentStep.preferredPlacement === 'top') {
      // Position cleanly below the upper inbox spotlight band
      const belowCandidate = targetRect.top + targetRect.height + 16;
      if (belowCandidate + estimatedCardHeight <= viewport.height - margin) {
        cardTop = belowCandidate;
      } else {
        cardTop = Math.max(margin + 64, targetRect.top + 28);
      }
      cardLeft = Math.min(
        viewport.width - cardWidth - margin,
        Math.max(margin + 80, targetRect.left + (targetRect.width - cardWidth) / 2)
      );
    }
  }

  const firstName = userName.split(' ')[0] || userName;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
    >
      {/* Dimmed backdrop — uses spotlight cutout box-shadow when target is measurable */}
      {targetRect ? (
        <>
          <div
            className="fixed inset-0"
            onClick={onSkip}
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="fixed rounded-lg ring-2 ring-blue-500 dark:ring-blue-400 pointer-events-none transition-all duration-200 ease-out"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-slate-950/60"
          onClick={onSkip}
          aria-hidden="true"
        />
      )}

      {/* Guided Popover Card */}
      <div
        className="fixed z-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden transition-all duration-200 ease-out"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        {/* Header Bar */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-950/50">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-md bg-blue-700 text-white flex items-center justify-center shrink-0">
              <StepIcon className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 truncate">
                Welcome, {firstName}
              </div>
              <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Step {safeIndex + 1} of {activeSteps.length} · {userEmail}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close onboarding tour"
            title="Skip tour (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          <div>
            <h2
              id="onboarding-tour-title"
              className="text-sm font-semibold text-slate-950 dark:text-white"
            >
              {currentStep.title}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 mt-1.5">
              {currentStep.description}
            </p>
          </div>

          <div className="px-3 py-2 rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Tip:</span>{' '}
            {currentStep.tip}
          </div>

          {/* Step Dots */}
          <div className="flex items-center gap-1.5 pt-0.5" aria-label="Tour progress">
            {activeSteps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex
                    ? 'w-6 bg-blue-700 dark:bg-blue-400'
                    : idx < safeIndex
                      ? 'w-2.5 bg-blue-300 dark:bg-blue-700'
                      : 'w-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-950/30">
          <button
            type="button"
            onClick={onSkip}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onComplete();
                } else {
                  setStepIndex((i) => Math.min(activeSteps.length - 1, i + 1));
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isLast ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Finish Tour
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
