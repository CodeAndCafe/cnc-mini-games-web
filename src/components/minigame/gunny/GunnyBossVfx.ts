import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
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

  // Rage Charge Vortex Swirl (unmistakable visual cue when boss is charging wipe)
  if (boss.bossRageState === 'charging') {
    const cy = y - 68;
    const pulse = 0.65 + Math.sin(timeSec * 14) * 0.35;
    ctx.save();
    ctx.strokeStyle = isIce
      ? `rgba(56, 189, 248, ${0.85 * pulse})`
      : isDragon
        ? `rgba(216, 180, 254, ${0.9 * pulse})`
        : `rgba(250, 204, 21, ${0.9 * pulse})`;
    ctx.lineWidth = 4;
    for (let ring = 0; ring < 2; ring += 1) {
      const r = 74 + ring * 22 + Math.sin(timeSec * 10 + ring) * 6;
      const start = timeSec * (ring === 0 ? 5.5 : -4.2) + ring * Math.PI;
      ctx.beginPath();
      ctx.arc(x, cy, r, start, start + Math.PI * 1.35);
      ctx.stroke();
    }
    // Converging energy sparks drawn inward to boss core
    for (let i = 0; i < 8; i += 1) {
      const progress = (timeSec * 1.6 + i * 0.125) % 1;
      const dist = (1 - progress) * 116 + 18;
      const ang = i * (Math.PI / 4) + timeSec * 3.1;
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ef4444';
      ctx.globalAlpha = Math.sin(progress * Math.PI);
      ctx.beginPath();
      ctx.arc(x + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.82, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Vulnerable broken-armor aura when boss takes +25% damage
  if ((boss.bossVulnerableTurns ?? 0) > 0) {
    const cy = y - 68;
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.82)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = timeSec * 45;
    ctx.beginPath();
    ctx.arc(x, cy, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

/** Checks whether an alive actor currently stands inside a telegraphed hazard zone. */
export function isActorInHazardZone(
  actor: GunnyActorState | null | undefined,
  z: GunnyHazardZone,
  boss?: GunnyActorState,
): boolean {
  if (!actor || !actor.alive) return false;
  if (z.kind === 'laser' || z.kind === 'dragon_breath') {
    const beamHalfH = Math.max(60, z.radius);
    const startX = boss ? boss.x - 24 : GUNNY_WORLD.WORLD_WIDTH - 220;
    return actor.x <= startX && Math.abs(actor.y - z.y) <= beamHalfH;
  }
  const hitR = (z.width ? z.width / 2 : z.radius) + 18;
  return Math.hypot(actor.x - z.x, actor.y - z.y) <= hitR;
}

/** Draws boss proximity slam danger boundary when boss is alive. */
export function renderBossProximityZone(
  ctx: CanvasRenderingContext2D,
  boss: GunnyActorState | undefined,
  myActor: GunnyActorState | null | undefined,
  timeSec: number,
  spriteScale: number,
): void {
  if (!boss || !boss.alive || !boss.bossId) return;
  const spec = GUNNY_BOSSES[boss.bossId];
  if (!spec || spec.proximityRange <= 0) return;

  const lineX = Math.max(40, boss.x - spec.proximityRange);
  const myDist = myActor?.alive ? Math.abs(myActor.x - boss.x) : Infinity;
  const inDanger = myDist <= spec.proximityRange;
  const nearDanger = myDist <= spec.proximityRange + 110;
  const pulse = 0.55 + Math.sin(timeSec * (inDanger ? 14 : 6)) * 0.35;

  ctx.save();
  ctx.strokeStyle = inDanger
    ? `rgba(239, 68, 68, ${0.9 * pulse})`
    : nearDanger
      ? `rgba(251, 146, 60, ${0.65 * pulse})`
      : 'rgba(251, 146, 60, 0.28)';
  ctx.lineWidth = inDanger ? 3.5 : 2;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -timeSec * 40;
  ctx.beginPath();
  ctx.moveTo(lineX, Math.max(80, boss.y - 280));
  ctx.lineTo(lineX, Math.min(GUNNY_WORLD.WORLD_HEIGHT - 20, boss.y + 80));
  ctx.stroke();
  ctx.setLineDash([]);

  if (inDanger || nearDanger) {
    drawCentered(
      ctx,
      textSprite(
        inDanger ? '⚠ QUÁ GẦN BOSS - NÉ RA!' : '⚠ VÙNG CẬN CHIẾN BOSS',
        {
          weight: 900,
          size: 12,
          color: inDanger ? '#fef08a' : '#fed7aa',
          stroke: '#7f1d1d',
          strokeWidth: 4,
        },
        spriteScale,
      ),
      lineX,
      Math.max(110, boss.y - 190),
    );
  }
  ctx.restore();
}

/** Draws world-space pulsing telegraphed danger zones on terrain before detonation. */
export function renderHazardZones(
  ctx: CanvasRenderingContext2D,
  zones: readonly GunnyHazardZone[] | undefined,
  boss: GunnyActorState | undefined,
  timeSec: number,
  spriteScale: number,
  myActor?: GunnyActorState | null,
): void {
  if (!zones || zones.length === 0) return;

  const pulse = 0.55 + Math.sin(timeSec * 9) * 0.35;

  for (const z of zones) {
    const myInZone = isActorInHazardZone(myActor, z, boss);
    const dmgTag = z.damage > 0 ? ` -${z.damage} HP` : '';
    ctx.save();
    if (z.kind === 'laser' || z.kind === 'dragon_breath') {
      const startX = boss ? boss.x - 42 : GUNNY_WORLD.WORLD_WIDTH - 240;
      const endX = 40;
      // Exact 1:1 hitbox match with detonateDueHazardZones: beamHalfH = Math.max(60, z.radius)
      const bandH = Math.max(60, z.radius) * 2;
      const isDragon = z.kind === 'dragon_breath';
      const isIceLaser =
        z.kind === 'laser' &&
        (boss?.bossId === 'frost_empress' ||
          z.label.toLowerCase().includes('băng'));
      const fill = isIceLaser
        ? `rgba(56, 189, 248, ${(myInZone ? 0.28 : 0.19) * pulse})`
        : isDragon
          ? `rgba(168, 85, 247, ${(myInZone ? 0.28 : 0.19) * pulse})`
          : `rgba(239, 68, 68, ${(myInZone ? 0.28 : 0.19) * pulse})`;
      const edge = isIceLaser ? '#38bdf8' : isDragon ? '#e879f9' : '#fb7185';
      const debuffHint = isDragon
        ? ' +Thiêu Đốt'
        : isIceLaser
          ? ' +Mệt Mỏi'
          : '';

      ctx.fillStyle = fill;
      ctx.fillRect(endX, z.y - bandH / 2, startX - endX, bandH);

      ctx.strokeStyle = myInZone ? '#fef08a' : edge;
      ctx.lineWidth = myInZone ? 3.5 : 2.5;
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
      ctx.strokeStyle = isIceLaser
        ? `rgba(186, 230, 253, ${0.75 * pulse})`
        : `rgba(254, 240, 138, ${0.68 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(endX, z.y);
      ctx.lineTo(startX, z.y);
      ctx.stroke();

      drawCentered(
        ctx,
        textSprite(
          `! ${z.label.toUpperCase()} (${z.turnsLeft}L ·${dmgTag}${debuffHint}) !`,
          {
            weight: 900,
            size: 13,
            color: isIceLaser ? '#e0f2fe' : '#fef08a',
            stroke: '#0f172a',
            strokeWidth: 4,
          },
          spriteScale,
        ),
        (startX + endX) / 2,
        z.y - bandH / 2 - 14,
      );

      if (myInZone && myActor) {
        drawCentered(
          ctx,
          textSprite(
            '⚠ NÉ NGAY!',
            {
              weight: 900,
              size: 15,
              color: '#fef08a',
              stroke: '#b91c1c',
              strokeWidth: 5,
            },
            spriteScale,
          ),
          myActor.x,
          myActor.y - 98 - Math.sin(timeSec * 12) * 5,
        );
      }
    } else {
      const isFrost = z.kind === 'frost_nova';
      const r = z.width ? z.width / 2 : z.radius;
      const beamTop = Math.max(0, z.y - 460);
      const beamGrad = ctx.createLinearGradient(z.x, beamTop, z.x, z.y);
      if (isFrost) {
        beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        beamGrad.addColorStop(1, `rgba(56, 189, 248, ${(myInZone ? 0.44 : 0.34) * pulse})`);
      } else {
        beamGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        beamGrad.addColorStop(1, `rgba(239, 68, 68, ${(myInZone ? 0.44 : 0.34) * pulse})`);
      }
      ctx.fillStyle = beamGrad;
      ctx.fillRect(z.x - r * 0.72, beamTop, r * 1.44, z.y - beamTop);

      // Ground target ellipse + spinning crosshair
      ctx.fillStyle = isFrost
        ? `rgba(14, 165, 233, ${(myInZone ? 0.4 : 0.28) * pulse})`
        : `rgba(220, 38, 38, ${(myInZone ? 0.4 : 0.28) * pulse})`;
      ctx.strokeStyle = myInZone ? '#fef08a' : isFrost ? '#7dd3fc' : '#fde047';
      ctx.lineWidth = myInZone ? 4 : 3;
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
          isFrost
            ? `❄ BÃO TUYẾT (${z.turnsLeft}L ·${dmgTag} +Đóng Băng)`
            : `☄ THIÊN THẠCH (${z.turnsLeft}L ·${dmgTag})`,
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
        z.y - 38 - Math.sin(timeSec * 6) * 4,
      );

      if (myInZone) {
        drawCentered(
          ctx,
          textSprite(
            '⚠ NÉ NGAY!',
            {
              weight: 900,
              size: 15,
              color: '#fef08a',
              stroke: '#b91c1c',
              strokeWidth: 5,
            },
            spriteScale,
          ),
          z.x,
          z.y - 64 - Math.sin(timeSec * 12) * 5,
        );
      }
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
        const isIce =
          boss?.bossId === 'frost_empress' ||
          ev.label.toLowerCase().includes('băng');
        const isDragon =
          ev.hazardKind === 'dragon_breath' || boss?.bossId === 'sky_dragon';
        this.beams.push({
          x1: x,
          y1: y,
          x2: ev.targetX ?? 60,
          y2: ev.targetY ?? y,
          radius: Math.max(60, ev.radius ?? 60),
          coreColor: '#ffffff',
          outerColor: isIce ? '#38bdf8' : isDragon ? '#c084fc' : '#f97316',
          life: 0.78,
          maxLife: 0.78,
        });
        this.tint = {
          color: isIce
            ? 'rgba(56, 189, 248, 0.26)'
            : isDragon
              ? 'rgba(168, 85, 247, 0.28)'
              : 'rgba(239, 68, 68, 0.26)',
          life: 0.56,
          maxLife: 0.56,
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
      case 'frost_nova': {
        this.shockwaves.push({
          x,
          y,
          maxRadius: Math.max(150, (ev.radius ?? 95) * 1.6),
          color: '#38bdf8',
          life: 0.72,
          maxLife: 0.72,
        });
        this.tint = {
          color: 'rgba(14, 165, 233, 0.3)',
          life: 0.62,
          maxLife: 0.62,
        };
        break;
      }
      case 'magma_shield':
      case 'cryo_shield':
      case 'dragon_shield': {
        this.shockwaves.push({
          x,
          y,
          maxRadius: 195,
          color:
            ev.kind === 'cryo_shield'
              ? '#38bdf8'
              : ev.kind === 'dragon_shield'
                ? '#c084fc'
                : '#fb923c',
          life: 0.68,
          maxLife: 0.68,
        });
        break;
      }
      case 'shield_break': {
        this.shockwaves.push({
          x,
          y,
          maxRadius: 230,
          color: '#fde047',
          life: 0.65,
          maxLife: 0.65,
        });
        break;
      }
      case 'minion_melee': {
        this.shockwaves.push({
          x,
          y,
          maxRadius: 110,
          color: '#f97316',
          life: 0.45,
          maxLife: 0.45,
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
