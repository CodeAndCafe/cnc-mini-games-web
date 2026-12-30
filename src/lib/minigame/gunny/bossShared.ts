import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import {
  getPartyBossScaling,
  resolveBossPhaseThresholds,
} from '@/lib/minigame/gunny/bossModes';
import {
  addDander,
  applyHitToTarget,
  computeBallDamage,
  computeBaseDelay,
  computeMaxEnergy,
  pushBattleLog,
  settleActorsAfterBlast,
} from '@/lib/minigame/gunny/combat';
import { createDefaultTurnBuffs } from '@/lib/minigame/gunny/items';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import {
  getActorHitbox,
  simulateProjectile,
  solveBallisticShot,
} from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  BossId,
  GunnyActorState,
  GunnyBallStyle,
  GunnyBossEvent,
  GunnyGameState,
  GunnyHazardZone,
  GunnyMinionKind,
  GunnyProjectileReplay,
  GunnyPveMode,
  GunnyShotHit,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

export function getSquadCount(state: GunnyGameState): number {
  const squad = state.actors.filter(
    (a) => a.team === 1 && a.playerType !== 'minion',
  ).length;
  return Math.max(1, Math.min(4, squad));
}

export function createBossActor(
  bossId: BossId,
  terrain: GunnyTerrain,
  spawnX: number,
  spawnY: number,
  options?: {
    squadCount?: number;
    pveMode?: GunnyPveMode;
  },
): GunnyActorState {
  const spec = GUNNY_BOSSES[bossId];
  const pveMode = options?.pveMode ?? 'campaign';
  const scaling = getPartyBossScaling(options?.squadCount ?? 1);
  const nightmareHpMult = pveMode === 'nightmare' ? 1.45 : 1.0;
  const nightmareDmgMult = pveMode === 'nightmare' ? 1.25 : 1.0;
  const nightmareDelayMult = pveMode === 'nightmare' ? 0.85 : 1.0;

  const maxHp = Math.round(spec.maxHp * scaling.hpMult * nightmareHpMult);
  const baseDamage = Math.round(spec.baseDamage * nightmareDmgMult);
  const delay = Math.max(
    780,
    Math.round(spec.delay * scaling.delayMult * nightmareDelayMult),
  );
  const rageThreshold = Math.round(
    spec.baseRageThreshold * scaling.rageThresholdMult * (pveMode === 'nightmare' ? 1.15 : 1.0),
  );
  const thresholds = resolveBossPhaseThresholds(spec, pveMode);
  const groundY = terrain.findSurfaceNear(spawnX, spawnY) ?? spawnY;

  return {
    id: `boss_${bossId}`,
    playerType: 'boss',
    playerId: null,
    displayName: spec.nameVi,
    team: 2,
    isBot: true,
    weaponId:
      bossId === 'mathias' || bossId === 'sky_dragon'
        ? 'ronglua'
        : bossId === 'frost_empress'
          ? 'tulanh'
          : bossId === 'gulu_king'
            ? 'phao'
            : 'luudan',
    avatarId: 'knight',
    bossId,
    x: spawnX,
    y: groundY,
    facing: -1,
    angle: 45,
    lastPower: null,
    hp: maxHp,
    maxHp,
    alive: true,
    grade: 18,
    baseDamage,
    baseGuard: spec.baseGuard,
    attack: spec.attack,
    defence: spec.defence,
    agility: spec.agility,
    lucky: spec.lucky,
    delay,
    energy: computeMaxEnergy(spec.agility, false),
    maxEnergy: computeMaxEnergy(spec.agility, false),
    dander: 0,
    powActive: false,
    flyCooldown: 0,
    itemCharges: {},
    statuses: {
      frozenTurns: 0,
      hideTurns: 0,
      noHoleTurns: 0,
      burnTurns: 0,
      burnDamage: 0,
      sealTurns: 0,
      fatigueTurns: 0,
      armorBuffTurns: 0,
    },
    turnBuffs: createDefaultTurnBuffs(),
    damageDealt: 0,
    kills: 0,
    pitKos: 0,
    bestHit: 0,
    bossKilled: false,
    bossCycleIndex: 0,
    bossRageState: 'idle',
    bossRageDamageTaken: 0,
    bossRageThreshold: rageThreshold,
    bossSweepSide: -1,
    bossPhase: 1,
    bossMaxPhases: thresholds.length + 1,
    bossPhaseThresholds: thresholds,
    bossShieldHp: 0,
    bossShieldMaxHp: 0,
    bossEnraged: false,
    bossVulnerableTurns: 0,
    bossWeakPointRect: null,
    connected: true,
    ready: true,
  };
}

