import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import { getActorHitbox, getDistanceToHitbox } from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyActorState,
  GunnyBattleLogEntry,
  GunnyGameState,
  GunnyShotHit,
  GunnyTeam,
} from '@/lib/minigame/gunny/types';
import { GUNNY_TEAM_LABELS, GUNNY_WORLD } from '@/lib/minigame/gunny/types';

export function computeBaseDelay(agility: number, attack: number): number {
  return (
    1600 -
    Math.floor((1200 * agility) / (agility + 1200)) +
    Math.floor(attack / 10)
  );
}

export function computeMaxEnergy(agility: number, fatigued: boolean): number {
  const base = 240 + Math.floor(agility / 30);
  return Math.max(80, fatigued ? base - 50 : base);
}

export function addDander(
  actor: GunnyActorState,
  delta: number,
  state?: GunnyGameState,
): void {
  if (!actor.alive || actor.playerType === 'minion') return;
  const overcharge =
    state?.activeMutators?.includes('overcharge_dander') &&
    actor.playerType !== 'boss';
  const scaled = overcharge ? delta * 2 : delta;
  actor.dander = Math.max(
    0,
    Math.min(GUNNY_WORLD.MAX_DANDER, Math.floor(actor.dander + scaled)),
  );
}

export function pushBattleLog(
  state: GunnyGameState,
  kind: GunnyBattleLogEntry['kind'],
  text: string,
  actorId?: string,
): void {
  const seq =
    state.battleLog.length > 0
      ? state.battleLog[state.battleLog.length - 1].seq + 1
      : 1;
  state.battleLog.push({
    seq,
    turn: state.turnNumber,
    actorId,
    kind,
    text,
  });
  if (state.battleLog.length > 60) {
    state.battleLog = state.battleLog.slice(-60);
  }
}

export interface DamageComputeOptions {
  blastRadius: number;
  damagePlus: number;
  shootMinus: number;
  ignoreArmor: boolean;
  bonusCritPct?: number;
  isFrostBall?: boolean;
  isWeakPointHit?: boolean;
  applyBurn?: boolean;
  applyFrostTurns?: number;
  glassCannonActive?: boolean;
}

export function computeBallDamage(
  attacker: GunnyActorState,
  target: GunnyActorState,
  impactX: number,
  impactY: number,
  options: DamageComputeOptions,
  rng: DeterministicRng,
): {
  inRange: boolean;
  damage: number;
  baseDamage: number;
  isCrit: boolean;
  thawed: boolean;
  froze: boolean;
  burned: boolean;
} {
  const box = getActorHitbox(target);
  const dist = options.isWeakPointHit
    ? 0
    : getDistanceToHitbox(impactX, impactY, box);

  if (dist >= options.blastRadius) {
    return {
      inRange: false,
      damage: 0,
      baseDamage: 0,
      isCrit: false,
      thawed: false,
      froze: false,
      burned: false,
    };
  }

  if (options.isFrostBall) {
    return {
      inRange: true,
      damage: 0,
      baseDamage: 0,
      isCrit: false,
      thawed: false,
      froze: true,
      burned: false,
    };
  }

  if (target.statuses.frozenTurns > 0) {
    return {
      inRange: true,
      damage: 0,
      baseDamage: 0,
      isCrit: false,
      thawed: true,
      froze: false,
      burned: false,
    };
  }

  const armorBoost = target.statuses.armorBuffTurns > 0 ? 1.35 : 1.0;
  const targetGuard = Math.floor(target.baseGuard * armorBoost);
  const targetDef = Math.floor(target.defence * armorBoost);

  const effGuard = options.ignoreArmor
    ? 0
    : Math.max(0, targetGuard - 3 * attacker.grade);
  const dr1 = effGuard <= 0 ? 0 : (0.95 * effGuard) / (500 + effGuard);

  const effDef = options.ignoreArmor
    ? 0
    : Math.max(0, targetDef - attacker.lucky);
  const dr2 = effDef <= 0 ? 0 : (0.95 * effDef) / (600 + effDef);

  const mitigation = 1 - (dr1 + dr2 - dr1 * dr2);
  const falloff = 1 - dist / (options.blastRadius * 4);
  const weakPointMult = options.isWeakPointHit ? 1.6 : 1.0;
  const vulnerableMult = (target.bossVulnerableTurns ?? 0) > 0 ? 1.25 : 1.0;
  const mutatorMult = options.glassCannonActive ? 1.35 : 1.0;

  const rawBase =
    attacker.baseDamage *
    (1 + attacker.attack * 0.001) *
    mitigation *
    options.damagePlus *
    options.shootMinus *
    falloff *
    weakPointMult *
    vulnerableMult *
    mutatorMult;

  const baseDamage = Math.max(1, Math.floor(rawBase));
  const critChancePct =
    (attacker.lucky * 75) / (800 + attacker.lucky) +
    (options.bonusCritPct ?? 0);
  const isCrit =
    options.isWeakPointHit === true || rng.nextFloat() * 100 < critChancePct;
  const critBonus = isCrit
    ? Math.floor((0.5 + attacker.lucky * 0.0003) * baseDamage)
    : 0;
  let totalDmg = Math.max(1, baseDamage + critBonus);

  if (target.team === attacker.team && totalDmg >= target.hp) {
    totalDmg = Math.max(0, target.hp - 1);
  }

  return {
    inRange: true,
    damage: totalDmg,
    baseDamage,
    isCrit: isCrit && totalDmg > 0,
    thawed: false,
    froze: (options.applyFrostTurns ?? 0) > 0,
    burned: Boolean(options.applyBurn),
  };
}

