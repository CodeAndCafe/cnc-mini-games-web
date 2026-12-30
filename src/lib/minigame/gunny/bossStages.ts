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

interface StageTurnArgs {
  state: GunnyGameState;
  terrain: GunnyTerrain;
  boss: GunnyActorState;
  players: GunnyActorState[];
  target: GunnyActorState | null;
  rng: DeterministicRng;
  bossEvents: GunnyBossEvent[];
}

export function executeAntQueenTurn(args: StageTurnArgs): GunnyProjectileReplay[] {
  const { state, terrain, boss, target, rng, bossEvents } = args;
  const cycle = boss.bossCycleIndex ?? 0;
  const phase = boss.bossPhase ?? 1;
  const step = cycle % 3;
  let projectiles: GunnyProjectileReplay[] = [];

  if (step === 0) {
    const s1 = spawnMinion(state, terrain, boss, 'worker_ant', 985, 1);
    const s2 = spawnMinion(state, terrain, boss, 'worker_ant', 1105, 2);
    const s3 = phase >= 2 ? spawnMinion(state, terrain, boss, 'worker_ant', 895, 3) : null;
    const count = (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
    bossEvents.push({
      kind: 'summon',
      label: count > 0 ? `Kiến Chúa triệu hồi ${count} Kiến Thợ!` : 'Đàn Kiến Thợ đã đủ quân số!',
      x: 1040,
      y: boss.y - 40,
      intensity: phase >= 2 ? 'heavy' : 'normal',
      sfxCue: 'boss_warning',
    });
    state.bossBannerAlert = 'Kiến Chúa triệu hồi đàn Kiến Thợ bảo vệ tổ!';
    pushBattleLog(state, 'boss', `Kiến Chúa triệu hồi ${count} Kiến Thợ!`, boss.id);
  } else if (step === 1 && target) {
    projectiles = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: phase >= 2 ? 3 : 2,
      ballStyle: 'acid',
      craterRadius: 30,
      blastRadius: 64,
      damageMult: phase >= 2 ? 0.98 : 0.9,
      isFrost: false,
      preferHighArc: true,
      rng,
    });
    state.bossBannerAlert = phase >= 2
      ? 'Kiến Chúa Cuồng Nộ phun Tam Độc Axit góc cao!'
      : 'Kiến Chúa phun loạt Song Độc Axit góc cao!';
    pushBattleLog(state, 'boss', `Kiến Chúa phun Độc Axit nhắm vào ${target.displayName}!`, boss.id);
  } else {
    const healAmt = phase >= 2 ? 360 : 280;
    boss.hp = Math.min(boss.maxHp, boss.hp + healAmt);
    boss.statuses.armorBuffTurns = 2;
    bossEvents.push({
      kind: 'heal',
      label: `Kiến Chúa kích hoạt Giáp Pheromone & hồi +${healAmt} HP!`,
      x: boss.x,
      y: boss.y - 70,
      damage: -healAmt,
      intensity: 'normal',
      sfxCue: 'heal_chime',
    });
    state.bossBannerAlert = `Kiến Chúa bật Giáp Pheromone & hồi phục +${healAmt} HP!`;
    pushBattleLog(state, 'boss', `Kiến Chúa dùng Sương Mật hồi +${healAmt} HP!`, boss.id);
  }

  boss.bossCycleIndex = cycle + 1;
  return projectiles;
}

