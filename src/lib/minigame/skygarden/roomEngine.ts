import { applyGardenAction } from '@/lib/minigame/skygarden/actions';
import {
  NPC_NEIGHBORS,
  PLANT_BY_ID,
  xpForNextLevel,
} from '@/lib/minigame/skygarden/catalog';
import {
  activePetBonuses,
  addXp,
  advanceGarden,
  bumpQuest,
  computeFloorBuffs,
  computeProsperityScore,
  createGardenState,
  enforceGardenInvariants,
  floorDiv,
  getUnlockedPlot,
  plotModifiers,
  recordActionId,
  seedFromString,
  skyHash32,
} from '@/lib/minigame/skygarden/core';
import {
  type GardenActionPayload,
  type GardenActionResult,
  type NeighborInteractPayload,
  type NeighborInteractResult,
  type NeighborSummary,
  type SkyGardenAIDifficulty,
  type SkyGardenMode,
  type SkyGardenPlayerType,
  type SkyGardenRoomGameState,
  type SkyGardenRoomPlayerState,
  type SkyGardenStanding,
  type SkyGardenState,
  COOP_GOAL_SCORE,
  DEFAULT_ELO,
  DEFAULT_MATCH_SEC,
  isValidSkyGardenMode,
  MAX_ELO_DELTA,
  MAX_ROOM_EVENTS,
  MIN_ELO,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  TOTAL_PLOTS,
  WEATHER_CYCLE_SEC,
} from '@/lib/minigame/skygarden/types';

export function buildNpcGarden(
  targetId: string,
  nowSec = Math.floor(Date.now() / 1000),
): SkyGardenState | null {
  const spec = NPC_NEIGHBORS.find((n) => n.targetId === targetId);
  if (!spec) return null;
  const g = createGardenState(spec.targetId, spec.displayName, 'zen_garden', spec.seed, nowSec);
  g.level = spec.level;
  g.nextLevelXp = xpForNextLevel(spec.level);
  g.unlockedTiers = spec.unlockedTiers;
  g.gold = 1200 * spec.level;
  if (g.pets[spec.activePetId]) {
    g.pets[spec.activePetId].unlocked = true;
    g.pets[spec.activePetId].stage = spec.petStage;
    g.activePetId = spec.activePetId;
  }
  const epoch = floorDiv(nowSec, WEATHER_CYCLE_SEC);
  const slots = Math.min(TOTAL_PLOTS, spec.unlockedTiers * PLOTS_PER_TIER);
  for (let i = 0; i < slots; i += 1) {
    const salt = (Math.imul(i + 1, 2027) ^ Math.imul(epoch | 0, 97)) >>> 0;
    const h = skyHash32(spec.seed, salt);
    const pl = g.plots[i];
    pl.potId = spec.potId;
    pl.potLevel = spec.potLevel;
    const plantId = spec.plants[h % spec.plants.length];
    pl.plantId = plantId;
    pl.plantSeq = i + 1;
    g.discoveredPlants[plantId] = true;
    const roll = (h >>> 8) % 100;
    if (roll < 38) {
      pl.progress = PROGRESS_MAX;
      pl.watered = true;
      if ((h >>> 16) % 100 < 22) pl.mutation = 'golden';
    } else if (roll < 65) {
      pl.progress = 4500 + ((h >>> 12) % 3500);
      pl.watered = false;
      if ((h >>> 20) % 100 < 40) pl.pest = 'bug';
    } else {
      pl.progress = 6500 + ((h >>> 12) % 2500);
      pl.watered = true;
      if ((h >>> 20) % 100 < 20) pl.pest = 'crow';
    }
  }
  g.prosperityScore = computeProsperityScore(g);
  return g;
}

export function summarizeNeighbor(
  g: SkyGardenState,
  isNpc: boolean,
  avatarSeed?: string,
): NeighborSummary {
  let ripePlots = 0;
  let pestPlots = 0;
  let unwateredPlots = 0;
  const limit = Math.min(g.plots.length, g.unlockedTiers * PLOTS_PER_TIER);
  for (let i = 0; i < limit; i += 1) {
    const pl = g.plots[i];
    if (!pl.plantId) continue;
    if (pl.progress >= PROGRESS_MAX && !pl.stealLocked) ripePlots += 1;
    if (pl.pest !== 'none') pestPlots += 1;
    if (!pl.watered && pl.progress < PROGRESS_MAX) unwateredPlots += 1;
  }
  return {
    targetId: g.ownerId,
    displayName: g.ownerName,
    isNpc,
    avatarSeed,
    level: g.level,
    unlockedTiers: g.unlockedTiers,
    prosperityScore: g.prosperityScore,
    ripePlots,
    pestPlots,
    unwateredPlots,
    activePetId: g.activePetId,
  };
}

