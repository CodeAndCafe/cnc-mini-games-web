'use client';

import React, { lazy, Suspense, useEffect, useRef } from 'react';

import type { LudoMatchController } from '@/lib/minigame/ludo/matchController';
import type { LudoCameraMode } from '@/lib/minigame/ludo/types';

import type { Ludo2DStageMode } from '@/components/minigame/ludo/ludoBoardGeometry25d';
import { LudoStage } from '@/components/minigame/ludo/LudoStage';

const LazyLudoBoardWebGL3D = lazy(
  () => import('@/components/minigame/ludo/board3d/LudoBoardWebGL3D'),
);

export interface LudoCanvasProps {
  controller: LudoMatchController;
  cameraMode?: LudoCameraMode;
  onWebGLFallback?: () => void;
}

const Ludo2DCanvasSurface = React.memo(function Ludo2DCanvasSurface({
  controller,
  stageMode,
}: {
  controller: LudoMatchController;
  stageMode: Ludo2DStageMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<LudoStage | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = new LudoStage(canvas, controller, stageMode);
    stageRef.current = stage;
    stage.start();
    return () => {
      stage.stop();
      stageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller]);

  useEffect(() => {
    stageRef.current?.setMode(stageMode);
  }, [stageMode]);

  return (
    <div className="ludo-board-frame">
      <canvas
        ref={canvasRef}
        aria-label={
          stageMode === '2.5d'
            ? 'Bàn cờ Cờ Cá Ngựa 2.5D Nghiêng 60fps'
            : 'Bàn cờ Cờ Cá Ngựa 2D Vuông Góc 60fps'
        }
        className="block h-full w-full touch-none select-none"
      />
    </div>
  );
});

export const LudoCanvas = React.memo(function LudoCanvas({
  controller,
  cameraMode = '3d',
  onWebGLFallback,
}: LudoCanvasProps) {
  if (cameraMode === '3d') {
    return (
      <Suspense
        fallback={
          <div className="ludo-board-frame flex items-center justify-center text-xs font-bold text-amber-200">
            Đang dựng bàn cờ 3D Thực Tế...
          </div>
        }
      >
        <LazyLudoBoardWebGL3D
          controller={controller}
          onWebGLUnavailable={() => onWebGLFallback?.()}
        />
      </Suspense>
    );
  }

  return (
    <Ludo2DCanvasSurface
      controller={controller}
      stageMode={cameraMode === '2.5d' ? '2.5d' : '2d'}
    />
  );
});
