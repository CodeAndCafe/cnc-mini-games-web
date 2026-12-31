/**
 * Runs the Sky Garden canvas: image loading, the frame loop, touch gestures and effects.
 *
 * Shared byte for byte by the web client and the Android web shell, like skyScene.ts.
 * It keeps React out of the frame loop: components only call update() when their data changes.
 */

import { type BurstKind, type HudTargetKey, type HudTargetRectMap, SkyEffects } from './skyEffects';
import type { SceneCell, SceneInsets, SceneModel, SceneTheme } from './skyLayout';
import { SkyScene } from './skyScene';

export type SwipeMode = 'harvest' | 'water' | 'plant';

export interface StageAssets {
  sheets: Record<string, string>;
  backdrops: Record<SceneTheme, string>;
  props: string;
  shelf: string;
  wateringCan: SceneCell | null;
}

export interface StageState {
  model: SceneModel;
  selectedSlot: number;
  /** False while looking at a garden the player cannot work in. */
  canSwipe: boolean;
  sheetOpen: boolean;
  insets: SceneInsets;
}

export interface StageHandlers {
  onPlotTap?: (slot: number, x: number, y: number) => void;
  /** Finger held still on a plot: open every option for it. */
  onPlotHold?: (slot: number, x: number, y: number) => void;
  onSwipe?: (mode: SwipeMode, slots: number[]) => void;
  onSwipeStep?: (mode: SwipeMode, count: number) => void;
  onTierSwipe?: (direction: 1 | -1) => void;
  onDecorTap?: (slot: number) => void;
  onAirshipTap?: () => void;
  onVisitorTap?: () => void;
  onPetTap?: () => void;
  onSkyTap?: () => void;
  onHudArrive?: (key: HudTargetKey) => void;
  getHudTargets?: () => HudTargetRectMap;
}

export interface StageBurst {
  kind: BurstKind;
  slots?: number[];
  decorSlot?: number;
  label?: string;
  crop?: SceneCell;
}

const HOLD_MS = 420;
const DRAG_PX = 12;
const TIER_SWIPE_PX = 64;
const MAX_IMAGE_TRIES = 4;

function swipeModeFor(model: SceneModel, slot: number): SwipeMode | null {
  const p = model.plots[slot];
  if (!p || !p.pot) return null;
  if (!p.plant) return 'plant';
  if (p.ripe) return 'harvest';
  return p.watered ? null : 'water';
}

export class SkyStage {
  public handlers: StageHandlers = {};
  public readonly scene: SkyScene;
  public readonly effects = new SkyEffects();

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly assets: StageAssets;
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly retryTimers = new Set<number>();
  private readonly motionQuery: MediaQueryList | null;
  private readonly observer: ResizeObserver | null = null;

  private state: StageState | null = null;
  private raf = 0;
  private lastTs = 0;
  private lift = 0;
  private dpr = 1;
  private dprCap: number;
  private slowFrames = 0;
  private focused = -1;
  private destroyed = false;

  private holdTimer = 0;
  private drag = {
    id: -1,
    startX: 0,
    startY: 0,
    startSlot: -1,
    moved: false,
    held: false,
    mode: null as SwipeMode | null,
    slots: [] as number[],
  };

