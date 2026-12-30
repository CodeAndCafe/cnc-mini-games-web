import {
  BAU_CUA_BOT_PROFILES,
  BAU_CUA_CHIPS,
  BAU_CUA_MAX_PLAYERS,
  BAU_CUA_MIN_PLAYERS,
  BAU_CUA_MODE_CONFIGS,
  BAU_CUA_RESCUE_STIPEND,
  BAU_CUA_RESCUE_THRESHOLD,
  cloneBets,
  computeFaceHotColdStats,
  createEmptyBets,
  createInitialCharms,
  getDealerSeatIndex,
  getRoundEvent,
  getRoundMaxBet,
  settleBauCuaRound,
  sumBets,
} from '@/lib/minigame/baucua/rules';
import {
  type BauCuaActionPayload,
  type BauCuaFace,
  type BauCuaGameState,
  type BauCuaLocalLaunchConfig,
  type BauCuaPlayerState,
  type BauCuaStanding,
  BAU_CUA_FACES,
  isValidBauCuaCharm,
  isValidBauCuaFace,
} from '@/lib/minigame/baucua/types';

function nextRng(seed: number): number {
  let x = seed | 0;
  if (x === 0) x = 0x6d2b79f5;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

function randFloat(state: { rng: number }): number {
  state.rng = nextRng(state.rng);
  return state.rng / 0x100000000;
}

function randInt(state: { rng: number }, maxExclusive: number): number {
  return Math.floor(randFloat(state) * maxExclusive);
}

function pickRandomFace(state: { rng: number }): BauCuaFace {
  return BAU_CUA_FACES[randInt(state, BAU_CUA_FACES.length)];
}

export function computeBauCuaStandings(
  state: BauCuaGameState,
): BauCuaStanding[] {
  const sorted = [...state.players].sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    if (b.netProfit !== a.netProfit) return b.netProfit - a.netProfit;
    if (b.tripleHits !== a.tripleHits) return b.tripleHits - a.tripleHits;
    if (b.roundsWon !== a.roundsWon) return b.roundsWon - a.roundsWon;
    return a.seatIndex - b.seatIndex;
  });

  return sorted.map((p, idx) => ({
    playerId: p.id,
    displayName: p.displayName,
    rank: idx + 1,
    finalCoins: p.coins,
    netProfit: p.netProfit,
    roundsWon: p.roundsWon,
    tripleHits: p.tripleHits,
    jackpotsWon: p.jackpotsWon,
    dealerWins: p.dealerWins,
    bestRoundStreak: p.bestRoundStreak,
    rescuesUsed: p.rescuesUsed,
    isBot: p.isBot,
    ...(p.eloDelta !== undefined ? { eloDelta: p.eloDelta } : {}),
  }));
}