export function interactNeighbor(
  visitor: SkyGardenState,
  target: SkyGardenState,
  payload: NeighborInteractPayload,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; result: NeighborInteractResult } | { ok: false; error: string } {
  if (visitor.ownerId === target.ownerId) {
    return { ok: false, error: 'Không thể tự tương tác vườn của chính mình' };
  }
  advanceGarden(visitor, visitor.lastTickSec, nowSec);
  advanceGarden(target, target.lastTickSec, nowSec);
  const actId = (payload.actionId ?? '').trim();
  if (actId && visitor.appliedActionIds.includes(actId)) {
    return {
      ok: true,
      result: {
        deduplicated: true,
        action: payload.action,
        plotIndex: payload.plotIndex,
        success: true,
        messageVi: 'Tương tác đã được ghi nhận trước đó',
      },
    };
  }
  const pl = getUnlockedPlot(target, payload.plotIndex);
  if (!pl || !pl.plantId) return { ok: false, error: 'Ô trồng hàng xóm không hợp lệ' };

  const res: NeighborInteractResult = {
    action: payload.action,
    plotIndex: payload.plotIndex,
    success: false,
    messageVi: '',
  };

  if (payload.action === 'water') {
    if (pl.watered || pl.progress >= PROGRESS_MAX) {
      return { ok: false, error: 'Cây này đã được tưới hoặc đã chín' };
    }
    pl.watered = true;
    visitor.gold += 25;
    visitor.starDust += 1;
    addXp(visitor, 10);
    visitor.stats.neighborsHelped += 1;
    bumpQuest(visitor, 'water_plots', 1);
    bumpQuest(visitor, 'help_or_pest', 1);
    res.success = true;
    res.goldEarned = 25;
    res.starDustEarned = 1;
    res.xpEarned = 10;
    res.messageVi = `Bạn đã tưới nước giúp ${target.ownerName} (+25 Vàng, +1 Bụi Sao)`;
  } else if (payload.action === 'clear_pest') {
    if (pl.pest === 'none') return { ok: false, error: 'Ô này không có sâu hại' };
    const { pestRewardBps } = activePetBonuses(visitor);
    const gold = pestRewardBps > 0 ? Math.floor((45 * (10000 + pestRewardBps)) / 10000) : 45;
    pl.pest = 'none';
    visitor.gold += gold;
    visitor.starDust += 2;
    addXp(visitor, 15);
    visitor.stats.neighborsHelped += 1;
    visitor.stats.pestsCleared += 1;
    bumpQuest(visitor, 'help_or_pest', 1);
    res.success = true;
    res.goldEarned = gold;
    res.starDustEarned = 2;
    res.xpEarned = 15;
    res.messageVi = `Bạn đã bắt sâu giúp ${target.ownerName} (+${gold} Vàng, +2 Bụi Sao)`;
  } else if (payload.action === 'steal') {
    if (pl.progress < PROGRESS_MAX) return { ok: false, error: 'Cây chưa chín để hái trộm' };
    if (pl.stealLocked) return { ok: false, error: 'Cây này đã bị khóa hái trộm đợt này' };
    pl.stealLocked = true;
    const mods = plotModifiers(pl);
    const petDef = activePetBonuses(target).stealDefBps;
    const tierIdx = Math.floor(pl.plotIndex / PLOTS_PER_TIER);
    const floorDef = computeFloorBuffs(target, tierIdx).stealDefBps;
    const totalDef = Math.min(8500, mods.stealDefBps + petDef + floorDef);
    const salt =
      (Math.imul(payload.plotIndex + 1, 4099) ^
        Math.imul(pl.plantSeq, 131) ^
        Math.imul(visitor.actionSeq + 1, 8191)) >>>
      0;
    const roll = skyHash32((target.gardenSeed ^ visitor.gardenSeed) >>> 0, salt) % 10000;
    if (roll < totalDef) {
      res.caught = true;
      res.messageVi = `Linh thú nhà ${target.ownerName} đã phát hiện và bảo vệ chậu cây!`;
    } else {
      const spec = PLANT_BY_ID[pl.plantId];
      pl.stolenCount += 1;
      visitor.crops[spec.id] = (visitor.crops[spec.id] ?? 0) + 1;
      visitor.discoveredPlants[spec.id] = true;
      const goldBonus = Math.floor(spec.baseSell / 3);
      visitor.gold += goldBonus;
      addXp(visitor, 12);
      visitor.stats.stealsSucceeded += 1;
      res.success = true;
      res.stolenItemId = spec.id;
      res.goldEarned = goldBonus;
      res.xpEarned = 12;
      res.messageVi = `Hái trộm thành công 1x ${spec.nameVi} từ vườn ${target.ownerName} (+${goldBonus} Vàng)!`;
    }
  } else {
    return { ok: false, error: 'Tương tác không hợp lệ' };
  }

  visitor.actionSeq += 1;
  recordActionId(visitor, actId);
  enforceGardenInvariants(visitor);
  enforceGardenInvariants(target);
  visitor.prosperityScore = computeProsperityScore(visitor);
  target.prosperityScore = computeProsperityScore(target);
  return { ok: true, result: res };
}

