import type { BomberMatchController } from '@/lib/minigame/bomber/matchController';

import { renderBomberFrame } from '@/components/minigame/bomber/BomberCanvasRenderer';
import { BomberParticleSystem } from '@/components/minigame/bomber/BomberParticles';
import { prewarmBomberSprites } from '@/components/minigame/bomber/BomberSpriteAtlas';
import { FrameGovernor } from '@/components/minigame/gunny/frameGovernor';

export class BomberStage {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly controller: BomberMatchController;
  private readonly fx = new BomberParticleSystem();
  private readonly governor = new FrameGovernor();

  private rafId: number | null = null;
  private lastTs = 0;
  private visible = true;
  private pageVisible = true;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private cssWidth = 750;
  private cssHeight = 550;

  constructor(canvas: HTMLCanvasElement, controller: BomberMatchController) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D context for BomberStage');
    }
    this.canvas = canvas;
    this.ctx = ctx;
    this.controller = controller;
  }

  public start(): void {
    this.canvas.dataset.bmArena = 'on';
    prewarmBomberSprites();
    this.updateCanvasSize();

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

    this.syncLoop();
  }

  public stop(): void {
    delete this.canvas.dataset.bmArena;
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
    this.fx.reset();
  }

  private onVisibilityChange = (): void => {
    this.pageVisible = !document.hidden;
    this.syncLoop();
  };

  private updateCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 750));
    const h = Math.max(220, Math.round(rect.height || 550));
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

  private frame = (nowMs: number): void => {
    this.rafId = null;
    const dtMs = Math.max(1, Math.min(60, nowMs - this.lastTs));
    this.lastTs = nowMs;

    if (this.governor.sample(dtMs)) {
      this.updateCanvasSize();
    }

    const dtSec = dtMs / 1000;
    this.fx.update(dtSec, this.controller.state.mapId);

    if (this.fx.hitstopTimer <= 0) {
      this.controller.tick(dtSec, nowMs);
    }

    const events = this.controller.drainFxEvents();
    if (events.length > 0) {
      this.fx.consumeEvents(events);
    }

    const scaleX = this.canvas.width / this.cssWidth;
    const scaleY = this.canvas.height / this.cssHeight;
    this.ctx.save();
    this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    renderBomberFrame(
      this.ctx,
      this.cssWidth,
      this.cssHeight,
      this.controller.state,
      this.fx,
      nowMs / 1000,
    );
    this.ctx.restore();

    if (this.visible && this.pageVisible) {
      this.rafId = requestAnimationFrame(this.frame);
    }
  };
}
