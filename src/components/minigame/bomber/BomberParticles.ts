import type { BomberFxEvent } from '@/lib/minigame/bomber/types';

export interface BomberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'spark' | 'confetti' | 'paw';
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

const MAX_PARTICLES = 220;

export class BomberParticleSystem {
  public particles: BomberParticle[] = [];
  public texts: BomberFloatingText[] = [];
  public shakeTime = 0;
  public shakeIntensity = 0;
  public hitstopTimer = 0;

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
          this.burst(x, y, 14, ['#fbbf24', '#f97316', '#ef4444'], 'spark');
          this.addShake(0.18, 4);
          break;
        case 'barrel':
          this.burst(x, y, 24, ['#f97316', '#fbbf24', '#dc2626', '#fef08a'], 'spark');
          this.addShake(0.32, 8);
          break;
        case 'chain':
          this.burst(x, y, 20, ['#facc15', '#fb923c', '#f43f5e'], 'spark');
          this.addShake(0.35, Math.min(12, 4 + (evt.chainCount ?? 2) * 1.5));
          if ((evt.chainCount ?? 0) >= 5) {
            this.hitstopTimer = 0.09;
            this.burst(x, y, 36, ['#facc15', '#f43f5e', '#38bdf8', '#a855f7', '#34d399'], 'confetti');
          }
          break;
        case 'ice':
          this.burst(x, y, 16, ['#38bdf8', '#bae6fd', '#ffffff'], 'circle');
          break;
        case 'portal':
          this.burst(x, y, 14, ['#c084fc', '#818cf8', '#38bdf8'], 'circle');
          break;
        case 'kitten_meow':
          this.burst(x, y, 18, ['#fb923c', '#fde047', '#f472b6'], 'paw');
          break;
        case 'egg':
          this.burst(
            x,
            y,
            28,
            ['#fbbf24', '#34d399', '#38bdf8', '#f472b6', '#a855f7'],
            'confetti',
          );
          this.addShake(0.28, 6);
          break;
        case 'pickup':
        case 'shard':
          this.burst(x, y, 10, [evt.color ?? '#fbbf24', '#ffffff'], 'circle');
          break;
        case 'boss_hit':
        case 'boss_warn':
          this.burst(x, y, 18, ['#ef4444', '#fb923c', '#fde047'], 'spark');
          this.addShake(0.26, 7);
          break;
        case 'duck_save':
        case 'shield_break':
          this.burst(x, y, 16, ['#facc15', '#38bdf8', '#ffffff'], 'circle');
          break;
        default:
          break;
      }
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
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.4 + Math.random() * 4.2;
      const life = 0.35 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life,
        maxLife: life,
        size: shape === 'confetti' ? 0.14 : 0.1 + Math.random() * 0.1,
        color: colors[i % colors.length] ?? '#fbbf24',
        shape,
      });
    }
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }

  public update(dtSec: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dtSec);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dtSec);
      if (this.shakeTime <= 0) this.shakeIntensity = 0;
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
      p.vx *= 0.94;
      p.vy *= 0.94;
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
    this.texts = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitstopTimer = 0;
  }
}