const BOT_NAMES = ['Bot Mây Trắng', 'Bot Tinh Vân', 'Bot Nắng Mai'] as const;

export function createSkyGardenRoomGame(params: {
  matchId: string;
  mode: SkyGardenMode;
  playerName: string;
  playerId: string;
  playerType?: SkyGardenPlayerType;
  playerCount?: number;
  difficulty?: SkyGardenAIDifficulty;
  durationSec?: number;
  nowSec?: number;
}): SkyGardenRoomGameState {
  const mode = isValidSkyGardenMode(params.mode) ? params.mode : 'harvest_festival';
  const count = Math.max(2, Math.min(4, params.playerCount ?? 3));
  const durationSec = params.durationSec ?? DEFAULT_MATCH_SEC;
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const diff = params.difficulty ?? 'medium';

  const players: SkyGardenRoomPlayerState[] = [];
  for (let i = 0; i < count; i += 1) {
    const isHuman = i === 0;
    const id = isHuman ? params.playerId : `bot-${i}`;
    const displayName = isHuman ? params.playerName : BOT_NAMES[(i - 1) % BOT_NAMES.length];
    const seed = seedFromString(`${params.matchId}:${id}:${i}`);
    players.push({
      id,
      seatIndex: i,
      playerType: isHuman ? (params.playerType ?? 'guest') : 'bot',
      displayName,
      isBot: !isHuman,
      botDifficulty: isHuman ? undefined : diff,
      eloBefore: DEFAULT_ELO,
      garden: createGardenState(id, displayName, mode, seed, nowSec),
    });
  }

  const coopGoalScore = mode === 'coop_beanstalk' ? Math.floor((COOP_GOAL_SCORE * count) / 2) : 0;
  const coopTotalScore =
    mode === 'coop_beanstalk'
      ? players.reduce((acc, p) => acc + p.garden.prosperityScore, 0)
      : 0;

  return {
    matchId: params.matchId,
    mode,
    phase: 'playing',
    startedAtSec: nowSec,
    endsAtSec: nowSec + durationSec,
    lastTickSec: nowSec,
    matchDurationSec: durationSec,
    coopGoalScore,
    coopTotalScore,
    coopCleared: false,
    players,
    finalStandings: [],
    events: [
      {
        seq: 1,
        type: 'match_started',
        messageVi: `Ván Vườn Mây (${mode}) đã bắt đầu!`,
        timestamp: nowSec,
      },
    ],
    eventSeq: 1,
  };
}

