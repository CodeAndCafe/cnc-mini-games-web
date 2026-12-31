'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  type NewYearCelebrationController,
  type NewYearCelebrationStage,
  type YearTransition,
  buildDigitRollSequence,
  computeYearTransition,
  createNewYearCelebrationController,
  getNewYearCopyVi,
  resolveNewYearCelebrationTrigger,
} from '@/lib/new-year-celebration';

interface ConfettiSpec {
  id: number;
  x: string;
  y: string;
  rot: string;
  w: string;
  h: string;
  r: string;
  bg: string;
  glow: string;
  delay: string;
  dur: string;
}

const CONFETTI_PALETTE: ReadonlyArray<{ bg: string; glow: string }> = [
  { bg: '#fde047', glow: 'rgba(253, 224, 71, 0.65)' },
  { bg: '#f59e0b', glow: 'rgba(245, 158, 11, 0.6)' },
  { bg: '#fb7185', glow: 'rgba(251, 113, 133, 0.55)' },
  { bg: '#34d399', glow: 'rgba(52, 211, 153, 0.55)' },
  { bg: '#fff3c4', glow: 'rgba(255, 243, 196, 0.65)' },
  { bg: '#ef4444', glow: 'rgba(239, 68, 68, 0.5)' },
];

// Deterministic GPU-composited radial confetti & golden spark coordinates
const CONFETTI_BURST_SPECS: ReadonlyArray<ConfettiSpec> = Array.from(
  { length: 24 },
  (_, idx) => {
    const angle = (Math.PI * 2 * idx) / 24 + (idx % 2 === 0 ? 0.08 : -0.06);
    const radius = 115 + (idx % 4) * 46;
    const dx = Math.round(Math.cos(angle) * radius);
    const dy = Math.round(Math.sin(angle) * radius * 0.84 - 22);
    const palette = CONFETTI_PALETTE[idx % CONFETTI_PALETTE.length];
    const isSpark = idx % 3 === 0;
    return {
      id: idx,
      x: `${dx}px`,
      y: `${dy}px`,
      rot: `${(idx % 2 === 0 ? 1 : -1) * (150 + (idx % 5) * 45)}deg`,
      w: isSpark ? '7px' : '9px',
      h: isSpark ? '7px' : '15px',
      r: isSpark ? '9999px' : '2px',
      bg: palette.bg,
      glow: palette.glow,
      delay: `${(idx % 6) * 32}ms`,
      dur: `${1180 + (idx % 4) * 140}ms`,
    };
  },
);

export interface NewYearCelebrationViewProps {
  transition: YearTransition;
  stage: NewYearCelebrationStage;
  reducedMotion: boolean;
  onSkip: () => void;
}

/**
 * Pure presentational view for the Annual January 1st New Year Intro Overlay.
 * Exported separately so SSR & stage-by-stage markup tests can verify every
 * stage (`enter`, `sweep`, `roll`, `celebrate`, `exit`) deterministically.
 */
