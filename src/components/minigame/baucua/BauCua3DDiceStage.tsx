'use client';

import { Eye, Hand, Sparkles } from 'lucide-react';
import React, { useRef, useState } from 'react';

import {
  BAU_CUA_ASSETS,
  BAU_CUA_FACE_SPECS,
} from '@/lib/minigame/baucua/rules';
import { playBauCuaSfx } from '@/lib/minigame/baucua/soundFx';
import {
  type BauCuaFace,
  type BauCuaRoundEvent,
  BAU_CUA_FACES,
} from '@/lib/minigame/baucua/types';

export type BauCuaBowlVisualStage =
  | 'docked'
  | 'shaking'
  | 'peeking'
  | 'revealed';

export interface BauCua3DDiceStageProps {
  visualStage: BauCuaBowlVisualStage;
  dice: [BauCuaFace, BauCuaFace, BauCuaFace] | null;
  rollCount: number;
  isTriple: boolean;
  luckyMascot: BauCuaFace;
  roundEvent: BauCuaRoundEvent;
  onRevealComplete: () => void;
}

const FACE_TARGET_ANGLES: Record<BauCuaFace, { rx: number; ry: number }> = {
  bau: { rx: 0, ry: 0 },
  cua: { rx: 0, ry: -90 },
  tom: { rx: 0, ry: -180 },
  ca: { rx: 0, ry: 90 },
  ga: { rx: -90, ry: 0 },
  nai: { rx: 90, ry: 0 },
};

const MAX_PEEK_DRAG_PX = 152;
const REVEAL_THRESHOLD = 0.55;

