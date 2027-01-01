'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  computeYearTransition,
  createNewYearCelebrationController,
  getNewYearCopyVi,
  type NewYearCelebrationController,
  type NewYearCelebrationStage,
  type NewYearVisualStage,
  resolveNewYearCelebrationTrigger,
  type YearDigitTransition,
  type YearTransition,
} from '@/lib/new-year-celebration';

import BrandLogo from '@/components/brand/BrandLogo';

const STAGE_RANK: Record<NewYearVisualStage, number> = {
  enter: 0,
  sweep: 1,
  roll: 2,
  celebrate: 3,
};

/** Gold dust on an outer ellipse, so it never crosses the year or the greeting. */
const DUST = Array.from({ length: 16 }, (_, index) => {
  const angle = (index / 16) * Math.PI * 2 + (index % 3) * 0.13;
  const reach = 40 + (index % 4) * 2.4;
  const size = 1.5 + (index % 3) * 0.5;

  return {
    left: `${(50 + Math.cos(angle) * reach).toFixed(1)}%`,
    top: `${(50 + Math.sin(angle) * reach).toFixed(1)}%`,
    width: size,
    height: size,
    '--ny-drift-x': `${((index * 37) % 25) - 12}px`,
    '--ny-drift-y': `${-18 - ((index * 13) % 22)}px`,
    '--ny-delay': `${(index % 8) * 140}ms`,
    '--ny-dur': `${2600 + (index % 5) * 260}ms`,
  } as React.CSSProperties;
});

/**
 * The zero of the year: a total eclipse that is also an espresso cup seen from
 * above. Drawn at cap height so it still reads as a digit.
 */
function EclipseZero() {
  return (
    <div className="cnc-ny-slot cnc-ny-slot--eclipse" data-ny-changed="false">
      <span className="cnc-ny-corona" />
      <span className="cnc-ny-cup" />
      <span className="cnc-ny-orbit" />
      <span className="cnc-ny-diamond">
        <span className="cnc-ny-streak" />
        <span className="cnc-ny-glint" />
      </span>
    </div>
  );
}

/**
 * A date window that holds exactly one digit at any time. The old digit has
 * already slid out when the new one is mounted, so they never appear together.
 */
function DigitSlot({
  item,
  changeOrder,
  turned,
}: {
  item: YearDigitTransition;
  changeOrder: number;
  turned: boolean;
}) {
  const digit = turned ? item.newDigit : item.oldDigit;

  return (
    <div
      className="cnc-ny-slot"
      style={
        {
          '--ny-digit-index': String(item.index),
          '--ny-change-order': String(changeOrder),
        } as React.CSSProperties
      }
      data-ny-changed={item.changed ? 'true' : 'false'}
    >
      <span
        key={digit}
        className={
          item.changed && turned
            ? 'cnc-ny-digit cnc-ny-digit--new'
            : 'cnc-ny-digit'
        }
      >
        {digit}
      </span>
    </div>
  );
}

export interface NewYearCelebrationViewProps {
  transition: YearTransition;
  stage: NewYearCelebrationStage;
  /** Stage the picture is frozen at while exiting. */
  visualStage: NewYearVisualStage;
  manualExit?: boolean;
  reducedMotion: boolean;
  onSkip: () => void;
}

/**
 * Pure view of the January 1st "Eclipse" intro, exported separately so every
 * stage can be rendered deterministically in tests.
 */