export function spawnMinion(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  boss: GunnyActorState,
  kind: GunnyMinionKind,
  spawnX: number,
  indexTag: number,
): GunnyActorState | null {
  const scaling = getPartyBossScaling(getSquadCount(state));
  const existingAlive = state.actors.filter(
    (a) => a.playerType === 'minion' && a.alive,
  );
  if (existingAlive.length >= scaling.minionCap) return null;

  const spec = boss.bossId ? GUNNY_BOSSES[boss.bossId] : GUNNY_BOSSES.ant_queen;
  const nightmareMult = state.pveMode === 'nightmare' ? 1.25 : 1.0;
  const clampedX = Math.max(220, Math.min(GUNNY_WORLD.WORLD_WIDTH - 140, spawnX));
  const groundY = terrain.findGroundY(clampedX, 120) ?? 520;
  const id = `minion_${kind}_${state.turnNumber}_${indexTag}`;
  const hp = Math.round(spec.minionHp * nightmareMult);
  const minion: GunnyActorState = {
    id,
    playerType: 'minion',
    playerId: null,
    displayName: `${spec.minionNameVi} #${indexTag}`,
    team: 2,
    isBot: true,
    weaponId: kind === 'ice_golem' ? 'tulanh' : kind === 'flame_drake' ? 'ronglua' : 'luudan',
    avatarId: 'knight',
    minionKind: kind,
    x: clampedX,
    y: groundY,
    facing: -1,
    angle: 45,
    lastPower: null,
    hp,
    maxHp: hp,
    alive: true,
    grade: 12,
    baseDamage: Math.round(spec.minionDamage * nightmareMult),
    baseGuard: 58,
    attack: 90,
    defence: 58,
    agility: 80,
    lucky: 45,
    delay: computeBaseDelay(80, 90) + 115 * indexTag,
    energy: 240,
    maxEnergy: 240,
    dander: 0,
    powActive: false,
    flyCooldown: 0,
    itemCharges: {},
    statuses: {
      frozenTurns: 0,
      hideTurns: 0,
      noHoleTurns: 0,
      burnTurns: 0,
      burnDamage: 0,
      sealTurns: 0,
      fatigueTurns: 0,
      armorBuffTurns: 0,
    },
    turnBuffs: createDefaultTurnBuffs(),
    damageDealt: 0,
    kills: 0,
    pitKos: 0,
    bestHit: 0,
    bossKilled: false,
    connected: true,
    ready: true,
  };
  state.actors.push(minion);
  return minion;
}