export function executeGuluKingTurn(args: StageTurnArgs): GunnyProjectileReplay[] {
  const { state, terrain, boss, players, target, rng, bossEvents } = args;
  const cycle = boss.bossCycleIndex ?? 0;
  const phase = boss.bossPhase ?? 1;
  const step = cycle % 4;
  let projectiles: GunnyProjectileReplay[] = [];

  if (step === 0) {
    state.crystalWalls = [];
    const hitIds: string[] = [];
    const quakeDmg = phase >= 2 ? 175 : 135;
    for (const p of players) {
      dealDirectBossDamage(state, boss, p, quakeDmg);
      hitIds.push(p.id);
    }
    bossEvents.push({
      kind: 'quake',
      label: `Vua Gà Gulu giậm chân tạo Địa Chấn Hoàng Gia (-${quakeDmg} HP toàn bản đồ)!`,
      x: boss.x,
      y: boss.y,
      radius: 420,
      damage: quakeDmg,
      targetIds: hitIds,
      intensity: 'heavy',
      sfxCue: 'boss_quake_heavy',
    });
    state.bossBannerAlert = 'Vua Gà Gulu gây Địa Chấn Hoàng Gia!';
    pushBattleLog(state, 'boss', 'Vua Gà Gulu gây Địa Chấn Hoàng Gia!', boss.id);
  } else if (step === 1 && target) {
    projectiles = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: 1,
      ballStyle: 'frost',
      craterRadius: 0,
      blastRadius: 76,
      damageMult: 0,
      isFrost: true,
      preferHighArc: false,
      rng,
    });
    const wallX = boss.x - 125;
    const wallY = terrain.findGroundY(wallX, 120) ?? boss.y;
    const wallHp = phase >= 2 ? 640 : 480;
    state.crystalWalls = [
      {
        id: `crystal_${state.turnNumber}`,
        x: wallX,
        y: wallY,
        width: 34,
        height: 220,
        hp: wallHp,
        maxHp: wallHp,
      },
    ];
    bossEvents.push({
      kind: 'crystal_wall',
      label: 'Vua Gà Gulu phóng Đạn Băng & dựng Tường Pha Lê chắn đạn!',
      x: wallX,
      y: wallY - 110,
      intensity: 'normal',
      sfxCue: 'ice_shatter',
    });
    state.bossBannerAlert =
      'CẢNH BÁO: Phá băng cho đồng đội ngay trước đòn Phá Băng 3x lượt sau!';
    pushBattleLog(state, 'boss', 'Vua Gà Gulu phóng Đạn Băng và dựng Tường Băng Pha Lê!', boss.id);
  } else if (step === 2) {
    const frozenPlayers = players.filter((p) => p.statuses.frozenTurns > 0);
    if (frozenPlayers.length > 0) {
      const hitIds: string[] = [];
      for (const fp of frozenPlayers) {
        dealDirectBossDamage(state, boss, fp, 680, { thawOnly: true });
        hitIds.push(fp.id);
      }
      bossEvents.push({
        kind: 'shatter',
        label: `PHÁ BĂNG TỬ THẦN! Gây -680 HP lên ${frozenPlayers.map((p) => p.displayName).join(', ')}!`,
        x: frozenPlayers[0].x,
        y: frozenPlayers[0].y - 40,
        radius: 110,
        damage: 680,
        targetIds: hitIds,
        intensity: 'heavy',
        sfxCue: 'ice_shatter',
      });
      state.bossBannerAlert = 'Vua Gà Gulu kích nổ PHÁ BĂNG 3x!';
      pushBattleLog(state, 'boss', 'Vua Gà Gulu tung đòn Phá Băng hủy diệt mục tiêu bị đóng băng!', boss.id);
    } else {
      const g1 = spawnMinion(state, terrain, boss, 'gulu_guard', 950, 1);
      const g2 = spawnMinion(state, terrain, boss, 'gulu_guard', 1070, 2);
      const cnt = (g1 ? 1 : 0) + (g2 ? 1 : 0);
      bossEvents.push({
        kind: 'summon',
        label: `Phá băng thành công! Vua Gà gọi ${cnt} Lính Gà Gulu tiếp viện!`,
        x: 1010,
        y: boss.y - 40,
        intensity: 'normal',
        sfxCue: 'boss_warning',
      });
      state.bossBannerAlert = 'Phá băng thành công! Vua Gà gọi Lính Gà Gulu!';
    }
  } else if (target) {
    const healAmt = phase >= 2 ? 460 : 380;
    boss.hp = Math.min(boss.maxHp, boss.hp + healAmt);
    projectiles = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: phase >= 2 ? 3 : 2,
      ballStyle: 'boss_cannon',
      craterRadius: 34,
      blastRadius: 64,
      damageMult: 0.94,
      isFrost: false,
      preferHighArc: false,
      rng,
    });
    bossEvents.push({
      kind: 'heal',
      label: `Vua Gà Gulu bắn Pháo Hoàng Gia & hồi +${healAmt} HP!`,
      x: boss.x,
      y: boss.y - 75,
      damage: -healAmt,
      intensity: 'normal',
      sfxCue: 'heal_chime',
    });
    state.bossBannerAlert = `Vua Gà Gulu nã Pháo Hoàng Gia & hồi +${healAmt} HP!`;
  }

  boss.bossCycleIndex = cycle + 1;
  return projectiles;
}