export function NewYearCelebrationView({
  transition,
  stage,
  visualStage,
  manualExit = false,
  reducedMotion,
  onSkip,
}: NewYearCelebrationViewProps) {
  const copy = useMemo(
    () => getNewYearCopyVi(transition.oldYear, transition.newYear),
    [transition.oldYear, transition.newYear],
  );

  const rank = STAGE_RANK[visualStage];
  const hasSwept = !reducedMotion && rank >= STAGE_RANK.sweep;
  const hasRolled = !reducedMotion && rank >= STAGE_RANK.roll;
  const hasCelebrated = rank >= STAGE_RANK.celebrate;
  // Reduced motion jumps from `enter` straight to `celebrate`.
  const yearTurned = rank >= STAGE_RANK.roll;

  const eclipseIndex = transition.digits.findIndex(
    (item) => !item.changed && item.newDigit === '0',
  );
  const changedIndices = transition.digits
    .filter((item) => item.changed)
    .map((item) => item.index);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.dialogAriaLabel}
      data-testid="new-year-celebration-overlay"
      data-old-year={String(transition.oldYear)}
      data-new-year={String(transition.newYear)}
      data-ny-stage={stage}
      data-ny-swept={hasSwept ? '1' : '0'}
      data-ny-rolled={hasRolled ? '1' : '0'}
      data-ny-celebrated={hasCelebrated ? '1' : '0'}
      data-ny-reduced-motion={reducedMotion ? '1' : '0'}
      data-ny-manual-exit={manualExit ? '1' : '0'}
      className="cnc-ny-overlay"
    >
      <div className="cnc-ny-backdrop" aria-hidden="true" />
      <div className="cnc-ny-dawn" aria-hidden="true" />
      <div className="cnc-ny-grain" aria-hidden="true" />

      <div className="cnc-ny-dust" aria-hidden="true">
        {DUST.map((style, index) => (
          <span key={index} className="cnc-ny-mote" style={style} />
        ))}
      </div>

      <div className="cnc-ny-bar">
        <span className="cnc-ny-brand" aria-hidden="true">
          <BrandLogo size="sm" showSubBrand={false} />
        </span>
        <button type="button" onClick={onSkip} className="cnc-ny-skip-btn">
          {copy.skipLabel}
        </button>
      </div>

      <div className="cnc-ny-stage">
        {/* One line at a time: farewell leaves the DOM before welcome enters. */}
        <div className="cnc-ny-status">
          {!yearTurned && (
            <span key="farewell" className="cnc-ny-line cnc-ny-line--farewell">
              {copy.farewell}
            </span>
          )}
          {hasCelebrated && (
            <span key="welcome" className="cnc-ny-line cnc-ny-line--welcome">
              {copy.welcome}
            </span>
          )}
        </div>

        <div className="cnc-ny-year" aria-hidden="true">
          {transition.digits.map((item) =>
            item.index === eclipseIndex ? (
              <EclipseZero key={item.index} />
            ) : (
              <DigitSlot
                key={item.index}
                item={item}
                changeOrder={Math.max(0, changedIndices.indexOf(item.index))}
                turned={yearTurned}
              />
            ),
          )}
        </div>

        <div className="cnc-ny-greeting-block" aria-live="polite">
          <h2 className="cnc-ny-title">{copy.greetingTitle}</h2>
          <p className="cnc-ny-subtitle">{copy.greetingSubtitle}</p>
        </div>
      </div>
    </div>
  );
}

export interface NewYearCelebrationOverlayProps {
  now?: Date;
  forcePreviewYear?: number;
  onComplete?: () => void;
}

type ActiveCelebrationState = Omit<NewYearCelebrationViewProps, 'onSkip'>;

function detectPrefersReducedMotion(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Self-contained Annual January 1st New Year Intro Overlay.
 * Evaluates client local date & `localStorage` strictly inside `useEffect`
 * so SSR and initial hydration always render `null` (zero hydration mismatch).
 */
export function NewYearCelebrationOverlay({
  now,
  forcePreviewYear,
  onComplete,
}: NewYearCelebrationOverlayProps) {
  const [active, setActive] = useState<ActiveCelebrationState | null>(null);
  const controllerRef = useRef<NewYearCelebrationController | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const trigger = resolveNewYearCelebrationTrigger({
      now: now ?? new Date(),
      search: window.location?.search ?? '',
      forcePreviewYear,
    });

    if (!trigger.shouldShow || trigger.newYear === null) {
      return;
    }

    const reducedMotion = detectPrefersReducedMotion();
    const transition = computeYearTransition(trigger.newYear);
    let visualStage: NewYearVisualStage = 'enter';
    let manualExit = false;

    const show = (stage: NewYearCelebrationStage) => {
      if (stage !== 'exit') {
        visualStage = stage;
      }
      setActive({ transition, stage, visualStage, manualExit, reducedMotion });
    };

    const controller = createNewYearCelebrationController({
      newYear: trigger.newYear,
      isPreview: trigger.isPreview,
      reducedMotion,
      onStageChange: show,
      onFinish: () => {
        controllerRef.current = null;
        setActive(null);
        onCompleteRef.current?.();
      },
    });

    const dismiss = () => {
      if (controller.getStage() === 'exit') return;
      manualExit = true;
      controller.dismiss();
    };
    controllerRef.current = { ...controller, dismiss };

    show('enter');
    // Count from the first painted frame. A slow hydration would otherwise let
    // the stage timers run ahead of the CSS animations they are paired with.
    let rafId = window.requestAnimationFrame(() => {
      rafId = window.requestAnimationFrame(controller.start);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      controller.dispose();
      controllerRef.current = null;
      setActive(null);
    };
  }, [forcePreviewYear, now]);

  const handleSkip = useCallback(() => {
    controllerRef.current?.dismiss();
  }, []);

  if (!active) {
    return null;
  }

  return <NewYearCelebrationView {...active} onSkip={handleSkip} />;
}

export default NewYearCelebrationOverlay;
