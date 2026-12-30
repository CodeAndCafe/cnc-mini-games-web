import {
  BAU_CUA_MAX_PLAYERS,
  BAU_CUA_MIN_PLAYERS,
  BAU_CUA_MODE_CONFIGS,
  createEmptyBets,
  createInitialCharms,
} from '@/lib/minigame/baucua/rules';
import {
  type BauCuaBets,
  type BauCuaCharmInventory,
  type BauCuaFace,
  type BauCuaGameState,
  type BauCuaLeaderboardEntry,
  type BauCuaMatchHistoryItem,
  type BauCuaMode,
  type BauCuaPhase,
  type BauCuaPlayerState,
  type BauCuaRoomPlayer,
  type BauCuaRoomSnapshot,
  type BauCuaRoundEvent,
  type BauCuaRoundRecord,
  type BauCuaRoundSeatPayout,
  type BauCuaStanding,
  BAU_CUA_FACES,
  isValidBauCuaCharm,
  isValidBauCuaFace,
  isValidBauCuaMode,
  isValidBauCuaRoundEvent,
} from '@/lib/minigame/baucua/types';
import {
  computeWinRate,
  normalizeRankNumber,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';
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

function normalizeMode(raw: unknown): BauCuaMode {
  return isValidBauCuaMode(raw) ? raw : 'classic_tet';
}

function normalizeFace(raw: unknown, fallback: BauCuaFace = 'bau'): BauCuaFace {
  return isValidBauCuaFace(raw) ? raw : fallback;
}

function normalizeEvent(raw: unknown): BauCuaRoundEvent {
  return isValidBauCuaRoundEvent(raw) ? raw : 'none';
}

function normalizeBets(raw: unknown): BauCuaBets {
  const out = createEmptyBets();
  const r = asRec(raw);
  if (!r) return out;
  for (const face of BAU_CUA_FACES) {
    out[face] = Math.max(0, Math.floor(asNum(r[face], 0)));
  }
  return out;
}

function normalizeCharms(raw: unknown, enabled: boolean): BauCuaCharmInventory {
  const base = createInitialCharms(enabled);
  const r = asRec(raw);
  if (!r) return base;
  return {
    double_kim_bai: Math.max(0, Math.floor(asNum(r.double_kim_bai, base.double_kim_bai))),
    lucky_shield: Math.max(0, Math.floor(asNum(r.lucky_shield, base.lucky_shield))),
    lucky_charm: Math.max(0, Math.floor(asNum(r.lucky_charm, base.lucky_charm))),
  };
}

function normalizeDiceTuple(
  raw: unknown,
  hasRolled?: boolean,
): [BauCuaFace, BauCuaFace, BauCuaFace] | null {
  if (hasRolled === false) return null;
  if (!Array.isArray(raw) || raw.length < 3) return null;
  if (
    !isValidBauCuaFace(raw[0]) ||
    !isValidBauCuaFace(raw[1]) ||
    !isValidBauCuaFace(raw[2])
  ) {
    return null;
  }
  return [raw[0], raw[1], raw[2]];
}

function normalizeDealerSeatIndex(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const idx = Math.floor(raw);
  return idx >= 0 ? idx : null;
}

function normalizePayout(raw: unknown): BauCuaRoundSeatPayout | null {
  const r = asRec(raw);
  if (!r) return null;
  const playerId = asStr(r.playerId ?? r.player_id).trim();
  if (!playerId) return null;
  const wonFacesRaw = Array.isArray(r.wonFaces ?? r.won_faces)
    ? ((r.wonFaces ?? r.won_faces) as unknown[])
    : [];
  const wonFaces = wonFacesRaw.filter((f): f is BauCuaFace =>
    isValidBauCuaFace(f),
  );
  const charmRaw = r.usedCharm ?? r.used_charm ?? r.charmUsed ?? r.charm_used;
  const wagered = asNum(r.wagered ?? r.totalBet ?? r.total_bet, 0);
  const returned = asNum(r.returned, 0);
  const netDelta = asNum(r.netDelta ?? r.net_delta, 0);
  const baseProfit =
    r.baseProfit !== undefined || r.base_profit !== undefined
      ? asNum(r.baseProfit ?? r.base_profit, 0)
      : returned > 0
        ? returned - wagered
        : netDelta;
  return {
    playerId,
    displayName: asStr(r.displayName ?? r.display_name, playerId),
    isDealer: Boolean(r.isDealer ?? r.is_dealer),
    wagered,
    baseProfit,
    tripleBonus: asNum(r.tripleBonus ?? r.triple_bonus, 0),
    luckyMascotBonus: asNum(r.luckyMascotBonus ?? r.lucky_mascot_bonus, 0),
    charmBonus: asNum(r.charmBonus ?? r.charm_bonus, 0),
    streakBonus: asNum(r.streakBonus ?? r.streak_bonus, 0),
    shieldRefund: asNum(r.shieldRefund ?? r.shield_refund, 0),
    eventBonus: asNum(
      r.eventBonus ?? r.event_bonus ?? r.redEnvelopeBonus ?? r.red_envelope_bonus,
      0,
    ),
    jackpotShare: asNum(r.jackpotShare ?? r.jackpot_share, 0),
    dealerDelta: asNum(r.dealerDelta ?? r.dealer_delta, 0),
    netDelta,
    finalCoins: asNum(
      r.finalCoins ?? r.final_coins ?? r.coinsAfter ?? r.coins_after,
      0,
    ),
    wonFaces,
    usedCharm: isValidBauCuaCharm(charmRaw) ? charmRaw : null,
  };
}

function normalizeRoundRecord(
  raw: unknown,
  idx: number,
): BauCuaRoundRecord | null {
  const r = asRec(raw);
  if (!r) return null;
  const dice = normalizeDiceTuple(r.dice);
  if (!dice) return null;
  const rawPayoutsSource = r.seatPayouts ?? r.seat_payouts ?? r.settlements;
  const rawPayouts = Array.isArray(rawPayoutsSource) ? rawPayoutsSource : [];
  const seatPayouts = rawPayouts
    .map((p) => normalizePayout(p))
    .filter((p): p is BauCuaRoundSeatPayout => p !== null);
  const dealerSeatIndex = normalizeDealerSeatIndex(
    r.dealerSeatIndex ?? r.dealer_seat_index ?? r.dealerSeat ?? r.dealer_seat,
  );
  return {
    roundNumber: asNum(r.roundNumber ?? r.round_number ?? r.round, idx + 1),
    dice,
    isTriple: Boolean(
      r.isTriple ?? r.is_triple ?? (dice[0] === dice[1] && dice[1] === dice[2]),
    ),
    luckyMascot: normalizeFace(r.luckyMascot ?? r.lucky_mascot, 'bau'),
    event: normalizeEvent(r.event ?? r.roundEvent ?? r.round_event),
    dealerSeatIndex,
    jackpotPotBefore: asNum(r.jackpotPotBefore ?? r.jackpot_pot_before, 0),
    jackpotPotAfter: asNum(r.jackpotPotAfter ?? r.jackpot_pot_after, 0),
    jackpotTriggered: Boolean(r.jackpotTriggered ?? r.jackpot_triggered),
    seatPayouts,
  };
}

export function normalizeBauCuaGameState(
  raw: unknown,
): BauCuaGameState | null {
  const rec = asRec(raw);
  if (!rec || !Array.isArray(rec.players)) return null;

  const mode = normalizeMode(rec.mode);
  const modeCfg = BAU_CUA_MODE_CONFIGS[mode];
  const specRec = asRec(rec.spec);
  const rawPhase = asStr(rec.phase, 'betting');
  const phase: BauCuaPhase =
    rawPhase === 'finished' || rawPhase === 'match_over'
      ? 'finished'
      : rawPhase === 'round_result' ||
          rawPhase === 'reveal' ||
          rawPhase === 'settled'
        ? 'round_result'
        : rawPhase === 'peeking'
          ? 'peeking'
          : rawPhase === 'shaking'
            ? 'shaking'
            : 'betting';

  const rawStandings = Array.isArray(rec.standings)
    ? rec.standings
    : Array.isArray(rec.finalStandings)
      ? rec.finalStandings
      : [];
  const eloByPlayer = new Map<string, number>();
  const standings: BauCuaStanding[] = rawStandings
    .map((item, idx): BauCuaStanding | null => {
      const s = asRec(item);
      if (!s) return null;
      const pid = asStr(s.playerId ?? s.player_id, `p-${idx + 1}`);
      const eloDelta =
        typeof s.eloDelta === 'number'
          ? s.eloDelta
          : typeof s.elo_delta === 'number'
            ? s.elo_delta
            : undefined;
      if (eloDelta !== undefined) eloByPlayer.set(pid, eloDelta);
      return {
        playerId: pid,
        displayName: asStr(s.displayName ?? s.display_name, `Khách ${idx + 1}`),
        rank: asNum(s.rank ?? s.placement, idx + 1),
        finalCoins: asNum(s.finalCoins ?? s.final_coins, 0),
        netProfit: asNum(s.netProfit ?? s.net_profit, 0),
        roundsWon: asNum(s.roundsWon ?? s.rounds_won, 0),
        tripleHits: asNum(s.tripleHits ?? s.triple_hits, 0),
        jackpotsWon: asNum(s.jackpotsWon ?? s.jackpots_won, 0),
        dealerWins: asNum(s.dealerWins ?? s.dealer_wins, 0),
        bestRoundStreak: asNum(
          s.bestRoundStreak ?? s.best_round_streak ?? s.bestStreak ?? s.best_streak,
          0,
        ),
        rescuesUsed: asNum(s.rescuesUsed ?? s.rescues_used, 0),
        isBot: Boolean(s.isBot ?? s.is_bot),
        ...(eloDelta !== undefined ? { eloDelta } : {}),
      };
    })
    .filter((s): s is BauCuaStanding => s !== null);

  const startingCoins = asNum(
    rec.startingCoins ??
      rec.starting_coins ??
      specRec?.startingCoins ??
      specRec?.starting_coins,
    modeCfg.startingCoins,
  );
  const charmsEnabled =
    typeof specRec?.charmsEnabled === 'boolean'
      ? specRec.charmsEnabled
      : modeCfg.charms;

  const rawHistorySource =
    rec.roundHistory ?? rec.round_history ?? rec.rollHistory ?? rec.roll_history;
  const rawHistory = Array.isArray(rawHistorySource) ? rawHistorySource : [];
  const roundHistory = rawHistory
    .map((h, i) => normalizeRoundRecord(h, i))
    .filter((h): h is BauCuaRoundRecord => h !== null);

  const lastRoundRec = normalizeRoundRecord(
    rec.lastRound ?? rec.last_round,
    roundHistory.length,
  );
  if (
    lastRoundRec &&
    !roundHistory.some((h) => h.roundNumber === lastRoundRec.roundNumber)
  ) {
    roundHistory.push(lastRoundRec);
  }

  const latestRound = lastRoundRec ?? roundHistory[roundHistory.length - 1] ?? null;
  const latestPayoutByPlayer = new Map<string, BauCuaRoundSeatPayout>();
  if (latestRound) {
    for (const sp of latestRound.seatPayouts) {
      latestPayoutByPlayer.set(sp.playerId, sp);
    }
  }

  const players: BauCuaPlayerState[] = rec.players
    .map((item, idx): BauCuaPlayerState | null => {
      const p = asRec(item);
      if (!p) return null;
      const id = asStr(p.id, `p-${idx + 1}`);
      const coins = Math.max(0, asNum(p.coins, startingCoins));
      const rescuesUsed = Math.max(0, asNum(p.rescuesUsed ?? p.rescues_used, 0));
      const activeCharmRaw = p.activeCharm ?? p.active_charm;
      const charmFaceRaw = p.charmFace ?? p.charm_face;
      const eloDelta =
        typeof p.eloDelta === 'number' ? p.eloDelta : eloByPlayer.get(id);
      const explicitBreakdown = normalizePayout(
        p.lastRoundBreakdown ?? p.last_round_breakdown,
      );
      return {
        id,
        seatIndex: asNum(p.seatIndex ?? p.seat_index, idx),
        playerType:
          p.playerType === 'user' || p.playerType === 'bot'
            ? p.playerType
            : p.isBot
              ? 'bot'
              : 'guest',
        playerId: typeof p.playerId === 'string' ? p.playerId : null,
        displayName: asStr(p.displayName ?? p.display_name, `Người chơi ${idx + 1}`),
        isBot: Boolean(p.isBot ?? p.is_bot),
        coins,
        startingCoins: asNum(p.startingCoins ?? p.starting_coins, startingCoins),
        totalWagered: asNum(p.totalWagered ?? p.total_wagered, 0),
        totalReturned: asNum(p.totalReturned ?? p.total_returned, 0),
        netProfit: asNum(
          p.netProfit ?? p.net_profit,
          coins - startingCoins - rescuesUsed * 200,
        ),
        bets: normalizeBets(p.bets),
        lastBets: normalizeBets(
          p.lastBets ?? p.last_bets ?? p.lastRoundBets ?? p.last_round_bets,
        ),
        locked: Boolean(p.locked),
        activeCharm: isValidBauCuaCharm(activeCharmRaw) ? activeCharmRaw : null,
        charmFace: isValidBauCuaFace(charmFaceRaw) ? charmFaceRaw : null,
        charmsRemaining: normalizeCharms(
          p.charmsRemaining ??
            p.charms_remaining ??
            p.charmsLeft ??
            p.charms_left,
          charmsEnabled,
        ),
        roundStreak: asNum(p.roundStreak ?? p.round_streak, 0),
        bestRoundStreak: asNum(
          p.bestRoundStreak ??
            p.best_round_streak ??
            p.bestStreak ??
            p.best_streak,
          0,
        ),
        roundsWon: asNum(p.roundsWon ?? p.rounds_won, 0),
        tripleHits: asNum(p.tripleHits ?? p.triple_hits, 0),
        jackpotsWon: asNum(p.jackpotsWon ?? p.jackpots_won, 0),
        dealerWins: asNum(p.dealerWins ?? p.dealer_wins, 0),
        rescuesUsed,
        lastRoundDelta: asNum(
          p.lastRoundDelta ??
            p.last_round_delta ??
            p.lastRoundNet ??
            p.last_round_net,
          0,
        ),
        lastRoundBreakdown:
          explicitBreakdown ?? latestPayoutByPlayer.get(id) ?? null,
        ...(eloDelta !== undefined ? { eloDelta } : {}),
      };
    })
    .filter((p): p is BauCuaPlayerState => p !== null);

  if (players.length === 0) return null;

  const hasRolledRaw = rec.hasRolled ?? rec.has_rolled;
  const currentDice = normalizeDiceTuple(
    rec.currentDice ?? rec.current_dice,
    typeof hasRolledRaw === 'boolean' ? hasRolledRaw : undefined,
  );
  const dealerSeatIndex = normalizeDealerSeatIndex(
    rec.dealerSeatIndex ??
      rec.dealer_seat_index ??
      rec.dealerSeat ??
      rec.dealer_seat,
  );
  const roundEvent = normalizeEvent(
    rec.roundEvent ?? rec.round_event ?? rec.event,
  );
  const maxBetPerRound = asNum(
    rec.maxBetPerRound ??
      rec.max_bet_per_round ??
      specRec?.maxBetPerRound ??
      specRec?.max_bet_per_round,
    modeCfg.maxBetPerRound,
  );
  const winnerId =
    typeof rec.winnerId === 'string' && rec.winnerId.trim()
      ? rec.winnerId.trim()
      : null;

  return {
    matchId: asStr(rec.matchId ?? rec.id, 'baucua-online'),
    mode,
    phase,
    roundNumber: Math.max(
      1,
      asNum(rec.roundNumber ?? rec.round_number ?? rec.round, 1),
    ),
    totalRounds: Math.max(
      1,
      asNum(
        rec.totalRounds ??
          rec.total_rounds ??
          specRec?.totalRounds ??
          specRec?.total_rounds,
        modeCfg.totalRounds,
      ),
    ),
    startingCoins,
    minBet: asNum(
      rec.minBet ?? rec.min_bet ?? specRec?.minBet ?? specRec?.min_bet,
      modeCfg.minBet,
    ),
    maxBetPerRound,
    currentRoundMaxBet: asNum(
      rec.currentRoundMaxBet ??
        rec.current_round_max_bet ??
        rec.maxBetForRound ??
        rec.max_bet_for_round,
      roundEvent === 'super_finale' ? maxBetPerRound * 2 : maxBetPerRound,
    ),
    luckyMascot: normalizeFace(rec.luckyMascot ?? rec.lucky_mascot, 'bau'),
    roundEvent,
    dealerSeatIndex,
    jackpotPot: asNum(rec.jackpotPot ?? rec.jackpot_pot, modeCfg.startPot),
    currentDice,
    isTriple: Boolean(
      rec.isTriple ??
        rec.is_triple ??
        (currentDice &&
          currentDice[0] === currentDice[1] &&
          currentDice[1] === currentDice[2]),
    ),
    players,
    roundHistory,
    winnerId,
    isDraw: Boolean(rec.isDraw ?? rec.is_draw),
    standings,
    rngState: 0,
    eventSeq: asNum(rec.eventSeq ?? rec.event_seq, 1),
    startedAt: asStr(rec.startedAt ?? rec.started_at, new Date().toISOString()),
    finishedAt:
      typeof (rec.finishedAt ?? rec.finished_at) === 'string'
        ? asStr(rec.finishedAt ?? rec.finished_at)
        : null,
    ...(typeof (rec.endReason ?? rec.end_reason) === 'string' &&
    asStr(rec.endReason ?? rec.end_reason).trim()
      ? { endReason: asStr(rec.endReason ?? rec.end_reason).trim() }
      : {}),
  };
}

function normalizeRoomPlayer(raw: unknown, idx: number): BauCuaRoomPlayer | null {
  const r = asRec(raw);
  if (!r) return null;
  const id = asStr(r.id).trim();
  if (!id) return null;
  return {
    id,
    seatIndex: asNum(r.seatIndex ?? r.seat_index, idx),
    playerType:
      r.playerType === 'user' || r.playerType === 'bot'
        ? r.playerType
        : r.isBot
          ? 'bot'
          : 'guest',
    playerId: typeof r.playerId === 'string' ? r.playerId : null,
    displayName: asStr(r.displayName ?? r.display_name, `Khách ${idx + 1}`),
    isHost: Boolean(r.isHost ?? r.is_host),
    isBot: Boolean(r.isBot ?? r.is_bot),
    ready: r.ready === undefined ? true : Boolean(r.ready),
    connected: r.connected === undefined ? true : Boolean(r.connected),
  };
}

export function normalizeBauCuaRoomSnapshot(
  raw: unknown,
): BauCuaRoomSnapshot | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const rec = asRec(outer.room) ?? outer;
  const id = asStr(rec.id).trim();
  if (!id) return null;

  const rawPlayers = Array.isArray(rec.players) ? rec.players : [];
  const players = rawPlayers
    .map((p, i) => normalizeRoomPlayer(p, i))
    .filter((p): p is BauCuaRoomPlayer => p !== null);

  const statusRaw = asStr(rec.status, 'waiting');
  const status: BauCuaRoomSnapshot['status'] =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';

  const myActorRaw = rec.myActorId ?? outer.myActorId ?? rec.my_actor_id;
  const hostActorRaw = rec.hostActorId ?? rec.host_actor_id;
  const hostPlayerRaw = rec.hostPlayerId ?? rec.host_player_id;
  const isHostRaw = rec.isHost ?? outer.isHost;

  return {
    id,
    roomCode: asStr(
      rec.roomCode ?? rec.room_code,
      id.slice(0, 6).toUpperCase(),
    ),
    ...(typeof rec.name === 'string' && rec.name.trim()
      ? { name: rec.name.trim() }
      : {}),
    status,
    mode: normalizeMode(rec.mode),
    maxPlayers: Math.max(
      BAU_CUA_MIN_PLAYERS,
      Math.min(
        BAU_CUA_MAX_PLAYERS,
        asNum(rec.maxPlayers ?? rec.max_players, 4),
      ),
    ),
    isPrivate: Boolean(rec.isPrivate ?? rec.is_private),
    hasPassword: Boolean(rec.hasPassword ?? rec.has_password),
    ...(typeof (rec.botFill ?? rec.bot_fill) === 'boolean'
      ? { botFill: Boolean(rec.botFill ?? rec.bot_fill) }
      : {}),
    hostActorId: asStr(hostActorRaw, players[0]?.id ?? ''),
    ...(typeof hostPlayerRaw === 'string' && hostPlayerRaw.trim()
      ? { hostPlayerId: hostPlayerRaw.trim() }
      : {}),
    myActorId:
      typeof myActorRaw === 'string' && myActorRaw.trim()
        ? myActorRaw.trim()
        : null,
    ...(typeof isHostRaw === 'boolean' ? { isHost: isHostRaw } : {}),
    version: asNum(rec.version, 1),
    rematchRoomId:
      typeof rec.rematchRoomId === 'string' && rec.rematchRoomId.trim()
        ? rec.rematchRoomId.trim()
        : null,
    players,
    gameState: normalizeBauCuaGameState(rec.gameState ?? rec.game_state),
    verifiedResult: normalizeVerifiedResult(
      rec.verifiedResult ?? rec.verified_result ?? outer.verifiedResult,
    ),
    createdAt: asStr(rec.createdAt ?? rec.created_at, new Date().toISOString()),
    updatedAt: asStr(rec.updatedAt ?? rec.updated_at, new Date().toISOString()),
  };
}