function botActOnce(g: SkyGardenState, nowSec: number): boolean {
  const unlocked = g.unlockedTiers * PLOTS_PER_TIER;
  for (let i = 0; i < unlocked; i += 1) {
    if (g.plots[i].plantId && g.plots[i].progress >= PROGRESS_MAX) {
      if (applyGardenAction(g, { type: 'harvest', plotIndex: i }, nowSec).ok) return true;
    }
  }
  for (let i = 0; i < unlocked; i += 1) {
    if (g.plots[i].pest !== 'none') {
      if (applyGardenAction(g, { type: 'clear_pest', plotIndex: i }, nowSec).ok) return true;
    }
  }
  for (let i = 0; i < g.airship.crates.length; i += 1) {
    const c = g.airship.crates[i];
    if (c.fulfilled) continue;
    const have = c.itemKind === 'product' ? (g.products[c.itemId] ?? 0) : (g.crops[c.itemId] ?? 0);
    if (have >= c.quantity) {
      if (applyGardenAction(g, { type: 'fulfill_airship', crateIndex: i }, nowSec).ok) return true;
    }
  }
  for (let i = 0; i < unlocked; i += 1) {
    if (g.plots[i].potId && !g.plots[i].plantId) {
      const plantId = (g.seeds.sun_rose ?? 0) > 0 ? 'sun_rose' : (g.seeds.dew_fern ?? 0) > 0 ? 'dew_fern' : 'sunflower';
      if (applyGardenAction(g, { type: 'plant', plotIndex: i, plantId }, nowSec).ok) return true;
    }
  }
  for (let i = 0; i < unlocked; i += 1) {
    if (g.plots[i].plantId && !g.plots[i].watered && g.plots[i].progress < PROGRESS_MAX) {
      if (applyGardenAction(g, { type: 'water', plotIndex: i }, nowSec).ok) return true;
    }
  }
  for (const [id, cnt] of Object.entries(g.crops)) {
    if (cnt >= 4) {
      if (applyGardenAction(g, { type: 'sell_market', itemId: id, itemKind: 'crop', quantity: cnt - 2 }, nowSec).ok) {
        return true;
      }
    }
  }
  return false;
}

export function finishSkyGardenRoomGame(
  rg: SkyGardenRoomGameState,
  reason: string,
  nowSec: number,
): void {
  if (rg.phase === 'finished') return;
  rg.phase = 'finished';
  rg.endReason = reason;
  if (rg.mode === 'coop_beanstalk') {
    rg.coopTotalScore = rg.players.reduce((sum, p) => sum + p.garden.prosperityScore, 0);
  }
  const rows: SkyGardenStanding[] = rg.players.map((seat) => ({
    playerId: seat.id,
    playerType: seat.playerType,
    displayName: seat.displayName,
    seatIndex: seat.seatIndex,
    isBot: seat.isBot,
    placement: 0,
    prosperityScore: seat.garden.prosperityScore,
    gold: seat.garden.gold,
    level: seat.garden.level,
    totalHarvests: seat.garden.stats.totalHarvests,
    rareHarvests: seat.garden.stats.rareHarvests,
    hybridsBred: seat.garden.stats.hybridsBred,
    productsCrafted: seat.garden.stats.productsCrafted,
    airshipsLaunched: seat.garden.stats.airshipsLaunched,
    eloBefore: seat.eloBefore,
    eloAfter: seat.eloBefore,
    eloDelta: 0,
  }));
  rows.sort((a, b) => {
    if (a.prosperityScore !== b.prosperityScore) return b.prosperityScore - a.prosperityScore;
    if (a.gold !== b.gold) return b.gold - a.gold;
    if (a.totalHarvests !== b.totalHarvests) return b.totalHarvests - a.totalHarvests;
    return a.seatIndex - b.seatIndex;
  });
  rows.forEach((r, idx) => {
    r.placement = idx + 1;
  });
  const n = rows.length;
  for (let i = 0; i < n; i += 1) {
    if (rows[i].isBot) continue;
    if (rg.mode === 'coop_beanstalk') {
      const d = rg.coopCleared ? 18 : -8;
      rows[i].eloDelta = d;
      rows[i].eloAfter = Math.max(MIN_ELO, rows[i].eloBefore + d);
      continue;
    }
    let deltaSum = 0;
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      const expected = 1 / (1 + 10 ** ((rows[j].eloBefore - rows[i].eloBefore) / 400));
      const actual = rows[i].placement < rows[j].placement ? 1 : rows[i].placement > rows[j].placement ? 0 : 0.5;
      deltaSum += actual - expected;
    }
    const delta = Math.max(-MAX_ELO_DELTA, Math.min(MAX_ELO_DELTA, Math.round((28 * deltaSum) / Math.max(1, n - 1))));
    rows[i].eloDelta = delta;
    rows[i].eloAfter = Math.max(MIN_ELO, rows[i].eloBefore + delta);
  }
  rg.finalStandings = rows;
  rg.isDraw =
    rg.mode === 'harvest_festival' &&
    rows.length >= 2 &&
    rows[0].prosperityScore === rows[1].prosperityScore &&
    rows[0].gold === rows[1].gold &&
    rows[0].totalHarvests === rows[1].totalHarvests;
  rg.winnerId = rg.isDraw ? undefined : rows[0]?.playerId;
  rg.eventSeq += 1;
  rg.events = [
    ...rg.events.slice(-(MAX_ROOM_EVENTS - 1)),
    {
      seq: rg.eventSeq,
      type: 'match_finished',
      actorId: rg.winnerId,
      messageVi: rows[0]
        ? `${rows[0].displayName} giành chiến thắng với ${rows[0].prosperityScore} điểm Thịnh Vượng!`
        : 'Ván Vườn Mây đã kết thúc!',
      timestamp: nowSec,
    },
  ];
}