export function executeFrostEmpressTurn(args: StageTurnArgs): GunnyProjectileReplay[] {
  const { state, terrain, boss, players, target, rng, bossEvents } = args;
  const spec = GUNNY_BOSSES.frost_empress;
  const cycle = boss.bossCycleIndex ?? 0;
  const phase = boss.bossPhase ?? 1;
  let projectiles: GunnyProjectileReplay[] = [];

  // Resolve pending Absolute Zero Charge
  if (boss.bossRageState === 'charging' || boss.bossRageState === 'stunned') {
    boss.bossWeakPointRect = null;
    if (boss.bossRageState === 'stunned') {
      boss.hp = Math.max(1, boss.hp - 480);
      boss.bossRageState = 'idle';
      boss.bossVulnerableTurns = 1;
      bossEvents.push({
        kind: 'rage_interrupt',
        label: 'PHÁ VỠ TUYỆT ĐỐI KHÔNG ĐỘ! Nữ Hoàng Băng nhận -480 HP phản chấn!',
        x: boss.x,
        y: boss.y - 90,
        damage: 480,
        intensity: 'heavy',
        sfxCue: 'boss_shield_break',
      });
    } else {
      boss.bossRageState = 'idle';
      const hitIds: string[] = [];
      for (const p of players) {
        dealDirectBossDamage(state, boss, p, 1400, {
          thawOnly: true,
          frostTurns: 1,
          koReason: 'wipe',
        });
        hitIds.push(p.id);
      }
      bossEvents.push({
        kind: 'rage_wipe',
        label: 'TUYỆT ĐỐI KHÔNG ĐỘ! Gây -1.400 HP & đóng băng toàn đấu trường!',
        x: 780,
        y: 420,
        radius: 440,
        damage: 1400,
        targetIds: hitIds,
        intensity: 'ultimate',
        sfxCue: 'ice_shatter',
      });
    }
    boss.bossCycleIndex = cycle + 1;
    return projectiles;
  }

  // Phase 3 Absolute Zero charge every 3 turns
  if (phase >= 3 && cycle % 3 === 2) {
    const threshold = boss.bossRageThreshold ?? spec.baseRageThreshold;
    boss.bossRageState = 'charging';
    boss.bossRageDamageTaken = 0;
    boss.bossWeakPointRect = {
      x: boss.x - 36,
      y: boss.y - spec.hitboxHeight - 52,
      width: 72,
      height: 46,
    };
    bossEvents.push({
      kind: 'rage_charge',
      label: `TUYỆT ĐỐI KHÔNG ĐỘ ĐANG TỤ LỰC! Gây đủ ${threshold} sát thương để ngắt!`,
      x: boss.x,
      y: boss.y - spec.hitboxHeight - 26,
      radius: 130,
      intensity: 'ultimate',
      sfxCue: 'boss_warning',
    });
    state.bossBannerAlert = `NGUY HIỂM: Cần ${threshold} sát thương để ngắt Tuyệt Đối Không Độ!`;
    boss.bossCycleIndex = cycle + 1;
    return projectiles;
  }

  const step = cycle % 4;
  if (step === 0) {
    // Blizzard Wind Lock (+-4.0) + Subzero Nova Telegraphs
    const lockWind = rng.nextInt(0, 1) === 0 ? -40 : 40;
    state.windTenths = lockWind;
    state.nextWindTenths = lockWind;
    state.wind = lockWind / 10;
    const count = Math.min(3, (phase >= 2 ? 2 : 1) + (state.pveMode === 'nightmare' ? 1 : 0));
    for (let i = 0; i < count && players.length > 0; i += 1) {
      const p = players[i % players.length];
      addHazardZone(state, {
        id: `frost_nova_${state.turnNumber}_${i}`,
        kind: 'frost_nova',
        x: Math.round(p.x),
        y: p.y,
        radius: 88,
        turnsLeft: 1,
        damage: 500,
        ownerId: boss.id,
        label: 'Vòng Băng Hủy Diệt',
      });
      bossEvents.push({
        kind: 'telegraph',
        label: `Bão Gió ${state.wind > 0 ? '+4.0' : '-4.0'} & Vòng Băng Hủy Diệt tại x=${Math.round(p.x)}!`,
        x: p.x,
        y: p.y,
        radius: 88,
        damage: 500,
        intensity: 'heavy',
        sfxCue: 'boss_telegraph',
      });
    }
    state.bossBannerAlert = `Nữ Hoàng Băng khóa Bão Gió ${state.wind > 0 ? '+4.0' : '-4.0'} & triệu hồi Vòng Băng!`;
  } else if (step === 1 && target) {
    // Glacial Lance Laser Telegraph (or direct in P2+)
    addHazardZone(state, {
      id: `glacial_laser_${state.turnNumber}`,
      kind: 'laser',
      x: target.x,
      y: target.y - 22,
      radius: 64,
      turnsLeft: 1,
      damage: 480,
      ownerId: boss.id,
      label: 'Thương Băng Laser',
    });
    bossEvents.push({
      kind: 'telegraph',
      label: 'Nữ Hoàng Băng tụ Thương Băng Laser (-480 HP)! Đổi độ cao hoặc dùng Bay!',
      x: boss.x - 42,
      y: target.y - 22,
      targetX: 80,
      targetY: target.y - 22,
      radius: 64,
      damage: 480,
      intensity: 'heavy',
      sfxCue: 'boss_telegraph',
    });
    state.bossBannerAlert = 'CẢNH BÁO: Thương Băng Laser sắp khai hỏa (-480 HP)!';
  } else if (step === 2) {
    const g1 = spawnMinion(state, terrain, boss, 'ice_golem', 940, 1);
    const g2 = spawnMinion(state, terrain, boss, 'ice_golem', 1080, 2);
    const cnt = (g1 ? 1 : 0) + (g2 ? 1 : 0);
    bossEvents.push({
      kind: 'summon',
      label: cnt > 0 ? `Nữ Hoàng Băng gọi ${cnt} Người Đá Băng!` : 'Đội quân Người Đá Băng đang áp sát!',
      x: 1000,
      y: boss.y - 45,
      intensity: 'normal',
      sfxCue: 'ice_shatter',
    });
    state.bossBannerAlert = 'Cảnh giác Người Đá Băng tiến quân!';
  } else if (target) {
    projectiles = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: phase >= 2 ? 3 : 2,
      ballStyle: 'cryo',
      craterRadius: 28,
      blastRadius: 68,
      damageMult: 0.94,
      isFrost: false,
      preferHighArc: true,
      rng,
    });
    state.bossBannerAlert = 'Nữ Hoàng Băng phóng Băng Tinh Liên Hoàn!';
  }

  boss.bossCycleIndex = cycle + 1;
  return projectiles;
}

