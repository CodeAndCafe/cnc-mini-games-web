import {
  computeWinRate,
  normalizeRankNumber,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';
import {
  computeProsperityScore,
  createGardenState,
  enforceGardenInvariants,
  generateAirshipOrder,
  hydrateGardenState,
} from '@/lib/minigame/skygarden/core';
import {
  DEFAULT_ELO,
  DEFAULT_MATCH_SEC,
  isValidSkyGardenMode,
  type NeighborSummary,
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

export function normalizeSkyGardenState(raw: unknown): SkyGardenState | null {
  const r = asRec(raw);
  if (!r) return null;
  const unwrapped = asRec(r.garden) ?? r;

  // Use v2 hydration first (handles both v1 48-plot and v2 80-plot payloads cleanly)
  const hydrated = hydrateGardenState(unwrapped);
  if (hydrated) {
    if (hydrated.airship.crates.length === 0) {
      hydrated.airship = generateAirshipOrder(
        hydrated.gardenSeed,
        hydrated.airship.orderSeq || 1,
        hydrated.unlockedTiers,
        hydrated.machines,
      );
    }
    enforceGardenInvariants(hydrated);
    if (hydrated.prosperityScore <= 0) {
      hydrated.prosperityScore = computeProsperityScore(hydrated);
    }
    return hydrated;
  }

  // Fallback for minimal/partial objects without full plots array
  const ownerId = asStr(unwrapped.ownerId ?? unwrapped.owner_id, 'player');
  const ownerName = asStr(unwrapped.ownerName ?? unwrapped.owner_name, 'Nông Dân Mây');
  const mode = normalizeMode(unwrapped.mode, 'zen_garden');
  const seed = asNum(unwrapped.gardenSeed ?? unwrapped.garden_seed, 0) >>> 0;
  const lastTickSec = asNum(
    unwrapped.lastTickSec ?? unwrapped.last_tick_sec,
    Math.floor(Date.now() / 1000),
  );
  const base = createGardenState(ownerId, ownerName, mode, seed, lastTickSec);
  const paddedPlots = Array.isArray(unwrapped.plots)
    ? Array.from({ length: TOTAL_PLOTS }, (_, idx) => unwrapped.plots && (unwrapped.plots as unknown[])[idx] ? (unwrapped.plots as unknown[])[idx] : base.plots[idx])
    : base.plots;
  const fallbackHydrated = hydrateGardenState({ ...unwrapped, plots: paddedPlots });
  if (!fallbackHydrated) return base;
  if (fallbackHydrated.airship.crates.length === 0) {
    fallbackHydrated.airship = base.airship;
  }
  enforceGardenInvariants(fallbackHydrated);
  if (fallbackHydrated.prosperityScore <= 0) {
    fallbackHydrated.prosperityScore = computeProsperityScore(fallbackHydrated);
  }
  return fallbackHydrated;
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