export function tickSkyGardenRoomGame(
  rg: SkyGardenRoomGameState,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (rg.phase === 'finished') return false;
  const safeNow = Math.max(rg.lastTickSec, Math.floor(nowSec));
  const effNow = rg.mode !== 'zen_garden' && safeNow > rg.endsAtSec ? rg.endsAtSec : safeNow;
  for (const seat of rg.players) {
    advanceGarden(seat.garden, seat.garden.lastTickSec, effNow);
    if (seat.isBot) {
      const budget = seat.botDifficulty === 'hard' ? 4 : seat.botDifficulty === 'easy' ? 1 : 2;
      for (let s = 0; s < budget; s += 1) {
        if (!botActOnce(seat.garden, effNow)) break;
      }
    }
  }
  rg.lastTickSec = effNow;
  if (rg.mode === 'coop_beanstalk') {
    rg.coopTotalScore = rg.players.reduce((sum, p) => sum + p.garden.prosperityScore, 0);
    if ((rg.coopGoalScore ?? 0) > 0 && rg.coopTotalScore >= (rg.coopGoalScore ?? 0)) {
      rg.coopCleared = true;
      finishSkyGardenRoomGame(rg, 'coop_goal_reached', effNow);
      return true;
    }
  }
  if (rg.mode !== 'zen_garden' && safeNow >= rg.endsAtSec) {
    finishSkyGardenRoomGame(rg, 'time_up', effNow);
    return true;
  }
  return false;
}

export function applySkyGardenRoomAction(
  rg: SkyGardenRoomGameState,
  actorId: string,
  payload: GardenActionPayload,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; result: GardenActionResult } | { ok: false; error: string } {
  if (rg.phase === 'finished') return { ok: false, error: 'Ván đấu Vườn Mây đã kết thúc' };
  if (tickSkyGardenRoomGame(rg, nowSec)) {
    return { ok: false, error: 'Ván đấu Vườn Mây đã kết thúc' };
  }
  const seat = rg.players.find((p) => p.id === actorId);
  if (!seat) return { ok: false, error: 'Không tìm thấy người chơi trong phòng' };
  if (payload.type === 'finish_match') {
    finishSkyGardenRoomGame(rg, 'player_finished', nowSec);
    return { ok: true, result: { actionType: 'finish_match', success: true, messageVi: 'Đã kết thúc phiên Vườn Mây' } };
  }
  const res = applyGardenAction(seat.garden, payload, nowSec);
  if (!res.ok) return res;
  rg.eventSeq += 1;
  rg.events = [
    ...rg.events.slice(-(MAX_ROOM_EVENTS - 1)),
    {
      seq: rg.eventSeq,
      type: res.result.actionType,
      actorId,
      messageVi: `${seat.displayName}: ${res.result.messageVi}`,
      timestamp: nowSec,
    },
  ];
  if (rg.mode === 'coop_beanstalk') {
    rg.coopTotalScore = rg.players.reduce((sum, p) => sum + p.garden.prosperityScore, 0);
    if ((rg.coopGoalScore ?? 0) > 0 && rg.coopTotalScore >= (rg.coopGoalScore ?? 0)) {
      rg.coopCleared = true;
      finishSkyGardenRoomGame(rg, 'coop_goal_reached', nowSec);
    }
  }
  return res;
}