export function executeSkyDragonTurn(args: StageTurnArgs): GunnyProjectileReplay[] {
  const { state, terrain, boss, players, target, rng, bossEvents } = args;
  const spec = GUNNY_BOSSES.sky_dragon;
  const cycle = boss.bossCycleIndex ?? 0;
  const phase = boss.bossPhase ?? 1;
  let projectiles: GunnyProjectileReplay[] = [];

  if (boss.bossRageState === 'charging' || boss.bossRageState === 'stunned') {
    boss.bossWeakPointRect = null;
    if (boss.bossRageState === 'stunned') {
      boss.hp = Math.max(1, boss.hp - 520);
      boss.bossRageState = 'idle';
      boss.bossVulnerableTurns = 1;
      bossEvents.push({
        kind: 'rage_interrupt',
        label: 'BẮN HẠ ĐỘT KÍCH HẮC LONG! Hắc Long phản chấn -520 HP & mất giáp!',
        x: boss.x,
        y: boss.y - 95,
        damage: 520,
        intensity: 'heavy',
        sfxCue: 'boss_shield_break',
      });
    } else {
      boss.bossRageState = 'idle';
      const hitIds: string[] = [];
      const blastHits = [];
      for (const p of players) {
        const hit = dealDirectBossDamage(state, boss, p, 1480, {
          thawOnly: true,
          burnTurns: 2,
          burnDamage: 130,
          koReason: 'wipe',
        });
        hitIds.push(p.id);
        blastHits.push(hit);
        const cleared = terrain.digCrater(p.x, p.y, 48);
        if (cleared > 0) {
          state.craters.push({ x: Math.round(p.x), y: Math.round(p.y), radius: 48 });
        }
      }
      settleActorsAfterBlast(state, terrain, boss, blastHits);
      bossEvents.push({
        kind: 'rage_wipe',
        label: 'ĐỘT KÍCH TẬN THẾ HẮC LONG! Gây -1.480 HP & phá sập cầu treo!',
        x: 780,
        y: 420,
        radius: 460,
        damage: 1480,
        targetIds: hitIds,
        intensity: 'ultimate',
        sfxCue: 'boss_quake_heavy',
      });
    }
    boss.bossCycleIndex = cycle + 1;
    return projectiles;
  }

  if (phase >= 3 && cycle % 3 === 2) {
    const threshold = boss.bossRageThreshold ?? spec.baseRageThreshold;
    boss.bossRageState = 'charging';
    boss.bossRageDamageTaken = 0;
    boss.bossWeakPointRect = {
      x: boss.x - 38,
      y: boss.y - spec.hitboxHeight - 54,
      width: 76,
      height: 48,
    };
    bossEvents.push({
      kind: 'rage_charge',
      label: `HẮC LONG TỤ LỰC TẬN THẾ! Gây đủ ${threshold} sát thương để bắn hạ!`,
      x: boss.x,
      y: boss.y - spec.hitboxHeight - 28,
      radius: 140,
      intensity: 'ultimate',
      sfxCue: 'boss_warning',
    });
    state.bossBannerAlert = `NGUY HIỂM: Cần ${threshold} sát thương để ngắt Hắc Long Tận Thế!`;
    boss.bossCycleIndex = cycle + 1;
    return projectiles;
  }

  const step = cycle % 4;
  if (step === 0 && target) {
    // Bridge-Breaker Fireballs (deep craters!)
    projectiles = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: phase >= 2 ? 3 : 2,
      ballStyle: 'dragon_fire',
      craterRadius: 48,
      blastRadius: 72,
      damageMult: 0.98,
      isFrost: false,
      applyBurn: true,
      preferHighArc: false,
      scatterPx: 14,
      rng,
    });
    state.bossBannerAlert = 'Hắc Long phun Cầu Lửa Phá Cầu đào hố cực sâu!';
    pushBattleLog(state, 'boss', 'Hắc Long phun loạt Cầu Lửa Phá Cầu!', boss.id);
  } else if (step === 1) {
    // Sky Meteor Barrage (2-3 zones)
    const count = Math.min(4, (phase >= 2 ? 3 : 2) + (state.pveMode === 'nightmare' ? 1 : 0));
    for (let i = 0; i < count && players.length > 0; i += 1) {
      const p = players[i % players.length];
      const tx = Math.max(120, Math.min(1140, Math.round(p.x + (i >= players.length ? 85 : 0))));
      addHazardZone(state, {
        id: `dragon_meteor_${state.turnNumber}_${i}`,
        kind: 'meteor',
        x: tx,
        y: p.y,
        radius: 82,
        turnsLeft: 1,
        damage: 540,
        ownerId: boss.id,
        label: 'Mưa Thiên Thạch Hắc Long',
      });
      bossEvents.push({
        kind: 'telegraph',
        label: `Mưa Thiên Thạch Hắc Long khóa mục tiêu x=${tx}!`,
        x: tx,
        y: p.y,
        radius: 82,
        damage: 540,
        intensity: 'heavy',
        sfxCue: 'boss_telegraph',
      });
    }
    state.bossBannerAlert = `Hắc Long triệu hồi ${count} Thiên Thạch Hủy Diệt!`;
  } else if (step === 2 && target) {
    addHazardZone(state, {
      id: `dragon_breath_${state.turnNumber}`,
      kind: 'dragon_breath',
      x: target.x,
      y: target.y - 24,
      radius: 72,
      turnsLeft: 1,
      damage: 520,
      ownerId: boss.id,
      label: 'Hơi Thở Hắc Long',
    });
    bossEvents.push({
      kind: 'telegraph',
      label: 'Hắc Long hít sâu tụ Hơi Thở Hắc Long (-520 HP + Thiêu Đốt)!',
      x: boss.x - 45,
      y: target.y - 24,
      targetX: 70,
      targetY: target.y - 24,
      radius: 72,
      damage: 520,
      intensity: 'heavy',
      sfxCue: 'boss_telegraph',
    });
    state.bossBannerAlert = 'CẢNH BÁO: Hơi Thở Hắc Long sắp quét ngang bản đồ!';
  } else {
    const d1 = spawnMinion(state, terrain, boss, 'flame_drake', 930, 1);
    const d2 = spawnMinion(state, terrain, boss, 'flame_drake', 1070, 2);
    const cnt = (d1 ? 1 : 0) + (d2 ? 1 : 0);
    bossEvents.push({
      kind: 'summon',
      label: cnt > 0 ? `Hắc Long gọi ${cnt} Tiểu Hỏa Long tiếp viện!` : 'Đàn Tiểu Hỏa Long đang bao vây cầu treo!',
      x: 1000,
      y: boss.y - 55,
      intensity: 'normal',
      sfxCue: 'boss_warning',
    });
    state.bossBannerAlert = 'Cẩn thận đàn Tiểu Hỏa Long phun lửa!';
  }

  boss.bossCycleIndex = cycle + 1;
  return projectiles;
}
