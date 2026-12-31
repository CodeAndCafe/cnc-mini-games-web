import type { LudoMatchController } from '@/lib/minigame/ludo/matchController';

import { FrameGovernor } from '@/components/minigame/gunny/frameGovernor';
import { LudoAnimationTimeline } from '@/components/minigame/ludo/LudoAnimations';
import type { Ludo2DStageMode } from '@/components/minigame/ludo/ludoBoardGeometry25d';
import {
  hitTestLudoBoard,
  renderLudoFrame,
} from '@/components/minigame/ludo/LudoBoardRenderer';
import { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export class LudoStage {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly controller: LudoMatchController;
  private readonly timeline = new LudoAnimationTimeline();
  private readonly fx = new LudoParticleSystem();
  private readonly governor = new FrameGovernor();

  private mode: Ludo2DStageMode;
  private rafId: number | null = null;
  private lastTs = 0;
  private visible = true;
  private pageVisible = true;
  private reducedMotion = false;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private cssWidth = 620;
  private cssHeight = 620;

  constructor(
    canvas: HTMLCanvasElement,
    controller: LudoMatchController,
    mode: Ludo2DStageMode = '2d',
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for LudoStage');
    }
    this.canvas = canvas;
    this.ctx = ctx;
    this.controller = controller;
    this.mode = mode;
  }

  public setMode(mode: Ludo2DStageMode): void {
    this.mode = mode;
  }

  public start(): void {
    this.canvas.dataset.ludoArena = 'on';
    this.updateCanvasSize();

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      this.resizeObserver.observe(this.canvas);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          this.visible = entries.some((e) => e.isIntersecting);
          this.syncLoop();
        },
        { threshold: 0.05 },
      );
      this.observer.observe(this.canvas);
    }

    if (typeof document !== 'undefined') {
      this.pageVisible = !document.hidden;
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);

    this.syncLoop();
  }

  public stop(): void {
    delete this.canvas.dataset.ludoArena;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.observer?.disconnect();
    this.observer = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.timeline.reset();
    this.fx.reset();
  }

  private onVisibilityChange = (): void => {
    this.pageVisible = !document.hidden;
    this.syncLoop();
  };

  private getCanvasLocalCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.timeline.isBusy) return;
    const { x, y } = this.getCanvasLocalCoords(e);
    const hit = hitTestLudoBoard(
      x,
      y,
      this.cssWidth,
      this.cssHeight,
      this.controller.state,
      this.controller.myActorId,
      this.mode,
    );
    if (hit && hit.kind === 'dice_tray') {
      this.canvas.style.cursor = 'pointer';
      this.controller.setHoveredHorse(null);
    } else if (hit && hit.horseIndex !== undefined) {
      this.canvas.style.cursor = 'pointer';
      this.controller.setHoveredHorse(`${hit.color}:${hit.horseIndex}`);
    } else {
      this.canvas.style.cursor = 'default';
      this.controller.setHoveredHorse(null);
    }
  };

  private onPointerLeave = (): void => {
    this.canvas.style.cursor = 'default';
    this.controller.setHoveredHorse(null);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.timeline.isBusy) return;
    const { x, y } = this.getCanvasLocalCoords(e);
    const hit = hitTestLudoBoard(
      x,
      y,
      this.cssWidth,
      this.cssHeight,
      this.controller.state,
      this.controller.myActorId,
      this.mode,
    );
    if (!hit) return;
    if (hit.kind === 'dice_tray') {
      void this.controller.rollDice();
      return;
    }
    if (hit.kind === 'move_target' && hit.moveId) {
      void this.controller.executeMove(hit.moveId);
      return;
    }
    if (hit.kind === 'horse' && hit.horseIndex !== undefined) {
      this.controller.selectHorseByIndex(hit.horseIndex);
    }
  };

  private updateCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 620));
    const h = Math.max(280, Math.round(rect.height || 620));
    this.cssWidth = w;
    this.cssHeight = h;
    const dpr = Math.min(2, window.devicePixelRatio || 1) * this.governor.scale;
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private syncLoop(): void {
    const shouldRun = this.visible && this.pageVisible;
    if (shouldRun && this.rafId === null) {
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.frame);
    } else if (!shouldRun && this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private skippedIdle = false;

  private frame = (nowMs: number): void => {
    this.rafId = null;
    const dtMs = Math.max(1, Math.min(60, nowMs - this.lastTs));
    this.lastTs = nowMs;

    const resized = this.governor.sample(dtMs);
    if (resized) {
      this.updateCanvasSize();
    }

    const dtSec = dtMs / 1000;

    // Drain any new logical events into the animation timeline
    const newEvents = this.controller.drainAnimationEvents();
    if (newEvents.length > 0) {
      this.timeline.enqueueEvents(newEvents, this.fx, this.reducedMotion);
    }

    // Update particles & hitstop; pause timeline briefly during 80ms capture hitstop
    const fireworksActive =
      this.controller.state.phase === 'finished' && !this.reducedMotion;
    this.fx.update(dtSec, fireworksActive);
    if (this.fx.hitstopTimer <= 0) {
      this.timeline.update(dtSec, this.controller.animSpeed, this.fx);
    }
    this.controller.setAnimatingState(this.timeline.isBusy);

    // Idle board: only soft highlights pulse, so every second frame is enough.
    const moving =
      resized ||
      this.timeline.isBusy ||
      newEvents.length > 0 ||
      fireworksActive ||
      this.fx.particles.length > 0 ||
      this.fx.shockwaves.length > 0 ||
      this.fx.ribbons.length > 0 ||
      this.fx.shakeTime > 0;
    this.skippedIdle = !moving && !this.skippedIdle;
    if (this.skippedIdle) {
      if (this.visible && this.pageVisible) {
        this.rafId = requestAnimationFrame(this.frame);
      }
      return;
    }

    const hud = this.controller.getHud();
    const previewMove = this.controller.getPreviewMove();

    const scaleX = this.canvas.width / this.cssWidth;
    const scaleY = this.canvas.height / this.cssHeight;
    this.ctx.save();
    this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    renderLudoFrame(
      this.ctx,
      this.cssWidth,
      this.cssHeight,
      this.controller.state,
      this.timeline,
      this.fx,
      previewMove,
      this.controller.myActorId,
      hud.hoveredHorseKey,
      nowMs / 1000,
      this.mode,
    );
    this.ctx.restore();

    if (this.visible && this.pageVisible) {
      this.rafId = requestAnimationFrame(this.frame);
    }
  };
}