export function NewYearCelebrationView({
  transition,
  stage,
  reducedMotion,
  onSkip,
}: NewYearCelebrationViewProps) {
  const copy = useMemo(
    () => getNewYearCopyVi(transition.oldYear, transition.newYear),
    [transition.oldYear, transition.newYear],
  );

  const showCelebration = stage === 'celebrate' || stage === 'exit';
  const showConfetti = !reducedMotion && stage === 'celebrate';

  let changeOrder = 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.dialogAriaLabel}
      data-testid="new-year-celebration-overlay"
      data-stage={stage}
      data-old-year={String(transition.oldYear)}
      data-new-year={String(transition.newYear)}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="cnc-ny-overlay"
    >
      <div className="cnc-ny-aura" aria-hidden="true" />

      <button
        type="button"
        onClick={onSkip}
        className="cnc-ny-skip-btn"
        aria-label={copy.skipLabel}
      >
        {copy.skipLabel}
      </button>

      {showConfetti ? (
        <div className="cnc-ny-confetti-layer" aria-hidden="true">
          {CONFETTI_BURST_SPECS.map((piece) => (
            <span
              key={piece.id}
              className="cnc-ny-confetti-piece"
              style={
                {
                  '--c-x': piece.x,
                  '--c-y': piece.y,
                  '--c-rot': piece.rot,
                  '--c-w': piece.w,
                  '--c-h': piece.h,
                  '--c-r': piece.r,
                  '--c-bg': piece.bg,
                  '--c-glow': piece.glow,
                  '--c-delay': piece.delay,
                  '--c-dur': piece.dur,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      ) : null}

      <div className="cnc-ny-stage-shell">
        <div className="cnc-ny-pill-slot">
          {showCelebration ? (
            <span className="cnc-ny-pill cnc-ny-pill--celebrate">
              <span aria-hidden="true">✦</span>
              <span>{copy.dateBadge}</span>
              <span aria-hidden="true">✦</span>
            </span>
          ) : (
            <span className="cnc-ny-pill cnc-ny-pill--farewell">
              {copy.farewellPill}
            </span>
          )}
        </div>

        <div
          className="cnc-ny-year-stage"
          aria-label={
            showCelebration
              ? String(transition.newYear)
              : String(transition.oldYear)
          }
        >
          <div className="cnc-ny-shockwave" aria-hidden="true" />
          <div className="cnc-ny-blade" aria-hidden="true" />
          <div className="cnc-ny-sheen" aria-hidden="true" />

          {transition.digits.map((digit) => {
            const currentChangeOrder = digit.changed ? changeOrder : 0;
            if (digit.changed) {
              changeOrder += 1;
            }

            if (!digit.changed) {
              return (
                <div
                  key={digit.index}
                  className="cnc-ny-digit-card"
                  data-changed="false"
                  data-digit-index={digit.index}
                  style={
                    { '--digit-index': digit.index } as React.CSSProperties
                  }
                >
                  <span className="cnc-ny-digit-glyph">{digit.newDigit}</span>
                </div>
              );
            }

            if (reducedMotion) {
              return (
                <div
                  key={digit.index}
                  className="cnc-ny-digit-card"
                  data-changed="true"
                  data-digit-index={digit.index}
                  data-locked={showCelebration ? 'true' : 'false'}
                  style={
                    { '--digit-index': digit.index } as React.CSSProperties
                  }
                >
                  <span className="cnc-ny-digit-glyph">
                    {showCelebration ? digit.newDigit : digit.oldDigit}
                  </span>
                </div>
              );
            }

            const reelStrip = buildDigitRollSequence(
              digit.oldDigit,
              digit.newDigit,
              1,
            );
            const showOldFling = stage === 'enter' || stage === 'sweep';
            const showReel =
              stage === 'roll' || stage === 'celebrate' || stage === 'exit';

            return (
              <div
                key={digit.index}
                className="cnc-ny-digit-card"
                data-changed="true"
                data-digit-index={digit.index}
                data-locked={showCelebration ? 'true' : 'false'}
                style={
                  {
                    '--digit-index': digit.index,
                    '--change-order': currentChangeOrder,
                  } as React.CSSProperties
                }
              >
                {showOldFling ? (
                  <span
                    className={`cnc-ny-digit-glyph cnc-ny-digit-old${
                      stage === 'sweep' ? ' cnc-ny-digit-old--swept' : ''
                    }`}
                  >
                    {digit.oldDigit}
                  </span>
                ) : null}

                {showReel ? (
                  <div className="cnc-ny-reel-window">
                    <div
                      className={`cnc-ny-reel-strip ${
                        stage === 'roll'
                          ? 'cnc-ny-reel-strip--rolling'
                          : 'cnc-ny-reel-strip--settled'
                      }`}
                      style={
                        {
                          '--reel-count': reelStrip.length,
                          '--change-order': currentChangeOrder,
                        } as React.CSSProperties
                      }
                    >
                      {reelStrip.map((glyph, stripIdx) => (
                        <span
                          key={`${digit.index}-${stripIdx}`}
                          className="cnc-ny-reel-cell cnc-ny-digit-glyph"
                        >
                          {glyph}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <div
          className={`cnc-ny-greeting${
            showCelebration ? ' cnc-ny-greeting--visible' : ''
          }`}
          aria-live="polite"
        >
          {showCelebration ? (
            <>
              <h2 className="cnc-ny-greeting-title">{copy.greetingTitle}</h2>
              <p className="cnc-ny-greeting-subtitle">
                {copy.greetingSubtitle}
              </p>
            </>
          ) : null}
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

interface ActiveCelebrationState {
  transition: YearTransition;
  stage: NewYearCelebrationStage;
  reducedMotion: boolean;
}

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

    const controller = createNewYearCelebrationController({
      newYear: trigger.newYear,
      isPreview: trigger.isPreview,
      reducedMotion,
      onStageChange: (nextStage) => {
        setActive({
          transition,
          stage: nextStage,
          reducedMotion,
        });
      },
      onFinish: () => {
        controllerRef.current = null;
        setActive(null);
        onCompleteRef.current?.();
      },
    });

    controllerRef.current = controller;
    controller.start();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        controller.dismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [forcePreviewYear, now]);

  const handleSkip = useCallback(() => {
    controllerRef.current?.dismiss();
  }, []);

  if (!active) {
    return null;
  }

  return (
    <NewYearCelebrationView
      transition={active.transition}
      stage={active.stage}
      reducedMotion={active.reducedMotion}
      onSkip={handleSkip}
    />
  );
}

export default NewYearCelebrationOverlay;
