'use client';

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bomb,
  Hand,
  Radio,
} from 'lucide-react';
import React from 'react';

import type { BomberDirection } from '@/lib/minigame/bomber/types';

export interface BomberTouchControlsProps {
  hasThrow: boolean;
  hasRemote: boolean;
  onDirectionChange: (dir: BomberDirection | null) => void;
  onPlantBomb: () => void;
  onThrowBomb: () => void;
  onDetonateRemote: () => void;
}

export function BomberTouchControls({
  hasThrow,
  hasRemote,
  onDirectionChange,
  onPlantBomb,
  onThrowBomb,
  onDetonateRemote,
}: BomberTouchControlsProps) {
  const bindDir = (dir: BomberDirection) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onDirectionChange(dir);
    },
    onPointerUp: () => onDirectionChange(null),
    onPointerCancel: () => onDirectionChange(null),
    onPointerLeave: () => onDirectionChange(null),
  });

  return (
    <div className="bomber-touch-wrap mt-2 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/25 bg-slate-900/90 px-4 py-3 text-white lg:hidden">
      <div
        role="group"
        aria-label="Phím di chuyển cảm ứng"
        className="bomber-pad-left grid grid-cols-3 gap-1.5"
      >
        <div />
        <button
          type="button"
          aria-label="Đi lên"
          {...bindDir('up')}
          className="inline-flex h-12 w-12 select-none items-center justify-center rounded-xl border border-white/15 bg-slate-800 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Sang trái"
          {...bindDir('left')}
          className="inline-flex h-12 w-12 select-none items-center justify-center rounded-xl border border-white/15 bg-slate-800 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Đi xuống"
          {...bindDir('down')}
          className="inline-flex h-12 w-12 select-none items-center justify-center rounded-xl border border-white/15 bg-slate-800 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowDown className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Sang phải"
          {...bindDir('right')}
          className="inline-flex h-12 w-12 select-none items-center justify-center rounded-xl border border-white/15 bg-slate-800 active:bg-amber-500 active:text-slate-950"
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="bomber-pad-right flex items-center gap-2.5">
        {hasThrow ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onThrowBomb();
            }}
            className="inline-flex h-14 min-w-[60px] flex-col items-center justify-center rounded-2xl border border-violet-400/50 bg-violet-600/80 px-3 text-[11px] font-black text-white shadow-md active:scale-95"
          >
            <Hand className="h-4 w-4" aria-hidden="true" />
            <span>Ném</span>
          </button>
        ) : null}

        {hasRemote ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDetonateRemote();
            }}
            className="inline-flex h-14 min-w-[60px] flex-col items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-600/85 px-3 text-[11px] font-black text-white shadow-md active:scale-95"
          >
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>Nổ (E)</span>
          </button>
        ) : null}

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onPlantBomb();
          }}
          className="inline-flex h-16 w-16 flex-col items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/30 active:scale-95"
        >
          <Bomb className="h-6 w-6" aria-hidden="true" />
          <span>BOM</span>
        </button>
      </div>
    </div>
  );
}