export function createBauCuaMatch(
  config: BauCuaLocalLaunchConfig,
): BauCuaGameState {
  const modeCfg = BAU_CUA_MODE_CONFIGS[config.mode];
  const playerCount = Math.max(
    BAU_CUA_MIN_PLAYERS,
    Math.min(BAU_CUA_MAX_PLAYERS, Math.floor(config.playerCount || 4)),
  );
  const initialSeed =
    config.seed !== undefined
      ? config.seed >>> 0 || 1337
      : (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0 || 1337;
  const rng = { rng: initialSeed };

  const players: BauCuaPlayerState[] = [];
  players.push({
    id: 'p1',
    seatIndex: 0,
    playerType: config.isGuest ? 'guest' : 'user',
    playerId: config.playerId ?? null,
    displayName: config.playerName.trim() || 'Khách Xuân',
    isBot: false,
    coins: modeCfg.startingCoins,
    startingCoins: modeCfg.startingCoins,
    totalWagered: 0,
    totalReturned: 0,
    netProfit: 0,
    bets: createEmptyBets(),
    lastBets: createEmptyBets(),
    locked: false,
    activeCharm: null,
    charmFace: null,
    charmsRemaining: createInitialCharms(modeCfg.charms),
    roundStreak: 0,
    bestRoundStreak: 0,
    roundsWon: 0,
    tripleHits: 0,
    jackpotsWon: 0,
    dealerWins: 0,
    rescuesUsed: 0,
    lastRoundDelta: 0,
    lastRoundBreakdown: null,
  });

  for (let i = 1; i < playerCount; i += 1) {
    const profile = BAU_CUA_BOT_PROFILES[(i - 1) % BAU_CUA_BOT_PROFILES.length];
    players.push({
      id: `bot-${i}`,
      seatIndex: i,
      playerType: 'bot',
      playerId: null,
      displayName: profile.nameVi,
      isBot: true,
      botStyle: profile.style,
      coins: modeCfg.startingCoins,
      startingCoins: modeCfg.startingCoins,
      totalWagered: 0,
      totalReturned: 0,
      netProfit: 0,
      bets: createEmptyBets(),
      lastBets: createEmptyBets(),
      locked: false,
      activeCharm: null,
      charmFace: null,
      charmsRemaining: createInitialCharms(modeCfg.charms),
      roundStreak: 0,
      bestRoundStreak: 0,
      roundsWon: 0,
      tripleHits: 0,
      jackpotsWon: 0,
      dealerWins: 0,
      rescuesUsed: 0,
      lastRoundDelta: 0,
      lastRoundBreakdown: null,
    });
  }

  const luckyMascot = pickRandomFace(rng);
  const roundEvent = getRoundEvent(config.mode, 1, modeCfg.totalRounds);
  const currentRoundMaxBet = getRoundMaxBet(config.mode, roundEvent);
  const dealerSeatIndex = getDealerSeatIndex(config.mode, 1, playerCount);

  return {
    matchId: `bc-${initialSeed.toString(36)}-${playerCount}`,
    mode: config.mode,
    phase: 'betting',
    roundNumber: 1,
    totalRounds: modeCfg.totalRounds,
    startingCoins: modeCfg.startingCoins,
    minBet: modeCfg.minBet,
    maxBetPerRound: modeCfg.maxBetPerRound,
    currentRoundMaxBet,
    luckyMascot,
    roundEvent,
    dealerSeatIndex,
    jackpotPot: modeCfg.startPot,
    currentDice: null,
    isTriple: false,
    players,
    roundHistory: [],
    winnerId: null,
    isDraw: false,
    standings: [],
    rngState: rng.rng,
    eventSeq: 1,
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };
}

function chooseBotFacesAndBets(
  player: BauCuaPlayerState,
  state: BauCuaGameState,
  rng: { rng: number },
): {
  bets: BauCuaPlayerState['bets'];
  coinsLeft: number;
  activeCharm: BauCuaPlayerState['activeCharm'];
  charmFace: BauCuaPlayerState['charmFace'];
} {
  const modeCfg = BAU_CUA_MODE_CONFIGS[state.mode];
  const maxAllowed = Math.min(player.coins, state.currentRoundMaxBet);
  const bets = createEmptyBets();
  if (maxAllowed < state.minBet) {
    return { bets, coinsLeft: player.coins, activeCharm: null, charmFace: null };
  }

  const style = player.botStyle ?? 'balanced';
  const freq = computeFaceHotColdStats(state.roundHistory);
  const hotFaces = freq.filter((s) => s.status === 'hot').map((s) => s.face);
  const coldFaces = freq.filter((s) => s.status === 'cold').map((s) => s.face);

  let budgetRatio = 0.35;
  let tileCount = 2;
  switch (style) {
    case 'high_roller':
      budgetRatio = 0.65;
      tileCount = 2;
      break;
    case 'triple_hunter':
      budgetRatio = 0.55;
      tileCount = 1;
      break;
    case 'cautious':
      budgetRatio = 0.25;
      tileCount = 3;
      break;
    case 'lucky_chaser':
      budgetRatio = 0.45;
      tileCount = 2;
      break;
    case 'hot_streak':
      budgetRatio = player.roundStreak >= 2 ? 0.6 : 0.35;
      tileCount = 2;
      break;
    case 'contrarian':
      budgetRatio = 0.4;
      tileCount = 2;
      break;
    default:
      budgetRatio = 0.4;
      tileCount = 2;
      break;
  }

  if (state.roundEvent === 'super_finale') {
    budgetRatio = Math.min(0.85, budgetRatio + 0.25);
  }

  const rawBudget = Math.max(
    state.minBet,
    Math.min(maxAllowed, Math.floor((maxAllowed * budgetRatio) / 50) * 50),
  );
  const picked: BauCuaFace[] = [];

  if (style === 'lucky_chaser' && modeCfg.luckyMascot) {
    picked.push(state.luckyMascot);
  } else if (style === 'hot_streak' && hotFaces.length > 0) {
    picked.push(hotFaces[randInt(rng, hotFaces.length)]);
  } else if (style === 'contrarian' && coldFaces.length > 0) {
    picked.push(coldFaces[randInt(rng, coldFaces.length)]);
  }

  while (picked.length < tileCount) {
    const candidate = pickRandomFace(rng);
    if (!picked.includes(candidate)) picked.push(candidate);
  }

  let remaining = rawBudget;
  let idx = 0;
  while (remaining >= state.minBet) {
    const face = picked[idx % picked.length];
    const affordableChips = BAU_CUA_CHIPS.filter((c) => c <= remaining);
    const chip =
      affordableChips[randInt(rng, affordableChips.length)] ?? state.minBet;
    bets[face] += chip;
    remaining -= chip;
    idx += 1;
  }

  const spent = sumBets(bets);
  let activeCharm: BauCuaPlayerState['activeCharm'] = null;
  let charmFace: BauCuaPlayerState['charmFace'] = null;

  if (modeCfg.charms && spent > 0) {
    const isLate = state.roundNumber >= state.totalRounds - 1;
    if (
      (state.roundEvent === 'super_finale' || isLate) &&
      player.charmsRemaining.double_kim_bai > 0
    ) {
      activeCharm = 'double_kim_bai';
    } else if (
      spent >= 250 &&
      player.charmsRemaining.lucky_shield > 0 &&
      randFloat(rng) < 0.35
    ) {
      activeCharm = 'lucky_shield';
    } else if (
      player.charmsRemaining.lucky_charm > 0 &&
      (state.roundEvent === 'golden_die' || randFloat(rng) < 0.28)
    ) {
      activeCharm = 'lucky_charm';
      charmFace = picked[0];
    }
  }

  return {
    bets,
    coinsLeft: player.coins - spent,
    activeCharm,
    charmFace,
  };
}

export function applyBauCuaBotBets(state: BauCuaGameState): BauCuaGameState {
  if (state.phase !== 'betting') return state;
  const rng = { rng: state.rngState };
  const players = state.players.map((p) => {
    if (!p.isBot || p.locked) return p;
    if (state.dealerSeatIndex !== null && p.seatIndex === state.dealerSeatIndex) {
      return { ...p, locked: true };
    }
    const existing = sumBets(p.bets);
    if (existing > 0) {
      return { ...p, locked: true };
    }
    const decision = chooseBotFacesAndBets(p, state, rng);
    return {
      ...p,
      bets: decision.bets,
      coins: decision.coinsLeft,
      activeCharm: decision.activeCharm,
      charmFace: decision.charmFace,
      locked: true,
    };
  });

  return {
    ...state,
    players,
    rngState: rng.rng,
    eventSeq: state.eventSeq + 1,
  };
}

export interface BauCuaActionResult {
  ok: boolean;
  state: BauCuaGameState;
  error?: string;
}

export function applyBauCuaAction(
  state: BauCuaGameState,
  actorId: string,
  action: BauCuaActionPayload,
): BauCuaActionResult {
  if (state.phase === 'finished') {
    return { ok: false, state, error: 'Trận Bầu Cua đã kết thúc.' };
  }

  const playerIdx = state.players.findIndex((p) => p.id === actorId);
  if (playerIdx === -1) {
    return { ok: false, state, error: 'Không tìm thấy người chơi trong bàn.' };
  }
  const player = state.players[playerIdx];
  const isDealer =
    state.dealerSeatIndex !== null &&
    player.seatIndex === state.dealerSeatIndex;

  if (action.type === 'bet') {
    if (state.phase !== 'betting') {
      return { ok: false, state, error: 'Hiện không ở giai đoạn đặt cược.' };
    }
    if (isDealer) {
      return {
        ok: false,
        state,
        error: 'Bạn đang làm Nhà Cái ván này, hãy nhấn Lắc Bát để mở thưởng!',
      };
    }
    if (player.locked) {
      return { ok: false, state, error: 'Bạn đã chốt cược ván này.' };
    }
    if (!isValidBauCuaFace(action.face)) {
      return { ok: false, state, error: 'Mặt linh vật không hợp lệ.' };
    }
    const amount = Math.floor(action.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, state, error: 'Số Xu đặt cược không hợp lệ.' };
    }
    const currentTotal = sumBets(player.bets);
    const maxAdditional = Math.min(
      player.coins,
      Math.max(0, state.currentRoundMaxBet - currentTotal),
    );
    const actualAmount = Math.min(amount, maxAdditional);
    if (actualAmount <= 0) {
      return {
        ok: false,
        state,
        error:
          player.coins <= 0
            ? 'Bạn đã hết Xu khả dụng trong ván này.'
            : `Đã đạt hạn mức cược tối đa ${state.currentRoundMaxBet} Xu/ván.`,
      };
    }

    const nextBets = cloneBets(player.bets);
    nextBets[action.face] += actualAmount;
    const nextPlayers = [...state.players];
    nextPlayers[playerIdx] = {
      ...player,
      bets: nextBets,
      coins: player.coins - actualAmount,
    };
    return {
      ok: true,
      state: { ...state, players: nextPlayers, eventSeq: state.eventSeq + 1 },
    };
  }

  if (action.type === 'clear_bets') {
    if (state.phase !== 'betting') {
      return { ok: false, state, error: 'Không thể xóa cược khi đã lắc bát.' };
    }
    if (player.locked) {
      return { ok: false, state, error: 'Bạn đã chốt cược ván này.' };
    }
    const refund = sumBets(player.bets);
    const nextPlayers = [...state.players];
    nextPlayers[playerIdx] = {
      ...player,
      bets: createEmptyBets(),
      coins: player.coins + refund,
    };
    return {
      ok: true,
      state: { ...state, players: nextPlayers, eventSeq: state.eventSeq + 1 },
    };
  }

  if (action.type === 'repeat_bets') {
    if (state.phase !== 'betting' || isDealer || player.locked) {
      return { ok: false, state, error: 'Không thể đặt lại cược lúc này.' };
    }
    const prevTotal = sumBets(player.lastBets);
    if (prevTotal <= 0) {
      return { ok: false, state, error: 'Chưa có mức cược của ván trước.' };
    }
    const restoredCoins = player.coins + sumBets(player.bets);
    const nextBets = createEmptyBets();
    let spent = 0;
    for (const face of BAU_CUA_FACES) {
      const want = player.lastBets[face];
      if (want <= 0) continue;
      const roomLeft = Math.min(
        restoredCoins - spent,
        state.currentRoundMaxBet - spent,
      );
      const take = Math.min(want, roomLeft);
      if (take > 0) {
        nextBets[face] = take;
        spent += take;
      }
    }
    if (spent <= 0) {
      return { ok: false, state, error: 'Không đủ Xu để đặt lại cược.' };
    }
    const nextPlayers = [...state.players];
    nextPlayers[playerIdx] = {
      ...player,
      bets: nextBets,
      coins: restoredCoins - spent,
    };
    return {
      ok: true,
      state: { ...state, players: nextPlayers, eventSeq: state.eventSeq + 1 },
    };
  }

  if (action.type === 'use_charm') {
    const modeCfg = BAU_CUA_MODE_CONFIGS[state.mode];
    if (!modeCfg.charms) {
      return {
        ok: false,
        state,
        error: 'Chế độ này không dùng Thẻ Phép Tết.',
      };
    }
    if (state.phase !== 'betting' || isDealer || player.locked) {
      return { ok: false, state, error: 'Không thể kích hoạt Thẻ Phép lúc này.' };
    }
    if (!isValidBauCuaCharm(action.charm)) {
      return { ok: false, state, error: 'Thẻ Phép không hợp lệ.' };
    }
    if (player.charmsRemaining[action.charm] <= 0) {
      return { ok: false, state, error: 'Bạn đã dùng hết Thẻ Phép này.' };
    }
    if (action.charm === 'lucky_charm' && !isValidBauCuaFace(action.face)) {
      return {
        ok: false,
        state,
        error: 'Vui lòng chọn 1 linh vật cho Bùa Linh Vật.',
      };
    }
    // Clicking the same non-face charm again toggles it off before reveal
    const togglingOff =
      player.activeCharm === action.charm &&
      (action.charm !== 'lucky_charm' || player.charmFace === action.face);
    const nextPlayers = [...state.players];
    nextPlayers[playerIdx] = {
      ...player,
      activeCharm: togglingOff ? null : action.charm,
      charmFace: togglingOff
        ? null
        : action.charm === 'lucky_charm'
          ? (action.face ?? null)
          : null,
    };
    return {
      ok: true,
      state: { ...state, players: nextPlayers, eventSeq: state.eventSeq + 1 },
    };
  }

  if (action.type === 'lock_bets') {
    if (state.phase !== 'betting') {
      return { ok: false, state, error: 'Hiện không ở pha đặt cược.' };
    }
    const nextPlayers = [...state.players];
    nextPlayers[playerIdx] = { ...player, locked: true };
    const nextState = applyBauCuaBotBets({
      ...state,
      players: nextPlayers,
      eventSeq: state.eventSeq + 1,
    });
    return { ok: true, state: nextState };
  }

  if (action.type === 'shake_reveal') {
    if (state.phase !== 'betting') {
      return { ok: false, state, error: 'Bát đã được lắc trong ván này.' };
    }
    const prepared = applyBauCuaBotBets(state);
    const rng = { rng: prepared.rngState };
    const dice: [BauCuaFace, BauCuaFace, BauCuaFace] = [
      pickRandomFace(rng),
      pickRandomFace(rng),
      pickRandomFace(rng),
    ];

    const settled = settleBauCuaRound({
      mode: prepared.mode,
      roundNumber: prepared.roundNumber,
      dice,
      luckyMascot: prepared.luckyMascot,
      roundEvent: prepared.roundEvent,
      dealerSeatIndex: prepared.dealerSeatIndex,
      jackpotPot: prepared.jackpotPot,
      players: prepared.players,
    });

    const nextHistory = [...prepared.roundHistory, settled.roundRecord];
    const nextState: BauCuaGameState = {
      ...prepared,
      phase: 'round_result',
      currentDice: dice,
      isTriple: settled.isTriple,
      jackpotPot: settled.jackpotPotAfter,
      players: settled.players,
      roundHistory: nextHistory,
      rngState: rng.rng,
      eventSeq: prepared.eventSeq + 1,
    };
    return { ok: true, state: nextState };
  }

  if (action.type === 'next_round') {
    if (state.phase !== 'round_result') {
      return { ok: false, state, error: 'Chưa hoàn tất mở bát ván hiện tại.' };
    }

    if (state.roundNumber >= state.totalRounds) {
      const standings = computeBauCuaStandings(state);
      const top = standings[0];
      const second = standings[1];
      const isDraw = Boolean(
        top &&
          second &&
          top.finalCoins === second.finalCoins &&
          top.netProfit === second.netProfit &&
          top.tripleHits === second.tripleHits &&
          top.roundsWon === second.roundsWon,
      );
      const finishedState: BauCuaGameState = {
        ...state,
        phase: 'finished',
        winnerId: isDraw ? null : (top?.playerId ?? null),
        isDraw,
        standings,
        finishedAt: new Date().toISOString(),
        endReason: 'all_rounds_completed',
        eventSeq: state.eventSeq + 1,
      };
      return { ok: true, state: finishedState };
    }

    const nextRoundNum = state.roundNumber + 1;
    const rng = { rng: state.rngState };
    const nextLuckyMascot = pickRandomFace(rng);
    const nextEvent = getRoundEvent(state.mode, nextRoundNum, state.totalRounds);
    const nextMaxBet = getRoundMaxBet(state.mode, nextEvent);
    const nextDealer = getDealerSeatIndex(
      state.mode,
      nextRoundNum,
      state.players.length,
    );

    // Rescue Stipend (Phát Lộc Cứu Trợ): before non-final next round, any seat < 50 Xu gets +200 Xu
    const isNextRoundFinal = nextRoundNum === state.totalRounds;
    const rescuedPlayers = state.players.map((p) => {
      if (!isNextRoundFinal && p.coins < BAU_CUA_RESCUE_THRESHOLD) {
        const nextRescues = p.rescuesUsed + 1;
        const nextCoins = p.coins + BAU_CUA_RESCUE_STIPEND;
        return {
          ...p,
          coins: nextCoins,
          rescuesUsed: nextRescues,
          netProfit:
            nextCoins - p.startingCoins - nextRescues * BAU_CUA_RESCUE_STIPEND,
          lastRoundDelta: 0,
          lastRoundBreakdown: null,
        };
      }
      return {
        ...p,
        lastRoundDelta: 0,
        lastRoundBreakdown: null,
      };
    });

    return {
      ok: true,
      state: {
        ...state,
        phase: 'betting',
        roundNumber: nextRoundNum,
        luckyMascot: nextLuckyMascot,
        roundEvent: nextEvent,
        currentRoundMaxBet: nextMaxBet,
        dealerSeatIndex: nextDealer,
        players: rescuedPlayers,
        rngState: rng.rng,
        eventSeq: state.eventSeq + 1,
      },
    };
  }

  return { ok: false, state, error: 'Hành động không được hỗ trợ.' };
}
