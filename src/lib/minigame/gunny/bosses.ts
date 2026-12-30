import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import { executeMathiasTurn } from '@/lib/minigame/gunny/bossMathias';
import { getBossRushRoster } from '@/lib/minigame/gunny/bossModes';
import {
  checkBossPhaseTransition,
  createBossActor,
  dealDirectBossDamage,
  detonateDueHazardZones,
  fireBossBallisticSalvo,
  getSquadCount,
} from '@/lib/minigame/gunny/bossShared';
import {
  executeAntQueenTurn,
  executeFrostEmpressTurn,
  executeGuluKingTurn,
  executeSkyDragonTurn,
} from '@/lib/minigame/gunny/bossStages';
import { scheduleBossNextTurn } from '@/lib/minigame/gunny/bossTiming';
import { pushBattleLog } from '@/lib/minigame/gunny/combat';
import { refillSquadForNextWave } from '@/lib/minigame/gunny/items';
import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  BossId,
  GunnyActorState,
  GunnyBossEvent,
  GunnyGameState,
  GunnyProjectileReplay,
  GunnyShotReplay,
} from '@/lib/minigame/gunny/types';

export { createBossActor };

export function executeBossTurn(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  boss: GunnyActorState,
  rng: DeterministicRng,
  nextReplaySeq: number,
): GunnyShotReplay {
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  const bossEvents: GunnyBossEvent[] = [];
  let projectiles: GunnyProjectileReplay[] = [];

  if ((boss.bossVulnerableTurns ?? 0) > 0) {
    boss.bossVulnerableTurns = Math.max(0, (boss.bossVulnerableTurns ?? 0) - 1);
  }

  // 1. Detonate any telegraphed hazard zones due this turn
  detonateDueHazardZones(state, terrain, boss, bossEvents);

  // 2. Check phase transitions (P1 -> P2 Shield -> P3 Enrage)
  checkBossPhaseTransition(state, boss, rng, bossEvents);

  const aliveAfterHazards = state.actors.filter((a) => a.team === 1 && a.alive);
  const target =
    aliveAfterHazards.length > 0
      ? aliveAfterHazards[rng.nextInt(0, aliveAfterHazards.length - 1)]
      : null;

  const bossId: BossId = boss.bossId ?? 'ant_queen';
  const spec = GUNNY_BOSSES[bossId];

  // 3. Proximity Punish Check
  const closePlayer = aliveAfterHazards.find(
    (p) =>
      Math.abs(p.x - boss.x) < spec.proximityRange ||
      (bossId === 'ant_queen' && p.x > 1140),
  );

  if (
    closePlayer &&
    boss.bossRageState !== 'charging' &&
    boss.bossRageState !== 'stunned'
  ) {
    const slamDmg =
      bossId === 'sky_dragon'
        ? 420
        : bossId === 'frost_empress'
          ? 390
          : bossId === 'mathias'
            ? 380
            : bossId === 'gulu_king'
              ? 400
              : 360;
    const hit = dealDirectBossDamage(state, boss, closePlayer, slamDmg, {
      reason: 'proximity_slam',
      sourceLabelVi: 'Cận Chiến Boss',
    });
    const summary = `${boss.displayName} tung Cận Chiến Trừng Phạt vào ${closePlayer.displayName} (-${hit.damage} HP vì đứng quá gần)!`;
    bossEvents.push({
      kind: 'proximity_slam',
      reason: 'proximity_slam',
      sourceLabelVi: 'Cận Chiến Boss',
      mechanicSummaryVi: summary,
      hits: [hit],
      label: summary,
      x: closePlayer.x,
      y: closePlayer.y - 30,
      radius: 90,
      damage: hit.damage,
      targetIds: [closePlayer.id],
      intensity: 'heavy',
      sfxCue: 'boss_quake_heavy',
    });
    state.bossBannerAlert = `${boss.displayName}: Đừng lại quá gần! (-${hit.damage} HP)`;
    pushBattleLog(state, 'boss', summary, boss.id);
  } else if (aliveAfterHazards.length > 0) {
    const args = {
      state,
      terrain,
      boss,
      players: aliveAfterHazards,
      target,
      rng,
      bossEvents,
    };
    if (bossId === 'ant_queen') {
      projectiles = executeAntQueenTurn(args);
    } else if (bossId === 'gulu_king') {
      projectiles = executeGuluKingTurn(args);
    } else if (bossId === 'mathias') {
      projectiles = executeMathiasTurn(args);
    } else if (bossId === 'frost_empress') {
      projectiles = executeFrostEmpressTurn(args);
    } else {
      projectiles = executeSkyDragonTurn(args);
    }
  }

  const baseNextDelay = boss.bossEnraged
    ? Math.max(700, Math.round(spec.delay * 0.8))
    : spec.delay;
  scheduleBossNextTurn(state, boss, baseNextDelay);

  return {
    seq: nextReplaySeq,
    shooterId: boss.id,
    shooterName: boss.displayName,
    weaponId: boss.weaponId,
    usedItems: [],
    isPow: false,
    isFly: false,
    isFrost: projectiles.some((p) => p.ballStyle === 'frost'),
    angle: boss.angle,
    power: 60,
    facing: boss.facing,
    windBefore: state.wind,
    projectiles,
    bossEvents,
  };
}

