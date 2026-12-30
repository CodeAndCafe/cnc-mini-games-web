import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import {
  addHazardZone,
  dealDirectBossDamage,
  fireBossBallisticSalvo,
  spawnMinion,
} from '@/lib/minigame/gunny/bossShared';
import { pushBattleLog, settleActorsAfterBlast } from '@/lib/minigame/gunny/combat';
import type { DeterministicRng } from '@/lib/minigame/gunny/physics';
import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyActorState,
  GunnyBossEvent,
  GunnyGameState,
  GunnyProjectileReplay,
} from '@/lib/minigame/gunny/types';

function queueMeteorTelegraphs(
  state: GunnyGameState,
  boss: GunnyActorState,
  players: GunnyActorState[],
  count: number,
  rng: DeterministicRng,
  bossEvents: GunnyBossEvent[],
): void {
  if (players.length === 0) return;
  const extra = state.pveMode === 'nightmare' ? 1 : 0;
  const total = Math.min(4, count + extra);
  for (let i = 0; i < total; i += 1) {
    const p = players[i % players.length];
    const jitter = i >= players.length ? (rng.nextInt(-1, 1) || 1) * 95 : 0;
    const tx = Math.max(110, Math.min(1140, Math.round(p.x + jitter)));
    const ty = p.y;
    addHazardZone(state, {
      id: `meteor_${state.turnNumber}_${i}`,
      kind: 'meteor',
      x: tx,
      y: ty,
      radius: 76,
      turnsLeft: 1,
      damage: 420,
      ownerId: boss.id,
      label: 'Thiên Thạch Mathias',
    });
    bossEvents.push({
      kind: 'telegraph',
      hazardKind: 'meteor',
      sourceLabelVi: 'Thiên Thạch Mathias',
      mechanicSummaryVi: `Thiên Thạch khóa mục tiêu x=${tx} (-420 HP & đào hố) sau 1 lượt!`,
      label: `Cảnh báo Thiên Thạch rơi tại x=${tx} (-420 HP)! Di chuyển hoặc Bay để né!`,
      x: tx,
      y: ty,
      radius: 76,
      damage: 420,
      intensity: 'heavy',
      sfxCue: 'boss_telegraph',
    });
  }
}

function executeSmartFlameSweep(
  state: GunnyGameState,
  boss: GunnyActorState,
  players: GunnyActorState[],
  bossEvents: GunnyBossEvent[],
): void {
  // Smart player-seeking sweep: target the half with the most players (or nearest cluster)
  const midX = 640;
  const leftPlayers = players.filter((p) => p.x <= midX);
  const rightPlayers = players.filter((p) => p.x > midX);
  const sweepSide: -1 | 1 =
    rightPlayers.length > leftPlayers.length ? 1 : -1;
  boss.bossSweepSide = sweepSide;
  const swept = sweepSide === -1 ? leftPlayers : rightPlayers;
  const hitIds: string[] = [];
  const sweepHits = [];
  for (const p of swept) {
    const hit = dealDirectBossDamage(state, boss, p, 300, {
      burnTurns: 2,
      burnDamage: 85,
      reason: 'flame_sweep',
      sourceLabelVi: 'Quét Biển Lửa',
    });
    hitIds.push(p.id);
    sweepHits.push(hit);
  }
  const sideLabel =
    sweepSide === -1 ? 'Cánh Trái (x <= 640)' : 'Cánh Phải (x > 640)';
  const maxSweepDmg = sweepHits.reduce((m, h) => Math.max(m, h.damage), 300);
  const summary = `Mathias Quét Biển Lửa ${sideLabel}! (${
    swept.length > 0
      ? `-${maxSweepDmg} HP + Thiêu Đốt 2L x 85!`
      : 'Đội né hoàn hảo!'
  })`;
  bossEvents.push({
    kind: 'flame_sweep',
    hazardKind: 'flame_sweep',
    reason: 'flame_sweep',
    sourceLabelVi: 'Quét Biển Lửa',
    mechanicSummaryVi: summary,
    hits: sweepHits,
    label: summary,
    x: sweepSide === -1 ? 320 : 940,
    y: 460,
    width: sweepSide === -1 ? 640 : 620,
    damage: maxSweepDmg,
    targetIds: hitIds,
    intensity: 'heavy',
    sfxCue: 'fire_dragon',
  });
  state.bossBannerAlert = `Mathias Quét Biển Lửa ${sideLabel} (-${maxSweepDmg} HP + Đốt 2L)!`;
  pushBattleLog(
    state,
    'boss',
    `Mathias quét Biển Lửa ${sideLabel}, thiêu đốt ${swept.length} xạ thủ (-${maxSweepDmg} HP)!`,
    boss.id,
  );
}

