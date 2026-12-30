import {
  type BomberFxEvent,
  type BomberMapId,
  BOMBER_COLS,
  BOMBER_ROWS,
} from '@/lib/minigame/bomber/types';

export interface BomberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'spark' | 'confetti' | 'paw' | 'debris';
  rotation: number;
  vRot: number;
}

export interface BomberShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface BomberScorchMark {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface BomberAmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  color: string;
}

export interface BomberFloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

const MAX_PARTICLES = 260;
const MAX_SHOCKWAVES = 24;
const MAX_SCORCHES = 36;
const AMBIENT_COUNT = 22;

const BIOME_MOTE_COLORS: Record<BomberMapId, readonly string[]> = {
  cafe_plaza: ['#fde68a', '#fbbf24', '#fed7aa'],
  ice_cavern: ['#e0f2fe', '#bae6fd', '#ffffff'],
  conveyor_factory: ['#fde047', '#fb923c', '#94a3b8'],
  portal_lab: ['#e879f9', '#38bdf8', '#c084fc'],
  lava_forge: ['#fb923c', '#fde047', '#ef4444'],
  neon_cyber: ['#22d3ee', '#f472b6', '#818cf8'],
  server_404: ['#34d399', '#6ee7b7', '#10b981'],
};

export class BomberParticleSystem {
  public particles: BomberParticle[] = [];
  public shockwaves: BomberShockwave[] = [];
  public scorches: BomberScorchMark[] = [];
  public ambient: BomberAmbientMote[] = [];
  public texts: BomberFloatingText[] = [];
  public shakeTime = 0;
  public shakeIntensity = 0;
  public hitstopTimer = 0;
  private activeBiome: BomberMapId | null = null;

  public consumeEvents(events: readonly BomberFxEvent[]): void {
    for (const evt of events) {
      const x = evt.x ?? 7.5;
      const y = evt.y ?? 5.5;
      if (evt.text) {
        this.spawnText(
          x,
          y - 0.35,
          evt.text,
          evt.color ?? '#fbbf24',
          evt.type === 'egg' || evt.type === 'chain' ? 1.2 : 0.95,
        );
      }

      switch (evt.type) {
        case 'boom':
          this.burst(x, y, 16, ['#fef08a', '#fbbf24', '#f97316', '#ef4444'], 'spark');
          this.burst(x, y, 7, ['#92400e', '#b45309', '#44403c'], 'debris');
          this.spawnShockwave(x, y, 1.55, '#fb923c', 0.28);
          this.spawnScorch(x, y, 0.44);
          this.addShake(0.18, 4.5);
          break;
        case 'barrel':
          this.burst(x, y, 28, ['#fef08a', '#f97316', '#fbbf24', '#dc2626'], 'spark');
          this.burst(x, y, 12, ['#7f1d1d', '#b91c1c', '#475569'], 'debris');
          this.spawnShockwave(x, y, 2.4, '#facc15', 0.36);
          this.spawnScorch(x, y, 0.72);
          this.addShake(0.32, 8.5);
          break;
        case 'chain':
          this.burst(x, y, 22, ['#facc15', '#fb923c', '#f43f5e'], 'spark');
          this.spawnShockwave(x, y, 2.1, '#f43f5e', 0.32);
          this.addShake(0.35, Math.min(12, 4 + (evt.chainCount ?? 2) * 1.5));
          if ((evt.chainCount ?? 0) >= 5) {
            this.hitstopTimer = 0.09;
            this.spawnShockwave(x, y, 3.2, '#fde047', 0.45);
            this.burst(
              x,
              y,
              36,
              ['#facc15', '#f43f5e', '#38bdf8', '#a855f7', '#34d399'],
              'confetti',
            );
          }
          break;
        case 'ice':
          this.burst(x, y, 18, ['#38bdf8', '#bae6fd', '#ffffff'], 'circle');
          this.spawnShockwave(x, y, 1.75, '#7dd3fc', 0.3);
          break;
        case 'portal':
          this.burst(x, y, 16, ['#c084fc', '#818cf8', '#38bdf8'], 'circle');
          this.spawnShockwave(x, y, 1.25, '#c084fc', 0.25);
          break;
        case 'kitten_meow':
          this.burst(x, y, 20, ['#fb923c', '#fde047', '#f472b6'], 'paw');
          this.spawnShockwave(x, y, 1.85, '#fb923c', 0.3);
          break;
        case 'egg':
          this.burst(
            x,
            y,
            30,
            ['#fbbf24', '#34d399', '#38bdf8', '#f472b6', '#a855f7'],
            'confetti',
          );
          this.spawnShockwave(x, y, 2.2, '#fde047', 0.38);
          this.addShake(0.28, 6);
          break;
        case 'pickup':
        case 'shard':
          this.burst(x, y, 12, [evt.color ?? '#fbbf24', '#ffffff'], 'circle');
          this.spawnShockwave(x, y, 0.9, evt.color ?? '#fde047', 0.22);
          break;
        case 'boss_hit':
        case 'boss_warn':
          this.burst(x, y, 20, ['#ef4444', '#fb923c', '#fde047'], 'spark');
          this.spawnShockwave(x, y, 2.0, '#ef4444', 0.32);
          this.addShake(0.26, 7.5);
          break;
        case 'duck_save':
        case 'shield_break':
          this.burst(x, y, 18, ['#facc15', '#38bdf8', '#ffffff'], 'circle');
          this.spawnShockwave(x, y, 1.4, '#38bdf8', 0.28);
          break;
        default:
          break;
      }
    }
  }

