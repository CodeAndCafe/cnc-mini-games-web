import type {
  GunnyActorState,
  GunnyBossEvent,
  GunnyHazardZone,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

import {
  drawCentered,
  drawDisc,
  glowSprite,
  textSprite,
} from '@/components/minigame/gunny/GunnySprites';

const ENRAGE_AURA_RED = [
  [0, 'rgba(254, 215, 170, 0.92)'],
  [0.45, 'rgba(239, 68, 68, 0.58)'],
  [1, 'rgba(239, 68, 68, 0)'],
] as const;

const ENRAGE_AURA_ICE = [
  [0, 'rgba(224, 242, 254, 0.92)'],
  [0.45, 'rgba(56, 189, 248, 0.58)'],
  [1, 'rgba(56, 189, 248, 0)'],
] as const;

const ENRAGE_AURA_DRAGON = [
  [0, 'rgba(243, 232, 255, 0.92)'],
  [0.45, 'rgba(168, 85, 247, 0.6)'],
  [1, 'rgba(239, 68, 68, 0)'],
] as const;

interface ActiveBossBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  radius: number;
  coreColor: string;
  outerColor: string;
  life: number;
  maxLife: number;
}

interface ActiveFlameSweep {
  leftX: number;
  width: number;
  life: number;
  maxLife: number;
}