function startCalamityCharge(
  state: GunnyGameState,
  boss: GunnyActorState,
  bossEvents: GunnyBossEvent[],
): void {
  const spec = GUNNY_BOSSES.mathias;
  const threshold = boss.bossRageThreshold ?? spec.baseRageThreshold;
  boss.bossRageState = 'charging';
  boss.bossRageDamageTaken = 0;
  boss.bossWeakPointRect = {
    x: boss.x - 36,
    y: boss.y - spec.hitboxHeight - 54,
    width: 72,
    height: 46,
  };
  bossEvents.push({
    kind: 'rage_charge',
    label: `VƯƠNG MIỆN HỦY DIỆT! Gây đủ ${threshold} sát thương (Điểm yếu x2, Đạn Băng +400) để ngắt!`,
    x: boss.x,
    y: boss.y - spec.hitboxHeight - 28,
    radius: 120,
    intensity: 'ultimate',
    sfxCue: 'boss_warning',
  });
  state.bossBannerAlert = `NGUY HIỂM: Cần ${threshold} sát thương (Điểm yếu x2, Băng +400) để ngắt Vương Miện Hủy Diệt!`;
  pushBattleLog(
    state,
    'boss',
    `CẢNH BÁO! Mathias giơ Vương Miện Bom tụ lực (ngưỡng ngắt ${threshold})!`,
    boss.id,
  );
}

function resolveCalamityCharge(
  state: GunnyGameState,
  terrain: GunnyTerrain,
  boss: GunnyActorState,
  players: GunnyActorState[],
  bossEvents: GunnyBossEvent[],
): void {
  boss.bossWeakPointRect = null;
  if (boss.bossRageState === 'stunned') {
    const recoil = 450;
    boss.hp = Math.max(1, boss.hp - recoil);
    boss.bossRageState = 'idle';
    boss.bossVulnerableTurns = 1;
    bossEvents.push({
      kind: 'rage_interrupt',
      label: `NGẮT CHIÊU THÀNH CÔNG! Mathias phản chấn -${recoil} HP & yếu thế +25% sát thương nhận!`,
      x: boss.x,
      y: boss.y - 90,
      damage: recoil,
      intensity: 'heavy',
      sfxCue: 'boss_shield_break',
    });
    state.bossBannerAlert = `Mathias bị choáng nặng (-${recoil} HP, +25% sát thương nhận lượt tới)!`;
    pushBattleLog(
      state,
      'boss',
      `Mathias bị ngắt tụ lực, nhận -${recoil} HP phản chấn và giảm giáp!`,
      boss.id,
    );
    return;
  }

  boss.bossRageState = 'idle';
  const hitIds: string[] = [];
  const blastHits = [];
  for (const p of players) {
    const hit = dealDirectBossDamage(state, boss, p, 1050, {
      thawOnly: true,
      burnTurns: 2,
      burnDamage: 85,
      koReason: 'wipe',
      reason: 'rage_wipe',
      sourceLabelVi: 'Vương Miện Hủy Diệt',
    });
    hitIds.push(p.id);
    blastHits.push(hit);
    const cleared = terrain.digCrater(p.x, p.y, 38);
    if (cleared > 0) {
      state.craters.push({ x: Math.round(p.x), y: Math.round(p.y), radius: 38 });
    }
  }
  settleActorsAfterBlast(state, terrain, boss, blastHits);
  const maxWipeDmg = blastHits.reduce((m, h) => Math.max(m, h.damage), 1050);
  const wipeSummary = `VƯƠNG MIỆN HỦY DIỆT KHAI HỎA! Không ngắt kịp tụ lực (-${maxWipeDmg.toLocaleString('vi-VN')} HP + Thiêu Đốt)!`;
  bossEvents.push({
    kind: 'rage_wipe',
    reason: 'rage_wipe',
    sourceLabelVi: 'Vương Miện Hủy Diệt',
    mechanicSummaryVi: wipeSummary,
    hits: blastHits,
    label: wipeSummary,
    x: 780,
    y: 420,
    radius: 420,
    damage: maxWipeDmg,
    targetIds: hitIds,
    intensity: 'ultimate',
    sfxCue: 'boss_quake_heavy',
  });
  state.bossBannerAlert = `VƯƠNG MIỆN HỦY DIỆT! -${maxWipeDmg.toLocaleString('vi-VN')} HP toàn đấu trường!`;
  pushBattleLog(
    state,
    'boss',
    `Mathias kích nổ Vương Miện Hủy Diệt gây -${maxWipeDmg.toLocaleString('vi-VN')} HP toàn đội!`,
    boss.id,
  );
}

