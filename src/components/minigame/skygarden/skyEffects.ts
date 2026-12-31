/**
 * Pooled Sky Garden effects: particles, flying coins, popups, rings and the watering can.
 *
 * Shared byte for byte by the web client and the Android web shell, like skyScene.ts.
 */

import type { SceneCell } from './skyLayout';

export type HudTargetKey = 'gold' | 'dust' | 'gem' | 'level';

export type BurstKind =
  | 'harvest'
  | 'water'
  | 'pest'
  | 'enhance'
  | 'enhance_fail'
  | 'airship'
  | 'rare'
  | 'prism'
  | 'plant'
  | 'decor'
  | 'booster';

export interface HudTargetRectMap {
  gold?: { x: number; y: number };
  dust?: { x: number; y: number };
  gem?: { x: number; y: number };
  level?: { x: number; y: number };
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  shape: 'dot' | 'petal' | 'star' | 'confetti' | 'steam';
  rot: number;
  vrot: number;
}

export interface PooledTrailOrb {
  active: boolean;
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  targetKey: HudTargetKey;
  color: string;
  rimColor: string;
  radius: number;
  sprite?: SceneCell;
}

export interface PooledPopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  stroke: string;
  scale: number;
}

export interface PooledRing {
  active: boolean;
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface WaterPourFx {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface SwipeTrailPoint {
  x: number;
  y: number;
  life: number;
}

const MAX_PARTICLES = 220;
const MAX_TRAILS = 48;
const MAX_POPUPS = 24;
const MAX_RINGS = 16;
const MAX_WATER_POURS = 10;

export class SkyEffects {
  public readonly particles: PooledParticle[];
  public readonly trails: PooledTrailOrb[];
  public readonly popups: PooledPopup[];
  public readonly rings: PooledRing[];
  public readonly waterPours: WaterPourFx[];
  public readonly swipePoints: SwipeTrailPoint[] = [];
  private particleCursor = 0;
  private trailCursor = 0;
  private popupCursor = 0;
  private ringCursor = 0;
  private pourCursor = 0;

  constructor() {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      gravity: 140,
      life: 0,
      maxLife: 0.6,
      color: '#fde047',
      size: 3,
      shape: 'dot',
      rot: 0,
      vrot: 0,
    }));
    this.trails = Array.from({ length: MAX_TRAILS }, () => ({
      active: false,
      sx: 0,
      sy: 0,
      cx: 0,
      cy: 0,
      tx: 0,
      ty: 0,
      t: 0,
      dur: 0.6,
      targetKey: 'gold',
      color: '#fde047',
      rimColor: '#ffffff',
      radius: 5.5,
    }));
    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -42,
      life: 0,
      maxLife: 1.1,
      text: '',
      color: '#fef08a',
      stroke: '#0f172a',
      scale: 1,
    }));
    this.rings = Array.from({ length: MAX_RINGS }, () => ({
      active: false,
      x: 0,
      y: 0,
      r0: 8,
      r1: 56,
      life: 0,
      maxLife: 0.5,
      color: '#34d399',
      lineWidth: 2.5,
    }));
    this.waterPours = Array.from({ length: MAX_WATER_POURS }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 0.55,
    }));
  }

  public spawnParticle(cfg: Omit<PooledParticle, 'active' | 'life'>): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.life = 0;
    p.x = cfg.x;
    p.y = cfg.y;
    p.vx = cfg.vx;
    p.vy = cfg.vy;
    p.gravity = cfg.gravity;
    p.maxLife = cfg.maxLife;
    p.color = cfg.color;
    p.size = cfg.size;
    p.shape = cfg.shape;
    p.rot = cfg.rot;
    p.vrot = cfg.vrot;
  }

  public spawnRing(
    x: number,
    y: number,
    r0: number,
    r1: number,
    color: string,
    maxLife = 0.52,
    lineWidth = 2.6,
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    r.active = true;
    r.x = x;
    r.y = y;
    r.r0 = r0;
    r.r1 = r1;
    r.life = 0;
    r.maxLife = maxLife;
    r.color = color;
    r.lineWidth = lineWidth;
  }

  public spawnPopup(
    x: number,
    y: number,
    text: string,
    color = '#fef08a',
    scale = 1,
    stroke = '#0f172a',
  ): void {
    const p = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vy = -44;
    p.life = 0;
    p.maxLife = 1.25;
    p.text = text;
    p.color = color;
    p.stroke = stroke;
    p.scale = scale;
  }

  public spawnWaterPour(x: number, y: number): void {
    const wp = this.waterPours[this.pourCursor];
    this.pourCursor = (this.pourCursor + 1) % MAX_WATER_POURS;
    wp.active = true;
    wp.x = x;
    wp.y = y;
    wp.life = 0;
    wp.maxLife = 0.55;
    this.spawnRing(x, y + 10, 8, 42, '#38bdf8', 0.52, 2.4);
    for (let i = 0; i < 12; i += 1) {
      this.spawnParticle({
        x: x - 10 + Math.random() * 20,
        y: y - 28 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 46,
        vy: 30 + Math.random() * 55,
        gravity: 220,
        maxLife: 0.48 + Math.random() * 0.2,
        color: i % 2 === 0 ? '#38bdf8' : '#bae6fd',
        size: 3 + Math.random() * 2.2,
        shape: 'dot',
        rot: 0,
        vrot: 0,
      });
    }
  }

  public spawnSeedPop(x: number, y: number): void {
    this.spawnRing(x, y + 8, 6, 30, '#d5bc92', 0.36, 2.2);
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
      const spd = 28 + Math.random() * 34;
      this.spawnParticle({
        x,
        y: y + 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.5 - 22,
        gravity: 120,
        maxLife: 0.42 + Math.random() * 0.16,
        color: i % 2 === 0 ? '#4ade80' : '#d5bc92',
        size: 3.2 + Math.random() * 2,
        shape: 'dot',
        rot: 0,
        vrot: 0,
      });
    }
  }

  public spawnHudTrails(
    x: number,
    y: number,
    targetKey: HudTargetKey,
    count: number,
    targets: HudTargetRectMap,
    fallbackW: number,
    sprite?: SceneCell,
  ): void {
    const dest =
      targets[targetKey] ??
      (targetKey === 'gold'
        ? { x: fallbackW * 0.42, y: 24 }
        : targetKey === 'dust'
          ? { x: fallbackW * 0.52, y: 24 }
          : targetKey === 'gem'
            ? { x: fallbackW * 0.62, y: 24 }
            : { x: fallbackW * 0.22, y: 24 });

    const colorMap: Record<HudTargetKey, { fill: string; rim: string }> = {
      gold: { fill: '#fde047', rim: '#ca8a04' },
      dust: { fill: '#7dd3fc', rim: '#0284c7' },
      gem: { fill: '#c084fc', rim: '#6d28d9' },
      level: { fill: '#4ade80', rim: '#15803d' },
    };
    const palette = colorMap[targetKey];

    for (let i = 0; i < count; i += 1) {
      const orb = this.trails[this.trailCursor];
      this.trailCursor = (this.trailCursor + 1) % MAX_TRAILS;
      const spreadX = (Math.random() - 0.5) * 140;
      const spreadY = -60 - Math.random() * 90;
      orb.active = true;
      orb.sx = x + (Math.random() - 0.5) * 18;
      orb.sy = y + (Math.random() - 0.5) * 14;
      orb.tx = dest.x;
      orb.ty = dest.y;
      orb.cx = (orb.sx + dest.x) * 0.5 + spreadX;
      orb.cy = Math.min(orb.sy, dest.y) + spreadY;
      orb.t = -i * 0.045;
      orb.dur = 0.54 + Math.random() * 0.2;
      orb.targetKey = targetKey;
      orb.color = palette.fill;
      orb.rimColor = palette.rim;
      orb.radius = sprite ? 11 : 5.5;
      orb.sprite = i === 0 ? sprite : undefined;
    }
  }

  public spawnBurst(
    kind: BurstKind,
    x: number,
    y: number,
    targets: HudTargetRectMap,
    cssW: number,
    label?: string,
    cropSprite?: SceneCell,
  ): void {
    if (kind === 'water') {
      this.spawnWaterPour(x, y);
      this.spawnHudTrails(x, y - 10, 'level', 1, targets, cssW);
      if (label) this.spawnPopup(x, y - 24, label, '#7dd3fc', 0.95);
      return;
    }
    if (kind === 'plant') {
      this.spawnSeedPop(x, y);
      if (label) this.spawnPopup(x, y - 22, label, '#86efac', 0.92);
      return;
    }
    if (kind === 'decor') {
      this.spawnRing(x, y, 12, 92, '#34d399', 0.72, 3);
      this.spawnRing(x, y, 6, 56, '#fde047', 0.55, 2);
      if (label) this.spawnPopup(x, y - 26, label, '#6ee7b7', 1.05);
      return;
    }
    if (kind === 'enhance_fail') {
      this.spawnRing(x, y, 10, 44, '#7dd3fc', 0.55, 2.5);
      for (let i = 0; i < 10; i += 1) {
        const a = (Math.PI * 2 * i) / 10;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * 42,
          vy: Math.sin(a) * 42 - 18,
          gravity: 80,
          maxLife: 0.5,
          color: '#cbd5e1',
          size: 3.5,
          shape: 'dot',
          rot: 0,
          vrot: 0,
        });
      }
      if (label) this.spawnPopup(x, y - 26, label, '#7dd3fc', 1);
      return;
    }
    if (kind === 'airship') {
      const confetti = ['#fde047', '#34d399', '#38bdf8', '#fb7185', '#c084fc'];
      for (let i = 0; i < 34; i += 1) {
        const a = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        const spd = 75 + Math.random() * 140;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          gravity: 160,
          maxLife: 1.1 + Math.random() * 0.5,
          color: confetti[i % confetti.length],
          size: 4.5 + Math.random() * 3,
          shape: 'confetti',
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 9,
        });
      }
      this.spawnHudTrails(x, y, 'gold', 7, targets, cssW);
      this.spawnHudTrails(x, y, 'dust', 4, targets, cssW);
      this.spawnHudTrails(x, y, 'gem', 3, targets, cssW);
      this.spawnHudTrails(x, y, 'level', 2, targets, cssW);
      if (label) this.spawnPopup(x, y - 16, label, '#fde047', 1.25);
      return;
    }

    const palette =
      kind === 'prism'
        ? ['#f472b6', '#fde047', '#34d399', '#38bdf8', '#c084fc']
        : kind === 'rare'
          ? ['#fde047', '#c084fc', '#38bdf8', '#f472b6']
          : kind === 'enhance'
            ? ['#fde047', '#34d399', '#ffffff', '#38bdf8']
            : kind === 'pest'
              ? ['#34d399', '#a3e635', '#fef08a']
              : kind === 'booster'
                ? ['#38bdf8', '#fde047', '#c084fc', '#34d399']
                : ['#fde047', '#4ade80', '#7dd3fc', '#f9a8d4'];

    const count = kind === 'prism' || kind === 'enhance' ? 24 : 16;
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 50 + Math.random() * 98;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 42,
        gravity: 150,
        maxLife: 0.68 + Math.random() * 0.38,
        color: palette[i % palette.length],
        size: 3.2 + Math.random() * 3.4,
        shape: kind === 'enhance' || kind === 'prism' ? 'star' : 'petal',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 6,
      });
    }

    if (kind === 'enhance' || kind === 'prism' || kind === 'rare' || kind === 'booster') {
      this.spawnRing(x, y, 10, 66, palette[0], 0.58, 3);
    }

    if (kind === 'harvest' || kind === 'rare' || kind === 'prism') {
      this.spawnHudTrails(x, y, 'gold', kind === 'harvest' ? 3 : 6, targets, cssW, cropSprite);
      this.spawnHudTrails(x, y, 'dust', kind === 'harvest' ? 1 : 3, targets, cssW);
      this.spawnHudTrails(x, y, 'level', 1, targets, cssW);
    } else if (kind === 'pest') {
      this.spawnHudTrails(x, y, 'gold', 3, targets, cssW);
      this.spawnHudTrails(x, y, 'dust', 2, targets, cssW);
    } else if (kind === 'enhance') {
      this.spawnHudTrails(x, y, 'level', 2, targets, cssW);
    }

    if (label) {
      const scale = kind === 'prism' ? 1.24 : kind === 'rare' || kind === 'enhance' ? 1.15 : 1.02;
      this.spawnPopup(x, y - 24, label, palette[0], scale);
    }
  }

  public addSwipePoint(x: number, y: number): void {
    this.swipePoints.push({ x, y, life: 0.32 });
    if (this.swipePoints.length > 26) this.swipePoints.shift();
  }

  public step(
    dt: number,
    onHudArrive?: (key: HudTargetKey) => void,
  ): void {
    // Step particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.rot += p.vrot * dt;
    }

    // Step quadratic Bezier flying HUD trails
    for (const orb of this.trails) {
      if (!orb.active) continue;
      orb.t += dt / orb.dur;
      if (orb.t >= 1) {
        orb.active = false;
        onHudArrive?.(orb.targetKey);
      }
    }

    // Step floating popups
    for (const pop of this.popups) {
      if (!pop.active) continue;
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
    }

    // Step expanding rings
    for (const r of this.rings) {
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) r.active = false;
    }

    // Step watering can pour FX
    for (const wp of this.waterPours) {
      if (!wp.active) continue;
      wp.life += dt;
      if (wp.life >= wp.maxLife) wp.active = false;
    }

    // Step swipe trail fade
    for (let i = this.swipePoints.length - 1; i >= 0; i -= 1) {
      this.swipePoints[i].life -= dt;
      if (this.swipePoints[i].life <= 0) this.swipePoints.splice(i, 1);
    }
  }

  public get busy(): boolean {
    return (
      this.swipePoints.length > 0 ||
      this.particles.some((p) => p.active) ||
      this.trails.some((t) => t.active) ||
      this.popups.some((p) => p.active) ||
      this.rings.some((r) => r.active)
    );
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    sprite: (cell: SceneCell, x: number, y: number, size: number) => void,
    wateringCan: SceneCell | null,
  ): void {
    for (const r of this.rings) {
      if (!r.active) continue;
      const p = r.life / r.maxLife;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - p) * (1 - p));
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const wp of this.waterPours) {
      if (!wp.active || !wateringCan) continue;
      const p = wp.life / wp.maxLife;
      ctx.save();
      ctx.globalAlpha = p > 0.8 ? (1 - p) * 5 : 1;
      ctx.translate(wp.x + 18, wp.y - 40);
      ctx.rotate(-0.45 - Math.sin(p * Math.PI) * 0.35);
      sprite(wateringCan, 0, 0, 48);
      ctx.restore();
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.shape === 'confetti' || p.shape === 'petal') {
        ctx.ellipse(p.x, p.y, p.size * 1.25, p.size * 0.65, p.rot, 0, Math.PI * 2);
      } else if (p.shape === 'star') {
        for (let i = 0; i < 8; i += 1) {
          const a = p.rot + (i * Math.PI) / 4;
          const r = i % 2 === 0 ? p.size * 1.4 : p.size * 0.6;
          ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        }
        ctx.closePath();
      } else {
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    for (const orb of this.trails) {
      if (!orb.active || orb.t < 0) continue;
      const u = Math.min(1, orb.t);
      const inv = 1 - u;
      const ox = inv * inv * orb.sx + 2 * inv * u * orb.cx + u * u * orb.tx;
      const oy = inv * inv * orb.sy + 2 * inv * u * orb.cy + u * u * orb.ty;
      if (orb.sprite) {
        sprite(orb.sprite, ox, oy, 34 * (1 - u * 0.35));
        continue;
      }
      ctx.fillStyle = orb.color;
      ctx.strokeStyle = orb.rimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox, oy, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (this.swipePoints.length >= 2) {
      ctx.lineCap = 'round';
      for (let i = 1; i < this.swipePoints.length; i += 1) {
        const a = this.swipePoints[i - 1];
        const b = this.swipePoints[i];
        const alpha = Math.max(0, Math.min(1, b.life / 0.32));
        ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
        ctx.lineWidth = 4 + alpha * 6;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }

    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const pop of this.popups) {
      if (!pop.active) continue;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, pop.life - 0.55) / (pop.maxLife - 0.55));
      ctx.font = `900 ${Math.round(15 * pop.scale)}px Nunito, system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = pop.stroke;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }
}