export function BauCua3DDiceStage({
  visualStage,
  dice,
  rollCount,
  isTriple,
  luckyMascot,
  roundEvent,
  onRevealComplete,
}: BauCua3DDiceStageProps) {
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [dragging, setDragging] = useState(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastBeatStepRef = useRef(0);
  const revealedLockRef = useRef(false);

  const effectiveDice: [BauCuaFace, BauCuaFace, BauCuaFace] = dice ?? [
    'bau',
    'cua',
    'tom',
  ];

  const dragDist = Math.hypot(dragOffset.x, dragOffset.y);
  const peekRatio =
    visualStage === 'peeking'
      ? Math.min(1, dragDist / MAX_PEEK_DRAG_PX)
      : visualStage === 'revealed'
        ? 1
        : 0;

  const triggerOpenNow = () => {
    if (visualStage !== 'peeking' || revealedLockRef.current) return;
    revealedLockRef.current = true;
    setDragging(false);
    setDragOffset({ x: 0, y: 0 });
    pointerStartRef.current = null;
    playBauCuaSfx('bowl_whoosh');
    onRevealComplete();
  };

  // Reset lock when returning to peeking on a new roll
  if (visualStage !== 'peeking' && revealedLockRef.current) {
    revealedLockRef.current = false;
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (visualStage !== 'peeking' || revealedLockRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    lastBeatStepRef.current = 0;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !pointerStartRef.current || visualStage !== 'peeking') {
      return;
    }
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(MAX_PEEK_DRAG_PX * 1.18, dist);
    const ratio = clampedDist / (dist || 1);
    const nx = dx * ratio;
    const ny = dy * ratio;
    setDragOffset({ x: nx, y: ny });

    const progress = Math.min(1, clampedDist / MAX_PEEK_DRAG_PX);
    const beatStep = Math.floor(progress * 4);
    if (beatStep > lastBeatStepRef.current && progress < REVEAL_THRESHOLD) {
      lastBeatStepRef.current = beatStep;
      playBauCuaSfx('peek_heartbeat');
    }

    if (progress >= REVEAL_THRESHOLD) {
      triggerOpenNow();
    }
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    pointerStartRef.current = null;
    if (peekRatio >= REVEAL_THRESHOLD) {
      triggerOpenNow();
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const bowlClass =
    visualStage === 'shaking'
      ? 'bc-bowl-layer bc-bowl-layer--shaking'
      : visualStage === 'revealed'
        ? 'bc-bowl-layer bc-bowl-layer--launched'
        : visualStage === 'docked'
          ? 'bc-bowl-layer bc-bowl-layer--docked'
          : dragging
            ? 'bc-bowl-layer bc-bowl-layer--peeking bc-bowl-layer--dragging'
            : 'bc-bowl-layer bc-bowl-layer--peeking';

  const bowlInlineStyle: React.CSSProperties | undefined =
    visualStage === 'peeking'
      ? {
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(${(
            1 +
            peekRatio * 0.05
          ).toFixed(3)}) rotateZ(${(dragOffset.x * 0.13).toFixed(1)}deg)`,
        }
      : undefined;

  const isGoldenDieRound = roundEvent === 'golden_die';

  return (
    <div
      className={`relative flex flex-col items-center justify-center py-2 ${
        visualStage === 'shaking' ? 'bc-stage-camera-shake' : ''
      }`}
    >
      {/* Top Status Pill above Plate */}
      <div className="mb-1.5 flex min-h-[28px] flex-wrap items-center justify-center gap-2">
        {visualStage === 'shaking' ? (
          <span className="inline-flex animate-pulse items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-500/25 px-3 py-1 text-xs font-black text-amber-100 shadow-md">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đang lắc bát 3D...</span>
          </span>
        ) : visualStage === 'peeking' ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-rose-950/90 px-3 py-1 text-xs font-black text-amber-200 shadow-md">
            <Hand className="h-3.5 w-3.5 animate-bounce" aria-hidden="true" />
            <span>
              Kéo bát để Nặn Bát ({Math.round(peekRatio * 100)}%) hoặc bấm Mở
              Ngay!
            </span>
          </span>
        ) : visualStage === 'revealed' && dice ? (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {dice.map((face, idx) => (
              <span
                key={`${face}-${idx}`}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-black shadow-sm ${
                  isGoldenDieRound && idx === 2
                    ? 'border-yellow-300 bg-yellow-400 text-slate-950'
                    : face === luckyMascot
                      ? 'border-amber-300 bg-amber-500/30 text-amber-100'
                      : 'border-white/25 bg-black/45 text-white'
                }`}
              >
                <img
                  src={BAU_CUA_FACE_SPECS[face].imageUrl}
                  alt={BAU_CUA_FACE_SPECS[face].nameVi}
                  width={16}
                  height={16}
                  className="h-4 w-4 rounded object-contain"
                />
                <span>{BAU_CUA_FACE_SPECS[face].nameVi}</span>
                {isGoldenDieRound && idx === 2 ? (
                  <span className="rounded bg-slate-950/20 px-1 text-[9px]">
                    x2
                  </span>
                ) : null}
              </span>
            ))}
            {isTriple ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 px-2.5 py-0.5 text-xs font-black text-slate-950 shadow-lg">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>TAM BẢO x3!</span>
              </span>
            ) : null}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-black/35 px-3 py-1 text-xs font-bold text-amber-100/90">
            <Sparkles
              className="h-3.5 w-3.5 text-amber-300"
              aria-hidden="true"
            />
            <span>
              Linh Vật Ván Này:{' '}
              <strong className="text-amber-300">
                {BAU_CUA_FACE_SPECS[luckyMascot].nameVi} (+1x)
              </strong>
            </span>
          </span>
        )}
      </div>

      {/* 3D Porcelain Plate + 3 Real CSS 3D Cubes + Interactive Bowl */}
      <div className="bc-plate-stage" aria-label="Sân khấu lắc bát Bầu Cua 3D">
        <div className="bc-plate-disc">
          <img
            src={BAU_CUA_ASSETS.plate}
            alt="Đĩa sứ Bầu Cua"
            width={340}
            height={260}
            className="bc-plate-img"
          />

          <div className="bc-dice-cluster">
            {effectiveDice.map((face, idx) => {
              const angles = FACE_TARGET_ANGLES[face];
              const spinBoost = Math.max(1, rollCount) * 360;
              const cubeTransform =
                visualStage === 'shaking'
                  ? undefined
                  : `rotateX(${angles.rx + spinBoost}deg) rotateY(${
                      angles.ry + spinBoost + idx * 360
                    }deg)`;
              const isGolden = isGoldenDieRound && idx === 2;

              return (
                <div
                  key={`die-${idx}`}
                  className={`bc-die-slot bc-die-slot--${idx} ${
                    isGolden ? 'bc-die-slot--golden' : ''
                  }`}
                >
                  {isGolden ? <div className="bc-golden-aura" /> : null}
                  <div className="bc-die-shadow" />
                  <div
                    className={`bc-die-cube ${
                      visualStage === 'shaking' ? 'bc-die-cube--shaking' : ''
                    }`}
                    style={
                      cubeTransform ? { transform: cubeTransform } : undefined
                    }
                  >
                    {BAU_CUA_FACES.map((f) => (
                      <div
                        key={f}
                        className={`bc-die-face bc-die-face--${f}`}
                      >
                        <img
                          src={BAU_CUA_FACE_SPECS[f].imageUrl}
                          alt={BAU_CUA_FACE_SPECS[f].nameVi}
                          width={64}
                          height={64}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ceramic Bowl Overlay (Draggable during Peeking / Nặn Bát) */}
        <div
          role={visualStage === 'peeking' ? 'button' : undefined}
          tabIndex={visualStage === 'peeking' ? 0 : undefined}
          aria-label={
            visualStage === 'peeking'
              ? 'Kéo bát để nặn bát hoặc nhấn Enter để mở ngay'
              : undefined
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              triggerOpenNow();
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={bowlClass}
          style={bowlInlineStyle}
        >
          <img
            src={BAU_CUA_ASSETS.bowl}
            alt="Bát gốm lắc Bầu Cua 3D"
            width={280}
            height={280}
            className="bc-bowl-img"
            draggable={false}
          />
        </div>
      </div>

      {/* Peek Controls Bar (Only during Nặn Bát) */}
      {visualStage === 'peeking' ? (
        <div className="mt-1 flex flex-col items-center gap-2">
          <div className="h-2 w-48 overflow-hidden rounded-full border border-amber-400/40 bg-black/50">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400 transition-all duration-75"
              style={{ width: `${Math.min(100, Math.round((peekRatio / REVEAL_THRESHOLD) * 100))}%` }}
            />
          </div>
          <button
            type="button"
            onClick={triggerOpenNow}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/35 transition hover:brightness-110 active:scale-95"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Mở Ngay!</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