export function dealDirectBossDamage(
  state: GunnyGameState,
  boss: GunnyActorState,
  target: GunnyActorState,
  rawDamage: number,
  extra?: {
    thawOnly?: boolean;
    seal?: boolean;
    burnDamage?: number;
    burnTurns?: number;
    frostTurns?: number;
    fatigueTurns?: number;
    koReason?: 'damage' | 'wipe';
    reason?: string;
    sourceLabelVi?: string;
  },
): GunnyShotHit {
  const enrageMult = boss.bossEnraged ? 1.2 : 1.0;
  const nightmareMult = state.pveMode === 'nightmare' ? 1.25 : 1.0;
  const mutatorMult = state.activeMutators?.includes('glass_cannon') ? 1.35 : 1.0;
  let dmg = Math.max(
    0,
    Math.floor(rawDamage * enrageMult * nightmareMult * mutatorMult),
  );
  let thawed = false;
  if (target.statuses.frozenTurns > 0 && !extra?.thawOnly) {
    target.statuses.frozenTurns = 0;
    dmg = 0;
    thawed = true;
  } else if (extra?.thawOnly) {
    target.statuses.frozenTurns = 0;
  }

  target.hp = Math.max(0, target.hp - dmg);
  boss.damageDealt += dmg;
  if (dmg > boss.bestHit) boss.bestHit = dmg;
  if (dmg > 0) {
    target.lastDamageReason =
      extra?.sourceLabelVi
        ? `${extra.sourceLabelVi} (-${dmg} HP)`
        : `${boss.displayName} (-${dmg} HP)`;
  }

  if (target.hp > 0 && dmg > 0) {
    addDander(target, Math.floor(((dmg * 2) / 5 + 5) / 2), state);
  }
  if (extra?.seal && target.hp > 0) {
    target.statuses.sealTurns = Math.max(target.statuses.sealTurns, 1);
  }
  if (extra?.burnTurns && target.hp > 0) {
    target.statuses.burnTurns = Math.max(
      target.statuses.burnTurns,
      extra.burnTurns,
    );
    target.statuses.burnDamage = Math.max(
      target.statuses.burnDamage,
      extra.burnDamage ?? 85,
    );
  }
  if (extra?.frostTurns && target.hp > 0) {
    target.statuses.frozenTurns = Math.max(
      target.statuses.frozenTurns,
      extra.frostTurns,
    );
  }
  if (extra?.fatigueTurns && target.hp > 0) {
    target.statuses.fatigueTurns = Math.max(
      target.statuses.fatigueTurns,
      extra.fatigueTurns,
    );
  }
  let killed = false;
  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.koReason = extra?.koReason ?? 'damage';
    boss.kills += 1;
    killed = true;
  }
  return {
    targetId: target.id,
    damage: dmg,
    isCrit: dmg >= 420,
    ...(extra?.reason ? { reason: extra.reason } : {}),
    ...(extra?.sourceLabelVi ? { sourceLabelVi: extra.sourceLabelVi } : {}),
    thawed: thawed || undefined,
    sealed: extra?.seal || undefined,
    burned: Boolean(extra?.burnTurns) || undefined,
    froze: Boolean(extra?.frostTurns) || undefined,
    killed: killed || undefined,
    newHp: target.hp,
    newX: target.x,
    newY: target.y,
  };
}