interface ActiveMeteorStreak {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface ActiveShockwave {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface ActiveScreenTint {
  color: string;
  life: number;
  maxLife: number;
}

/** Draws persistent boss phase auras, shield domes, and rage halos around the boss. */
export function renderBossAuraAndShield(
  ctx: CanvasRenderingContext2D,
  boss: GunnyActorState,
  x: number,
  y: number,
  timeSec: number,
): void {
  const phase = boss.bossPhase ?? 1;
  const enraged = Boolean(boss.bossEnraged) || phase >= 3;
  const isIce = boss.bossId === 'frost_empress';
  const isDragon = boss.bossId === 'sky_dragon';

  // Phase 2+ pulsing ambient corona
  if (phase >= 2 || enraged) {
    const aura = isIce
      ? ENRAGE_AURA_ICE
      : isDragon
        ? ENRAGE_AURA_DRAGON
        : ENRAGE_AURA_RED;
    const baseR = enraged ? 132 : 104;
    const pulse = Math.sin(timeSec * (enraged ? 11 : 6)) * 10;
    ctx.save();
    ctx.globalAlpha = enraged ? 0.78 : 0.52;
    drawDisc(ctx, glowSprite(aura), x, y - 66, baseR + pulse);

    // Rising embers or ice shards around enraged boss
    const count = enraged ? 12 : 6;
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + timeSec * (enraged ? 2.8 : 1.4);
      const orbitR = 54 + Math.sin(timeSec * 4 + i) * 14;
      const px = x + Math.cos(ang) * orbitR;
      const py = y - 66 + Math.sin(ang) * (orbitR * 0.72) - ((timeSec * 42 + i * 17) % 34);
      ctx.fillStyle = isIce
        ? '#bae6fd'
        : isDragon
          ? i % 2 === 0
            ? '#c084fc'
            : '#f97316'
          : i % 2 === 0
            ? '#fde047'
            : '#ef4444';
      ctx.beginPath();
      ctx.arc(px, py, enraged ? 4.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Hexagonal Energy Shield Dome (Magma / Cryo / Dragon Scale Shield)
  const shieldHp = boss.bossShieldHp ?? 0;
  const shieldMax = boss.bossShieldMaxHp ?? 0;
  if (shieldHp > 0 && shieldMax > 0) {
    const ratio = Math.max(0, Math.min(1, shieldHp / shieldMax));
    const domeR = 92;
    const cy = y - 68;
    const strokeCol = isIce ? '#38bdf8' : isDragon ? '#c084fc' : '#fb923c';
    const fillCol = isIce
      ? 'rgba(56, 189, 248, 0.2)'
      : isDragon
        ? 'rgba(168, 85, 247, 0.22)'
        : 'rgba(249, 115, 22, 0.22)';

    ctx.save();
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3 + timeSec * 0.45;
      const hx = x + Math.cos(a) * domeR;
      const hy = cy + Math.sin(a) * (domeR * 0.88);
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner spinning arc representing shield integrity
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(
      x,
      cy,
      domeR - 10,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * ratio,
    );
    ctx.stroke();
    ctx.restore();
  }
}

/** Draws world-space pulsing telegraphed danger zones on terrain before detonation. */
export function renderHazardZones(
  ctx: CanvasRenderingContext2D,
  zones: readonly GunnyHazardZone[] | undefined,
  boss: GunnyActorState | undefined,
  timeSec: number,
  spriteScale: number,
): void {
  if (!zones || zones.length === 0) return;

  const pulse = 0.55 + Math.sin(timeSec * 9) * 0.35;

  for (const z of zones) {
    ctx.save();
    if (z.kind === 'laser' || z.kind === 'dragon_breath') {
      const startX = boss ? boss.x - 42 : GUNNY_WORLD.WORLD_WIDTH - 240;
      const endX = 40;
      const bandH = Math.max(48, z.radius * 1.45);
      const isDragon = z.kind === 'dragon_breath';
      const fill = isDragon
        ? `rgba(168, 85, 247, ${0.18 * pulse})`
        : `rgba(239, 68, 68, ${0.18 * pulse})`;
      const edge = isDragon ? '#e879f9' : '#fb7185';

      ctx.fillStyle = fill;
      ctx.fillRect(endX, z.y - bandH / 2, startX - endX, bandH);

      ctx.strokeStyle = edge;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 10]);
      ctx.lineDashOffset = -timeSec * 90;
      ctx.beginPath();
      ctx.moveTo(endX, z.y - bandH / 2);
      ctx.lineTo(startX, z.y - bandH / 2);
      ctx.moveTo(endX, z.y + bandH / 2);
      ctx.lineTo(startX, z.y + bandH / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Center laser sightline
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.65 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(endX, z.y);
      ctx.lineTo(startX, z.y);
      ctx.stroke();

      drawCentered(
        ctx,
        textSprite(
          `! ${z.label.toUpperCase()} (${z.turnsLeft}L) !`,
          {
            weight: 900,
            size: 13,
            color: '#fef08a',
            stroke: '#0f172a',
            strokeWidth: 4,
          },
          spriteScale,
        ),
        (startX + endX) / 2,
        z.y - bandH / 2 - 14,
      );
    } else {
      const isFrost = z.kind === 'frost_nova';
      const r = z.width ? z.width / 2 : z.radius;
      const beamTop = Math.max(0, z.y - 460);
      const beamGrad = ctx.createLinearGradient(z.x, beamTop, z.x, z.y);
      if (isFrost) {
        beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        beamGrad.addColorStop(1, `rgba(56, 189, 248, ${0.34 * pulse})`);
      } else {
        beamGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        beamGrad.addColorStop(1, `rgba(239, 68, 68, ${0.34 * pulse})`);
      }
      ctx.fillStyle = beamGrad;
      ctx.fillRect(z.x - r * 0.72, beamTop, r * 1.44, z.y - beamTop);

      // Ground target ellipse + spinning crosshair
      ctx.fillStyle = isFrost
        ? `rgba(14, 165, 233, ${0.28 * pulse})`
        : `rgba(220, 38, 38, ${0.28 * pulse})`;
      ctx.strokeStyle = isFrost ? '#7dd3fc' : '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, r, Math.max(18, r * 0.28), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner pulsing warning ring
      const innerR = r * (0.45 + ((timeSec * 0.8) % 0.55));
      ctx.strokeStyle = isFrost ? '#e0f2fe' : '#f97316';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, innerR, Math.max(8, innerR * 0.28), 0, 0, Math.PI * 2);
      ctx.stroke();

      drawCentered(
        ctx,
        textSprite(
          isFrost ? `❄ NỔ BĂNG (${z.turnsLeft}L)` : `☄ THIÊN THẠCH (${z.turnsLeft}L)`,
          {
            weight: 900,
            size: 12,
            color: isFrost ? '#e0f2fe' : '#fef08a',
            stroke: '#0f172a',
            strokeWidth: 4,
          },
          spriteScale,
        ),
        z.x,
        z.y - 36 - Math.sin(timeSec * 6) * 4,
      );
    }
    ctx.restore();
  }
}

/** Manages transient cinematic world/screen Boss skill visuals (beams, sweeps, meteors, waves). */
export class GunnyBossFxLayer {
  private beams: ActiveBossBeam[] = [];
  private sweeps: ActiveFlameSweep[] = [];
  private meteors: ActiveMeteorStreak[] = [];
  private shockwaves: ActiveShockwave[] = [];
  private tint: ActiveScreenTint | null = null;

