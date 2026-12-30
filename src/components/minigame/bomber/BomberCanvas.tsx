'use client';

import React, { useEffect, useRef } from 'react';

import type { BomberMatchController } from '@/lib/minigame/bomber/matchController';

import { BomberStage } from '@/components/minigame/bomber/BomberStage';

export interface BomberCanvasProps {
  controller: BomberMatchController;
}

export const BomberCanvas = React.memo(function BomberCanvas({
  controller,
}: BomberCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = new BomberStage(canvas, controller);
    stage.start();
    return () => {
      stage.stop();
    };
  }, [controller]);

  return (
    <div className="bomber-canvas-frame">
      <canvas
        ref={canvasRef}
        aria-label="Bàn đấu Đặt Boom Đại Chiến HD"
        className="block h-full w-full touch-none select-none"
      />
    </div>
  );
});
