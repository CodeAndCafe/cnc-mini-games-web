import {
  computeWinRate,
  normalizeRankNumber,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';
import {
  MACHINE_CATALOG,
  PET_CATALOG,
  WEATHER_CATALOG,
  xpForNextLevel,
} from '@/lib/minigame/skygarden/catalog';
import {
  computeProsperityScore,
  createGardenState,
  enforceGardenInvariants,
} from '@/lib/minigame/skygarden/engine';
import {
  type AirshipCrate,
  type DailyQuestState,
  type MachineState,
  type MutationTier,
  type NeighborSummary,
  type PestType,
  type PetState,
  type PlotState,
  type SkyGardenAIDifficulty,
  type SkyGardenLeaderboardEntry,
  type SkyGardenMatchHistoryItem,
  type SkyGardenMode,
  type SkyGardenPlayerType,
  type SkyGardenRoomGameState,
  type SkyGardenRoomLobbyPlayer,
  type SkyGardenRoomPlayerState,
  type SkyGardenRoomSnapshot,
  type SkyGardenStanding,
  type SkyGardenState,
  type WeatherID,
  DEFAULT_ELO,
  DEFAULT_MATCH_SEC,
  isValidSkyGardenMode,
  TOTAL_PLOTS,
} from '@/lib/minigame/skygarden/types';
import { normalizeVerifiedResult } from '@/lib/minigame/verifier/types';

function asRec(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}
function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}
function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeMode(raw: unknown, fallback: SkyGardenMode = 'harvest_festival'): SkyGardenMode {
  return isValidSkyGardenMode(raw) ? raw : fallback;
}

function normalizeIntMap(raw: unknown): Record<string, number> {
  const r = asRec(raw);
  if (!r) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(r)) {
    const n = Math.floor(asNum(v, 0));
    if (n > 0) out[k] = n;
  }
  return out;
}

function normalizeBoolMap(raw: unknown): Record<string, boolean> {
  const r = asRec(raw);
  if (!r) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(r)) {
    if (v) out[k] = true;
  }
  return out;
}

function normalizeMutation(raw: unknown): MutationTier {
  return raw === 'golden' || raw === 'crystal' || raw === 'nebula' ? raw : 'none';
}

function normalizePest(raw: unknown): PestType {
  return raw === 'bug' || raw === 'crow' ? raw : 'none';
}