  public triggerFromEvent(ev: GunnyBossEvent, boss?: GunnyActorState): void {
    const x = ev.x ?? boss?.x ?? 800;
    const y = ev.y ?? boss?.y ?? 460;

    switch (ev.kind) {
      case 'laser_beam': {
        const isIce = boss?.bossId === 'frost_empress';
        const isDragon = boss?.bossId === 'sky_dragon';
        this.beams.push({
          x1: x,
          y1: y,
          x2: ev.targetX ?? 60,
          y2: ev.targetY ?? y,
          radius: ev.radius ?? 56,
          coreColor: '#ffffff',
          outerColor: isIce ? '#38bdf8' : isDragon ? '#c084fc' : '#f97316',
          life: 0.72,
          maxLife: 0.72,
        });
        this.tint = {
          color: isIce ? 'rgba(56, 189, 248, 0.24)' : 'rgba(239, 68, 68, 0.26)',
          life: 0.52,
          maxLife: 0.52,
        };
        break;
      }
      case 'flame_sweep':
      case 'sweep': {
        const w = ev.width ?? 640;
        const leftX =
          ev.targetX !== undefined ? (ev.targetX < x ? 0 : 640) : x <= 640 ? 0 : 640;
        this.sweeps.push({
          leftX,
          width: w,
          life: 0.95,
          maxLife: 0.95,
        });
        this.tint = {
          color: 'rgba(234, 88, 12, 0.28)',
          life: 0.65,
          maxLife: 0.65,
        };
        break;
      }
      case 'meteor_impact': {
        this.meteors.push({
          x,
          y,
          radius: ev.radius ?? 80,
          life: 0.62,
          maxLife: 0.62,
        });
        this.shockwaves.push({
          x,
          y,
          maxRadius: (ev.radius ?? 80) * 1.9,
          color: '#f97316',
          life: 0.55,
          maxLife: 0.55,
        });
        break;
      }
      case 'phase_transition':
      case 'boss_wave_spawn': {
        const isPhase3 = (ev.phase ?? 2) >= 3;
        this.shockwaves.push({
          x,
          y,
          maxRadius: isPhase3 ? 380 : 280,
          color: ev.kind === 'boss_wave_spawn' ? '#38bdf8' : isPhase3 ? '#ef4444' : '#f97316',
          life: 0.85,
          maxLife: 0.85,
        });
        this.tint = {
          color:
            ev.kind === 'boss_wave_spawn'
              ? 'rgba(56, 189, 248, 0.28)'
              : isPhase3
                ? 'rgba(220, 38, 38, 0.36)'
                : 'rgba(234, 88, 12, 0.28)',
          life: 0.85,
          maxLife: 0.85,
        };
        break;
      }
      case 'rage_wipe':
      case 'quake':
      case 'shatter':
      case 'proximity_slam': {
        this.shockwaves.push({
          x,
          y,
          maxRadius: ev.radius ?? 260,
          color: ev.kind === 'shatter' ? '#38bdf8' : '#ef4444',
          life: 0.72,
          maxLife: 0.72,
        });
        if (ev.intensity === 'ultimate') {
          this.tint = {
            color:
              ev.kind === 'shatter'
                ? 'rgba(14, 165, 233, 0.34)'
                : 'rgba(220, 38, 38, 0.38)',
            life: 0.75,
            maxLife: 0.75,
          };
        }
        break;
      }
      case 'magma_shield': {
        this.shockwaves.push({
          x,
          y,
          maxRadius: 180,
          color: '#fb923c',
          life: 0.65,
          maxLife: 0.65,
        });
        break;
      }
      default:
        break;
    }
  }

