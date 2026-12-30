import type { LudoColor } from '@/lib/minigame/ludo/types';

export interface LudoParticle {
  x: number; // grid space 0..15
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'dust' | 'confetti' | 'spark' | 'star' | 'firework';
  rotation: number;
  vRot: number;
}

export interface LudoShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface LudoFloatingRibbon {
  x: number;
  y: number;
  text: string;
  color: string;
  bgHex: string;
  life: number;
  maxLife: number;
  scale: number;
  comicBurst?: boolean;
}

export interface LudoStairGlow {
  color: LudoColor;
  rank: number; // 1..6
  life: number;
  maxLife: number;
}

const CONFETTI_COLORS = [
  '#fbbf24',
  '#f43f5e',
  '#38bdf8',
  '#4ade80',
  '#c084fc',
  '#fb923c',
] as const;

export class LudoParticleSystem {
  public particles: LudoParticle[] = [];
  public shockwaves: LudoShockwave[] = [];
  public ribbons: LudoFloatingRibbon[] = [];
  public stairGlows: LudoStairGlow[] = [];
  public shakeTime = 0;
  public shakeIntensity = 0;
  public shakeDirX = 0;
  public shakeDirY = 0;
  public hitstopTimer = 0;
  public fireworkCooldown = 0;

  public reset(): void {
    this.particles = [];
    this.shockwaves = [];
    this.ribbons = [];
    this.stairGlows = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.hitstopTimer = 0;
    this.fireworkCooldown = 0;
  }

  public triggerShake(intensity: number, duration = 0.28, dx = 1, dy = 1): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeDirX = dx;
    this.shakeDirY = dy;
  }

  public spawnDustPuff(gx: number, gy: number, color = '#fef3c7', count = 6): void {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 0.6 + Math.random() * 1.1;
      this.particles.push({
        x: gx,
        y: gy + 0.15,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.6 - 0.3,
        gravity: 0.4,
        size: 0.08 + Math.random() * 0.08,
        color,
        alpha: 0.85,
        life: 0.36,
        maxLife: 0.36,
        kind: 'dust',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public spawnShockwave(gx: number, gy: number, color: string, maxRadius = 1.6): void {
    this.shockwaves.push({
      x: gx,
      y: gy,
      radius: 0.18,
      maxRadius,
      color,
      life: 0.42,
      maxLife: 0.42,
    });
  }

  public spawnDizzyStar(gx: number, gy: number): void {
    this.particles.push({
      x: gx + (Math.random() - 0.5) * 0.35,
      y: gy + (Math.random() - 0.5) * 0.35,
      vx: (Math.random() - 0.5) * 1.1,
      vy: -0.6 - Math.random() * 0.8,
      gravity: 1.5,
      size: 0.18 + Math.random() * 0.1,
      color: Math.random() < 0.5 ? '#fde047' : '#ffffff',
      alpha: 1,
      life: 0.55,
      maxLife: 0.55,
      kind: 'star',
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 8,
    });
  }

  public spawnCaptureBurst(gx: number, gy: number, attackerHex: string): void {
    this.hitstopTimer = 0.08; // 80ms crisp comic impact freeze!
    this.triggerShake(9, 0.32, 1, 0.7);
    this.spawnShockwave(gx, gy, '#ef4444', 2.2);
    this.spawnShockwave(gx, gy, '#fde047', 1.4);

    for (let i = 0; i < 18; i += 1) {
      const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.2;
      const spd = 2.0 + Math.random() * 3.4;
      this.particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 2.2,
        size: 0.12 + Math.random() * 0.1,
        color: i % 2 === 0 ? '#fde047' : attackerHex,
        alpha: 1,
        life: 0.62,
        maxLife: 0.62,
        kind: i % 3 === 0 ? 'star' : 'spark',
        rotation: ang,
        vRot: (Math.random() - 0.5) * 10,
      });
    }

    this.spawnRibbon(gx, gy - 0.4, 'ĐÁ BAY!', '#fef08a', '#dc2626', true);
  }

  public spawnCrownConfetti(gx: number, gy: number, count = 28): void {
    this.spawnShockwave(gx, gy, '#facc15', 2.1);
    for (let i = 0; i < count; i += 1) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
      const spd = 2.2 + Math.random() * 3.8;
      this.particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        gravity: 5.2,
        size: 0.13 + Math.random() * 0.09,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        alpha: 1,
        life: 1.15 + Math.random() * 0.35,
        maxLife: 1.5,
        kind: 'confetti',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }

  public spawnFireworkBurst(gx: number, gy: number): void {
    const baseColor =
      CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    this.spawnShockwave(gx, gy, baseColor, 2.0);
    for (let i = 0; i < 24; i += 1) {
      const ang = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.15;
      const spd = 1.6 + Math.random() * 2.8;
      this.particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 2.0,
        size: 0.11 + Math.random() * 0.08,
        color: i % 3 === 0 ? '#ffffff' : baseColor,
        alpha: 1,
        life: 0.95 + Math.random() * 0.3,
        maxLife: 1.25,
        kind: 'firework',
        rotation: ang,
        vRot: 6,
      });
    }
  }

  public spawnRibbon(
    gx: number,
    gy: number,
    text: string,
    color = '#fef08a',
    bgHex = 'rgba(15, 23, 42, 0.9)',
    comicBurst = false,
  ): void {
    this.ribbons.push({
      x: Math.max(2.2, Math.min(12.8, gx)),
      y: Math.max(1.8, Math.min(13.2, gy)),
      text,
      color,
      bgHex,
      life: comicBurst ? 1.15 : 1.4,
      maxLife: comicBurst ? 1.15 : 1.4,
      scale: comicBurst ? 1.15 : 1.0,
      comicBurst,
    });
  }

  public pulseStair(color: LudoColor, rank: number): void {
    this.stairGlows.push({ color, rank, life: 0.72, maxLife: 0.72 });
  }

  public update(dtSec: number, victoryFireworks: boolean): void {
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
      p.vy += p.gravity * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.rotation += p.vRot * dtSec;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
      const s = this.shockwaves[i];
      s.life -= dtSec;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.radius = 0.2 + (s.maxRadius - 0.2) * (1 - (1 - prog) * (1 - prog));
    }

    for (let i = this.ribbons.length - 1; i >= 0; i -= 1) {
      const r = this.ribbons[i];
      r.life -= dtSec;
      if (r.life <= 0) {
        this.ribbons.splice(i, 1);
        continue;
      }
      r.y -= dtSec * 0.55;
    }

    for (let i = this.stairGlows.length - 1; i >= 0; i -= 1) {
      const g = this.stairGlows[i];
      g.life -= dtSec;
      if (g.life <= 0) {
        this.stairGlows.splice(i, 1);
      }
    }

    if (victoryFireworks) {
      this.fireworkCooldown -= dtSec;
      if (this.fireworkCooldown <= 0) {
        this.fireworkCooldown = 0.45 + Math.random() * 0.35;
        this.spawnFireworkBurst(
          2.5 + Math.random() * 10,
          2.5 + Math.random() * 9,
        );
      }
    }
  }
}