export function normalizeSkyGardenState(raw: unknown): SkyGardenState | null {
  const r = asRec(raw);
  if (!r) return null;
  const unwrapped = asRec(r.garden) ?? r;
  const ownerId = asStr(unwrapped.ownerId ?? unwrapped.owner_id, 'player');
  const ownerName = asStr(unwrapped.ownerName ?? unwrapped.owner_name, 'Nông Dân Mây');
  const mode = normalizeMode(unwrapped.mode, 'zen_garden');
  const seed = asNum(unwrapped.gardenSeed ?? unwrapped.garden_seed, 0) >>> 0;
  const lastTickSec = asNum(
    unwrapped.lastTickSec ?? unwrapped.last_tick_sec,
    Math.floor(Date.now() / 1000),
  );
  const base = createGardenState(ownerId, ownerName, mode, seed, lastTickSec);

  const weatherRec = asRec(unwrapped.weather);
  const weatherId = asStr(weatherRec?.id, base.weather.id) as WeatherID;
  const weather = WEATHER_CATALOG[weatherId] ?? base.weather;

  const rawPlots = Array.isArray(unwrapped.plots) ? unwrapped.plots : [];
  const plots: PlotState[] = Array.from({ length: TOTAL_PLOTS }, (_, idx) => {
    const p = asRec(rawPlots[idx]);
    if (!p) return base.plots[idx];
    return {
      plotIndex: idx,
      potId: asStr(p.potId ?? p.pot_id) || undefined,
      potLevel: asNum(p.potLevel ?? p.pot_level, 0),
      potPityBps: asNum(p.potPityBps ?? p.pot_pity_bps, 0),
      gemId: asStr(p.gemId ?? p.gem_id) || undefined,
      plantId: asStr(p.plantId ?? p.plant_id) || undefined,
      plantSeq: asNum(p.plantSeq ?? p.plant_seq, 0),
      progress: asNum(p.progress, 0),
      progressRem: asNum(p.progressRem ?? p.progress_rem, 0),
      watered: Boolean(p.watered),
      mutation: normalizeMutation(p.mutation),
      pest: normalizePest(p.pest),
      stealLocked: Boolean(p.stealLocked ?? p.steal_locked),
      stolenCount: asNum(p.stolenCount ?? p.stolen_count, 0),
    };
  });

  const rawMachines = asRec(unwrapped.machines) ?? {};
  const machines: Record<string, MachineState> = {};
  for (const mSpec of MACHINE_CATALOG) {
    const m = asRec(rawMachines[mSpec.id]);
    machines[mSpec.id] = {
      machineId: mSpec.id,
      owned: Boolean(m?.owned),
      activeRecipeId: asStr(m?.activeRecipeId ?? m?.active_recipe_id) || undefined,
      remainingSec: asNum(m?.remainingSec ?? m?.remaining_sec, 0),
      readyOutputId: asStr(m?.readyOutputId ?? m?.ready_output_id) || undefined,
    };
  }

  const rawPets = asRec(unwrapped.pets) ?? {};
  const pets: Record<string, PetState> = {};
  for (const pSpec of PET_CATALOG) {
    const ps = asRec(rawPets[pSpec.id]);
    pets[pSpec.id] = {
      petId: pSpec.id,
      unlocked: ps ? Boolean(ps.unlocked) : pSpec.id === 'cloud_puppy',
      stage: ps ? asNum(ps.stage, 0) : pSpec.id === 'cloud_puppy' ? 1 : 0,
    };
  }

  const hb = asRec(unwrapped.hybridBench ?? unwrapped.hybrid_bench);
  const airRec = asRec(unwrapped.airship);
  const rawCrates = Array.isArray(airRec?.crates) ? airRec.crates : [];
  const crates: AirshipCrate[] =
    rawCrates.length > 0
      ? rawCrates.map((item, idx) => {
          const c = asRec(item) ?? {};
          return {
            crateIndex: asNum(c.crateIndex ?? c.crate_index, idx),
            itemId: asStr(c.itemId ?? c.item_id, 'sunflower'),
            itemKind: asStr(c.itemKind ?? c.item_kind) === 'product' ? 'product' : 'crop',
            quantity: Math.max(1, asNum(c.quantity, 1)),
            rewardGold: asNum(c.rewardGold ?? c.reward_gold, 60),
            rewardXp: asNum(c.rewardXp ?? c.reward_xp, 20),
            rewardStarDust: asNum(c.rewardStarDust ?? c.reward_star_dust, 3),
            fulfilled: Boolean(c.fulfilled),
          };
        })
      : base.airship.crates;

  const rawQuests = Array.isArray(unwrapped.dailyQuests ?? unwrapped.daily_quests)
    ? ((unwrapped.dailyQuests ?? unwrapped.daily_quests) as unknown[])
    : [];
  const dailyQuests: DailyQuestState[] =
    rawQuests.length > 0
      ? rawQuests.map((item, idx) => {
          const q = asRec(item) ?? {};
          return {
            id: asStr(q.id, `q-${idx}`),
            labelVi: asStr(q.labelVi ?? q.label_vi, 'Nhiệm vụ Vườn Mây'),
            progress: asNum(q.progress, 0),
            target: Math.max(1, asNum(q.target, 1)),
            rewardGold: asNum(q.rewardGold ?? q.reward_gold, 100),
            rewardStarDust: asNum(q.rewardStarDust ?? q.reward_star_dust, 4),
            rewardGems: asNum(q.rewardGems ?? q.reward_gems, 1),
            claimed: Boolean(q.claimed),
          };
        })
      : base.dailyQuests;

  const statsRec = asRec(unwrapped.stats) ?? {};
  const level = Math.max(1, Math.floor(asNum(unwrapped.level, 1)));
  const state: SkyGardenState = {
    ...base,
    timeScale: Math.max(1, Math.floor(asNum(unwrapped.timeScale ?? unwrapped.time_scale, base.timeScale))),
    actionSeq: asNum(unwrapped.actionSeq ?? unwrapped.action_seq, 0),
    plantCounter: asNum(unwrapped.plantCounter ?? unwrapped.plant_counter, 2),
    weather,
    marketEpoch: asNum(unwrapped.marketEpoch ?? unwrapped.market_epoch, base.marketEpoch),
    gold: asNum(unwrapped.gold, base.gold),
    starDust: asNum(unwrapped.starDust ?? unwrapped.star_dust, base.starDust),
    gems: asNum(unwrapped.gems, base.gems),
    level,
    xp: asNum(unwrapped.xp, 0),
    nextLevelXp: asNum(unwrapped.nextLevelXp ?? unwrapped.next_level_xp, xpForNextLevel(level)),
    unlockedTiers: Math.max(1, Math.min(6, asNum(unwrapped.unlockedTiers ?? unwrapped.unlocked_tiers, 1))),
    plots,
    seeds: normalizeIntMap(unwrapped.seeds),
    crops: normalizeIntMap(unwrapped.crops),
    rareCrops: normalizeIntMap(unwrapped.rareCrops ?? unwrapped.rare_crops),
    sparePots: normalizeIntMap(unwrapped.sparePots ?? unwrapped.spare_pots),
    gemsBag: normalizeIntMap(unwrapped.gemsBag ?? unwrapped.gems_bag),
    products: normalizeIntMap(unwrapped.products),
    machines,
    hybridBench: {
      activeHybridId: asStr(hb?.activeHybridId ?? hb?.active_hybrid_id) || undefined,
      parentA: asStr(hb?.parentA ?? hb?.parent_a) || undefined,
      parentB: asStr(hb?.parentB ?? hb?.parent_b) || undefined,
      remainingSec: asNum(hb?.remainingSec ?? hb?.remaining_sec, 0),
      readyHybridId: asStr(hb?.readyHybridId ?? hb?.ready_hybrid_id) || undefined,
    },
    airship: {
      orderSeq: asNum(airRec?.orderSeq ?? airRec?.order_seq, base.airship.orderSeq),
      crates,
      grandRewardGold: asNum(airRec?.grandRewardGold ?? airRec?.grand_reward_gold, base.airship.grandRewardGold),
      grandRewardStarDust: asNum(airRec?.grandRewardStarDust ?? airRec?.grand_reward_star_dust, base.airship.grandRewardStarDust),
      grandRewardGems: asNum(airRec?.grandRewardGems ?? airRec?.grand_reward_gems, base.airship.grandRewardGems),
      grandRewardXp: asNum(airRec?.grandRewardXp ?? airRec?.grand_reward_xp, base.airship.grandRewardXp),
    },
    pets,
    activePetId: asStr(unwrapped.activePetId ?? unwrapped.active_pet_id, 'cloud_puppy'),
    discoveredPlants: normalizeBoolMap(unwrapped.discoveredPlants ?? unwrapped.discovered_plants),
    discoveredMutations: normalizeBoolMap(unwrapped.discoveredMutations ?? unwrapped.discovered_mutations),
    discoveredProducts: normalizeBoolMap(unwrapped.discoveredProducts ?? unwrapped.discovered_products),
    claimedAlmanacMilestones: normalizeBoolMap(
      unwrapped.claimedAlmanacMilestones ?? unwrapped.claimed_almanac_milestones,
    ),
    dailyDayKey: asNum(unwrapped.dailyDayKey ?? unwrapped.daily_day_key, base.dailyDayKey),
    dailyQuests,
    stats: {
      totalHarvests: asNum(statsRec.totalHarvests ?? statsRec.total_harvests, 0),
      rareHarvests: asNum(statsRec.rareHarvests ?? statsRec.rare_harvests, 0),
      hybridsBred: asNum(statsRec.hybridsBred ?? statsRec.hybrids_bred, 0),
      productsCrafted: asNum(statsRec.productsCrafted ?? statsRec.products_crafted, 0),
      airshipsLaunched: asNum(statsRec.airshipsLaunched ?? statsRec.airships_launched, 0),
      pestsCleared: asNum(statsRec.pestsCleared ?? statsRec.pests_cleared, 0),
      neighborsHelped: asNum(statsRec.neighborsHelped ?? statsRec.neighbors_helped, 0),
      stealsSucceeded: asNum(statsRec.stealsSucceeded ?? statsRec.steals_succeeded, 0),
      peakPotLevel: asNum(statsRec.peakPotLevel ?? statsRec.peak_pot_level, 0),
      totalGoldEarned: asNum(statsRec.totalGoldEarned ?? statsRec.total_gold_earned, 0),
    },
    prosperityScore: asNum(unwrapped.prosperityScore ?? unwrapped.prosperity_score, 0),
    appliedActionIds: Array.isArray(unwrapped.appliedActionIds)
      ? unwrapped.appliedActionIds.filter((x): x is string => typeof x === 'string')
      : [],
  };
  enforceGardenInvariants(state);
  if (state.prosperityScore <= 0) {
    state.prosperityScore = computeProsperityScore(state);
  }
  return state;
}