function addBossRageProgress(
  state: GunnyGameState,
  attacker: GunnyActorState,
  target: GunnyActorState,
  staggerDelta: number,
  reasonLabel?: string,
): { staggerAdded: number; interrupted: boolean } {
  if (target.bossRageState !== 'charging' || target.hp <= 0) {
    return { staggerAdded: 0, interrupted: false };
  }
  const threshold = target.bossRageThreshold ?? 650;
  target.bossRageDamageTaken = (target.bossRageDamageTaken ?? 0) + staggerDelta;
  if (target.bossRageDamageTaken >= threshold) {
    target.bossRageState = 'stunned';
    target.bossWeakPointRect = null;
    state.bossBannerAlert = `NGẮT CHIÊU THÀNH CÔNG! ${target.displayName} bị choáng nặng!`;
    pushBattleLog(
      state,
      'boss',
      `${attacker.displayName} đã phá vỡ tụ lực của ${target.displayName}${reasonLabel ? ` (${reasonLabel})` : ''}!`,
      attacker.id,
    );
    return { staggerAdded: staggerDelta, interrupted: true };
  }
  const left = Math.max(0, threshold - target.bossRageDamageTaken);
  state.bossBannerAlert = `ĐANG PHÁ TỤ LỰC ${target.displayName}: còn ${left} sát thương để ngắt!`;
  return { staggerAdded: staggerDelta, interrupted: false };
}

