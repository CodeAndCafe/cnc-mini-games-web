import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type {
  GunnyMatchController,
  GunnyPlayback,
} from '@/lib/minigame/gunny/matchController';
import { launchPositionOf } from '@/lib/minigame/gunny/prediction';
import {
  type GunnySfxName,
  playGunnySfx,
  playWeaponFireSfx,
} from '@/lib/minigame/gunny/soundFx';
import type {
  GunnyActorState,
  GunnyBossEvent,
  GunnyCrystalWall,
  GunnyGameState,
  GunnyProjectileReplay,
  GunnyShotHit,
  GunnyStatusTickEvent,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import type { GunnyBossFxLayer } from '@/components/minigame/gunny/GunnyBossVfx';
import type { GunnyParticleSystem } from '@/components/minigame/gunny/GunnyParticles';
import type { TerrainCanvasSurface } from '@/components/minigame/gunny/GunnyTerrainSurface';

const POW_LEAD_MS = 420;
const WALK_IN_PX_PER_SEC = 240;
const MAX_WALK_IN_MS = 900;
/** Time to slide a predicted shell onto the server's flight path. */
const EASE_MS = 140;

export interface GunnyFlyingBall {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  style: GunnyProjectileReplay['ballStyle'];
  weaponId: WeaponId;
}

/** Camera kick requested by the shot; the stage owns the camera. */
export interface GunnyJuice {
  shake: number;
  hitStopSec: number;
}

const flightMs = (p: GunnyProjectileReplay): number =>
  p.points.length > 1 ? p.points[p.points.length - 1].t * 1000 : 0;

function defaultBossSourceLabel(kind: GunnyBossEvent['kind']): string {
  switch (kind) {
    case 'flame_sweep':
    case 'sweep':
      return 'Quét Biển Lửa';
    case 'meteor_impact':
      return 'Thiên Thạch';
    case 'laser_beam':
      return 'Tia Hủy Diệt';
    case 'frost_nova':
      return 'Bão Tuyết';
    case 'proximity_slam':
      return 'Cận Chiến Boss';
    case 'rage_wipe':
      return 'Chiêu Cuối Boss';
    case 'minion_melee':
      return 'Quái Cận Chiến';
    case 'bombling_explode':
      return 'Bom Tự Nổ';
    case 'shatter':
      return 'Phá Băng';
    case 'quake':
      return 'Địa Chấn';
    default:
      return 'Kỹ Năng Boss';
  }
}

const CAMERA_FOCUS_BOSS_KINDS = new Set<GunnyBossEvent['kind']>([
  'meteor_impact',
  'flame_sweep',
  'sweep',
  'laser_beam',
  'frost_nova',
  'proximity_slam',
  'rage_wipe',
  'minion_melee',
  'bombling_explode',
  'shatter',
  'quake',
]);

/**
 * Plays one shot. Until each shell lands, the arena keeps showing the actors
 * as they were before it, so nobody loses health ahead of the explosion.
 */
export class GunnyShotPlayer {
  public actors: GunnyActorState[];
  public walls: readonly GunnyCrystalWall[];
  public readonly balls: GunnyFlyingBall[] = [];
  /** Actors moved by a paper plane: they appear there, they do not walk. */
  public readonly jumped = new Set<string>();

  private elapsedMs = 0;
  private walkInMs = 0;
  private readonly launched = new Set<number>();
  private readonly landed = new Set<number>();
  private readonly lastDrawn = new Map<number, { x: number; y: number }>();
  private readonly ease = new Map<number, { dx: number; dy: number }>();
  private easeLeftMs = 0;
  private confirmed = false;
  private bossEventsShown = false;
  private statusTicksShown = false;
  private bossEventFocus: { x: number; y: number } | null = null;
  private finishedAtMs: number | null = null;

  constructor(
    public readonly playback: GunnyPlayback,
    private readonly controller: GunnyMatchController,
    private readonly particles: GunnyParticleSystem,
    private readonly surface: TerrainCanvasSurface,
    private readonly juice: GunnyJuice,
    private readonly bossFx?: GunnyBossFxLayer,
  ) {
    const { replay, pre } = playback;
    this.actors = pre.actors;
    this.walls = pre.crystalWalls;
    this.placeShooter();
    if (playback.post) this.confirm(playback.post);
    if (replay.isPow) {
      const w = GUNNY_WEAPONS[replay.weaponId];
      particles.triggerPowBanner(
        'POW!!',
        `${replay.shooterName}: ${w.powName}`,
        w.accentColor,
      );
      playGunnySfx('pow_roar');
    }
  }

  /** The shell or impactful boss event the camera should follow. */
  public get focus(): { x: number; y: number } | null {
    if (this.balls.length > 0) return this.balls[this.balls.length - 1];
    return this.bossEventFocus;
  }

  public update(dtMs: number): void {
    const { playback } = this;
    if (playback.post && !this.confirmed) this.confirm(playback.post);
    this.elapsedMs += dtMs;
    this.easeLeftMs = Math.max(0, this.easeLeftMs - dtMs);
    if (this.confirmed && !this.bossEventsShown) this.showBossEvents();
    if (this.confirmed && !this.statusTicksShown) this.showStatusTicks();

    const { replay } = playback;
    const leadMs = this.walkInMs + (replay.isPow ? POW_LEAD_MS : 0);
    if (!this.confirmed) {
      // Only the server knows what a landing does: wait at the first one.
      let firstLanding = Infinity;
      for (const p of replay.projectiles) {
        firstLanding = Math.min(firstLanding, leadMs + p.delayMs + flightMs(p));
      }
      this.elapsedMs = Math.min(this.elapsedMs, firstLanding - 1);
    }

    this.balls.length = 0;
    let allLanded = this.confirmed;
    for (const proj of replay.projectiles) {
      const localMs = this.elapsedMs - leadMs - proj.delayMs;
      if (localMs < 0) {
        allLanded = false;
        continue;
      }
      if (!this.launched.has(proj.index)) this.launch(proj);
      if (localMs < flightMs(proj)) {
        allLanded = false;
        this.fly(proj, localMs / 1000);
      } else if (!this.landed.has(proj.index)) {
        this.landed.add(proj.index);
        this.land(proj);
      }
    }

    if (!allLanded) return;
    this.finishedAtMs ??= this.elapsedMs;
    const hasBossEvents = (replay.bossEvents?.length ?? 0) > 0;
    const settleMs =
      replay.projectiles.length === 0
        ? hasBossEvents
          ? 1150
          : 780
        : 620;
    if (this.elapsedMs - this.finishedAtMs >= settleMs) {
      this.controller.finishPlayback(playback.id);
    }
  }

  private confirm(post: GunnyGameState): void {
    this.confirmed = true;
    const { replay } = this.playback;
    // Holes of this very shot are carved one by one as the shells land.
    const ownHoles = replay.projectiles.filter(
      (p) => p.impact.dug && p.impact.craterRadius > 0,
    ).length;
    this.surface.syncCraters(
      post.craters.slice(0, Math.max(0, post.craters.length - ownHoles)),
    );

    if (this.lastDrawn.size === 0) return;
    const leadMs = this.walkInMs + (replay.isPow ? POW_LEAD_MS : 0);
    for (const proj of replay.projectiles) {
      const from = this.lastDrawn.get(proj.index);
      const localMs = this.elapsedMs - leadMs - proj.delayMs;
      if (!from || localMs < 0) continue;
      const to = this.sampleFlight(proj, localMs / 1000);
      this.ease.set(proj.index, { dx: from.x - to.x, dy: from.y - to.y });
    }
    this.easeLeftMs = EASE_MS;
  }

  /** Bots walk and shoot in one step: let them be seen walking there. */
  private placeShooter(): void {
    const { replay } = this.playback;
    const shooter = this.actors.find((a) => a.id === replay.shooterId);
    if (
      !shooter ||
      shooter.playerType === 'boss' ||
      shooter.playerType === 'minion'
    ) {
      return;
    }
    const spot = launchPositionOf(replay);
    if (!spot) return;
    const dx = spot.x - shooter.x;
    const walks = Math.abs(dx) > 3 && Math.abs(dx) < 400;
    if (walks) {
      this.walkInMs = Math.min(
        MAX_WALK_IN_MS,
        (Math.abs(dx) / WALK_IN_PX_PER_SEC) * 1000,
      );
    }
    this.patchActor(shooter.id, {
      x: spot.x,
      y: spot.y,
      facing: walks ? (dx < 0 ? -1 : 1) : replay.facing,
      angle: replay.angle,
    });
  }

  private patchActor(id: string, patch: Partial<GunnyActorState>): void {
    this.actors = this.actors.map((a) =>
      a.id === id ? { ...a, ...patch } : a,
    );
  }

  private launch(proj: GunnyProjectileReplay): void {
    this.launched.add(proj.index);
    const { replay } = this.playback;
    if (this.launched.size === 1) {
      this.patchActor(replay.shooterId, { facing: replay.facing });
    }
    if (proj.ballStyle === 'fly') playGunnySfx('fire_fly');
    else if (proj.ballStyle === 'frost') playGunnySfx('fire_frost');
    else playWeaponFireSfx(replay.weaponId);
  }

  private sampleFlight(
    proj: GunnyProjectileReplay,
    sec: number,
  ): { x: number; y: number; vx: number; vy: number } {
    const pts = proj.points;
    if (pts.length < 2) {
      return { x: proj.impact.x, y: proj.impact.y, vx: 1, vy: 0 };
    }
    const at = sec / GUNNY_WORLD.DT;
    const i = Math.min(pts.length - 2, Math.max(0, Math.floor(at)));
    const a = pts[i];
    const b = pts[i + 1];
    const f = Math.max(0, Math.min(1, at - i));
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      vx: (b.x - a.x) / GUNNY_WORLD.DT,
      vy: (b.y - a.y) / GUNNY_WORLD.DT,
    };
  }

  private fly(proj: GunnyProjectileReplay, sec: number): void {
    const { replay } = this.playback;
    const s = this.sampleFlight(proj, sec);
    const shift = this.ease.get(proj.index);
    if (shift && this.easeLeftMs > 0) {
      const k = this.easeLeftMs / EASE_MS;
      s.x += shift.dx * k;
      s.y += shift.dy * k;
    }
    this.lastDrawn.set(proj.index, { x: s.x, y: s.y });
    this.balls.push({
      index: proj.index,
      ...s,
      style: proj.ballStyle,
      weaponId: replay.weaponId,
    });
    if (Math.random() < 0.85) {
      this.particles.spawnTrail(
        s.x,
        s.y,
        proj.ballStyle,
        GUNNY_WEAPONS[replay.weaponId].trailColor,
      );
    }
  }

  private kick(shake: number, hitStopSec = 0): void {
    this.juice.shake = Math.max(this.juice.shake, shake);
    this.juice.hitStopSec = Math.max(this.juice.hitStopSec, hitStopSec);
  }

  private land(proj: GunnyProjectileReplay): void {
    const { replay, post, pre } = this.playback;
    const { impact, ballStyle } = proj;
    if (impact.hitType === 'out_of_bounds') return;

    const soil = GUNNY_MAPS[pre.mapId].palette.soilMid;
    if (impact.dug && impact.craterRadius > 0) {
      this.surface.carveCrater({
        x: Math.round(impact.x),
        y: Math.round(impact.y),
        radius: impact.craterRadius,
      });
    }
    if (impact.hitType === 'wall' && post) this.walls = post.crystalWalls;

    if (ballStyle === 'frost') {
      this.particles.spawnExplosion(impact.x, impact.y, 44, 'frost');
      playGunnySfx('ice_shatter');
    } else if (ballStyle === 'fly') {
      this.particles.spawnHealAura(impact.x, impact.y);
      playGunnySfx('item_use');
      const landedAt = post?.actors.find((a) => a.id === replay.shooterId);
      if (landedAt) {
        this.jumped.add(replay.shooterId);
        this.patchActor(replay.shooterId, { x: landedAt.x, y: landedAt.y });
      }
    } else {
      this.particles.spawnExplosion(
        impact.x,
        impact.y,
        Math.max(28, impact.craterRadius || 36),
        ballStyle,
        soil,
      );
      if (replay.weaponId === 'samset' && ballStyle === 'pow') {
        this.particles.spawnLightningStrike(impact.x, impact.y);
      }
      const crit = impact.hits.some((h) => h.isCrit);
      playGunnySfx(
        crit
          ? 'crit_boom'
          : replay.isPow
            ? 'explosion_heavy'
            : 'explosion_crater',
      );
      this.kick(
        replay.isPow ? 18 : crit ? 15 : 9,
        crit || replay.isPow ? 0.055 : 0,
      );
    }
    for (const hit of impact.hits) this.applyHit(hit, post);
  }

  private applyHit(hit: GunnyShotHit, post: GunnyGameState | null): void {
    const before = this.actors.find((a) => a.id === hit.targetId);
    const x = before?.x ?? hit.newX;
    const y = (before?.y ?? hit.newY) - 48;
    const after = post?.actors.find((a) => a.id === hit.targetId);
    if (before) {
      this.patchActor(hit.targetId, {
        x: hit.newX,
        y: hit.newY,
        hp: hit.newHp,
        // Someone falling into the abyss stays visible until out of sight.
        alive: hit.abyssKo ? true : hit.newHp > 0,
        lastDamageReason: after?.lastDamageReason ?? before.lastDamageReason,
        statuses: after?.statuses ?? before.statuses,
        bossShieldHp: after?.bossShieldHp ?? before.bossShieldHp,
        bossVulnerableTurns:
          after?.bossVulnerableTurns ?? before.bossVulnerableTurns,
        bossRageState: after?.bossRageState ?? before.bossRageState,
        bossRageDamageTaken:
          after?.bossRageDamageTaken ?? before.bossRageDamageTaken,
        bossWeakPointRect:
          after?.bossWeakPointRect !== undefined
            ? after.bossWeakPointRect
            : before.bossWeakPointRect,
      });
    }
    this.announceHit(hit, x, y);
  }

  private announceHit(hit: GunnyShotHit, x: number, y: number): void {
    const { particles } = this;
    const shieldAbsorbed = hit.shieldAbsorbed ?? 0;
    const staggerAdded = hit.staggerAdded ?? 0;

    if (hit.shieldBroken) {
      particles.spawnPopup(x, y - 42, 'VỠ KHIÊN!', '#38bdf8', {
        scale: 1.28,
        subtext: '+25% SÁT THƯƠNG',
        stroke: '#0c4a6e',
      });
      playGunnySfx('boss_shield_break');
      this.kick(14, 0.05);
    } else if (shieldAbsorbed > 0) {
      particles.spawnPopup(x, y - 34, `KHIÊN -${shieldAbsorbed}`, '#7dd3fc', {
        scale: 1.08,
        subtext: 'GIÁP HẤP THỤ',
        stroke: '#0c4a6e',
      });
    }

    if (hit.rageInterrupted) {
      particles.spawnPopup(x, y - 58, 'NGẮT CHIÊU BOSS!', '#34d399', {
        scale: 1.25,
        subtext: 'PHÁ TỤ LỰC THÀNH CÔNG',
        stroke: '#064e3b',
      });
    } else if (staggerAdded > 0) {
      particles.spawnPopup(
        x,
        y - (hit.damage > 0 ? 40 : 12),
        `+${staggerAdded} PHÁ NỘ!`,
        '#fde047',
        {
          scale: 1.14,
          subtext: hit.weakPointHit ? 'ĐIỂM YẾU x2!' : 'TIẾN ĐỘ PHÁ TỤ LỰC',
          stroke: '#78350f',
        },
      );
    }

    if (hit.abyssKo) {
      particles.spawnPopup(x, y - 10, 'ĐÀO HỐ KO!', '#fde047', {
        scale: 1.25,
        subtext: 'RƠI VỰC THẲM!',
        stroke: '#7f1d1d',
      });
      playGunnySfx('abyss_ko');
      this.kick(18);
    } else if (hit.thawed) {
      particles.spawnPopup(x, y, 'PHÁ BĂNG!', '#67e8f9', { scale: 1.1 });
      playGunnySfx('ice_shatter');
    } else if (hit.froze && hit.damage === 0 && staggerAdded === 0) {
      particles.spawnPopup(x, y, 'ĐÓNG BĂNG!', '#38bdf8', { scale: 1.12 });
    } else if (hit.damage > 0) {
      const subtext = hit.weakPointHit
        ? 'ĐIỂM YẾU x1.6!'
        : hit.isCrit
          ? 'BẠO KÍCH!'
          : hit.sourceLabelVi
            ? hit.sourceLabelVi
            : hit.burned
              ? 'THIÊU ĐỐT!'
              : undefined;
      particles.spawnPopup(
        x,
        y,
        `-${hit.damage}`,
        hit.weakPointHit ? '#fde047' : hit.isCrit ? '#facc15' : '#ffffff',
        {
          scale: hit.isCrit || hit.weakPointHit ? 1.28 : 1.0,
          subtext,
          stroke: hit.isCrit ? '#991b1b' : '#0f172a',
        },
      );
    }
  }

  private showStatusTicks(): void {
    this.statusTicksShown = true;
    const ticks: readonly GunnyStatusTickEvent[] =
      this.playback.replay.statusTicks ?? [];
    if (ticks.length === 0) return;
    const post = this.playback.post;
    for (const tick of ticks) {
      const actor =
        this.actors.find((a) => a.id === tick.actorId) ??
        post?.actors.find((a) => a.id === tick.actorId);
      if (!actor) continue;
      if (tick.kind === 'burn') {
        this.patchActor(actor.id, {
          hp: tick.newHp,
          alive: tick.newHp > 0,
        });
        this.particles.spawnPopup(
          actor.x,
          actor.y - 58,
          `-${tick.damage}`,
          '#fb923c',
          {
            scale: 1.1,
            subtext: 'THIÊU ĐỐT!',
            stroke: '#7c2d12',
          },
        );
        playGunnySfx('fire_dragon');
      } else {
        this.particles.spawnPopup(
          actor.x,
          actor.y - 58,
          'ĐÓNG BĂNG!',
          '#38bdf8',
          {
            scale: 1.16,
            subtext: 'MẤT LƯỢT!',
            stroke: '#0c4a6e',
          },
        );
        playGunnySfx('ice_shatter');
      }
    }
  }

  private applyBossEventHits(ev: GunnyBossEvent, post: GunnyGameState): void {
    if (!ev.hits || ev.hits.length === 0) return;
    const fallbackLabel = ev.sourceLabelVi ?? defaultBossSourceLabel(ev.kind);
    for (const hit of ev.hits) {
      const before = this.actors.find((a) => a.id === hit.targetId);
      const after = post.actors.find((a) => a.id === hit.targetId);
      const x = before?.x ?? after?.x ?? hit.newX;
      const y = (before?.y ?? after?.y ?? hit.newY) - 52;
      if (before) {
        this.patchActor(hit.targetId, {
          x: hit.newX || after?.x || before.x,
          y: hit.newY || after?.y || before.y,
          hp: hit.newHp,
          alive: hit.abyssKo ? true : hit.newHp > 0,
          statuses: after?.statuses ?? before.statuses,
          lastDamageReason: after?.lastDamageReason ?? before.lastDamageReason,
        });
      }
      const subtext = hit.sourceLabelVi ?? fallbackLabel;
      if (hit.abyssKo) {
        this.particles.spawnPopup(x, y - 8, 'ĐÀO HỐ KO!', '#fde047', {
          scale: 1.25,
          subtext: `${subtext} · RƠI VỰC!`,
          stroke: '#7f1d1d',
        });
        playGunnySfx('abyss_ko');
      } else if (hit.damage > 0) {
        this.particles.spawnPopup(x, y, `-${hit.damage}`, '#fda4af', {
          scale: hit.damage >= 420 ? 1.22 : 1.08,
          subtext,
          stroke: '#7f1d1d',
        });
      }
      if (hit.froze) {
        this.particles.spawnPopup(x, y - 34, 'ĐÓNG BĂNG!', '#38bdf8', {
          scale: 1.08,
          stroke: '#0c4a6e',
        });
      } else if (hit.burned) {
        this.particles.spawnPopup(x, y - 34, 'THIÊU ĐỐT!', '#fb923c', {
          scale: 1.04,
          stroke: '#7c2d12',
        });
      } else if (hit.sealed) {
        this.particles.spawnPopup(x, y - 34, 'PHONG ẤN!', '#c084fc', {
          scale: 1.06,
          stroke: '#3b0764',
        });
      }
    }
  }

  private computeBossEventFocus(
    events: readonly GunnyBossEvent[],
    post: GunnyGameState,
  ): { x: number; y: number } | null {
    for (const ev of events) {
      if (!CAMERA_FOCUS_BOSS_KINDS.has(ev.kind)) continue;
      if (ev.hits && ev.hits.length > 0) {
        let sumX = 0;
        let sumY = 0;
        let count = 0;
        for (const h of ev.hits) {
          const actor =
            this.actors.find((a) => a.id === h.targetId) ??
            post.actors.find((a) => a.id === h.targetId);
          const hx = actor?.x ?? h.newX;
          const hy = actor?.y ?? h.newY;
          if (hx > 0 || hy > 0) {
            sumX += hx;
            sumY += hy;
            count += 1;
          }
        }
        if (count > 0) {
          return { x: sumX / count, y: Math.max(220, sumY / count - 40) };
        }
      }
      if (ev.x !== undefined && ev.y !== undefined) {
        return { x: ev.x, y: Math.max(220, ev.y - 40) };
      }
    }
    return null;
  }

  private showBossEvents(): void {
    this.bossEventsShown = true;
    const { replay, post } = this.playback;
    if (!replay.bossEvents || replay.bossEvents.length === 0 || !post) return;
    this.walls = post.crystalWalls;
    const known = new Set(this.actors.map((a) => a.id));
    const joined = post.actors.filter((a) => !known.has(a.id));
    if (joined.length > 0) this.actors = [...this.actors, ...joined];
    // Sync active/latest wave boss phase / shield / enraged visuals right as events trigger
    const postBosses = post.actors.filter((a) => a.playerType === 'boss');
    const bossPost =
      postBosses.find((b) => b.alive) ?? postBosses[postBosses.length - 1];
    if (bossPost) {
      this.patchActor(bossPost.id, {
        bossPhase: bossPost.bossPhase,
        bossShieldHp: bossPost.bossShieldHp,
        bossShieldMaxHp: bossPost.bossShieldMaxHp,
        bossEnraged: bossPost.bossEnraged,
        bossVulnerableTurns: bossPost.bossVulnerableTurns,
        bossRageState: bossPost.bossRageState,
        bossWeakPointRect: bossPost.bossWeakPointRect,
      });
    }
    if (replay.projectiles.length === 0) {
      this.bossEventFocus = this.computeBossEventFocus(replay.bossEvents, post);
    }
    for (const event of replay.bossEvents) {
      this.applyBossEventHits(event, post);
      this.showBossEvent(event, bossPost);
    }
  }

  private playBossCue(cue: string | undefined, fallback: GunnySfxName): void {
    const valid = new Set<GunnySfxName>([
      'boss_warning',
      'boss_phase_roar',
      'boss_laser',
      'boss_meteor',
      'boss_shield_break',
      'boss_quake_heavy',
      'boss_wave_fanfare',
      'boss_telegraph',
      'explosion_heavy',
      'explosion_crater',
      'ice_shatter',
      'fire_dragon',
      'heal_chime',
      'crit_boom',
      'walk_step',
    ]);
    playGunnySfx(
      cue && valid.has(cue as GunnySfxName) ? (cue as GunnySfxName) : fallback,
    );
  }

  private showBossEvent(ev: GunnyBossEvent, boss?: GunnyActorState): void {
    const { particles } = this;
    const soil = GUNNY_MAPS[this.playback.pre.mapId].palette.soilMid;
    const placed = ev.x !== undefined && ev.y !== undefined;
    const x = ev.x ?? 800;
    const y = ev.y ?? 420;
    this.bossFx?.triggerFromEvent(ev, boss);

    if (ev.kind === 'phase_transition') {
      const p = ev.phase ?? 2;
      particles.triggerBossBanner(
        p >= 3 ? 'BOSS CUỒNG NỘ!' : `CHUYỂN PHA ${p}!`,
        ev.label,
        p >= 3 ? '#dc2626' : '#ea580c',
      );
      this.playBossCue(ev.sfxCue, 'boss_phase_roar');
      this.kick(p >= 3 ? 22 : 16, 0.08);
    } else if (ev.kind === 'boss_wave_spawn') {
      particles.triggerBossBanner('ĐỢT BOSS MỚI!', ev.label, '#0284c7');
      this.playBossCue(ev.sfxCue, 'boss_wave_fanfare');
      this.kick(14, 0.06);
    } else if (ev.kind === 'mutator_trigger') {
      particles.triggerBossBanner('BIẾN SỐ HỖN LOẠN!', ev.label, '#7c3aed');
      this.playBossCue(ev.sfxCue, 'boss_warning');
      this.kick(10);
    } else if (ev.kind === 'telegraph') {
      particles.triggerBossBanner('CẢNH BÁO VÙNG ĐỎ!', ev.label, '#ea580c');
      this.playBossCue(ev.sfxCue, 'boss_telegraph');
      this.kick(8);
    } else if (ev.kind === 'meteor_impact') {
      particles.spawnExplosion(x, y, Math.max(46, (ev.radius ?? 76) * 0.7), 'meteor', soil);
      particles.triggerBossBanner('THIÊN THẠCH GIÁNG XUỐNG!', ev.label, '#dc2626');
      this.playBossCue(ev.sfxCue, 'boss_meteor');
      this.kick(19, 0.065);
    } else if (ev.kind === 'laser_beam') {
      const isIce =
        boss?.bossId === 'frost_empress' ||
        ev.label.toLowerCase().includes('băng');
      const isDragon =
        ev.hazardKind === 'dragon_breath' || boss?.bossId === 'sky_dragon';
      particles.triggerBossBanner(
        isIce
          ? 'THƯƠNG BĂNG XUYÊN TÂM!'
          : isDragon
            ? 'HƠI THỞ HẮC LONG!'
            : 'SIÊU TIA HỦY DIỆT!',
        ev.label,
        isIce ? '#0284c7' : isDragon ? '#9333ea' : '#dc2626',
      );
      this.playBossCue(ev.sfxCue, 'boss_laser');
      this.kick(18, 0.06);
    } else if (ev.kind === 'frost_nova') {
      particles.spawnExplosion(
        x,
        y,
        Math.max(54, (ev.radius ?? 95) * 0.65),
        'cryo',
        soil,
      );
      particles.triggerBossBanner('BÃO TUYẾT ĐÓNG BĂNG!', ev.label, '#0284c7');
      this.playBossCue(ev.sfxCue, 'ice_shatter');
      this.kick(16, 0.055);
    } else if (ev.kind === 'magma_shield') {
      particles.spawnPopup(x, y - 40, 'GIÁP NHAM THẠCH!', '#fb923c', {
        scale: 1.2,
      });
      this.playBossCue(ev.sfxCue, 'boss_phase_roar');
      this.kick(12);
    } else if (ev.kind === 'cryo_shield') {
      particles.spawnPopup(x, y - 40, 'KHIÊN PHA LÊ!', '#38bdf8', {
        scale: 1.2,
      });
      this.playBossCue(ev.sfxCue, 'boss_phase_roar');
      this.kick(12);
    } else if (ev.kind === 'dragon_shield') {
      particles.spawnPopup(x, y - 40, 'GIÁP VẢY RỒNG!', '#c084fc', {
        scale: 1.2,
      });
      this.playBossCue(ev.sfxCue, 'boss_phase_roar');
      this.kick(12);
    } else if (ev.kind === 'shield_break') {
      particles.triggerBossBanner('VỠ KHIÊN BOSS!', ev.label, '#0284c7');
      this.playBossCue(ev.sfxCue, 'boss_shield_break');
      this.kick(15, 0.06);
    } else if (ev.kind === 'minion_melee') {
      this.playBossCue(ev.sfxCue, 'explosion_crater');
      this.kick(11);
    } else if (ev.kind === 'rage_charge') {
      particles.triggerBossBanner('CẢNH BÁO BOSS TỤ LỰC!', ev.label, '#dc2626');
      this.playBossCue(ev.sfxCue, 'boss_warning');
      this.kick(15);
    } else if (ev.kind === 'rage_interrupt') {
      particles.triggerBossBanner('NGẮT CHIÊU THÀNH CÔNG!', ev.label, '#10b981');
      this.playBossCue(ev.sfxCue, 'boss_shield_break');
      this.kick(14, 0.06);
    } else if (
      ev.kind === 'rage_wipe' ||
      ev.kind === 'shatter' ||
      ev.kind === 'quake' ||
      ev.kind === 'proximity_slam'
    ) {
      if (ev.kind === 'shatter' && placed) {
        particles.spawnExplosion(x, y, 56, 'cryo', soil);
      } else if (ev.kind === 'rage_wipe') {
        particles.spawnExplosion(x, y, 76, 'pow', soil);
      }
      particles.triggerBossBanner('KỸ NĂNG BOSS!', ev.label, '#ea580c');
      this.playBossCue(
        ev.sfxCue,
        ev.kind === 'shatter' ? 'ice_shatter' : 'boss_quake_heavy',
      );
      this.kick(ev.intensity === 'ultimate' ? 24 : 16, 0.07);
    } else if (ev.kind === 'heal' && placed) {
      particles.spawnHealAura(x, y);
      this.playBossCue(ev.sfxCue, 'heal_chime');
      particles.spawnPopup(
        x,
        y - 30,
        `+${Math.abs(ev.damage ?? 280)} HP`,
        '#34d399',
      );
    } else if (ev.kind === 'bombling_explode' && placed) {
      particles.spawnExplosion(x, y, 48, 'pow', soil);
      this.playBossCue(ev.sfxCue, 'explosion_heavy');
      this.kick(14);
    } else if (ev.kind === 'flame_sweep' || ev.kind === 'sweep') {
      particles.triggerBossBanner('QUÉT BIỂN LỬA!', ev.label, '#ea580c');
      this.playBossCue(ev.sfxCue, 'fire_dragon');
      this.kick(15, 0.045);
    } else if (ev.kind === 'seal_curse') {
      particles.spawnPopup(x, y - 34, '🔒 PHONG ẤN!', '#c084fc', { scale: 1.15 });
      this.playBossCue(ev.sfxCue, 'boss_warning');
    } else if (ev.kind === 'bombling_march') {
      this.playBossCue(ev.sfxCue, 'walk_step');
    } else {
      particles.triggerBossBanner(
        this.playback.replay.shooterName,
        ev.label,
        '#ca8a04',
      );
      this.playBossCue(ev.sfxCue, 'boss_warning');
    }
  }
}