  public spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    maxLife: number,
  ): void {
    this.shockwaves.push({
      x,
      y,
      radius: 0.2,
      maxRadius,
      color,
      life: maxLife,
      maxLife,
    });
    if (this.shockwaves.length > MAX_SHOCKWAVES) {
      this.shockwaves.shift();
    }
  }

  public spawnScorch(x: number, y: number, radius: number): void {
    this.scorches.push({
      x,
      y,
      radius,
      life: 6.5,
      maxLife: 6.5,
    });
    if (this.scorches.length > MAX_SCORCHES) {
      this.scorches.shift();
    }
  }

  public addShake(duration: number, intensity: number): void {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  public spawnText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
  ): void {
    this.texts.push({
      x,
      y,
      text,
      color,
      life: 1.35,
      maxLife: 1.35,
      scale,
    });
    if (this.texts.length > 18) {
      this.texts.shift();
    }
  }

  public burst(
    x: number,
    y: number,
    count: number,
    colors: readonly string[],
    shape: BomberParticle['shape'],
  ): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd =
        shape === 'debris'
          ? 1.8 + Math.random() * 3.4
          : 1.5 + Math.random() * 4.5;
      const life =
        shape === 'debris'
          ? 0.42 + Math.random() * 0.35
          : 0.32 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life,
        maxLife: life,
        size:
          shape === 'confetti' || shape === 'debris'
            ? 0.14 + Math.random() * 0.06
            : 0.09 + Math.random() * 0.1,
        color: colors[i % colors.length] ?? '#fbbf24',
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }

  private ensureAmbient(mapId: BomberMapId): void {
    if (this.activeBiome === mapId && this.ambient.length === AMBIENT_COUNT) {
      return;
    }
    this.activeBiome = mapId;
    const colors = BIOME_MOTE_COLORS[mapId] ?? BIOME_MOTE_COLORS.cafe_plaza;
    this.ambient = Array.from({ length: AMBIENT_COUNT }, (_, idx) => ({
      x: Math.random() * BOMBER_COLS,
      y: Math.random() * BOMBER_ROWS,
      vx:
        mapId === 'ice_cavern' || mapId === 'neon_cyber'
          ? -0.25 + Math.random() * 0.5
          : (Math.random() - 0.5) * 0.45,
      vy:
        mapId === 'lava_forge' || mapId === 'cafe_plaza'
          ? -(0.22 + Math.random() * 0.48)
          : mapId === 'ice_cavern' || mapId === 'server_404'
            ? 0.35 + Math.random() * 0.55
            : (Math.random() - 0.5) * 0.35,
      size: 0.045 + Math.random() * 0.055,
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      color: colors[idx % colors.length] ?? '#fbbf24',
    }));
  }

  public update(dtSec: number, mapId?: BomberMapId): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dtSec);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dtSec);
      if (this.shakeTime <= 0) this.shakeIntensity = 0;
    }

    if (mapId) {
      this.ensureAmbient(mapId);
      for (const m of this.ambient) {
        m.x += m.vx * dtSec;
        m.y += m.vy * dtSec;
        m.phase += dtSec * 2.4;
        if (m.x < 0) m.x += BOMBER_COLS;
        if (m.x > BOMBER_COLS) m.x -= BOMBER_COLS;
        if (m.y < 0) m.y += BOMBER_ROWS;
        if (m.y > BOMBER_ROWS) m.y -= BOMBER_ROWS;
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = this.shockwaves[i];
      sw.life -= dtSec;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      sw.radius = 0.2 + (sw.maxRadius - 0.2) * (1 - (1 - p) * (1 - p));
    }

    for (let i = this.scorches.length - 1; i >= 0; i -= 1) {
      const sc = this.scorches[i];
      sc.life -= dtSec;
      if (sc.life <= 0) {
        this.scorches.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dtSec;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= 0.93;
      p.vy *= 0.93;
      p.rotation += p.vRot * dtSec;
    }

    for (let i = this.texts.length - 1; i >= 0; i -= 1) {
      const t = this.texts[i];
      t.life -= dtSec;
      t.y -= 0.75 * dtSec;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
      }
    }
  }

  public reset(): void {
    this.particles = [];
    this.shockwaves = [];
    this.scorches = [];
    this.ambient = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitstopTimer = 0;
    this.activeBiome = null;
  }
}
