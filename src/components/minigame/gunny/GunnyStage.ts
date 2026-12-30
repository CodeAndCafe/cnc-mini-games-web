import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyMatchController } from '@/lib/minigame/gunny/matchController';
import { playGunnySfx } from '@/lib/minigame/gunny/soundFx';
import { buildMapTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  CraterRecord,
  GunnyActorState,
  GunnyGameState,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

import { FrameGovernor } from '@/components/minigame/gunny/frameGovernor';
import {
  GunnyBossFxLayer,
  renderBossProximityZone,
  renderHazardZones,
} from '@/components/minigame/gunny/GunnyBossVfx';
import {
  renderActor,
  renderCrystalWalls,
  renderProjectile,
} from '@/components/minigame/gunny/GunnyCanvasRenderer';
import { GunnyParticleSystem } from '@/components/minigame/gunny/GunnyParticles';
import { rehearseGunnyEffects } from '@/components/minigame/gunny/gunnyRehearsal';
import {
  type GunnyJuice,
  GunnyShotPlayer,
} from '@/components/minigame/gunny/GunnyShotPlayer';
import {
  clearGunnySpriteCaches,
  clearGunnyTextSprites,
  gunnyImageCache,
} from '@/components/minigame/gunny/GunnySprites';
import {
  GunnyBackdropLayer,
  renderAbyssMist,
  TerrainCanvasSurface,
} from '@/components/minigame/gunny/GunnyTerrainSurface';

const MAX_DEVICE_PIXEL_RATIO = 2;
const GLIDE_PX_PER_SEC = 260;
const TELEPORT_PX = 420;
const FALL_ACCEL = 2600;

const WARM_UP_MIN_FRAMES = 8;
const WARM_UP_SMOOTH_FRAMES = 4;
const WARM_UP_SMOOTH_MS = 40;
const WARM_UP_MAX_MS = 2500;

interface DisplayedActor {
  x: number;
  y: number;
  fallSpeed: number;
}

/** The arena: one animation loop that advances the match and draws it. */
export class GunnyStage {
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly particles = new GunnyParticleSystem();
  private readonly bossFx = new GunnyBossFxLayer();
  private readonly backdrop = new GunnyBackdropLayer();
  private readonly governor = new FrameGovernor();
  private readonly displayed = new Map<string, DisplayedActor>();
  private readonly juice: GunnyJuice = { shake: 0, hitStopSec: 0 };

  private surface: TerrainCanvasSurface | null = null;
  private surfaceKey = '';
  private syncedCraters: readonly CraterRecord[] | null = null;
  private shot: GunnyShotPlayer | null = null;
  private turnKey = '';
  private statusTicksKey = '';
  private readonly prevAliveByActor = new Map<string, boolean>();
  private overview = false;
  private rehearsed = false;
  /** Opening frames, slow until the GPU has compiled its shaders. */
  private warmUp: { frames: number; smooth: number; ms: number } | null = {
    frames: 0,
    smooth: 0,
    ms: 0,
  };

  private viewW = 960;
  private viewH = 540;
  private pixelScale = 1;
  private visible = true;
  private destroyed = false;
  private rafId = 0;
  private lastTs = 0;

  private cam = { x: 520, y: 480, zoom: 1 };
  private pan = { x: 0, y: 0 };
  private drag: {
    pointerId: number;
    fromX: number;
    fromY: number;
    panX: number;
    panY: number;
  } | null = null;

  private readonly resizeObserver: ResizeObserver;
  private readonly visibility: IntersectionObserver | null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly container: HTMLElement,
    private readonly controller: GunnyMatchController,
  ) {
    // Opaque: the sky covers every pixel, so nothing has to blend with it.
    this.ctx = canvas.getContext('2d', { alpha: false });
    gunnyImageCache.preloadAll(controller.state.mapId);
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.visibility =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => {
            this.visible = entries[entries.length - 1].isIntersecting;
            this.syncLoopState();
          });
    this.visibility?.observe(container);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerEnd);
    canvas.addEventListener('pointercancel', this.onPointerEnd);
    document.fonts?.addEventListener?.('loadingdone', clearGunnyTextSprites);
    controller.holdInput(true);
    this.syncLoopState();
  }

  public setOverview(overview: boolean): void {
    this.overview = overview;
  }

  public destroy(): void {
    this.destroyed = true;
    this.pauseLoop();
    this.controller.holdInput(false);
    this.resizeObserver.disconnect();
    this.visibility?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerEnd);
    this.canvas.removeEventListener('pointercancel', this.onPointerEnd);
    document.fonts?.removeEventListener?.('loadingdone', clearGunnyTextSprites);
    this.displayed.clear();
    this.surface = null;
    this.shot = null;
    clearGunnySpriteCaches();
  }

  private onVisibilityChange = (): void => {
    this.syncLoopState();
  };

  private isLoopActive(): boolean {
    if (this.destroyed || !this.visible) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  private syncLoopState(): void {
    if (this.isLoopActive()) {
      if (this.rafId === 0) {
        this.lastTs = performance.now();
        this.rafId = requestAnimationFrame(this.frame);
      }
    } else {
      this.pauseLoop();
    }
  }

  private pauseLoop(): void {
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  // --- Camera scouting ----------------------------------------------------

  private onPointerDown = (ev: PointerEvent): void => {
    if (this.shot) return;
    this.drag = {
      pointerId: ev.pointerId,
      fromX: ev.clientX,
      fromY: ev.clientY,
      panX: this.pan.x,
      panY: this.pan.y,
    };
    this.canvas.setPointerCapture(ev.pointerId);
  };

  private onPointerMove = (ev: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    const zoom = Math.max(0.5, this.cam.zoom);
    const dx = (ev.clientX - drag.fromX) / zoom;
    const dy = (ev.clientY - drag.fromY) / zoom;
    this.pan.x = Math.max(-750, Math.min(750, drag.panX - dx));
    this.pan.y = Math.max(-260, Math.min(260, drag.panY - dy));
  };

  private onPointerEnd = (): void => {
    this.drag = null;
  };

  private resize(): void {
    const rect = this.container.getBoundingClientRect();
    this.viewW = Math.max(320, Math.round(rect.width));
    this.viewH = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(MAX_DEVICE_PIXEL_RATIO, window.devicePixelRatio || 1);
    this.pixelScale = dpr * this.governor.scale;
    const w = Math.round(this.viewW * this.pixelScale);
    const h = Math.round(this.viewH * this.pixelScale);
    // Assigning the size clears the canvas, so skip it when nothing changed.
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  // --- Loop ---------------------------------------------------------------

  private frame = (ts: number): void => {
    this.rafId = 0;
    if (!this.isLoopActive()) return;
    this.rafId = requestAnimationFrame(this.frame);
    const elapsedMs = Math.max(0, ts - this.lastTs);
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, elapsedMs / 1000));

    this.controller.tick(ts, Math.min(100, elapsedMs));
    this.advance(dt);
    this.trackWarmUp(elapsedMs);
    if (!this.ctx) return;
    if (!this.warmUp && elapsedMs > 0 && this.governor.sample(elapsedMs)) {
      this.resize();
    }
    this.moveCamera(dt);
    this.draw(this.ctx, ts / 1000, dt);
  };

  private trackWarmUp(elapsedMs: number): void {
    const { warmUp } = this;
    if (!warmUp) return;
    warmUp.frames += 1;
    warmUp.ms += elapsedMs;
    warmUp.smooth = elapsedMs < WARM_UP_SMOOTH_MS ? warmUp.smooth + 1 : 0;
    const steady =
      warmUp.frames >= WARM_UP_MIN_FRAMES &&
      warmUp.smooth >= WARM_UP_SMOOTH_FRAMES;
    if (!steady && warmUp.ms < WARM_UP_MAX_MS) return;
    this.warmUp = null;
    this.controller.holdInput(false);
  }

  private advance(dt: number): void {
    const { controller, juice } = this;
    const state = controller.state;
    this.prepareSurface(state);
    const { surface } = this;

    let simDt = dt;
    if (juice.hitStopSec > 0) {
      juice.hitStopSec = Math.max(0, juice.hitStopSec - dt);
      simDt = dt * 0.08;
    }
    this.particles.update(simDt, GUNNY_MAPS[state.mapId], state.wind);
    this.bossFx.update(simDt);

    if (this.shot && this.shot.playback !== controller.playback) {
      this.shot = null;
      this.syncedCraters = null;
    }
    if (!this.shot && controller.playback && surface) {
      this.pan.x = 0;
      this.pan.y = 0;
      this.shot = new GunnyShotPlayer(
        controller.playback,
        controller,
        this.particles,
        surface,
        juice,
        this.bossFx,
      );
    }
    this.shot?.update(simDt * 1000);
    if (!controller.playback) {
      this.shot = null;
      const settled = controller.state;
      if (surface && this.syncedCraters !== settled.craters) {
        surface.syncCraters(settled.craters);
        this.syncedCraters = settled.craters;
      }
      const turnKey = `${settled.activeActorId}:${settled.turnNumber}`;
      if (turnKey !== this.turnKey) {
        this.turnKey = turnKey;
        this.pan.x = 0;
        this.pan.y = 0;
      }
      this.handleOutOfReplayEvents(settled);
    } else {
      this.syncedCraters = null;
      // Record current replay's statusTicks turn so we don't double-popup after playback finishes
      const post = controller.playback.post;
      if (post && (controller.playback.replay.statusTicks?.length ?? 0) > 0) {
        this.statusTicksKey = `${post.matchId}:${post.turnNumber}:${post.statusTicks?.length ?? 0}`;
      }
      for (const actor of controller.playback.pre.actors) {
        this.prevAliveByActor.set(actor.id, actor.alive);
      }
    }
    this.settleActors(dt);
  }

  private handleOutOfReplayEvents(state: GunnyGameState): void {
    // 1. Detect walk-into-abyss KOs (no shot replay fired)
    for (const actor of state.actors) {
      const wasAlive = this.prevAliveByActor.get(actor.id);
      if (wasAlive === true && !actor.alive && actor.koReason === 'abyss') {
        const at = this.displayed.get(actor.id);
        this.particles.spawnPopup(
          at?.x ?? actor.x,
          Math.min(GUNNY_WORLD.ABYSS_Y - 80, (at?.y ?? actor.y) - 48),
          'RƠI VỰC THẲM!',
          '#fde047',
          {
            scale: 1.24,
            subtext: actor.lastDamageReason ?? 'BƯỚC HỤT XUỐNG VỰC!',
            stroke: '#7f1d1d',
          },
        );
        playGunnySfx('abyss_ko');
        this.juice.shake = Math.max(this.juice.shake, 16);
      }
      this.prevAliveByActor.set(actor.id, actor.alive);
    }

    // 2. Show out-of-replay status ticks (e.g. Burn DoT or Frozen turn skip on skip/auto turns)
    const ticks = state.statusTicks ?? [];
    const nextTickKey = `${state.matchId}:${state.turnNumber}:${ticks.length}`;
    if (ticks.length > 0 && nextTickKey !== this.statusTicksKey) {
      this.statusTicksKey = nextTickKey;
      for (const tick of ticks) {
        const actor = state.actors.find((a) => a.id === tick.actorId);
        if (!actor) continue;
        const at = this.displayed.get(actor.id);
        const x = at?.x ?? actor.x;
        const y = (at?.y ?? actor.y) - 58;
        if (tick.kind === 'burn') {
          this.particles.spawnPopup(x, y, `-${tick.damage}`, '#fb923c', {
            scale: 1.08,
            subtext: 'THIÊU ĐỐT!',
            stroke: '#7c2d12',
          });
          playGunnySfx('fire_dragon');
        } else {
          this.particles.spawnPopup(x, y, 'ĐÓNG BĂNG!', '#38bdf8', {
            scale: 1.15,
            subtext: 'MẤT LƯỢT!',
            stroke: '#0c4a6e',
          });
          playGunnySfx('ice_shatter');
        }
      }
    }
  }

  private prepareSurface(state: GunnyGameState): void {
    const key = `${state.matchId}:${state.mapId}`;
    if (this.surface && this.surfaceKey === key) return;
    gunnyImageCache.preloadAll(state.mapId);
    this.surface = new TerrainCanvasSurface(buildMapTerrain(state.mapId));
    this.surface.rehearse();
    if (!this.rehearsed && this.ctx) {
      this.rehearsed = true;
      rehearseGunnyEffects(this.ctx, state.mapId, this.pixelScale);
    }
    this.surfaceKey = key;
    this.syncedCraters = null;
    this.shot = null;
    this.displayed.clear();
    this.prevAliveByActor.clear();
    this.statusTicksKey = '';
  }

  private get actors(): readonly GunnyActorState[] {
    return this.shot?.actors ?? this.controller.state.actors;
  }

  /** Ease drawn positions towards the real ones: walk, fall or jump there. */
  private settleActors(dt: number): void {
    const { controller } = this;
    const mine = this.shot ? null : controller.walker.livePose();
    for (const actor of this.actors) {
      const isMine = mine !== null && actor.id === controller.myActorId;
      const tx = isMine ? mine.x : actor.x;
      const ty = isMine ? mine.y : actor.y;
      const d = this.displayed.get(actor.id);
      if (!d) {
        this.displayed.set(actor.id, { x: tx, y: ty, fallSpeed: 0 });
        continue;
      }
      const dx = tx - d.x;
      const far = Math.abs(dx);
      const jumped = this.shot?.jumped.has(actor.id) === true;
      if (!isMine && !jumped && far > 0.5 && far < TELEPORT_PX) {
        const share = Math.min(1, (GLIDE_PX_PER_SEC * dt) / far);
        d.x += dx * share;
        d.y += (ty - d.y) * share;
        d.fallSpeed = 0;
        continue;
      }
      d.x = tx;
      if (ty - d.y > 14 && !jumped && far < TELEPORT_PX) {
        d.fallSpeed += FALL_ACCEL * dt;
        d.y = Math.min(ty, d.y + d.fallSpeed * dt);
      } else {
        d.y = ty;
        d.fallSpeed = 0;
      }
    }
  }

  private moveCamera(dt: number): void {
    const { cam, viewW, viewH, overview } = this;
    const worldW = GUNNY_WORLD.WORLD_WIDTH;
    const worldH = GUNNY_WORLD.WORLD_HEIGHT;
    const fitZoom = Math.min(viewW / worldW, viewH / worldH);
    const tactical = this.tacticalZoom;
    let targetZoom = overview ? fitZoom : tactical;
    if (this.particles.powBanner) {
      targetZoom = Math.min(1.26, tactical * 1.18);
    }

    let targetX = worldW / 2;
    let targetY = worldH / 2;
    if (!overview) {
      const ball = this.shot?.focus;
      if (ball) {
        targetX = ball.x;
        targetY = ball.y;
      } else {
        const focusId =
          this.shot?.playback.replay.shooterId ??
          this.controller.state.activeActorId;
        const at = this.displayed.get(focusId);
        targetX = (at?.x ?? 800) + this.pan.x;
        targetY = (at?.y ?? 480) - 65 + this.pan.y;
      }
    }

    const lerp = 1 - Math.exp(-7.5 * dt);
    cam.zoom += (targetZoom - cam.zoom) * lerp;
    const halfW = viewW / (2 * cam.zoom);
    const halfH = viewH / (2 * cam.zoom);
    targetX =
      halfW * 2 >= worldW
        ? worldW / 2
        : Math.max(halfW, Math.min(worldW - halfW, targetX));
    targetY =
      halfH * 2 >= worldH
        ? worldH / 2
        : Math.max(halfH, Math.min(worldH - halfH, targetY));
    cam.x += (targetX - cam.x) * lerp;
    cam.y += (targetY - cam.y) * lerp;
  }

  private get tacticalZoom(): number {
    const fit = Math.min(
      this.viewW / GUNNY_WORLD.WORLD_WIDTH,
      this.viewH / GUNNY_WORLD.WORLD_HEIGHT,
    );
    return Math.max(fit, Math.min(1.05, fit * 1.42));
  }

  private draw(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    dt: number,
  ): void {
    const { controller, cam, viewW, viewH, pixelScale, juice, shot } = this;
    const state = controller.state;
    const mapSpec = GUNNY_MAPS[state.mapId];

    let shakeX = 0;
    let shakeY = 0;
    if (juice.shake > 0.2) {
      shakeX = (Math.random() - 0.5) * juice.shake * 2;
      shakeY = (Math.random() - 0.5) * juice.shake * 2;
      juice.shake *= Math.exp(-9 * dt);
    } else {
      juice.shake = 0;
    }

    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    this.backdrop.draw(
      ctx,
      mapSpec,
      cam.x,
      cam.y,
      viewW,
      viewH,
      pixelScale,
      timeSec,
    );

    const k = pixelScale * cam.zoom;
    ctx.setTransform(
      k,
      0,
      0,
      k,
      (viewW / 2 + shakeX) * pixelScale - cam.x * k,
      (viewH / 2 + shakeY) * pixelScale - cam.y * k,
    );
    // Resolution for cached sprites: fixed per viewport, so that a zooming
    // camera reuses them instead of repainting each one every frame.
    const spriteScale = Math.ceil(this.tacticalZoom * pixelScale * 4) / 4;

    const aliveBoss = this.actors.find(
      (a) => a.playerType === 'boss' && a.alive,
    );
    const myActor =
      this.actors.find((a) => a.id === controller.myActorId) ?? null;

    this.particles.renderAmbient(ctx, mapSpec);
    this.surface?.draw(ctx);
    renderAbyssMist(ctx, state.mapId, timeSec);
    renderBossProximityZone(ctx, aliveBoss, myActor, timeSec, spriteScale);
    renderHazardZones(
      ctx,
      state.hazardZones,
      aliveBoss,
      timeSec,
      spriteScale,
      myActor,
    );
    renderCrystalWalls(ctx, shot?.walls ?? state.crystalWalls, timeSec);
    this.drawActors(ctx, timeSec, spriteScale);
    if (shot) {
      for (const b of shot.balls) {
        renderProjectile(
          ctx,
          b.x,
          b.y,
          b.vx,
          b.vy,
          b.style,
          b.weaponId,
          timeSec,
        );
      }
    }
    this.bossFx.renderWorld(ctx, timeSec);
    this.particles.renderWorldEffects(ctx, spriteScale);

    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    this.bossFx.renderScreenTint(ctx, viewW, viewH);
    this.particles.renderScreenBanners(ctx, viewW, viewH, pixelScale);
  }

  private drawActors(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    spriteScale: number,
  ): void {
    const { controller, shot } = this;
    const { actors } = this;
    const myId = controller.myActorId;
    const myTeam = actors.find((a) => a.id === myId)?.team ?? 1;
    const activeId = shot ? null : controller.state.activeActorId;
    const pose = shot ? null : controller.walker.livePose();
    const { aim } = controller;

    for (const actor of actors) {
      if (actor.x < 0 || actor.y < 0) continue;
      const at = this.displayed.get(actor.id);
      if (!at || at.y >= GUNNY_WORLD.ABYSS_Y - 1) continue;
      const isMine = actor.id === myId;
      const isActive = actor.id === activeId;
      const aiming = isActive && isMine;
      renderActor(
        ctx,
        isMine && pose && pose.facing !== actor.facing
          ? { ...actor, facing: pose.facing }
          : actor,
        {
          x: at.x,
          y: at.y,
          isActive,
          isMine,
          myTeam,
          aimAngle: aiming ? aim.angle : actor.angle,
          aimPower: aim.power,
          isCharging: aiming && aim.charging,
          timeSec,
          spriteScale,
        },
      );
    }
  }
}
