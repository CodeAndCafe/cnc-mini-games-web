import { planBotTurn } from '@/lib/minigame/gunny/aiBot';
import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import {
  bomblingIsStranded,
  executeBossTurn,
  executeMinionTurn,
  MINION_TURN_DELAY,
  spawnNextBossRushWave,
  triggerTimedRaidWipe,
} from '@/lib/minigame/gunny/bosses';
import {
  computePveScoreMultiplier,
  GUNNY_MUTATORS,
  pickDeterministicMutators,
} from '@/lib/minigame/gunny/bossModes';
import { addHazardZone } from '@/lib/minigame/gunny/bossShared';
import {
  consumeTurnEndDebuffs,
  playerResponseWindow,
} from '@/lib/minigame/gunny/bossTiming';
import {
  addDander,
  applyHitToTarget,
  checkMatchWinner,
  computeBallDamage,
  computeBaseDelay,
  computeMaxEnergy,
  pushBattleLog,
  settleActorsAfterBlast,
} from '@/lib/minigame/gunny/combat';
import {
  applyUseItem,
  createDefaultTurnBuffs,
  toggleActorPow,
} from '@/lib/minigame/gunny/items';
import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import {
  type CreateGunnyMatchOptions,
  createGunnyMatch,
} from '@/lib/minigame/gunny/matchSetup';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import {
  createGunnyRng,
  simulateProjectile,
  stepWindRandomWalk,
} from '@/lib/minigame/gunny/physics';
import { buildMapTerrain, GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyAction,
  GunnyBossEvent,
  GunnyFinishStandingRow,
  GunnyGameState,
  GunnyMatchFinishSummary,
  GunnyProjectileReplay,
  GunnyShotHit,
  GunnyShotReplay,
  GunnyStatusTickEvent,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';
import { deepClone } from '@/lib/minigame/shared/clone';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { verifyGunnyResult } from '@/lib/minigame/verifier/verifyGunny';

export type { CreateGunnyMatchOptions };
export { createGunnyMatch };

function cloneState(state: GunnyGameState): GunnyGameState {
  return deepClone(state);
}

function handlePostResolutionPveModes(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  extraBossEvents: GunnyBossEvent[],
): boolean {
  if (state.mode !== 'boss_raid') return false;

  // Boss Rush: spawn next wave boss if active/latest wave boss died before final wave
  const bosses = state.actors.filter((a) => a.playerType === 'boss');
  const boss = bosses.find((b) => b.alive) ?? bosses[bosses.length - 1];
  if (boss && !boss.alive && state.pveMode === 'boss_rush') {
    const waveEv = spawnNextBossRushWave(state, terrain);
    if (waveEv) {
      extraBossEvents.push(waveEv);
      return false;
    }
  }

  return checkMatchWinner(state);
}

function maybeRotateChaosMutators(
  state: GunnyGameState,
  prevRound: number,
  extraBossEvents: GunnyBossEvent[],
): void {
  if (state.mode !== 'boss_raid' || state.pveMode !== 'chaos_mutator') return;
  const prevBlock = Math.floor((Math.max(1, prevRound) - 1) / 3);
  const nextBlock = Math.floor((Math.max(1, state.roundNumber) - 1) / 3);
  if (nextBlock <= prevBlock) return;

  const nextMutators = pickDeterministicMutators(state.terrainSeed, nextBlock);
  state.activeMutators = nextMutators;
  const labels = nextMutators.map((id) => GUNNY_MUTATORS[id].shortLabel).join(' + ');
  const ev: GunnyBossEvent = {
    kind: 'mutator_trigger',
    label: `BIẾN SỐ MỚI (Vòng ${state.roundNumber}): ${labels}!`,
    x: 800,
    y: 300,
    intensity: 'heavy',
    sfxCue: 'boss_warning',
  };
  extraBossEvents.push(ev);
  state.bossBannerAlert = ev.label;
  pushBattleLog(state, 'boss', ev.label);

  if (nextMutators.includes('meteor_shower')) {
    const players = state.actors.filter((a) => a.team === 1 && a.alive);
    const bosses = state.actors.filter((a) => a.playerType === 'boss');
    const boss = bosses.find((b) => b.alive) ?? bosses[bosses.length - 1];
    if (players.length > 0 && boss) {
      const target = players[nextBlock % players.length];
      addHazardZone(state, {
        id: `mut_meteor_${state.turnNumber}`,
        kind: 'meteor',
        x: Math.round(target.x),
        y: target.y,
        radius: 74,
        // The boss is about to act: let this turn pass and land on its next one.
        turnsLeft: state.activeActorId === boss.id ? 2 : 1,
        damage: 420,
        ownerId: boss.id,
        label: 'Mưa Thiên Thạch Hỗn Loạn',
      });
      if (state.activeActorId !== boss.id) {
        boss.delay = Math.max(boss.delay, playerResponseWindow(state) + 1);
      }
    }
  }
}

function advanceTurnQueue(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  rng: DeterministicRng,
  stepWind: boolean,
  extraBossEvents: GunnyBossEvent[],
  statusTicks: GunnyStatusTickEvent[] = [],
): void {
  const ended = state.actors.find((a) => a.id === state.activeActorId);
  if (ended) consumeTurnEndDebuffs(ended);
  if (checkMatchWinner(state)) return;

  const mapSpec = GUNNY_MAPS[state.mapId];
  const galeForce = Boolean(state.activeMutators?.includes('gale_force'));
  if (stepWind) {
    const minW = galeForce ? -40 : mapSpec.windMinTenths;
    const maxW = galeForce ? 40 : mapSpec.windMaxTenths;
    const nextW = stepWindRandomWalk(
      state.windTenths,
      state.nextWindTenths,
      rng,
      minW,
      maxW,
    );
    state.windTenths = galeForce
      ? Math.max(-40, Math.min(40, Math.round(nextW.windTenths * 1.25)))
      : nextW.windTenths;
    state.nextWindTenths = nextW.nextWindTenths;
    state.wind = state.windTenths / 10;
  }

  for (let safety = 0; safety < 64; safety += 1) {
    const living = state.actors.filter((a) => a.alive);
    if (living.length === 0 || checkMatchWinner(state)) return;

    living.sort((a, b) => a.delay - b.delay);
    const nextActor = living[0];
    const minDelay = nextActor.delay;
    for (const actor of living) {
      actor.delay = Math.max(0, actor.delay - minDelay);
    }

    // A Bombling with nowhere to go sits out instead of taking an empty turn.
    if (bomblingIsStranded(state, terrain, nextActor)) {
      nextActor.delay += MINION_TURN_DELAY;
      continue;
    }

    const prevRound = state.roundNumber;
    state.activeActorId = nextActor.id;
    state.turnNumber += 1;
    state.roundNumber = Math.max(
      1,
      Math.ceil(state.turnNumber / Math.max(1, living.length)),
    );
    state.turnStartedAt = Date.now();
    maybeRotateChaosMutators(state, prevRound, extraBossEvents);

    nextActor.turnBuffs = createDefaultTurnBuffs();
    nextActor.powActive = false;
    if (nextActor.flyCooldown > 0) nextActor.flyCooldown -= 1;
    if (nextActor.statuses.hideTurns > 0) nextActor.statuses.hideTurns -= 1;
    if (nextActor.statuses.noHoleTurns > 0) nextActor.statuses.noHoleTurns -= 1;
    if (nextActor.statuses.armorBuffTurns > 0) {
      nextActor.statuses.armorBuffTurns -= 1;
    }

    if (nextActor.statuses.burnTurns > 0) {
      nextActor.statuses.burnTurns -= 1;
      const burnDmg = Math.max(1, nextActor.statuses.burnDamage || 85);
      if (nextActor.hp > 2) {
        const applied = Math.min(burnDmg, nextActor.hp - 2);
        nextActor.hp -= applied;
        nextActor.lastDamageReason = `Thiêu Đốt (-${applied} HP)`;
        const labelVi = `-${applied} · Thiêu Đốt`;
        statusTicks.push({
          actorId: nextActor.id,
          actorName: nextActor.displayName,
          kind: 'burn',
          damage: applied,
          newHp: nextActor.hp,
          labelVi,
        });
        pushBattleLog(
          state,
          'info',
          `${nextActor.displayName} chịu Thiêu Đốt (-${applied} HP)!`,
          nextActor.id,
        );
      }
    }

    const fatigued = nextActor.statuses.fatigueTurns > 0;
    if (nextActor.statuses.fatigueTurns > 0) {
      nextActor.statuses.fatigueTurns -= 1;
    }
    nextActor.maxEnergy = computeMaxEnergy(nextActor.agility, fatigued);
    nextActor.energy = nextActor.maxEnergy;

    if (nextActor.statuses.frozenTurns > 0) {
      nextActor.statuses.frozenTurns -= 1;
      consumeTurnEndDebuffs(nextActor);
      nextActor.delay += computeBaseDelay(nextActor.agility, nextActor.attack);
      statusTicks.push({
        actorId: nextActor.id,
        actorName: nextActor.displayName,
        kind: 'frozen_skip',
        damage: 0,
        newHp: nextActor.hp,
        labelVi: 'Đóng Băng - Mất Lượt!',
      });
      pushBattleLog(
        state,
        'info',
        `${nextActor.displayName} bị Đóng Băng và mất lượt!`,
        nextActor.id,
      );
      continue;
    }

    return;
  }
}

function recordTimedRaidTurn(
  state: GunnyGameState,
  actorTeam: number,
  extraBossEvents: GunnyBossEvent[],
): boolean {
  if (
    state.mode !== 'boss_raid' ||
    state.pveMode !== 'timed_raid' ||
    actorTeam !== 1 ||
    !state.raidTurnLimit
  ) {
    return false;
  }
  state.raidTurnsUsed = (state.raidTurnsUsed ?? 0) + 1;
  if (state.raidTurnsUsed >= state.raidTurnLimit) {
    const boss = state.actors.find((a) => a.playerType === 'boss' && a.alive);
    if (boss) {
      extraBossEvents.push(triggerTimedRaidWipe(state, boss));
      return checkMatchWinner(state);
    }
  }
  return false;
}

export function applyGunnyAction(
  prevState: GunnyGameState,
  action: GunnyAction,
  expectedActorId?: string,
  cachedTerrain?: GunnyTerrain,
): { state: GunnyGameState; ok: boolean; error?: string } {
  if (prevState.phase === 'finished') {
    return { state: prevState, ok: false, error: 'Trận đấu đã kết thúc' };
  }

  const state = cloneState(prevState);
  const actor = state.actors.find((a) => a.id === state.activeActorId);
  if (!actor || !actor.alive) {
    return { state: prevState, ok: false, error: 'Không tìm thấy xạ thủ đến lượt' };
  }
  if (expectedActorId && expectedActorId !== actor.id) {
    return { state: prevState, ok: false, error: 'Chưa tới lượt của bạn' };
  }

  const rng = createGunnyRng(state.rngState);
  const terrain = cachedTerrain
    ? cachedTerrain.clone()
    : buildMapTerrain(state.mapId, state.craters);
  const extraBossEvents: GunnyBossEvent[] = [];
  const statusTicks: GunnyStatusTickEvent[] = [];

  if (action.type === 'move') {
    const dir: -1 | 1 = action.direction < 0 ? -1 : 1;
    const reqSteps = Math.max(1, Math.min(40, Math.floor(action.steps)));
    actor.facing = dir;
    let movedSteps = 0;

    for (let s = 0; s < reqSteps; s += 1) {
      if (actor.energy < 2) break;
      const step = terrain.stepWalk(actor.x, actor.y, dir);
      if (!step.moved) break;
      actor.x = step.x;
      actor.y = step.y;
      actor.energy = Math.max(0, actor.energy - 2);
      movedSteps += 1;

      if (step.fellIntoAbyss) {
        actor.hp = 0;
        actor.alive = false;
        actor.koReason = 'abyss';
        actor.lastDamageReason = 'Trượt chân rơi xuống vực thẳm!';
        pushBattleLog(
          state,
          'abyss',
          `${actor.displayName} trượt chân rơi xuống vực thẳm!`,
          actor.id,
        );
        if (!checkMatchWinner(state)) {
          advanceTurnQueue(state, terrain, rng, true, extraBossEvents, statusTicks);
        }
        state.statusTicks = statusTicks;
        state.rngState = rng.state;
        return { state, ok: true };
      }
    }

    state.rngState = rng.state;
    return { state, ok: movedSteps > 0 || actor.facing === dir };
  }

  if (action.type === 'use_item') {
    const res = applyUseItem(state, actor, action.itemId);
    state.rngState = rng.state;
    return { state: res.ok ? state : prevState, ok: res.ok, error: res.reason };
  }

  if (action.type === 'toggle_pow') {
    const res = toggleActorPow(state, actor);
    state.rngState = rng.state;
    return { state: res.ok ? state : prevState, ok: res.ok, error: res.reason };
  }

  if (action.type === 'skip') {
    // A skipped turn costs a full turn, otherwise the skipper would simply act again.
    actor.delay +=
      computeBaseDelay(actor.agility, actor.attack) +
      actor.turnBuffs.usedItemDelay;
    addDander(actor, 20, state);
    pushBattleLog(
      state,
      'info',
      `${actor.displayName} bỏ lượt (+20 Nộ).`,
      actor.id,
    );
    if (!recordTimedRaidTurn(state, actor.team, extraBossEvents)) {
      advanceTurnQueue(state, terrain, rng, true, extraBossEvents, statusTicks);
    }
    state.statusTicks = statusTicks;
    state.rngState = rng.state;
    return { state, ok: true };
  }

  // FIRE ACTION
  const weapon = GUNNY_WEAPONS[actor.weaponId];
  const facing: -1 | 1 =
    action.facing !== undefined ? (action.facing < 0 ? -1 : 1) : actor.facing;
  const clampedAngle = Math.max(
    weapon.minAngle,
    Math.min(weapon.maxAngle, Math.round(action.angle)),
  );
  const clampedPower = Math.max(1, Math.min(100, Math.round(action.power)));
  actor.facing = facing;
  actor.angle = clampedAngle;
  actor.lastPower = clampedPower;

  const buffs = actor.turnBuffs;
  const isFly = buffs.ballMode === 'fly';
  const isFrost = buffs.ballMode === 'frost';
  const isPow =
    actor.powActive &&
    !isFly &&
    !isFrost &&
    actor.dander >= GUNNY_WORLD.MAX_DANDER;
  if (isPow) actor.dander = 0;

  const nextSeq = (state.lastShotReplay?.seq ?? 0) + 1;
  const projectiles: GunnyProjectileReplay[] = [];

  const shootCount = isFly || isFrost ? 1 : buffs.shootCount;
  const ballsPerShot =
    isFly || isFrost ? 1 : isPow ? weapon.powBalls : buffs.ballCount;
  const effectiveShootMinus = isPow
    ? buffs.shootMinus * weapon.powMultiplier
    : buffs.shootMinus;
  const fragileMult = state.activeMutators?.includes('fragile_earth') ? 1.35 : 1.0;
  const baseCraterR = isFly
    ? 0
    : isFrost
      ? 0
      : isPow
        ? weapon.powCraterRadius
        : weapon.craterRadius;
  const effectiveCraterR = Math.round(baseCraterR * fragileMult);
  const effectiveBlastR = isPow
    ? Math.round(weapon.blastRadius * 1.15)
    : weapon.blastRadius;
  const effectiveCritBonus = isPow ? weapon.powCritBonus : 0;
  const glassCannon = Boolean(state.activeMutators?.includes('glass_cannon'));

  let projIdx = 0;
  const windBefore = state.wind;

  for (let salvo = 0; salvo < shootCount; salvo += 1) {
    for (let b = 0; b < ballsPerShot; b += 1) {
      let speedMult = 1.0;
      let angleOff = 0;
      if (ballsPerShot === 3) {
        if (b === 1) {
          speedMult = 0.9;
          angleOff = -5;
        } else if (b === 2) {
          speedMult = 1.1;
          angleOff = 5;
        }
      } else if (ballsPerShot === 2 && b === 1) {
        speedMult = 1.04;
        angleOff = 3;
      }

      const ballParams = isFly
        ? { weight: 0.85, wind: 0.85, drag: 0.9, mass: 0.9 }
        : isFrost
          ? { weight: 1.0, wind: 1.0, drag: 1.0, mass: 1.0 }
          : {
              weight: weapon.weight,
              wind: weapon.wind,
              drag: weapon.drag,
              mass: weapon.mass,
            };

      const sim = simulateProjectile({
        startX: actor.x + facing * 18,
        startY: actor.y - 24,
        angleDeg: clampedAngle,
        facing,
        power: clampedPower,
        speedMultiplier: speedMult,
        angleOffsetDeg: angleOff,
        mapId: state.mapId,
        wind: state.wind,
        ball: ballParams,
        controlBall: buffs.controlBall && !isFly,
        shooterId: actor.id,
        shooterTeam: actor.team,
        ignoreEntities: isFly,
        terrain,
        actors: state.actors,
        crystalWalls: state.crystalWalls,
      });

      const hits: GunnyShotHit[] = [];
      let dug = false;

      if (isFly) {
        if (
          sim.hitType !== 'out_of_bounds' &&
          sim.impactX >= 36 &&
          sim.impactX <= GUNNY_WORLD.WORLD_WIDTH - 36 &&
          sim.impactY < GUNNY_WORLD.ABYSS_Y - 12
        ) {
          const landedY =
            terrain.findSurfaceNear(sim.impactX, sim.impactY - 6) ??
            Math.max(40, sim.impactY - 6);
          actor.x = Math.round(sim.impactX);
          actor.y = Math.round(landedY);
          pushBattleLog(
            state,
            'item',
            `${actor.displayName} đáp Máy Bay Giấy xuống (${actor.x}, ${actor.y})!`,
            actor.id,
          );
        }
      } else if (sim.hitType === 'wall' && sim.hitWallId) {
        const wall = state.crystalWalls.find((w) => w.id === sim.hitWallId);
        if (wall) {
          const wallDmg = Math.max(
            90,
            Math.floor(actor.baseDamage * buffs.damagePlus * effectiveShootMinus),
          );
          wall.hp = Math.max(0, wall.hp - wallDmg);
          pushBattleLog(
            state,
            'shot',
            `${actor.displayName} bắn vỡ ${wallDmg} HP Tường Pha Lê!`,
            actor.id,
          );
          state.crystalWalls = state.crystalWalls.filter((w) => w.hp > 0);
        }
      } else if (sim.hitType !== 'out_of_bounds') {
        let suppressDig = isFrost || effectiveCraterR <= 0;
        const perBallDivisor =
          isPow && weapon.powBalls > 1 ? 1 / (weapon.powBalls * 0.72) : 1;

        for (const target of state.actors) {
          if (!target.alive) continue;
          const isWeakPoint =
            sim.hitWeakPoint === true && sim.hitEntityId === target.id;
          const dmgRes = computeBallDamage(
            actor,
            target,
            sim.impactX,
            sim.impactY,
            {
              blastRadius: effectiveBlastR,
              damagePlus: buffs.damagePlus,
              shootMinus: effectiveShootMinus * perBallDivisor,
              ignoreArmor: buffs.ignoreArmor,
              bonusCritPct: effectiveCritBonus,
              isFrostBall: isFrost,
              isWeakPointHit: isWeakPoint,
              applyBurn: isPow && weapon.powEffect === 'burn',
              applyFrostTurns: isFrost
                ? 2
                : isPow && weapon.powEffect === 'frost'
                  ? 1
                  : 0,
              glassCannonActive: glassCannon,
            },
            rng,
          );

          if (dmgRes.inRange) {
            if (target.statuses.noHoleTurns > 0) suppressDig = true;
            const hit = applyHitToTarget(state, actor, target, dmgRes, {
              applyFrostTurns: isFrost ? 2 : 1,
              isWeakPointHit: isWeakPoint,
            });
            hits.push(hit);
          }
        }

        if (!suppressDig) {
          const cleared = terrain.digCrater(
            sim.impactX,
            sim.impactY,
            effectiveCraterR,
          );
          if (cleared > 0) {
            dug = true;
            state.craters.push({
              x: Math.round(sim.impactX),
              y: Math.round(sim.impactY),
              radius: effectiveCraterR,
            });
          }
          settleActorsAfterBlast(state, terrain, actor, hits);
        }
      }

      const ballStyle: GunnyProjectileReplay['ballStyle'] = isFly
        ? 'fly'
        : isFrost
          ? 'frost'
          : isPow
            ? 'pow'
            : 'normal';

      projectiles.push({
        index: projIdx,
        delayMs: salvo * 460 + b * 90,
        ballStyle,
        guidedLock: sim.guidedLock,
        points: sim.points,
        impact: {
          x: Math.round(sim.impactX),
          y: Math.round(sim.impactY),
          hitType: sim.hitType,
          craterRadius: dug ? effectiveCraterR : 0,
          dug,
          hits,
        },
      });
      projIdx += 1;
    }
  }

  const totalShotDmg = projectiles.reduce(
    (sum, p) =>
      sum + p.impact.hits.reduce((hs, h) => hs + (h.damage > 0 ? h.damage : 0), 0),
    0,
  );
  const anyCrit = projectiles.some((p) => p.impact.hits.some((h) => h.isCrit));

  if (!isFly && totalShotDmg > 0) {
    pushBattleLog(
      state,
      anyCrit ? 'crit' : 'shot',
      `${isPow ? 'POW! ' : ''}${actor.displayName} bắn (${clampedAngle} độ, lực ${clampedPower}) gây ${totalShotDmg} sát thương${anyCrit ? ' (BẠO KÍCH!)' : ''}.`,
      actor.id,
    );
  }

  if (!isPow && actor.alive) {
    addDander(actor, 25, state);
  }
  const timePenalty =
    Math.min(Math.max(0, Math.round(action.turnSecondsUsed ?? 5)), 20) * 15;
  actor.delay +=
    computeBaseDelay(actor.agility, actor.attack) +
    weapon.delay +
    buffs.usedItemDelay +
    timePenalty;

  const finishedAfterShot = handlePostResolutionPveModes(
    state,
    terrain,
    extraBossEvents,
  );
  const finishedAfterTimer =
    !finishedAfterShot &&
    recordTimedRaidTurn(state, actor.team, extraBossEvents);

  if (!finishedAfterShot && !finishedAfterTimer && !checkMatchWinner(state)) {
    advanceTurnQueue(state, terrain, rng, true, extraBossEvents, statusTicks);
  }

  const replay: GunnyShotReplay = {
    seq: nextSeq,
    shooterId: actor.id,
    shooterName: actor.displayName,
    weaponId: actor.weaponId,
    usedItems: [...buffs.usedItems],
    isPow,
    isFly,
    isFrost,
    angle: clampedAngle,
    power: clampedPower,
    facing,
    windBefore,
    projectiles,
    ...(extraBossEvents.length > 0 ? { bossEvents: extraBossEvents } : {}),
    ...(statusTicks.length > 0 ? { statusTicks } : {}),
  };
  state.statusTicks = statusTicks;
  state.lastShotReplay = replay;
  state.rngState = rng.state;
  return { state, ok: true };
}

export function stepGunnyBotOrBoss(prevState: GunnyGameState): {
  state: GunnyGameState;
  acted: boolean;
} {
  if (prevState.phase === 'finished') {
    return { state: prevState, acted: false };
  }
  const active = prevState.actors.find((a) => a.id === prevState.activeActorId);
  if (!active || !active.alive || !active.isBot) {
    return { state: prevState, acted: false };
  }

  if (active.playerType === 'boss' || active.playerType === 'minion') {
    const state = cloneState(prevState);
    const rng = createGunnyRng(state.rngState);
    const terrain = buildMapTerrain(state.mapId, state.craters);
    const actor = state.actors.find((a) => a.id === state.activeActorId);
    if (!actor) return { state: prevState, acted: false };
    const nextSeq = (state.lastShotReplay?.seq ?? 0) + 1;

    const replay =
      actor.playerType === 'boss'
        ? executeBossTurn(state, terrain, actor, rng, nextSeq)
        : executeMinionTurn(state, terrain, actor, rng, nextSeq);

    const extraBossEvents: GunnyBossEvent[] = [];
    const statusTicks: GunnyStatusTickEvent[] = [];
    if (!checkMatchWinner(state)) {
      advanceTurnQueue(
        state,
        terrain,
        rng,
        actor.playerType === 'boss',
        extraBossEvents,
        statusTicks,
      );
    }
    if (extraBossEvents.length > 0) {
      replay.bossEvents = [...(replay.bossEvents ?? []), ...extraBossEvents];
    }
    if (statusTicks.length > 0) {
      replay.statusTicks = statusTicks;
    }
    state.statusTicks = statusTicks;
    state.lastShotReplay = replay;
    state.rngState = rng.state;
    return { state, acted: true };
  }

  const terrain = buildMapTerrain(prevState.mapId, prevState.craters);
  const rng = createGunnyRng(prevState.rngState);
  const plan = planBotTurn(prevState, terrain, active, rng);

  let current = prevState;
  for (const act of plan.actions) {
    if (current.phase === 'finished') break;
    if (current.activeActorId !== active.id) break;
    const res = applyGunnyAction(current, act, active.id);
    if (res.ok) current = res.state;
  }
  return { state: current, acted: current !== prevState };
}

export function computeGunnyMatchSummary(
  state: GunnyGameState,
  myActorId: string,
  isOffline: boolean,
  serverVerified?: GameResultEnvelope | null,
): GunnyMatchFinishSummary {
  const me =
    state.actors.find((a) => a.id === myActorId) ??
    state.actors.find((a) => a.team === 1 && !a.isBot) ??
    state.actors[0];
  const isDraw = state.winnerTeam === null;
  const won = !isDraw && Boolean(me && state.winnerTeam === me.team);
  const outcome = isDraw ? 'draw' : won ? 'win' : 'loss';
  const mvpCandidates = isDraw
    ? state.actors.filter((a) => a.playerType !== 'minion')
    : state.actors.filter(
        (a) => a.team === state.winnerTeam && a.playerType !== 'minion',
      );
  const mvp = [...mvpCandidates].sort(
    (a, b) => b.damageDealt - a.damageDealt,
  )[0];
  const bossCleared =
    state.mode === 'boss_raid' && !isDraw && state.winnerTeam === 1;
  const bossReward =
    bossCleared && state.bossId ? GUNNY_BOSSES[state.bossId].rewardScore : 0;
  const modeMult =
    state.mode === 'boss_raid'
      ? computePveScoreMultiplier(state.pveMode, state.bossRushCount)
      : 1.0;

  const damage = me?.damageDealt ?? 0;
  const kills = me?.kills ?? 0;
  const pitKos = me?.pitKos ?? 0;
  const bestHit = me?.bestHit ?? 0;

  const verifiedResult = verifyGunnyResult(state, {
    myActorId: me?.id ?? myActorId,
    isOffline,
    serverVerified,
  });

  const serverStanding =
    me && verifiedResult.standings.length > 0
      ? verifiedResult.standings.find((s) => s.playerId === me.id)
      : undefined;

  const rawFallbackScore =
    Math.round(damage * 0.4) +
    kills * 250 +
    pitKos * 350 +
    (won ? 400 : isDraw ? 200 : 100) +
    bossReward;
  const fallbackScore = Math.round(rawFallbackScore * modeMult);
  const score =
    serverVerified && typeof serverStanding?.score === 'number'
      ? serverStanding.score
      : fallbackScore;
  const eloDelta =
    serverVerified && typeof serverStanding?.eloDelta === 'number'
      ? serverStanding.eloDelta
      : 0;

  const participantActors = state.actors.filter(
    (a) => a.playerType !== 'minion' && a.playerType !== 'boss',
  );
  const standings: GunnyFinishStandingRow[] = [...participantActors]
    .sort((a, b) => {
      const aw = !isDraw && a.team === state.winnerTeam ? 1 : 0;
      const bw = !isDraw && b.team === state.winnerTeam ? 1 : 0;
      if (bw !== aw) return bw - aw;
      if (b.damageDealt !== a.damageDealt) return b.damageDealt - a.damageDealt;
      return b.kills - a.kills;
    })
    .map((a, idx) => {
      const vs = verifiedResult.standings.find((s) => s.playerId === a.id);
      return {
        actorId: a.id,
        displayName: a.displayName,
        team: a.team,
        damageDealt: a.damageDealt,
        kills: a.kills,
        pitKos: a.pitKos,
        alive: a.alive,
        isBot: a.isBot,
        rank: vs?.rank ?? idx + 1,
        score: vs?.score ?? Math.round(a.damageDealt * 0.4 + a.kills * 250),
      };
    });

  const defeatReasonVi =
    !won && !isDraw
      ? me?.lastDamageReason ||
        (me?.koReason === 'abyss'
          ? 'Rơi xuống vực thẳm (Đào Hố KO)'
          : me?.koReason === 'wipe'
            ? 'Trúng chiêu hủy diệt toàn màn hình của Boss'
            : state.finishedReason || undefined)
      : undefined;

  return {
    mode: state.mode,
    pvpFormat: state.pvpFormat,
    pveMode: state.pveMode,
    bossRushCount: state.bossRushCount,
    mapId: state.mapId,
    bossId: state.bossId,
    won,
    isDraw,
    outcome,
    winnerTeam: state.winnerTeam,
    mvpName: mvp?.displayName ?? me?.displayName ?? 'Xạ Thủ Gà',
    myDamageDealt: damage,
    myKills: kills,
    myPitKos: pitKos,
    myBestHit: bestHit,
    bossCleared,
    score,
    eloDelta,
    totalTurns: state.turnNumber,
    isOffline,
    ...(defeatReasonVi ? { defeatReasonVi } : {}),
    standings,
    verifiedResult,
  };
}