export function fireBossBallisticSalvo(params: {
  state: GunnyGameState;
  terrain: GunnyTerrain;
  boss: GunnyActorState;
  target: GunnyActorState;
  count: number;
  ballStyle: GunnyBallStyle;
  craterRadius: number;
  blastRadius: number;
  damageMult: number;
  isFrost: boolean;
  applyBurn?: boolean;
  preferHighArc: boolean;
  windCompensation?: number;
  scatterPx?: number;
  rng: DeterministicRng;
}): GunnyProjectileReplay[] {
  const { state, terrain, boss, target, rng } = params;
  const ball = { weight: 1.0, wind: 0.9, drag: 1.0, mass: 1.0 };
  const targetBox = getActorHitbox(target);
  const scatter = params.scatterPx ?? 18;
  const aimX = targetBox.centerX + (rng.nextFloat() * 2 - 1) * scatter;
  const aimY = targetBox.centerY;

  const sol = solveBallisticShot({
    shooter: boss,
    targetX: aimX,
    targetY: aimY,
    minAngle: 20,
    maxAngle: 72,
    mapId: state.mapId,
    wind: state.wind,
    windCompensation: params.windCompensation ?? 0.96,
    ball,
    terrain,
    actors: state.actors,
    crystalWalls: state.crystalWalls,
    preferHighArc: params.preferHighArc,
  });

  boss.facing = sol.facing;
  boss.angle = sol.angle;
  const projectiles: GunnyProjectileReplay[] = [];
  const fragile = state.activeMutators?.includes('fragile_earth') ? 1.35 : 1.0;
  const effCrater = Math.round(params.craterRadius * fragile);
  const glassCannon = Boolean(state.activeMutators?.includes('glass_cannon'));
  const enrageMult = boss.bossEnraged ? 1.2 : 1.0;

  for (let i = 0; i < params.count; i += 1) {
    const spreadPower = Math.max(
      12,
      Math.min(100, sol.power + (i === 0 ? 0 : i % 2 === 1 ? -3.5 : 3.5)),
    );
    const sim = simulateProjectile({
      startX: boss.x + sol.facing * 42,
      startY: boss.y - 68,
      angleDeg: sol.angle,
      facing: sol.facing,
      power: spreadPower,
      mapId: state.mapId,
      wind: state.wind,
      ball,
      shooterId: boss.id,
      shooterTeam: boss.team,
      terrain,
      actors: state.actors,
      crystalWalls: state.crystalWalls,
    });

    const hits: GunnyShotHit[] = [];
    let dug = false;

    if (sim.hitType === 'wall' && sim.hitWallId) {
      const wall = state.crystalWalls.find((w) => w.id === sim.hitWallId);
      if (wall) {
        wall.hp = Math.max(0, wall.hp - 140);
        state.crystalWalls = state.crystalWalls.filter((w) => w.hp > 0);
      }
    }

    if (sim.hitType !== 'out_of_bounds') {
      let suppressDig = params.isFrost || effCrater <= 0;
      for (const actor of state.actors) {
        if (!actor.alive || actor.id === boss.id) continue;
        const dmgRes = computeBallDamage(
          boss,
          actor,
          sim.impactX,
          sim.impactY,
          {
            blastRadius: params.blastRadius,
            damagePlus: params.damageMult * enrageMult,
            shootMinus: 1.0,
            ignoreArmor: false,
            isFrostBall: params.isFrost,
            applyBurn: params.applyBurn,
            applyFrostTurns: params.isFrost ? 2 : 0,
            glassCannonActive: glassCannon,
          },
          rng,
        );
        if (dmgRes.inRange) {
          if (actor.statuses.noHoleTurns > 0) suppressDig = true;
          const hit = applyHitToTarget(state, boss, actor, dmgRes, {
            applyFrostTurns: params.isFrost ? 2 : 0,
          });
          hits.push(hit);
        }
      }

      if (!suppressDig) {
        const cleared = terrain.digCrater(sim.impactX, sim.impactY, effCrater);
        if (cleared > 0) {
          dug = true;
          state.craters.push({
            x: Math.round(sim.impactX),
            y: Math.round(sim.impactY),
            radius: effCrater,
          });
        }
        settleActorsAfterBlast(state, terrain, boss, hits);
      }
    }

    projectiles.push({
      index: i,
      delayMs: i * 280,
      ballStyle: params.ballStyle,
      guidedLock: sim.guidedLock,
      points: sim.points,
      impact: {
        x: Math.round(sim.impactX),
        y: Math.round(sim.impactY),
        hitType: sim.hitType,
        craterRadius: dug ? effCrater : 0,
        dug,
        hits,
      },
    });
  }

  return projectiles;
}

export function addHazardZone(
  state: GunnyGameState,
  zone: GunnyHazardZone,
): void {
  if (!state.hazardZones) state.hazardZones = [];
  state.hazardZones.push(zone);
}