export function applyHitToTarget(
  state: GunnyGameState,
  attacker: GunnyActorState,
  target: GunnyActorState,
  result: ReturnType<typeof computeBallDamage>,
  options: {
    applyFrostTurns?: number;
    isWeakPointHit?: boolean;
  },
): GunnyShotHit {
  let killed = false;
  let shieldBroken = false;
  let shieldAbsorbed = 0;
  let staggerAdded = 0;
  let rageInterrupted = false;

  if (result.thawed) {
    target.statuses.frozenTurns = 0;
    pushBattleLog(
      state,
      'info',
      `${target.displayName} đã được phá băng!`,
      target.id,
    );
  } else if (result.froze && result.damage === 0) {
    if (target.playerType === 'boss' && target.bossRageState === 'charging') {
      // Locked v2 rule: Frost adds +400 stagger toward scaled break bar instead of 1-hit cheese!
      const prog = addBossRageProgress(
        state,
        attacker,
        target,
        400,
        'Đạn Băng +400',
      );
      staggerAdded = prog.staggerAdded;
      rageInterrupted = prog.interrupted;
    } else if (target.playerType !== 'boss') {
      target.statuses.frozenTurns = Math.max(
        target.statuses.frozenTurns,
        options.applyFrostTurns ?? 2,
      );
    } else {
      target.statuses.frozenTurns = Math.max(target.statuses.frozenTurns, 1);
    }
  } else {
    if (target.statuses.hideTurns > 0) target.statuses.hideTurns = 0;
    if (target.statuses.noHoleTurns > 0) target.statuses.noHoleTurns = 0;

    let remainingDmg = result.damage;
    if ((target.bossShieldHp ?? 0) > 0 && remainingDmg > 0) {
      const shieldBefore = target.bossShieldHp ?? 0;
      shieldAbsorbed = Math.min(shieldBefore, remainingDmg);
      target.bossShieldHp = Math.max(0, shieldBefore - shieldAbsorbed);
      remainingDmg -= shieldAbsorbed;
      if (shieldBefore > 0 && target.bossShieldHp === 0) {
        shieldBroken = true;
        target.bossVulnerableTurns = Math.max(
          target.bossVulnerableTurns ?? 0,
          1,
        );
        state.bossBannerAlert = `VỠ KHIÊN! ${target.displayName} mất giáp năng lượng (+25% sát thương nhận)!`;
        pushBattleLog(
          state,
          'boss',
          `${attacker.displayName} phá vỡ Khiên Năng Lượng của ${target.displayName}!`,
          attacker.id,
        );
      }
    }

    target.hp = Math.max(0, target.hp - remainingDmg);
    if (remainingDmg > 0) {
      target.lastDamageReason = `${attacker.displayName} bắn trúng (-${remainingDmg} HP)`;
    }
    if (target.team !== attacker.team) {
      attacker.damageDealt += result.damage;
      if (result.damage > attacker.bestHit) {
        attacker.bestHit = result.damage;
      }
    }

    if (target.hp > 0 && result.baseDamage > 0) {
      const danderGain = Math.floor(((result.baseDamage * 2) / 5 + 5) / 2);
      addDander(target, danderGain, state);
    }

    if (result.burned && target.hp > 0) {
      target.statuses.burnTurns = Math.max(target.statuses.burnTurns, 2);
      target.statuses.burnDamage = 85;
    }
    if (result.froze && target.hp > 0) {
      if (target.playerType === 'boss' && target.bossRageState === 'charging') {
        const prog = addBossRageProgress(
          state,
          attacker,
          target,
          400,
          'Băng POW +400',
        );
        staggerAdded += prog.staggerAdded;
        rageInterrupted = rageInterrupted || prog.interrupted;
      } else {
        target.statuses.frozenTurns = Math.max(
          target.statuses.frozenTurns,
          options.applyFrostTurns ?? 1,
        );
      }
    }

    if (target.bossRageState === 'charging' && target.hp > 0) {
      const stagger = options.isWeakPointHit
        ? result.damage * 2
        : result.damage;
      const prog = addBossRageProgress(
        state,
        attacker,
        target,
        stagger,
        options.isWeakPointHit ? 'Điểm Yếu x2' : undefined,
      );
      staggerAdded += prog.staggerAdded;
      rageInterrupted = rageInterrupted || prog.interrupted;
    }

    if (target.hp <= 0 && target.alive) {
      target.alive = false;
      target.koReason = 'damage';
      killed = true;
      if (target.team !== attacker.team) {
        attacker.kills += 1;
        if (target.playerType === 'boss') {
          attacker.bossKilled = true;
        }
      }
    }
  }

  return {
    targetId: target.id,
    damage: result.damage,
    isCrit: result.isCrit,
    ...(shieldAbsorbed > 0 ? { shieldAbsorbed } : {}),
    ...(staggerAdded > 0 ? { staggerAdded } : {}),
    ...(rageInterrupted ? { rageInterrupted: true } : {}),
    sourceLabelVi: attacker.displayName,
    thawed: result.thawed || undefined,
    froze: result.froze || undefined,
    burned: result.burned || undefined,
    killed: killed || undefined,
    weakPointHit: options.isWeakPointHit || undefined,
    shieldBroken: shieldBroken || undefined,
    newHp: target.hp,
    newX: target.x,
    newY: target.y,
  };
}