const BOMBLING_TRIGGER_RANGE = 110;
const MINION_STOP_RANGE = 62;
export const MINION_TURN_DELAY = 1320;

const nearestTo = (
  minion: GunnyActorState,
  players: readonly GunnyActorState[],
): GunnyActorState =>
  [...players].sort(
    (a, b) => Math.abs(a.x - minion.x) - Math.abs(b.x - minion.x),
  )[0];

/**
 * A Bombling that can neither explode nor take a step towards its target, for
 * example at the edge of a chasm. Such turns would only make players wait.
 */
export function bomblingIsStranded(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  actor: GunnyActorState,
): boolean {
  if (actor.playerType !== 'minion' || actor.minionKind !== 'bombling') {
    return false;
  }
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  if (players.length === 0) return false;
  const nearest = nearestTo(actor, players);
  if (
    Math.hypot(nearest.x - actor.x, nearest.y - actor.y) <=
    BOMBLING_TRIGGER_RANGE
  ) {
    return false;
  }
  if (Math.abs(nearest.x - actor.x) < MINION_STOP_RANGE) return true;
  const step = terrain.stepWalk(
    actor.x,
    actor.y,
    nearest.x >= actor.x ? 1 : -1,
  );
  return !step.moved || step.fellIntoAbyss;
}

export function executeMinionTurn(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  minion: GunnyActorState,
  rng: DeterministicRng,
  nextReplaySeq: number,
): GunnyShotReplay {
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  const bossEvents: GunnyBossEvent[] = [];
  let projectiles: GunnyProjectileReplay[] = [];

  if (players.length > 0) {
    const nearest = nearestTo(minion, players);
    const dir: -1 | 1 = nearest.x >= minion.x ? 1 : -1;
    minion.facing = dir;

    const walkSteps = minion.minionKind === 'bombling' ? 54 : 28;
    for (let s = 0; s < walkSteps; s += 1) {
      if (Math.abs(nearest.x - minion.x) < MINION_STOP_RANGE) break;
      const step = terrain.stepWalk(minion.x, minion.y, dir);
      if (!step.moved || step.fellIntoAbyss) break;
      minion.x = step.x;
      minion.y = step.y;
    }

    const dist = Math.hypot(nearest.x - minion.x, nearest.y - minion.y);
    if (minion.minionKind === 'bombling' && dist <= BOMBLING_TRIGGER_RANGE) {
      const hit = dealDirectBossDamage(state, minion, nearest, minion.baseDamage, {
        burnTurns: 1,
        burnDamage: 85,
        reason: 'bombling_explode',
        sourceLabelVi: 'Bom Cảm Tử',
      });
      minion.hp = 0;
      minion.alive = false;
      minion.koReason = 'self_destruct';
      bossEvents.push({
        kind: 'bombling_explode',
        reason: 'bombling_explode',
        sourceLabelVi: 'Bom Cảm Tử',
        mechanicSummaryVi: `${minion.displayName} kích nổ cảm tử vào ${nearest.displayName} (-${hit.damage} HP)!`,
        hits: [hit],
        label: `${minion.displayName} kích nổ cảm tử vào ${nearest.displayName} (-${hit.damage} HP)!`,
        x: minion.x,
        y: minion.y - 20,
        radius: 64,
        damage: hit.damage,
        targetIds: [nearest.id],
        intensity: 'heavy',
        sfxCue: 'explosion_heavy',
      });
      pushBattleLog(
        state,
        'boss',
        `${minion.displayName} phát nổ cảm tử vào ${nearest.displayName} (-${hit.damage} HP)!`,
        minion.id,
      );
    } else if (dist <= 95) {
      const hit = dealDirectBossDamage(state, minion, nearest, minion.baseDamage, {
        reason: 'minion_melee',
        sourceLabelVi: minion.displayName,
      });
      bossEvents.push({
        kind: 'minion_melee',
        reason: 'minion_melee',
        sourceLabelVi: minion.displayName,
        mechanicSummaryVi: `${minion.displayName} cận chiến ${nearest.displayName} (-${hit.damage} HP)!`,
        hits: [hit],
        label: `${minion.displayName} tấn công ${nearest.displayName} (-${hit.damage} HP)!`,
        x: nearest.x,
        y: nearest.y - 25,
        damage: hit.damage,
        targetIds: [nearest.id],
        intensity: 'normal',
        sfxCue: 'explosion_crater',
      });
      pushBattleLog(
        state,
        'boss',
        `${minion.displayName} cận chiến ${nearest.displayName} (-${hit.damage} HP)!`,
        minion.id,
      );
    } else if (minion.minionKind !== 'bombling') {
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss: minion,
        target: nearest,
        count: 1,
        ballStyle:
          minion.minionKind === 'ice_golem'
            ? 'cryo'
            : minion.minionKind === 'flame_drake'
              ? 'dragon_fire'
              : 'acid',
        craterRadius: 20,
        blastRadius: 52,
        damageMult: 0.72,
        isFrost: false,
        applyBurn: minion.minionKind === 'flame_drake',
        preferHighArc: false,
        scatterPx: 22,
        rng,
      });
    } else {
      bossEvents.push({
        kind: 'bombling_march',
        label: `${minion.displayName} lao nhanh áp sát đội hình!`,
        x: minion.x,
        y: minion.y - 18,
        intensity: 'normal',
        sfxCue: 'walk_step',
      });
    }
  }

  minion.delay += MINION_TURN_DELAY;
  return {
    seq: nextReplaySeq,
    shooterId: minion.id,
    shooterName: minion.displayName,
    weaponId: minion.weaponId,
    usedItems: [],
    isPow: false,
    isFly: false,
    isFrost: false,
    angle: minion.angle,
    power: 45,
    facing: minion.facing,
    windBefore: state.wind,
    projectiles,
    bossEvents,
  };
}