export function normalizeSkyGardenRoomGameState(raw: unknown): SkyGardenRoomGameState | null {
  const r = asRec(raw);
  if (!r || !Array.isArray(r.players)) return null;
  const mode = normalizeMode(r.mode, 'harvest_festival');
  const players: SkyGardenRoomPlayerState[] = r.players
    .map((item, idx): SkyGardenRoomPlayerState | null => {
      const p = asRec(item);
      if (!p) return null;
      const id = asStr(p.id, `p-${idx + 1}`);
      const displayName = asStr(p.displayName ?? p.display_name, `Người chơi ${idx + 1}`);
      const g = normalizeSkyGardenState(p.garden) ?? createGardenState(id, displayName, mode);
      const pt = asStr(p.playerType ?? p.player_type);
      const playerType: SkyGardenPlayerType =
        pt === 'user' || pt === 'bot' ? pt : 'guest';
      return {
        id,
        seatIndex: asNum(p.seatIndex ?? p.seat_index, idx),
        playerType,
        displayName,
        username: asStr(p.username) || undefined,
        avatarUrl: asStr(p.avatarUrl ?? p.avatar_url) || undefined,
        avatarSeed: asStr(p.avatarSeed ?? p.avatar_seed) || undefined,
        isBot: Boolean(p.isBot ?? p.is_bot),
        botDifficulty: (asStr(p.botDifficulty ?? p.bot_difficulty) as SkyGardenAIDifficulty) || undefined,
        eloBefore: asNum(p.eloBefore ?? p.elo_before, DEFAULT_ELO),
        garden: g,
      };
    })
    .filter((p): p is SkyGardenRoomPlayerState => p !== null);

  const rawStandings = Array.isArray(r.finalStandings ?? r.final_standings)
    ? ((r.finalStandings ?? r.final_standings) as unknown[])
    : [];
  const finalStandings: SkyGardenStanding[] = rawStandings
    .map((item, idx): SkyGardenStanding | null => {
      const s = asRec(item);
      if (!s) return null;
      const pt = asStr(s.playerType ?? s.player_type);
      return {
        playerId: asStr(s.playerId ?? s.player_id, `p-${idx + 1}`),
        playerType: pt === 'user' || pt === 'bot' ? pt : 'guest',
        displayName: asStr(s.displayName ?? s.display_name, `Người chơi ${idx + 1}`),
        seatIndex: asNum(s.seatIndex ?? s.seat_index, idx),
        isBot: Boolean(s.isBot ?? s.is_bot),
        placement: asNum(s.placement ?? s.rank, idx + 1),
        prosperityScore: asNum(s.prosperityScore ?? s.prosperity_score, 0),
        gold: asNum(s.gold, 0),
        level: asNum(s.level, 1),
        totalHarvests: asNum(s.totalHarvests ?? s.total_harvests, 0),
        rareHarvests: asNum(s.rareHarvests ?? s.rare_harvests, 0),
        hybridsBred: asNum(s.hybridsBred ?? s.hybrids_bred, 0),
        productsCrafted: asNum(s.productsCrafted ?? s.products_crafted, 0),
        airshipsLaunched: asNum(s.airshipsLaunched ?? s.airships_launched, 0),
        eloBefore: asNum(s.eloBefore ?? s.elo_before, DEFAULT_ELO),
        eloAfter: asNum(s.eloAfter ?? s.elo_after, DEFAULT_ELO),
        eloDelta: asNum(s.eloDelta ?? s.elo_delta, 0),
      };
    })
    .filter((s): s is SkyGardenStanding => s !== null);

  const rawEvents = Array.isArray(r.events) ? r.events : [];
  return {
    matchId: asStr(r.matchId ?? r.match_id, 'skygarden-match'),
    mode,
    phase: asStr(r.phase) === 'finished' ? 'finished' : 'playing',
    startedAtSec: asNum(r.startedAtSec ?? r.started_at_sec, 0),
    endsAtSec: asNum(r.endsAtSec ?? r.ends_at_sec, 0),
    lastTickSec: asNum(r.lastTickSec ?? r.last_tick_sec, 0),
    matchDurationSec: asNum(r.matchDurationSec ?? r.match_duration_sec, DEFAULT_MATCH_SEC),
    coopGoalScore: asNum(r.coopGoalScore ?? r.coop_goal_score, 0),
    coopTotalScore: asNum(r.coopTotalScore ?? r.coop_total_score, 0),
    coopCleared: Boolean(r.coopCleared ?? r.coop_cleared),
    players,
    winnerId: asStr(r.winnerId ?? r.winner_id) || undefined,
    isDraw: Boolean(r.isDraw ?? r.is_draw),
    endReason: asStr(r.endReason ?? r.end_reason) || undefined,
    finalStandings,
    events: rawEvents
      .map((ev, idx) => {
        const e = asRec(ev);
        if (!e) return null;
        return {
          seq: asNum(e.seq, idx + 1),
          type: asStr(e.type, 'event'),
          actorId: asStr(e.actorId ?? e.actor_id) || undefined,
          messageVi: asStr(e.messageVi ?? e.message_vi),
          timestamp: asNum(e.timestamp, 0),
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null),
    eventSeq: asNum(r.eventSeq ?? r.event_seq, rawEvents.length),
  };
}

export function normalizeSkyGardenRoomSnapshot(raw: unknown): SkyGardenRoomSnapshot | null {
  const r = asRec(raw);
  if (!r) return null;
  const unwrapped = asRec(r.room) ?? r;
  const id = asStr(unwrapped.id ?? unwrapped.roomId ?? unwrapped.room_id).trim();
  if (!id) return null;
  const rawPlayers = Array.isArray(unwrapped.players) ? unwrapped.players : [];
  const hostActorId = asStr(unwrapped.hostActorId ?? unwrapped.host_actor_id);
  const players: SkyGardenRoomLobbyPlayer[] = rawPlayers
    .map((item, idx): SkyGardenRoomLobbyPlayer | null => {
      const p = asRec(item);
      if (!p) return null;
      const pid = asStr(p.id ?? p.actorId ?? p.actor_id, `p-${idx + 1}`);
      const pt = asStr(p.playerType ?? p.player_type);
      return {
        id: pid,
        playerType: pt === 'user' || pt === 'bot' ? pt : 'guest',
        displayName: asStr(p.displayName ?? p.display_name, `Nông Dân ${idx + 1}`),
        isHost: Boolean(p.isHost ?? p.is_host ?? (hostActorId && pid === hostActorId)),
        isBot: Boolean(p.isBot ?? p.is_bot),
        ready: Boolean(p.ready ?? p.isReady ?? p.is_ready),
        connected: p.connected !== false,
        eloRating: typeof p.eloRating === 'number' ? p.eloRating : undefined,
      };
    })
    .filter((p): p is SkyGardenRoomLobbyPlayer => p !== null);

  const rawStatus = asStr(unwrapped.status, 'waiting');
  const status: 'waiting' | 'playing' | 'finished' =
    rawStatus === 'finished' ? 'finished' : rawStatus === 'playing' ? 'playing' : 'waiting';

  return {
    id,
    roomCode: asStr(unwrapped.roomCode ?? unwrapped.room_code, id.slice(0, 6).toUpperCase()),
    name: asStr(unwrapped.name) || undefined,
    mode: normalizeMode(unwrapped.mode, 'harvest_festival'),
    status,
    maxPlayers: Math.max(2, Math.min(4, asNum(unwrapped.maxPlayers ?? unwrapped.max_players, 4))),
    matchDurationSec: asNum(unwrapped.matchDurationSec ?? unwrapped.match_duration_sec, DEFAULT_MATCH_SEC),
    botDifficulty:
      (asStr(
        unwrapped.aiDifficulty ??
          unwrapped.ai_difficulty ??
          unwrapped.botDifficulty ??
          unwrapped.bot_difficulty,
      ) as SkyGardenAIDifficulty) || 'medium',
    botFill: unwrapped.botFill !== false,
    isPrivate: Boolean(unwrapped.isPrivate ?? unwrapped.is_private),
    hasPassword: Boolean(unwrapped.hasPassword ?? unwrapped.has_password),
    hostActorId,
    myActorId: asStr(unwrapped.myActorId ?? unwrapped.my_actor_id ?? r.myActorId) || undefined,
    isHost: typeof unwrapped.isHost === 'boolean' ? unwrapped.isHost : undefined,
    players,
    gameState: normalizeSkyGardenRoomGameState(unwrapped.gameState ?? unwrapped.game_state),
    verifiedResult: normalizeVerifiedResult(unwrapped.verifiedResult ?? unwrapped.verified_result),
    rematchRoomId: asStr(unwrapped.rematchRoomId ?? unwrapped.rematch_room_id) || undefined,
    updatedAt: asStr(unwrapped.updatedAt ?? unwrapped.updated_at) || undefined,
  };
}

export function normalizeNeighborSummary(raw: unknown): NeighborSummary | null {
  const r = asRec(raw);
  if (!r) return null;
  const targetId = asStr(r.targetId ?? r.target_id).trim();
  if (!targetId) return null;
  return {
    targetId,
    displayName: asStr(r.displayName ?? r.display_name, targetId),
    isNpc: Boolean(r.isNpc ?? r.is_npc),
    avatarSeed: asStr(r.avatarSeed ?? r.avatar_seed) || undefined,
    level: Math.max(1, asNum(r.level, 1)),
    unlockedTiers: Math.max(1, asNum(r.unlockedTiers ?? r.unlocked_tiers, 1)),
    prosperityScore: asNum(r.prosperityScore ?? r.prosperity_score, 0),
    ripePlots: asNum(r.ripePlots ?? r.ripe_plots, 0),
    pestPlots: asNum(r.pestPlots ?? r.pest_plots, 0),
    unwateredPlots: asNum(r.unwateredPlots ?? r.unwatered_plots, 0),
    activePetId: asStr(r.activePetId ?? r.active_pet_id) || undefined,
  };
}

function normalizeLeaderboardRow(
  raw: unknown,
  fallbackRank: number,
  isMyEntry = false,
): SkyGardenLeaderboardEntry | null {
  const r = asRec(raw);
  if (!r) return null;
  const playerId = asStr(r.playerId ?? r.player_id).trim();
  if (!playerId) return null;
  const eloRating = asNum(r.eloRating ?? r.elo_rating ?? r.elo, DEFAULT_ELO);
  const gamesPlayed = asNum(r.gamesPlayed ?? r.games_played ?? r.matchesPlayed ?? r.matches_played, 0);
  const wins = asNum(r.wins, 0);
  const losses = asNum(r.losses, Math.max(0, gamesPlayed - wins));
  const rank = isMyEntry
    ? normalizeRankNumber(r.rank, gamesPlayed > 0 ? fallbackRank : 0)
    : normalizeRankNumber(r.rank, fallbackRank);
  return {
    rank,
    playerType: asStr(r.playerType ?? r.player_type) === 'user' ? 'user' : 'guest',
    playerId,
    displayName: asStr(r.displayName ?? r.display_name, playerId),
    eloRating,
    rankTier: normalizeRankTier(r.rankTier ?? r.rank_tier, eloRating),
    gamesPlayed,
    wins,
    losses,
    winRate:
      typeof r.winRate === 'number'
        ? Math.round(r.winRate)
        : computeWinRate(wins, gamesPlayed),
    bestProsperity: asNum(r.bestProsperity ?? r.best_prosperity ?? r.bestScore, 0),
    totalHarvests: asNum(r.totalHarvests ?? r.total_harvests, 0),
    rareHarvests: asNum(r.rareHarvests ?? r.rare_harvests, 0),
    hybridsBred: asNum(r.hybridsBred ?? r.hybrids_bred, 0),
    productsCrafted: asNum(r.productsCrafted ?? r.products_crafted, 0),
    airshipsLaunched: asNum(r.airshipsLaunched ?? r.airships_launched, 0),
    bestLevel: Math.max(1, asNum(r.bestLevel ?? r.best_level, 1)),
    peakPotLevel: asNum(r.peakPotLevel ?? r.peak_pot_level, 0),
  };
}

export function normalizeSkyGardenLeaderboard(raw: unknown): {
  entries: SkyGardenLeaderboardEntry[];
  total: number;
  myEntry: SkyGardenLeaderboardEntry | null;
} {
  const r = asRec(raw);
  if (!r) return { entries: [], total: 0, myEntry: null };
  const rawList = Array.isArray(r.entries) ? r.entries : Array.isArray(r.items) ? r.items : [];
  const entries = rawList
    .map((item, idx) => normalizeLeaderboardRow(item, idx + 1, false))
    .filter((row): row is SkyGardenLeaderboardEntry => row !== null);
  const myEntry = normalizeLeaderboardRow(r.myEntry ?? r.my_entry, 0, true);
  const total = Math.max(entries.length, asNum(r.total, entries.length));
  return { entries, total, myEntry };
}

export function normalizeSkyGardenHistory(raw: unknown): SkyGardenMatchHistoryItem[] {
  const r = asRec(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(r?.items)
      ? r.items
      : Array.isArray(r?.matches)
        ? r.matches
        : [];
  return list
    .map((item, idx): SkyGardenMatchHistoryItem | null => {
      const m = asRec(item);
      if (!m) return null;
      return {
        id: asStr(m.id ?? m.matchId ?? m.match_id, `sg-hist-${idx}`),
        matchId: asStr(m.matchId ?? m.match_id ?? m.id, `sg-match-${idx}`),
        mode: normalizeMode(m.mode, 'zen_garden'),
        placement: Math.max(1, asNum(m.placement ?? m.rank, 1)),
        prosperityScore: asNum(m.prosperityScore ?? m.prosperity_score, 0),
        totalHarvests: asNum(m.totalHarvests ?? m.total_harvests, 0),
        hybridsBred: asNum(m.hybridsBred ?? m.hybrids_bred, 0),
        airshipsLaunched: asNum(m.airshipsLaunched ?? m.airships_launched, 0),
        eloDelta: asNum(m.eloDelta ?? m.elo_delta, 0),
        playedAt: asStr(
          m.finishedAt ??
            m.finished_at ??
            m.playedAt ??
            m.played_at ??
            m.createdAt ??
            m.created_at,
        ),
      };
    })
    .filter((m): m is SkyGardenMatchHistoryItem => m !== null);
}