/** Detonates due telegraphed hazard zones owned by this boss (or sky mutator). */
export function detonateDueHazardZones(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  boss: GunnyActorState,
  bossEvents: GunnyBossEvent[],
): void {
  const zones = state.hazardZones ?? [];
  if (zones.length === 0) return;
  const remaining: GunnyHazardZone[] = [];
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  const fragile = state.activeMutators?.includes('fragile_earth') ? 1.35 : 1.0;

  for (const z of zones) {
    const nextTurns = z.turnsLeft - 1;
    if (nextTurns > 0) {
      remaining.push({ ...z, turnsLeft: nextTurns });
      continue;
    }

    const hitIds: string[] = [];
    const blastHits: GunnyShotHit[] = [];
    const hitRadius = z.width ? z.width / 2 : z.radius;
    const beamHalfH = Math.max(60, z.radius);
    const sourceLabel =
      z.kind === 'meteor'
        ? 'Thiên Thạch'
        : z.kind === 'frost_nova'
          ? 'Bão Tuyết'
          : z.kind === 'dragon_breath'
            ? 'Hơi Thở Hắc Long'
            : z.label || 'Tia Laser';

    for (const p of players) {
      const dist =
        z.kind === 'laser' || z.kind === 'dragon_breath'
          ? Math.abs(p.y - z.y) <= beamHalfH && p.x <= boss.x
            ? 0
            : 999
          : Math.abs(p.x - z.x);
      if (dist <= hitRadius + 18) {
        const hit = dealDirectBossDamage(state, boss, p, z.damage, {
          burnTurns:
            z.kind === 'flame_sweep' || z.kind === 'dragon_breath' ? 2 : undefined,
          burnDamage: z.kind === 'dragon_breath' ? 95 : 85,
          frostTurns: z.kind === 'frost_nova' ? 1 : undefined,
          fatigueTurns: z.kind === 'frost_nova' ? 1 : undefined,
          reason: z.kind,
          sourceLabelVi: sourceLabel,
        });
        hitIds.push(p.id);
        blastHits.push(hit);
      }
    }

    if (z.kind === 'meteor') {
      const craterR = Math.round(38 * fragile);
      const cleared = terrain.digCrater(z.x, z.y, craterR);
      if (cleared > 0) {
        state.craters.push({ x: Math.round(z.x), y: Math.round(z.y), radius: craterR });
      }
      settleActorsAfterBlast(state, terrain, boss, blastHits);
      const maxHitDmg = blastHits.reduce((m, h) => Math.max(m, h.damage), z.damage);
      const summary =
        hitIds.length > 0
          ? `Thiên Thạch giáng xuống trúng ${hitIds.length} xạ thủ (-${maxHitDmg} HP & đào hố)!`
          : 'Thiên Thạch nổ tung đào hố sâu! Né đòn thành công!';
      bossEvents.push({
        kind: 'meteor_impact',
        hazardKind: 'meteor',
        reason: 'meteor_impact',
        sourceLabelVi: 'Thiên Thạch',
        mechanicSummaryVi: summary,
        hits: blastHits,
        label: summary,
        x: z.x,
        y: z.y,
        radius: z.radius,
        damage: maxHitDmg,
        targetIds: hitIds,
        intensity: 'heavy',
        sfxCue: 'boss_meteor',
      });
      pushBattleLog(state, 'boss', summary, boss.id);
    } else if (z.kind === 'laser' || z.kind === 'dragon_breath') {
      const maxHitDmg = blastHits.reduce((m, h) => Math.max(m, h.damage), z.damage);
      const summary =
        hitIds.length > 0
          ? `${z.label} xuyên phá ${hitIds.length} xạ thủ (-${maxHitDmg} HP${z.kind === 'dragon_breath' ? ' + Thiêu Đốt' : ''})!`
          : `${z.label} quét ngang bầu trời! Né thành công!`;
      bossEvents.push({
        kind: 'laser_beam',
        hazardKind: z.kind,
        reason: z.kind,
        sourceLabelVi: sourceLabel,
        mechanicSummaryVi: summary,
        hits: blastHits,
        label: summary,
        x: boss.x - 45,
        y: boss.y - 78,
        targetX: Math.max(80, z.x - 240),
        targetY: z.y,
        radius: z.radius,
        damage: maxHitDmg,
        targetIds: hitIds,
        intensity: 'heavy',
        sfxCue: 'boss_laser',
      });
      pushBattleLog(state, 'boss', summary, boss.id);
    } else if (z.kind === 'frost_nova') {
      const maxHitDmg = blastHits.reduce((m, h) => Math.max(m, h.damage), z.damage);
      const summary =
        hitIds.length > 0
          ? `Bão Tuyết nổ tung trúng ${hitIds.length} xạ thủ (-${maxHitDmg} HP + Đóng Băng & Mệt Mỏi)!`
          : 'Bão Tuyết phát nổ! Né đòn thành công!';
      bossEvents.push({
        kind: 'frost_nova',
        hazardKind: 'frost_nova',
        reason: 'frost_nova',
        sourceLabelVi: 'Bão Tuyết',
        mechanicSummaryVi: summary,
        hits: blastHits,
        label: summary,
        x: z.x,
        y: z.y,
        radius: z.radius,
        damage: maxHitDmg,
        targetIds: hitIds,
        intensity: 'heavy',
        sfxCue: 'ice_shatter',
      });
      pushBattleLog(state, 'boss', summary, boss.id);
    }
  }
  state.hazardZones = remaining;
}