/** Spawns the next Boss Rush wave when a non-final wave boss falls. */
export function spawnNextBossRushWave(
  state: GunnyGameState,
  terrain: GunnyTerrain,
): GunnyBossEvent | null {
  if (state.pveMode !== 'boss_rush') return null;
  const roster = getBossRushRoster(state.bossRushCount);
  const nextWave = (state.bossWaveIndex ?? 1) + 1;
  if (nextWave > roster.length) return null;

  const nextBossId = roster[nextWave - 1];
  const mapSpec = GUNNY_MAPS[state.mapId];
  const squadCount = getSquadCount(state);

  // Remove defeated boss & minions, clear hazards/walls, heal squad +40% & +1 utility charge
  state.actors = state.actors.filter(
    (a) => a.playerType !== 'boss' && a.playerType !== 'minion',
  );
  state.hazardZones = [];
  state.crystalWalls = [];
  refillSquadForNextWave(state);

  const nextBoss = createBossActor(
    nextBossId,
    terrain,
    mapSpec.bossSpawn.x,
    mapSpec.bossSpawn.y,
    { squadCount, pveMode: 'boss_rush' },
  );
  nextBoss.delay = 280;
  state.actors.push(nextBoss);
  state.bossId = nextBossId;
  state.bossWaveIndex = nextWave;
  state.bossWaveTotal = roster.length;

  const spec = GUNNY_BOSSES[nextBossId];
  const event: GunnyBossEvent = {
    kind: 'boss_wave_spawn',
    phase: nextWave,
    label: `ĐỢT ${nextWave}/${roster.length}: ${spec.nameVi} xuất trận! Toàn đội hồi +40% HP & +1 đạo cụ!`,
    x: nextBoss.x,
    y: nextBoss.y - 75,
    radius: 150,
    intensity: 'ultimate',
    sfxCue: 'boss_wave_fanfare',
  };
  state.bossBannerAlert = event.label;
  pushBattleLog(state, 'boss', event.label, nextBoss.id);
  return event;
}

/** Triggers Timed Raid Berserk Wipe when raidTurnsUsed >= raidTurnLimit. */
export function triggerTimedRaidWipe(
  state: GunnyGameState,
  boss: GunnyActorState,
): GunnyBossEvent {
  const players = state.actors.filter((a) => a.team === 1 && a.alive);
  const hitIds: string[] = [];
  for (const p of players) {
    dealDirectBossDamage(state, boss, p, 9999, {
      thawOnly: true,
      koReason: 'wipe',
    });
    hitIds.push(p.id);
  }
  const event: GunnyBossEvent = {
    kind: 'rage_wipe',
    label: `HẾT ${state.raidTurnLimit ?? 20} LƯỢT! ${boss.displayName} Cuồng Nộ quét sạch chiến trường!`,
    x: 780,
    y: 420,
    radius: 480,
    damage: 9999,
    targetIds: hitIds,
    intensity: 'ultimate',
    sfxCue: 'boss_quake_heavy',
  };
  state.bossBannerAlert = event.label;
  pushBattleLog(state, 'boss', event.label, boss.id);
  return event;
}