  constructor(canvas: HTMLCanvasElement, assets: StageAssets, maxDpr: number) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.dprCap = maxDpr;
    this.scene = new SkyScene({
      sheet: (key) => this.image(assets.sheets[key]),
      backdrop: (theme) => this.image(assets.backdrops[theme]),
      props: () => this.image(assets.props),
      shelf: () => this.image(assets.shelf),
    });
    this.motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.syncSize());
      this.observer.observe(canvas);
    }
  }

  public update(state: StageState): void {
    const first = !this.state;
    this.state = state;
    this.syncSize();
    if (first) this.start();
  }

  /** Marks the plot that has keyboard focus; -1 clears it. */
  public focus(slot: number): void {
    this.focused = slot;
  }

  public burst(b: StageBurst): void {
    const targets = this.handlers.getHudTargets?.() ?? {};
    const w = this.scene.layout.w;
    if (b.kind === 'airship') {
      this.scene.launchAirship();
      const p = this.scene.airshipPoint();
      this.effects.spawnBurst('airship', p.x, p.y, targets, w, b.label);
      return;
    }
    if (typeof b.decorSlot === 'number') {
      const p = this.scene.decorPoint(b.decorSlot);
      this.effects.spawnBurst('decor', p.x, p.y, targets, w, b.label);
      return;
    }
    const slots = b.slots?.length ? b.slots.slice(0, 8) : null;
    if (!slots) {
      this.effects.spawnBurst(b.kind, w * 0.5, this.scene.layout.h * 0.45, targets, w, b.label, b.crop);
      return;
    }
    slots.forEach((slot, i) => {
      const p = this.scene.plotPoint(slot);
      this.effects.spawnBurst(b.kind, p.x, p.y, targets, w, i === 0 ? b.label : undefined, b.crop);
    });
  }

  public destroy(): void {
    this.destroyed = true;
    window.cancelAnimationFrame(this.raf);
    window.clearTimeout(this.holdTimer);
    this.retryTimers.forEach((t) => window.clearTimeout(t));
    this.observer?.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.scene.clearCaches();
    this.images.clear();
  }

  // Images are requested the first time the scene needs them, so locked tiers cost nothing.
  private image(url: string | undefined): HTMLImageElement | null {
    if (!url) return null;
    const known = this.images.get(url);
    if (known) return known;
    const img = new Image();
    let tries = 0;
    img.decoding = 'async';
    img.onerror = () => {
      tries += 1;
      if (this.destroyed || tries >= MAX_IMAGE_TRIES) return;
      const timer = window.setTimeout(() => {
        this.retryTimers.delete(timer);
        img.src = `${url}?retry=${tries}`;
      }, 1500 * tries);
      this.retryTimers.add(timer);
    };
    img.src = url;
    this.images.set(url, img);
    return img;
  }

  private syncSize(): void {
    if (!this.state) return;
    const w = Math.max(240, this.canvas.clientWidth || 390);
    const h = Math.max(200, this.canvas.clientHeight || 640);
    this.dpr = Math.min(this.dprCap, Math.max(1, window.devicePixelRatio || 1));
    const tw = Math.round(w * this.dpr);
    const th = Math.round(h * this.dpr);
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }
    this.scene.resize(w, h, this.dpr, this.state.insets);
  }

  private start(): void {
    if (this.raf || this.destroyed || document.hidden) return;
    this.lastTs = performance.now();
    this.raf = window.requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    this.raf = window.requestAnimationFrame(this.frame);
    const { ctx, state } = this;
    if (!ctx || !state) return;
    const reduced = this.motionQuery?.matches ?? false;
    const gap = now - this.lastTs;
    // Nothing moves on its own with reduced motion, so ten frames a second is plenty.
    if (reduced && gap < 100 && !this.effects.busy) return;
    this.lastTs = now;
    const dt = Math.min(0.05, Math.max(0.001, gap / 1000));
    this.watchSpeed(gap, reduced);

    const { h, w, cell } = this.scene.layout;
    const wanted = state.sheetOpen && h > w ? -Math.min(h * 0.16, cell * 1.6) : 0;
    this.lift = reduced ? wanted : this.lift + (wanted - this.lift) * Math.min(1, dt * 10);

    this.effects.step(dt, this.handlers.onHudArrive);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.scene.draw(ctx, {
      model: state.model,
      selectedSlot: this.focused >= 0 ? this.focused : state.selectedSlot,
      dt,
      reducedMotion: reduced,
      lift: this.lift,
    });
    this.effects.draw(ctx, this.drawEffectSprite, this.assets.wateringCan);
  };

  private readonly drawEffectSprite = (cell: SceneCell, x: number, y: number, size: number): void => {
    if (this.ctx) this.scene.sprite(this.ctx, cell, x, y, size);
  };

  /** Lowers the drawing resolution one step when a device cannot keep up. */
  private watchSpeed(gap: number, reduced: boolean): void {
    if (reduced || gap > 250) return;
    this.slowFrames = gap > 24 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 0.5);
    if (this.slowFrames < 60 || this.dprCap <= 1) return;
    this.slowFrames = 0;
    this.dprCap = Math.max(1, Math.min(this.dprCap, this.dpr) - 0.25);
    this.syncSize();
  }

  private readonly onVisibility = (): void => {
    if (document.hidden) {
      window.cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else if (this.state) {
      this.start();
    }
  };

  private point(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private readonly onDown = (e: PointerEvent): void => {
    if (this.drag.id !== -1 || !this.state) return;
    const { x, y } = this.point(e);
    const slot = this.scene.plotAt(x, y);
    this.drag = {
      id: e.pointerId,
      startX: x,
      startY: y,
      startSlot: slot,
      moved: false,
      held: false,
      mode: null,
      slots: [],
    };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointers cannot be captured.
    }
    if (slot >= 0 && this.scene.hit(x, y).kind === 'plot') {
      this.holdTimer = window.setTimeout(() => {
        if (this.drag.id !== e.pointerId || this.drag.moved) return;
        this.drag.held = true;
        const spot = this.scene.plotPoint(slot);
        this.handlers.onPlotHold?.(slot, spot.x, spot.y);
      }, HOLD_MS);
    }
  };

  private readonly onMove = (e: PointerEvent): void => {
    const d = this.drag;
    if (d.id !== e.pointerId || d.held || !this.state) return;
    const { x, y } = this.point(e);
    if (!d.moved) {
      if (Math.hypot(x - d.startX, y - d.startY) < DRAG_PX) return;
      d.moved = true;
      window.clearTimeout(this.holdTimer);
      if (d.startSlot >= 0) this.collect(d.startSlot);
    }
    if (!this.state.canSwipe || d.startSlot < 0) return;
    this.effects.addSwipePoint(x, y);
    const slot = this.scene.plotAt(x, y);
    if (slot >= 0) this.collect(slot);
  };

  private collect(slot: number): void {
    const d = this.drag;
    if (!this.state?.canSwipe || d.slots.includes(slot)) return;
    const mode = swipeModeFor(this.state.model, slot);
    if (!mode || (d.mode && d.mode !== mode)) return;
    d.mode = mode;
    d.slots.push(slot);
    const p = this.scene.plotPoint(slot);
    this.effects.spawnRing(p.x, p.y, 8, 40, mode === 'water' ? '#38bdf8' : '#fde047', 0.4, 3);
    this.handlers.onSwipeStep?.(mode, d.slots.length);
  }

  private readonly onUp = (e: PointerEvent): void => {
    const d = this.drag;
    if (d.id !== e.pointerId) return;
    d.id = -1;
    window.clearTimeout(this.holdTimer);
    if (d.held || !this.state) return;
    const { x, y } = this.point(e);
    if (d.moved) {
      if (d.mode && d.slots.length > 0) this.handlers.onSwipe?.(d.mode, d.slots);
      else if (d.startSlot < 0) {
        const dy = y - d.startY;
        if (Math.abs(dy) > TIER_SWIPE_PX && Math.abs(dy) > Math.abs(x - d.startX) * 1.4) {
          // Dragging the sky down reveals the tier above, as in any scrolling view.
          this.handlers.onTierSwipe?.(dy > 0 ? 1 : -1);
        }
      }
      return;
    }
    const hit = this.scene.hit(x, y);
    if (hit.kind === 'plot') this.handlers.onPlotTap?.(hit.slot, hit.x, hit.y);
    else if (hit.kind === 'decor') this.handlers.onDecorTap?.(hit.slot);
    else if (hit.kind === 'airship') this.handlers.onAirshipTap?.();
    else if (hit.kind === 'visitor') this.handlers.onVisitorTap?.();
    else if (hit.kind === 'pet') {
      this.scene.greetPet();
      this.handlers.onPetTap?.();
    } else this.handlers.onSkyTap?.();
  };

  private readonly onCancel = (e: PointerEvent): void => {
    if (this.drag.id !== e.pointerId) return;
    this.drag.id = -1;
    window.clearTimeout(this.holdTimer);
  };
}
