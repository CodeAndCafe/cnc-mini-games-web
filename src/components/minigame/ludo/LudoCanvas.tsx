'use client';

import React, { useEffect, useRef } from 'react';

import type { LudoMatchController } from '@/lib/minigame/ludo/matchController';

import { LudoStage } from '@/components/minigame/ludo/LudoStage';

export interface LudoCanvasProps {
  controller: LudoMatchController;
}

export const LudoCanvas = React.memo(function LudoCanvas({
  controller,
}: LudoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = new LudoStage(canvas, controller);
    stage.start();
    return () => {
      stage.stop();
    };
  }, [controller]);

  return (
    <div className="ludo-board-frame">
      <canvas
        ref={canvasRef}
        aria-label="Bàn cờ Cờ Cá Ngựa HD 60fps"
        className="block h-full w-full touch-none select-none"
      />
    </div>
  );
});