export function settleActorsAfterBlast(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  attacker: GunnyActorState,
  hits: GunnyShotHit[],
): void {
  const hitByTarget = new Map<string, GunnyShotHit>();
  for (const h of hits) {
    hitByTarget.set(h.targetId, h);
  }

  for (const actor of state.actors) {
    if (!actor.alive) continue;
    const landedY = terrain.findGroundY(actor.x, actor.y);
    if (landedY === null) {
      actor.y = GUNNY_WORLD.ABYSS_Y;
      actor.hp = 0;
      actor.alive = false;
      actor.koReason = 'abyss';
      actor.lastDamageReason = 'Đào Hố KO (Rơi xuống vực thẳm)';
      if (actor.team !== attacker.team) {
        attacker.kills += 1;
        attacker.pitKos += 1;
        if (actor.playerType === 'boss') {
          attacker.bossKilled = true;
        }
      }
      pushBattleLog(
        state,
        'abyss',
        `ĐÀO HỐ KO! ${actor.displayName} rơi xuống vực thẳm!`,
        attacker.id,
      );
      const existing = hitByTarget.get(actor.id);
      if (existing) {
        existing.abyssKo = true;
        existing.killed = true;
        existing.reason = 'abyss_ko';
        existing.sourceLabelVi = 'Rơi Vực Thẳm';
        existing.newHp = 0;
        existing.newY = actor.y;
      } else {
        hits.push({
          targetId: actor.id,
          damage: 0,
          isCrit: false,
          reason: 'abyss_ko',
          sourceLabelVi: 'Rơi Vực Thẳm',
          killed: true,
          abyssKo: true,
          newHp: 0,
          newX: actor.x,
          newY: actor.y,
        });
      }
    } else if (landedY !== actor.y) {
      actor.y = landedY;
      const existing = hitByTarget.get(actor.id);
      if (existing) {
        existing.newY = landedY;
      }
    }
  }
}

export function checkMatchWinner(state: GunnyGameState): boolean {
  if (state.phase === 'finished') return true;

  if (state.mode === 'boss_raid') {
    const bosses = state.actors.filter((a) => a.playerType === 'boss');
    const boss = bosses.find((b) => b.alive) ?? bosses[bosses.length - 1];
    const team1Alive = state.actors.some((a) => a.team === 1 && a.alive);
    if (!team1Alive) {
      state.phase = 'finished';
      state.winnerTeam = 2;
      state.winnerActorId = boss?.id ?? null;
      state.finishedReason = `Toàn đội đã bị ${boss?.displayName ?? 'Boss'} đánh bại!`;
      state.finishedAt = new Date().toISOString();
      return true;
    }
    if (boss && !boss.alive) {
      const waveIdx = state.bossWaveIndex ?? 1;
      const waveTotal = state.bossWaveTotal ?? 1;
      if (state.pveMode === 'boss_rush' && waveIdx < waveTotal) {
        // Non-final Boss Rush wave: caller spawns next wave boss!
        return false;
      }
      state.phase = 'finished';
      state.winnerTeam = 1;
      const mvp = [...state.actors]
        .filter((a) => a.team === 1)
        .sort((a, b) => b.damageDealt - a.damageDealt)[0];
      state.winnerActorId = mvp?.id ?? null;
      state.finishedReason =
        state.pveMode === 'boss_rush'
          ? `Chinh phục toàn bộ ${waveTotal} Ải Liên Hoàn Boss!`
          : `Hạ gục Boss ${boss.displayName}!`;
      state.finishedAt = new Date().toISOString();
      return true;
    }
    return false;
  }

  const livingTeams = new Set<GunnyTeam>();
  for (const actor of state.actors) {
    if (actor.alive) livingTeams.add(actor.team);
  }
  if (livingTeams.size <= 1) {
    state.phase = 'finished';
    const winnerTeam: GunnyTeam | null =
      livingTeams.size === 1 ? Array.from(livingTeams)[0] : null;
    state.winnerTeam = winnerTeam;
    const winningActors =
      winnerTeam !== null
        ? state.actors.filter((a) => a.team === winnerTeam)
        : [];
    const mvp = [...winningActors].sort(
      (a, b) => b.damageDealt - a.damageDealt,
    )[0];
    state.winnerActorId = mvp?.id ?? null;
    if (winnerTeam === null) {
      state.finishedReason = 'Hòa trận!';
    } else if (state.pvpFormat === 'ffa' && mvp) {
      state.finishedReason = `${mvp.displayName} sống sót cuối cùng (FFA)!`;
    } else {
      state.finishedReason = `${GUNNY_TEAM_LABELS[winnerTeam]} giành chiến thắng!`;
    }
    state.finishedAt = new Date().toISOString();
    return true;
  }
  return false;
}