  public update(dt: number): void {
    const tickList = <T extends { life: number }>(list: T[]): void => {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        list[i].life -= dt;
        if (list[i].life <= 0) list.splice(i, 1);
      }
    };
    tickList(this.beams);
    tickList(this.sweeps);
    tickList(this.meteors);
    tickList(this.shockwaves);
    if (this.tint) {
      this.tint.life -= dt;
      if (this.tint.life <= 0) this.tint = null;
    }
  }

  public renderWorld(ctx: CanvasRenderingContext2D, timeSec: number): void {
    // 1. Flame Sweep Curtains
    for (const s of this.sweeps) {
      const ratio = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      const grad = ctx.createLinearGradient(0, GUNNY_WORLD.WORLD_HEIGHT, 0, 140);
      grad.addColorStop(0, 'rgba(220, 38, 38, 0.86)');
      grad.addColorStop(0.45, 'rgba(249, 115, 22, 0.58)');
      grad.addColorStop(0.85, 'rgba(253, 224, 71, 0.25)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(s.leftX, 140, s.width, GUNNY_WORLD.WORLD_HEIGHT - 140);

      // Flame pillars erupting upward across swept half
      const pillars = 10;
      for (let i = 0; i < pillars; i += 1) {
        const px = s.leftX + ((i + 0.5) / pillars) * s.width;
        const wave = Math.sin(timeSec * 16 + i * 1.3) * 42;
        const topY = 230 + wave;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.65)' : 'rgba(249, 115, 22, 0.62)';
        ctx.beginPath();
        ctx.moveTo(px - 28, GUNNY_WORLD.WORLD_HEIGHT);
        ctx.quadraticCurveTo(px, topY - 40, px + 28, GUNNY_WORLD.WORLD_HEIGHT);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Meteor Streaks falling from sky
    for (const m of this.meteors) {
      const progress = 1 - m.life / m.maxLife;
      const headX = m.x + (1 - progress) * 240;
      const headY = m.y - (1 - progress) * 520;
      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.lineWidth = 22 * (1 - progress * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX + 160, headY - 340);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 9 * (1 - progress * 0.4);
      ctx.beginPath();
      ctx.moveTo(headX + 110, headY - 230);
      ctx.lineTo(headX, headY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX, headY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Laser / Dragon Breath / Glacial Lance Beams
    for (const b of this.beams) {
      const ratio = b.life / b.maxLife;
      const w = b.radius * (0.45 + Math.sin(ratio * Math.PI) * 0.75);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = Math.min(1, ratio * 1.5);
      ctx.strokeStyle = b.outerColor;
      ctx.lineWidth = w * 1.35;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = b.coreColor;
      ctx.lineWidth = w * 0.52;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      // Origin charge flare
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x1, b.y1, w * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Expanding Seismic / Phase / Shatter Shockwaves
    for (const sw of this.shockwaves) {
      const progress = 1 - sw.life / sw.maxLife;
      const r = 24 + progress * sw.maxRadius;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(2, 10 * (1 - progress));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, 4 * (1 - progress));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  public renderScreenTint(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
  ): void {
    if (!this.tint) return;
    const ratio = this.tint.life / this.tint.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.sin(ratio * Math.PI);
    const grad = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      viewH * 0.25,
      viewW / 2,
      viewH / 2,
      Math.max(viewW, viewH) * 0.72,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, this.tint.color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }
}
