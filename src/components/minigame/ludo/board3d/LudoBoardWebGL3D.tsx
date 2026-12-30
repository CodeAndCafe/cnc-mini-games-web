'use client';

import { Compass, RotateCw } from 'lucide-react';
import React, { useCallback, useEffect, useRef } from 'react';

import type { LudoMatchController } from '@/lib/minigame/ludo/matchController';

import {
  type Ludo3DEngineHandle,
  type Ludo3DRibbonOverlay,
  createLudoWebGL3DEngine,
} from '@/components/minigame/ludo/board3d/ludo3dScene';

const DRAG_CLICK_THRESHOLD_PX = 6;

export interface LudoBoardWebGL3DProps {
  controller: LudoMatchController;
  onWebGLUnavailable: () => void;
}

export const LudoBoardWebGL3D = React.memo(function LudoBoardWebGL3D({
  controller,
  onWebGLUnavailable,
}: LudoBoardWebGL3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Ludo3DEngineHandle | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const ribbonTextRef = useRef<HTMLSpanElement | null>(null);

  const onFallbackRef = useRef(onWebGLUnavailable);
  onFallbackRef.current = onWebGLUnavailable;

  const isVisibleRef = useRef(true);
  const rafIdRef = useRef<number | null>(null);
  const wakeLoopRef = useRef<() => void>(() => undefined);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 620, h: 620 });

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    lastX: number;
    lastY: number;
    totalMoved: number;
    pinchDist: number | null;
  }>({
    active: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
    totalMoved: 0,
    pinchDist: null,
  });

  // Zero-setState projected 3D celebration ribbon update
  const applyRibbonDom = useCallback((ribbon: Ludo3DRibbonOverlay) => {
    const el = ribbonRef.current;
    if (!el) return;
    if (!ribbon.visible || ribbon.opacity <= 0.04) {
      el.style.opacity = '0';
      return;
    }
    const cx = Math.max(72, Math.min(sizeRef.current.w - 72, ribbon.screenX));
    const cy = Math.max(36, Math.min(sizeRef.current.h - 48, ribbon.screenY));
    el.className = ribbon.comic
      ? 'pointer-events-none absolute left-0 top-0 z-20 rounded-xl border-2 border-amber-300 bg-rose-950/95 px-3.5 py-1 text-xs font-black text-amber-200 shadow-xl'
      : 'pointer-events-none absolute left-0 top-0 z-20 rounded-xl border border-amber-300/80 bg-slate-950/92 px-3 py-1 text-xs font-black text-amber-100 shadow-lg';
    el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    el.style.opacity = ribbon.opacity.toFixed(3);
    if (ribbonTextRef.current) {
      ribbonTextRef.current.textContent = ribbon.text;
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = createLudoWebGL3DEngine(canvas, controller, {
      onRibbonChange: applyRibbonDom,
    });
    if (!engine) {
      onFallbackRef.current();
      return;
    }

    engineRef.current = engine;
    canvas.dataset.ludoArena = 'on';

    const applyResize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(260, rect.width || 620);
      const h = Math.max(260, rect.height || w);
      sizeRef.current = { w, h };
      const rawDpr =
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      const maxDpr = w < 768 ? 1.35 : 1.75;
      engine.resize(w, h, Math.min(rawDpr, maxDpr));
    };

    const clearRaf = () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    const tick = (now: number) => {
      rafIdRef.current = null;
      if (!engineRef.current || document.hidden || !isVisibleRef.current) {
        return;
      }
      const animating = engineRef.current.stepAndRender(now);
      if (animating) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (document.hidden || !isVisibleRef.current) return;
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      }
    };
    wakeLoopRef.current = ensureLoop;

    applyResize();
    engine.stepAndRender(performance.now());

    // Subscribe to controller state updates so every roll/move/theme wakes 3D immediately
    const unsubController = controller.subscribe(() => {
      engine.markDirty();
      ensureLoop();
    });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        applyResize();
        engine.markDirty();
        ensureLoop();
      });
      ro.observe(container);
    }

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((e) => e.isIntersecting);
          isVisibleRef.current = visible;
          if (visible) {
            engine.markDirty();
            ensureLoop();
          } else {
            clearRaf();
          }
        },
        { threshold: 0.02 },
      );
      io.observe(container);
    }

    const onVisibilityChange = () => {
      if (document.hidden) clearRaf();
      else {
        engine.markDirty();
        ensureLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      clearRaf();
      onFallbackRef.current();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta =
        Math.sign(e.deltaY) * Math.min(1.6, Math.abs(e.deltaY) * 0.012);
      engine.zoomBy(delta);
      ensureLoop();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    ensureLoop();

    return () => {
      delete canvas.dataset.ludoArena;
      unsubController();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('wheel', onWheel);
      clearRaf();
      wakeLoopRef.current = () => undefined;
      ro?.disconnect();
      io?.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, [applyRibbonDom, controller]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        totalMoved: 0,
        pinchDist: null,
      };
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      dragRef.current.pinchDist = Math.hypot(
        pts[1].x - pts[0].x,
        pts[1].y - pts[0].y,
      );
      dragRef.current.totalMoved = DRAG_CLICK_THRESHOLD_PX + 10;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (dragRef.current.pinchDist !== null) {
        engine.zoomBy((dragRef.current.pinchDist - dist) * 0.032);
        wakeLoopRef.current();
      }
      dragRef.current.pinchDist = dist;
      return;
    }

    if (
      dragRef.current.active &&
      dragRef.current.pointerId === e.pointerId
    ) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.totalMoved += Math.hypot(dx, dy);

      if (dragRef.current.totalMoved > 2) {
        engine.orbitBy(-dx * 0.0074, dy * 0.0056);
        controller.setHoveredHorse(null);
        wakeLoopRef.current();
      }
      return;
    }

    if (e.pointerType === 'mouse' && !engine.isBusy()) {
      const rect = canvas.getBoundingClientRect();
      const hit = engine.pickAt(e.clientX - rect.left, e.clientY - rect.top);
      if (hit && hit.kind === 'dice_tray') {
        canvas.style.cursor = 'pointer';
        controller.setHoveredHorse(null);
      } else if (hit && hit.horseIndex !== undefined) {
        canvas.style.cursor = 'pointer';
        controller.setHoveredHorse(`${hit.color}:${hit.horseIndex}`);
      } else {
        canvas.style.cursor = 'grab';
        controller.setHoveredHorse(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    pointersRef.current.delete(e.pointerId);
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (pointersRef.current.size < 2) {
      dragRef.current.pinchDist = null;
    }

    if (
      dragRef.current.active &&
      dragRef.current.pointerId === e.pointerId
    ) {
      const wasClick = dragRef.current.totalMoved <= DRAG_CLICK_THRESHOLD_PX;
      dragRef.current.active = false;
      if (wasClick && canvas && engine && !engine.isBusy()) {
        const rect = canvas.getBoundingClientRect();
        const hit = engine.pickAt(e.clientX - rect.left, e.clientY - rect.top);
        if (hit?.kind === 'dice_tray') {
          void controller.rollDice();
        } else if (hit?.kind === 'move_target' && hit.moveId) {
          void controller.executeMove(hit.moveId);
        } else if (hit?.kind === 'horse' && hit.horseIndex !== undefined) {
          controller.selectHorseByIndex(hit.horseIndex);
        }
      }
    }
  };

  const handlePointerLeave = () => {
    controller.setHoveredHorse(null);
  };

  return (
    <div
      ref={containerRef}
      className="ludo-board-frame ludo-board-frame-3d"
      role="region"
      aria-label="Bàn cờ Cờ Cá Ngựa 3D Thực Tế WebGL2"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        aria-label="Khung hình 3D bàn cờ Cờ Cá Ngựa. Kéo để xoay góc nhìn, cuộn để thu phóng, bấm vào quân ngựa để di chuyển."
      />

      {/* Compact Top-Right 3D Camera Controls (>= 44x44px, zero GPU blur) */}
      <div
        className="pointer-events-auto absolute right-2 top-2 z-10 flex items-center gap-1.5"
        role="toolbar"
        aria-label="Điều khiển góc nhìn 3D Cờ Cá Ngựa"
      >
        <button
          type="button"
          onClick={() => {
            engineRef.current?.rotateQuarterTurn();
            wakeLoopRef.current();
          }}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-slate-950/92 px-2.5 text-xs font-bold text-amber-100 shadow-md transition hover:bg-slate-900"
          aria-label="Xoay bàn cờ 90 độ"
          title="Xoay 90°"
        >
          <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Xoay 90°</span>
        </button>

        <button
          type="button"
          onClick={() => {
            engineRef.current?.resetView();
            wakeLoopRef.current();
          }}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-slate-950/92 px-2.5 text-xs font-bold text-amber-100 shadow-md transition hover:bg-slate-900"
          aria-label="Đặt lại góc nhìn 3D mặc định"
          title="Đặt lại góc nhìn"
        >
          <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Đặt lại</span>
        </button>
      </div>

      {/* Zero-setState 3D Projected Event Callout Ribbon */}
      <div
        ref={ribbonRef}
        style={{ opacity: 0, pointerEvents: 'none' }}
        className="pointer-events-none absolute left-0 top-0 z-20"
        aria-hidden="true"
      >
        <span ref={ribbonTextRef} />
      </div>
    </div>
  );
});

export default LudoBoardWebGL3D;