/** Checks HP phase thresholds and fires phase transitions (Shield / Enrage / Wind). */
export function checkBossPhaseTransition(
  state: GunnyGameState,
  boss: GunnyActorState,
  rng: DeterministicRng,
  bossEvents: GunnyBossEvent[],
): boolean {
  const thresholds = boss.bossPhaseThresholds ?? [];
  if (thresholds.length === 0) return false;
  const curPhase = boss.bossPhase ?? 1;
  const hpPct = (boss.hp / Math.max(1, boss.maxHp)) * 100;

  let targetPhase = 1;
  for (let i = 0; i < thresholds.length; i += 1) {
    if (hpPct <= thresholds[i]) {
      targetPhase = i + 2;
    }
  }
  if (targetPhase <= curPhase) return false;

  const spec = boss.bossId ? GUNNY_BOSSES[boss.bossId] : GUNNY_BOSSES.mathias;
  const scaling = getPartyBossScaling(getSquadCount(state));
  boss.bossPhase = targetPhase;

  if (targetPhase === 2) {
    const shieldHp = Math.round(spec.baseShieldHp * scaling.shieldMult);
    boss.bossShieldHp = shieldHp;
    boss.bossShieldMaxHp = shieldHp;
    const windShift = rng.nextInt(0, 1) === 0 ? -36 : 36;
    state.windTenths = windShift;
    state.wind = windShift / 10;

    const shieldKind =
      boss.bossId === 'frost_empress'
        ? 'cryo_shield'
        : boss.bossId === 'sky_dragon'
          ? 'dragon_shield'
          : 'magma_shield';
    const shieldName =
      boss.bossId === 'frost_empress'
        ? 'Khiên Pha Lê Băng'
        : boss.bossId === 'sky_dragon'
          ? 'Giáp Vảy Rồng'
          : 'Giáp Nham Thạch';

    bossEvents.push({
      kind: 'phase_transition',
      phase: 2,
      mechanicSummaryVi: `PHA 2! ${boss.displayName} kích hoạt ${shieldName} (${shieldHp} HP) & xoay gió!`,
      label: `PHA 2! ${boss.displayName} kích hoạt ${shieldName} (${shieldHp} HP) & xoay gió dữ dội!`,
      x: boss.x,
      y: boss.y - 75,
      radius: 115,
      intensity: 'heavy',
      sfxCue: 'boss_phase_roar',
    });
    bossEvents.push({
      kind: shieldKind,
      phase: 2,
      sourceLabelVi: shieldName,
      mechanicSummaryVi: `${shieldName} (${shieldHp} HP) hấp thụ sát thương cho Boss!`,
      label: `${shieldName} ${shieldHp} HP kích hoạt!`,
      x: boss.x,
      y: boss.y - 68,
      radius: 95,
      intensity: 'heavy',
      sfxCue: 'boss_phase_roar',
    });
    state.bossBannerAlert = `PHA 2: ${boss.displayName} bật ${shieldName} ${shieldHp} HP! Phá khiên để gây +25% ST!`;
    pushBattleLog(
      state,
      'boss',
      `PHA 2! ${boss.displayName} bật ${shieldName} ${shieldHp} HP!`,
      boss.id,
    );
    return true;
  }

  // Phase 3 Enrage!
  boss.bossEnraged = true;
  boss.delay = Math.max(720, Math.round(boss.delay * 0.85));
  bossEvents.push({
    kind: 'phase_transition',
    phase: 3,
    label: `PHA 3 CUỒNG NỘ! ${boss.displayName} giải phóng Toàn Lực (+20% Sát Thương, -15% Delay)!`,
    x: boss.x,
    y: boss.y - 80,
    radius: 145,
    intensity: 'ultimate',
    sfxCue: 'boss_phase_roar',
  });
  state.bossBannerAlert = `PHA 3 CUỒNG NỘ! ${boss.displayName} bước vào Chiêu Kép Hủy Diệt!`;
  pushBattleLog(
    state,
    'boss',
    `PHA 3 CUỒNG NỘ! ${boss.displayName} gầm thét tăng sức mạnh tối đa!`,
    boss.id,
  );
  return true;
}