export function normalizeBauCuaLeaderboard(raw: unknown): {
  entries: BauCuaLeaderboardEntry[];
  total: number;
  myEntry: BauCuaLeaderboardEntry | null;
} {
  const rec = asRec(raw);
  if (!rec) return { entries: [], total: 0, myEntry: null };
  const list = Array.isArray(rec.entries)
    ? rec.entries
    : Array.isArray(rec.items)
      ? rec.items
      : [];

  const parseEntry = (
    item: unknown,
    fallbackRank: number,
  ): BauCuaLeaderboardEntry | null => {
    const r = asRec(item);
    if (!r) return null;
    const playerId = asStr(r.playerId ?? r.player_id).trim();
    if (!playerId) return null;
    const eloRating = asNum(r.eloRating ?? r.elo_rating, 1200);
    const gamesPlayed = asNum(
      r.gamesPlayed ?? r.games_played ?? r.matchesPlayed ?? r.matches_played,
      0,
    );
    const wins = asNum(r.wins, 0);
    return {
      rank: normalizeRankNumber(r.rank, fallbackRank),
      playerType:
        r.playerType === 'user' || r.player_type === 'user' ? 'user' : 'guest',
      playerId,
      displayName: asStr(r.displayName ?? r.display_name, 'Đại Gia Xuân'),
      username: typeof r.username === 'string' ? r.username : null,
      eloRating,
      peakElo: Math.max(eloRating, asNum(r.peakElo ?? r.peak_elo, eloRating)),
      gamesPlayed,
      wins,
      losses: asNum(r.losses, Math.max(0, gamesPlayed - wins)),
      winRate:
        typeof r.winRate === 'number' && Number.isFinite(r.winRate)
          ? r.winRate
          : computeWinRate(wins, gamesPlayed),
      currentStreak: asNum(r.currentStreak ?? r.current_streak, 0),
      bestStreak: asNum(r.bestStreak ?? r.best_streak, 0),
      bestCoins: asNum(r.bestCoins ?? r.best_coins, 0),
      totalProfit: asNum(r.totalProfit ?? r.total_profit, 0),
      tripleHits: asNum(r.tripleHits ?? r.triple_hits, 0),
      jackpotsWon: asNum(r.jackpotsWon ?? r.jackpots_won, 0),
      dealerWins: asNum(r.dealerWins ?? r.dealer_wins, 0),
      classicWins: asNum(r.classicWins ?? r.classic_wins, 0),
      festivalWins: asNum(r.festivalWins ?? r.festival_wins, 0),
      dealerDuelWins: asNum(r.dealerDuelWins ?? r.dealer_duel_wins, 0),
      rankTier: normalizeRankTier(r.rankTier ?? r.rank_tier, eloRating),
    };
  };

  const offset = asNum(rec.offset, 0);
  const entries = list
    .map((item, idx) => parseEntry(item, offset + idx + 1))
    .filter((e): e is BauCuaLeaderboardEntry => e !== null);
  const myEntry = parseEntry(rec.myEntry ?? rec.my_entry, 0);
  return {
    entries,
    total: asNum(rec.total, entries.length),
    myEntry,
  };
}