export function executeMathiasTurn(params: {
  state: GunnyGameState;
  terrain: GunnyTerrain;
  boss: GunnyActorState;
  players: GunnyActorState[];
  target: GunnyActorState | null;
  rng: DeterministicRng;
  bossEvents: GunnyBossEvent[];
}): GunnyProjectileReplay[] {
  const { state, terrain, boss, players, target, rng, bossEvents } = params;
  const phase = boss.bossPhase ?? 1;
  const cycle = boss.bossCycleIndex ?? 0;
  let projectiles: GunnyProjectileReplay[] = [];

  // Always resolve pending Calamity Charge first (do not advance bossCycleIndex so Step 0 skills are never skipped)!
  if (boss.bossRageState === 'charging' || boss.bossRageState === 'stunned') {
    resolveCalamityCharge(state, terrain, boss, players, bossEvents);
    return projectiles;
  }

  // PHASE 3 (<=30% HP Enrage): Double-action turns & faster Cataclysm Charge every 3 turns
  if (phase >= 3) {
    const step = cycle % 3;
    if (step === 0) {
      queueMeteorTelegraphs(state, boss, players, 2, rng, bossEvents);
      if (target) {
        projectiles = fireBossBallisticSalvo({
          state,
          terrain,
          boss,
          target,
          count: 3,
          ballStyle: 'meteor',
          craterRadius: 38,
          blastRadius: 68,
          damageMult: 0.96,
          isFrost: false,
          applyBurn: true,
          preferHighArc: false,
          scatterPx: 14,
          rng,
        });
      }
      state.bossBannerAlert = 'CUỒNG NỘ: Mathias gọi Mưa Thiên Thạch + Tam Pháo Nham Thạch!';
      pushBattleLog(state, 'boss', 'Mathias Cuồng Nộ tung Chiêu Kép Thiên Thạch + Tam Pháo!', boss.id);
    } else if (step === 1) {
      executeSmartFlameSweep(state, boss, players, bossEvents);
      const b1 = spawnMinion(state, terrain, boss, 'bombling', 920, 1);
      const b2 = spawnMinion(state, terrain, boss, 'bombling', 1020, 2);
      const b3 = spawnMinion(state, terrain, boss, 'bombling', 1110, 3);
      const cnt = (b1 ? 1 : 0) + (b2 ? 1 : 0) + (b3 ? 1 : 0);
      if (cnt > 0) {
        bossEvents.push({
          kind: 'summon',
          label: `Đợt Bom Cảm Tử Cuồng Nộ (+${cnt} Bom Cảm Tử)!`,
          x: 1010,
          y: boss.y - 45,
          intensity: 'heavy',
          sfxCue: 'boss_warning',
        });
      }
    } else {
      startCalamityCharge(state, boss, bossEvents);
    }
    boss.bossCycleIndex = cycle + 1;
    return projectiles;
  }

  // PHASE 2 (65%-30% HP): Telegraphed Magma Laser + Triple Magma Barrage + Calamity Charge
  if (phase === 2) {
    const step = cycle % 4;
    if (step === 0 && target) {
      addHazardZone(state, {
        id: `laser_${state.turnNumber}`,
        kind: 'laser',
        x: target.x,
        y: target.y - 22,
        radius: 62,
        turnsLeft: 1,
        damage: 370,
        ownerId: boss.id,
        label: 'Tia Laser Dung Nham',
      });
      bossEvents.push({
        kind: 'telegraph',
        hazardKind: 'laser',
        sourceLabelVi: 'Tia Laser Dung Nham',
        mechanicSummaryVi: `Mathias khóa Tia Laser Dung Nham (-370 HP) tại y=${Math.round(target.y)}!`,
        label: `Mathias ngắm Tia Laser Dung Nham (-370 HP) dọc độ cao y=${Math.round(target.y)}!`,
        x: boss.x - 40,
        y: target.y - 22,
        targetX: 80,
        targetY: target.y - 22,
        radius: 62,
        damage: 370,
        intensity: 'heavy',
        sfxCue: 'boss_telegraph',
      });
      state.bossBannerAlert = 'CẢNH BÁO: Mathias chuẩn bị bắn Tia Laser Dung Nham (-370 HP)!';
      pushBattleLog(state, 'boss', 'Mathias ngắm Tia Laser Dung Nham (-370 HP)!', boss.id);
    } else if (step === 1 && target) {
      queueMeteorTelegraphs(state, boss, players, 2, rng, bossEvents);
      projectiles = fireBossBallisticSalvo({
        state,
        terrain,
        boss,
        target,
        count: 3,
        ballStyle: 'boss_cannon',
        craterRadius: 36,
        blastRadius: 66,
        damageMult: 0.9,
        isFrost: false,
        applyBurn: true,
        preferHighArc: false,
        scatterPx: 16,
        rng,
      });
      state.bossBannerAlert = 'Mathias nã Tam Pháo Nham Thạch & đánh dấu Thiên Thạch!';
    } else if (step === 2) {
      executeSmartFlameSweep(state, boss, players, bossEvents);
    } else {
      startCalamityCharge(state, boss, bossEvents);
    }
    boss.bossCycleIndex = cycle + 1;
    return projectiles;
  }

  // PHASE 1 (100%-65% HP): Smart Sweep -> Meteor Telegraph -> Seal Curse + Twin Bombs -> Bombling Squad
  const step = cycle % 4;
  if (step === 0) {
    executeSmartFlameSweep(state, boss, players, bossEvents);
  } else if (step === 1) {
    queueMeteorTelegraphs(state, boss, players, players.length >= 3 ? 2 : 1, rng, bossEvents);
    state.bossBannerAlert = 'Cảnh báo Thiên Thạch Mathias! Di chuyển ra khỏi vòng đỏ ngay!';
    pushBattleLog(state, 'boss', 'Mathias đánh dấu mục tiêu Thiên Thạch từ bầu trời!', boss.id);
  } else if (step === 2 && target) {
    target.statuses.sealTurns = Math.max(target.statuses.sealTurns, 1);
    projectiles = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: 2,
      ballStyle: 'boss_cannon',
      craterRadius: 36,
      blastRadius: 64,
      damageMult: 0.92,
      isFrost: false,
      applyBurn: true,
      preferHighArc: false,
      scatterPx: 16,
      rng,
    });
    bossEvents.push({
      kind: 'seal_curse',
      label: `Mathias Phong Ấn đạo cụ ${target.displayName} & phóng Song Bom Nham Thạch!`,
      x: target.x,
      y: target.y - 40,
      targetIds: [target.id],
      intensity: 'normal',
      sfxCue: 'boss_warning',
    });
    state.bossBannerAlert = `${target.displayName} bị Phong Ấn đạo cụ 1 lượt!`;
    pushBattleLog(state, 'boss', `Mathias Phong Ấn ${target.displayName} và phóng Song Bom!`, boss.id);
  } else {
    const spawnCount = players.length >= 3 ? 3 : 2;
    let cnt = 0;
    for (let i = 0; i < spawnCount; i += 1) {
      if (spawnMinion(state, terrain, boss, 'bombling', 910 + i * 95, i + 1)) {
        cnt += 1;
      }
    }
    bossEvents.push({
      kind: 'summon',
      label: cnt > 0 ? `Mathias thả ${cnt} Bom Cảm Tử lao về phía đội!` : 'Đàn Bom Cảm Tử đã tràn ngập đấu trường!',
      x: 985,
      y: boss.y - 45,
      intensity: 'normal',
      sfxCue: 'boss_warning',
    });
    state.bossBannerAlert = 'Cẩn thận Bom Cảm Tử đang tiến lại gần!';
    pushBattleLog(state, 'boss', `Mathias triệu hồi ${cnt} Bom Cảm Tử!`, boss.id);
  }

  boss.bossCycleIndex = cycle + 1;
  return projectiles;
}