export function normalizeBauCuaHistory(raw: unknown): BauCuaMatchHistoryItem[] {
  const rec = asRec(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(rec?.matches)
      ? rec.matches
      : Array.isArray(rec?.items)
        ? rec.items
        : [];
  return list
    .map((item): BauCuaMatchHistoryItem | null => {
      const r = asRec(item);
      if (!r) return null;
      const id = asStr(r.id ?? r.matchId ?? r.match_id).trim();
      if (!id) return null;
      return {
        id,
        mode: normalizeMode(r.mode),
        winnerName: asStr(r.winnerName ?? r.winner_name, 'Đại Gia Xuân'),
        placement: asNum(r.placement, 1),
        finalCoins: asNum(r.finalCoins ?? r.final_coins, 0),
        netProfit: asNum(r.netProfit ?? r.net_profit, 0),
        tripleHits: asNum(r.tripleHits ?? r.triple_hits, 0),
        jackpotsWon: asNum(r.jackpotsWon ?? r.jackpots_won, 0),
        eloDelta: asNum(r.eloDelta ?? r.elo_delta, 0),
        durationSec: asNum(r.durationSec ?? r.duration_sec, 0),
        finishedAt: asStr(
          r.finishedAt ?? r.finished_at,
          new Date().toISOString(),
        ),
      };
    })
    .filter((h): h is BauCuaMatchHistoryItem => h !== null);
}
