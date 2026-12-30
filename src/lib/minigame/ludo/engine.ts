import {
  computeLegalMoves,
  countLockedHorses,
  findOpponentHorsesOnTrack,
  getNextCrownTarget,
  hasOwnHorseOnTrack,
  isDoubleOrOneSix,
  isSafeTrackTile,
  isStrictDouble,
} from '@/lib/minigame/ludo/rules';
import {
  type LudoColor,
  type LudoGameEvent,
  type LudoGameState,
  type LudoHorseState,
  type LudoLocalLaunchConfig,
  type LudoLuckyEffect,
  type LudoMovePathStep,
  type LudoPlayerState,
  type LudoStanding,
  getSeatColorsForCount,
  LUDO_BOOST_TILES,
  LUDO_HORSES_PER_PLAYER,
  LUDO_LUCKY_TILES,
  LUDO_START_TRACK,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';

const BOT_NAMES: readonly string[] = [
  'Chiến Mã AI Alpha',
  'Kỵ Sĩ Gió AI',
  'Hiệp Sĩ Bàn Cờ AI',
];

const LUCKY_EFFECTS: readonly LudoLuckyEffect[] = [
  'bonus_turn',
  'shield',
  'boost2',
  'jackpot',
];

function nextLudoRng(state: LudoGameState): number {
  let t = (state.rngState + 0x6d2b79f5) | 0;
  state.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function rollSingleDie(state: LudoGameState): number {
  return Math.floor(nextLudoRng(state) * 6) + 1;
}

function emitEvent(
  state: LudoGameState,
  evt: Omit<LudoGameEvent, 'seq'>,
): LudoGameEvent {
  state.eventSeq += 1;
  const full: LudoGameEvent = { seq: state.eventSeq, ...evt };
  state.lastEvents.push(full);
  if (state.lastEvents.length > 48) {
    state.lastEvents.splice(0, state.lastEvents.length - 48);
  }
  return full;
}

function createHorses(color: LudoColor): LudoHorseState[] {
  return Array.from({ length: LUDO_HORSES_PER_PLAYER }, (_, idx) => ({
    horseIndex: idx,
    color,
    location: 'stable',
    trackPos: -1,
    stepsFromStart: -1,
    homeRank: 0,
    locked: false,
    shielded: false,
  }));
}

export function createLudoMatch(config: LudoLocalLaunchConfig): LudoGameState {
  const seed = config.seed ?? (Math.floor(Date.now() % 2147483647) || 2026);
  const baseColors = [...getSeatColorsForCount(config.playerCount)];
  if (config.playerColor && baseColors.includes(config.playerColor)) {
    const idx = baseColors.indexOf(config.playerColor);
    const [picked] = baseColors.splice(idx, 1);
    baseColors.unshift(picked);
  }

  const players: LudoPlayerState[] = baseColors.map((color, idx) => {
    const isHuman = idx === 0;
    return {
      id: isHuman ? 'p1' : `bot-${idx}`,
      seatIndex: idx,
      playerType: isHuman ? (config.isGuest ? 'guest' : 'user') : 'bot',
      playerId: isHuman ? (config.playerId ?? null) : null,
      displayName: isHuman
        ? config.playerName || 'Kỵ Sĩ Khách'
        : BOT_NAMES[(idx - 1) % BOT_NAMES.length],
      color,
      isBot: !isHuman,
      botDifficulty: config.difficulty,
      horses: createHorses(color),
      horsesFinished: 0,
      captures: 0,
      timesCaptured: 0,
      doubleRolls: 0,
      score: 0,
    };
  });

  const nowIso = new Date().toISOString();
  return {
    matchId: `ludo-local-${seed}-${Math.floor(Math.random() * 1e6)}`,
    mode: config.mode,
    boardTheme: config.boardTheme,
    phase: 'waiting_roll',
    turnNumber: 1,
    currentTurnIndex: 0,
    currentPlayerId: players[0].id,
    currentColor: players[0].color,
    dice: [],
    usedDiceIndices: [],
    pendingBonusTurn: false,
    consecutiveDoubles: 0,
    turnDeadlineMs: Date.now() + 25_000,
    players,
    legalMoves: [],
    eventSeq: 0,
    lastEvents: [],
    winnerId: null,
    winnerColor: null,
    isDraw: false,
    standings: [],
    totalCaptures: 0,
    rngState: seed | 0,
    startedAt: nowIso,
    finishedAt: null,
  };
}

function advanceTurn(state: LudoGameState): void {
  const player = state.players[state.currentTurnIndex];
  if (state.pendingBonusTurn && player) {
    state.pendingBonusTurn = false;
    state.dice = [];
    state.usedDiceIndices = [];
    state.legalMoves = [];
    state.phase = 'waiting_roll';
    state.turnDeadlineMs = Date.now() + 25_000;
    emitEvent(state, {
      type: 'bonus_turn',
      playerId: player.id,
      color: player.color,
      text: '+1 LƯỢT!',
    });
    return;
  }

  state.consecutiveDoubles = 0;
  state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;
  const next = state.players[state.currentTurnIndex];
  state.currentPlayerId = next.id;
  state.currentColor = next.color;
  state.turnNumber += 1;
  state.dice = [];
  state.usedDiceIndices = [];
  state.legalMoves = [];
  state.phase = 'waiting_roll';
  state.turnDeadlineMs = Date.now() + 25_000;
}

export function computeLudoStandings(state: LudoGameState): LudoStanding[] {
  const sorted = [...state.players].sort((a, b) => {
    const aWin = state.winnerId && a.id === state.winnerId ? 1 : 0;
    const bWin = state.winnerId && b.id === state.winnerId ? 1 : 0;
    if (bWin !== aWin) return bWin - aWin;
    if (b.horsesFinished !== a.horsesFinished) {
      return b.horsesFinished - a.horsesFinished;
    }
    if (b.captures !== a.captures) return b.captures - a.captures;
    return b.score - a.score;
  });

  return sorted.map((p, idx) => ({
    playerId: p.id,
    displayName: p.displayName,
    color: p.color,
    rank: idx + 1,
    horsesFinished: p.horsesFinished,
    captures: p.captures,
    score: p.score,
    isBot: p.isBot,
  }));
}

function tryCaptureAtTrack(
  state: LudoGameState,
  attacker: LudoPlayerState,
  attackerHorseIndex: number,
  trackPos: number,
): boolean {
  if (isSafeTrackTile(trackPos)) return false;
  const opps = findOpponentHorsesOnTrack(state, attacker.color, trackPos);
  let capturedAny = false;

  for (const occupant of opps) {
    if (occupant.horse.shielded) continue;
    const victimPlayer = occupant.player;
    const victimHorse = occupant.horse;
    victimHorse.location = 'stable';
    victimHorse.trackPos = -1;
    victimHorse.stepsFromStart = -1;
    victimHorse.homeRank = 0;
    victimHorse.locked = false;
    victimHorse.shielded = false;

    attacker.captures += 1;
    attacker.score += 350;
    victimPlayer.timesCaptured += 1;
    state.totalCaptures += 1;
    state.pendingBonusTurn = true;
    capturedAny = true;

    emitEvent(state, {
      type: 'horse_capture',
      playerId: attacker.id,
      color: attacker.color,
      horseIndex: attackerHorseIndex,
      targetColor: victimPlayer.color,
      targetHorseIndex: victimHorse.horseIndex,
      fromTrack: trackPos,
      text: 'ĐÁ BAY!',
    });
  }
  return capturedAny;
}

function applyTurboBoostSteps(
  state: LudoGameState,
  player: LudoPlayerState,
  horse: LudoHorseState,
  extraSteps: number,
  isBoostTile: boolean,
): void {
  if (horse.location !== 'track' || extraSteps <= 0) return;

  // Match Go advanceHorseBonusSteps: find furthest valid final landing distance
  // d in 1..extraSteps (steps+d < 56, no own horse or shielded non-safe opponent
  // on final cell), then sweep & kick all unshielded opponents along 1..d!
  let bestDist = 0;
  for (let d = extraSteps; d >= 1; d -= 1) {
    if (horse.stepsFromStart + d >= LUDO_TRACK_LENGTH) continue;
    const landPos = (horse.trackPos + d) % LUDO_TRACK_LENGTH;
    if (hasOwnHorseOnTrack(player, landPos)) continue;
    const opps = findOpponentHorsesOnTrack(state, player.color, landPos);
    if (
      opps.length > 0 &&
      !isSafeTrackTile(landPos) &&
      opps.some((o) => o.horse.shielded)
    ) {
      continue;
    }
    bestDist = d;
    break;
  }
  if (bestDist <= 0) return;

  const fromTrack = horse.trackPos;
  const path: LudoMovePathStep[] = [];
  for (let s = 1; s <= bestDist; s += 1) {
    const pos = (fromTrack + s) % LUDO_TRACK_LENGTH;
    path.push({ zone: 'track', index: pos });
  }
  horse.stepsFromStart += bestDist;
  horse.trackPos = (fromTrack + bestDist) % LUDO_TRACK_LENGTH;
  player.score += bestDist * 25;

  emitEvent(state, {
    type: isBoostTile ? 'tile_boost' : 'horse_hop',
    playerId: player.id,
    color: player.color,
    horseIndex: horse.horseIndex,
    fromTrack,
    toTrack: horse.trackPos,
    path,
    text: `TĂNG TỐC +${bestDist}!`,
  });

  // Sweep-kick every unshielded opponent on non-Safe-Star cells traversed during boost!
  for (const step of path) {
    if (step.zone === 'track') {
      tryCaptureAtTrack(state, player, horse.horseIndex, step.index);
    }
  }
}

function maybeTriggerTurboSpecialTiles(
  state: LudoGameState,
  player: LudoPlayerState,
  horse: LudoHorseState,
): void {
  if (state.mode !== 'turbo_arcade' || horse.location !== 'track') return;

  if (LUDO_BOOST_TILES.includes(horse.trackPos)) {
    applyTurboBoostSteps(state, player, horse, 3, true);
    return;
  }

  if (LUDO_LUCKY_TILES.includes(horse.trackPos)) {
    const eff =
      LUCKY_EFFECTS[Math.floor(nextLudoRng(state) * LUCKY_EFFECTS.length)] ??
      'jackpot';
    if (eff === 'bonus_turn') {
      state.pendingBonusTurn = true;
      emitEvent(state, {
        type: 'tile_lucky',
        playerId: player.id,
        color: player.color,
        horseIndex: horse.horseIndex,
        toTrack: horse.trackPos,
        luckyEffect: eff,
        text: 'Ô BÍ ẨN: +1 LƯỢT!',
      });
    } else if (eff === 'shield') {
      horse.shielded = true;
      emitEvent(state, {
        type: 'tile_lucky',
        playerId: player.id,
        color: player.color,
        horseIndex: horse.horseIndex,
        toTrack: horse.trackPos,
        luckyEffect: eff,
        text: 'KHIÊN BẢO VỆ!',
      });
    } else if (eff === 'boost2') {
      emitEvent(state, {
        type: 'tile_lucky',
        playerId: player.id,
        color: player.color,
        horseIndex: horse.horseIndex,
        toTrack: horse.trackPos,
        luckyEffect: eff,
        text: 'Ô BÍ ẨN: PHI VỌT +2!',
      });
      applyTurboBoostSteps(state, player, horse, 2, false);
    } else {
      player.score += 300;
      emitEvent(state, {
        type: 'tile_lucky',
        playerId: player.id,
        color: player.color,
        horseIndex: horse.horseIndex,
        toTrack: horse.trackPos,
        luckyEffect: 'jackpot',
        text: 'JACKPOT +300 ĐIỂM!',
      });
    }
  }
}

export function rollLudoDice(
  state: LudoGameState,
  actorId: string,
  forcedDice?: number[],
): { ok: boolean; error?: string } {
  if (state.phase !== 'waiting_roll') {
    return { ok: false, error: 'Chưa tới lượt tung xúc xắc.' };
  }
  const player = state.players[state.currentTurnIndex];
  if (!player || player.id !== actorId) {
    return { ok: false, error: 'Không phải lượt của bạn.' };
  }

  const rolled =
    forcedDice && forcedDice.length > 0
      ? [...forcedDice]
      : state.mode === 'classic_vn'
        ? [rollSingleDie(state), rollSingleDie(state)]
        : [rollSingleDie(state)];

  state.dice = rolled;
  state.usedDiceIndices = [];
  state.pendingBonusTurn = false;

  const isClassicSpecial =
    state.mode === 'classic_vn' && isDoubleOrOneSix(rolled);
  const isStrictDbl = state.mode === 'classic_vn' && isStrictDouble(rolled);
  const isTurboSix = state.mode === 'turbo_arcade' && rolled[0] === 6;

  if (isStrictDbl || isTurboSix) {
    player.doubleRolls += 1;
    state.consecutiveDoubles += 1;
  } else {
    state.consecutiveDoubles = 0;
  }

  emitEvent(state, {
    type: 'dice_roll',
    playerId: player.id,
    color: player.color,
    dice: [...rolled],
    text: isStrictDbl
      ? `ĐÔI ${rolled[0]}-${rolled[1]}!`
      : isClassicSpecial
        ? 'RA CHUỒNG 1-6!'
        : isTurboSix
          ? 'XÚC XẮC 6!'
          : undefined,
  });

  // 3 consecutive doubles (classic_vn) or 3 consecutive 6s (turbo_arcade) = bust & lose turn!
  if (state.consecutiveDoubles >= 3) {
    state.consecutiveDoubles = 0;
    state.pendingBonusTurn = false;
    emitEvent(state, {
      type: 'triple_double_bust',
      playerId: player.id,
      color: player.color,
      dice: [...rolled],
      text:
        state.mode === 'turbo_arcade'
          ? '3 LẦN XÚC XẮC 6 - MẤT LƯỢT!'
          : 'TAM ĐÔI - MẤT LƯỢT!',
    });
    advanceTurn(state);
    return { ok: true };
  }

  if (isClassicSpecial || isTurboSix) {
    state.pendingBonusTurn = true;
  }

  const legal = computeLegalMoves(state, state.currentTurnIndex);
  state.legalMoves = legal;

  if (legal.length === 0) {
    emitEvent(state, {
      type: 'no_moves',
      playerId: player.id,
      color: player.color,
      text: 'Không có nước đi hợp lệ',
    });
    // Bonus turn still applies if rolled 1-6/Double/6? Keep classic flow fair:
    // if player has no moves at all, clear bonus turn so match never loops infinitely.
    state.pendingBonusTurn = false;
    advanceTurn(state);
    return { ok: true };
  }

  state.phase = 'waiting_move';
  state.turnDeadlineMs = Date.now() + 25_000;
  return { ok: true };
}

export function applyLudoMove(
  state: LudoGameState,
  actorId: string,
  moveId: string,
): { ok: boolean; error?: string } {
  if (state.phase !== 'waiting_move') {
    return { ok: false, error: 'Chưa thể di chuyển lúc này.' };
  }
  const player = state.players[state.currentTurnIndex];
  if (!player || player.id !== actorId) {
    return { ok: false, error: 'Không phải lượt của bạn.' };
  }
  const move = state.legalMoves.find((m) => m.id === moveId);
  if (!move) {
    return { ok: false, error: 'Nước đi không hợp lệ.' };
  }

  const horse = player.horses[move.horseIndex];
  if (!horse) {
    return { ok: false, error: 'Không tìm thấy quân ngựa.' };
  }

  // Mark dice consumed
  if (move.actionType === 'move_combined' || move.dieIndex < 0) {
    state.usedDiceIndices = state.dice.map((_, i) => i);
  } else {
    state.usedDiceIndices.push(move.dieIndex);
  }

  // Execute action
  if (move.actionType === 'deploy') {
    const startPos = LUDO_START_TRACK[player.color];
    horse.location = 'track';
    horse.trackPos = startPos;
    horse.stepsFromStart = 0;
    horse.homeRank = 0;
    horse.locked = false;
    horse.shielded = false;
    player.score += 120;

    emitEvent(state, {
      type: 'horse_deploy',
      playerId: player.id,
      color: player.color,
      horseIndex: horse.horseIndex,
      toTrack: startPos,
      path: move.path,
      text: 'XUẤT CHUỒNG!',
    });
    tryCaptureAtTrack(state, player, horse.horseIndex, startPos);
  } else if (move.targetHomeRank > 0) {
    const crownTarget = getNextCrownTarget(player);
    const fromTrack = horse.location === 'track' ? horse.trackPos : undefined;
    horse.location = 'home';
    horse.trackPos = -1;
    horse.stepsFromStart = LUDO_TRACK_LENGTH - 1;
    horse.homeRank = move.targetHomeRank;
    horse.shielded = false;
    player.score += move.dieValue * 30;

    emitEvent(state, {
      type: 'horse_hop',
      playerId: player.id,
      color: player.color,
      horseIndex: horse.horseIndex,
      ...(fromTrack !== undefined && fromTrack >= 0 ? { fromTrack } : {}),
      toHomeRank: move.targetHomeRank,
      path: move.path,
    });

    // Pass-Through Sweep Kick on outer-track steps traversed before entering Home Ladder
    for (const step of move.path) {
      if (step.zone === 'track') {
        tryCaptureAtTrack(state, player, horse.horseIndex, step.index);
      }
    }

    if (move.targetHomeRank === crownTarget) {
      horse.locked = true;
      player.horsesFinished = countLockedHorses(player);
      player.score += 500;
      state.pendingBonusTurn = true;

      emitEvent(state, {
        type: 'horse_crown',
        playerId: player.id,
        color: player.color,
        horseIndex: horse.horseIndex,
        toHomeRank: move.targetHomeRank,
        text: `VỀ ĐÍCH BẬC ${move.targetHomeRank}!`,
      });
    }
  } else {
    const fromTrack = horse.trackPos;
    horse.location = 'track';
    horse.trackPos = move.targetTrack;
    horse.stepsFromStart += move.dieValue;
    player.score += move.dieValue * 15;

    emitEvent(state, {
      type: 'horse_hop',
      playerId: player.id,
      color: player.color,
      horseIndex: horse.horseIndex,
      fromTrack,
      toTrack: move.targetTrack,
      path: move.path,
    });

    // Pass-Through Sweep Kick: kick every unshielded opponent on traversed track cells!
    for (const step of move.path) {
      if (step.zone === 'track') {
        tryCaptureAtTrack(state, player, horse.horseIndex, step.index);
      }
    }

    maybeTriggerTurboSpecialTiles(state, player, horse);
  }

  // Check victory (all 4 horses locked on 6, 5, 4, 3!)
  if (countLockedHorses(player) >= LUDO_HORSES_PER_PLAYER) {
    player.horsesFinished = LUDO_HORSES_PER_PLAYER;
    player.score += 1200;
    state.winnerId = player.id;
    state.winnerColor = player.color;
    state.isDraw = false;
    state.phase = 'finished';
    state.legalMoves = [];
    state.finishedAt = new Date().toISOString();
    state.standings = computeLudoStandings(state);

    emitEvent(state, {
      type: 'match_win',
      playerId: player.id,
      color: player.color,
      text: `${player.displayName} VÔ ĐỊCH!`,
    });
    return { ok: true };
  }

  // Check remaining dice in 2-dice mode
  if (state.usedDiceIndices.length < state.dice.length) {
    const nextMoves = computeLegalMoves(state, state.currentTurnIndex);
    if (nextMoves.length > 0) {
      state.legalMoves = nextMoves;
      state.phase = 'waiting_move';
      return { ok: true };
    }
  }

  advanceTurn(state);
  return { ok: true };
}

export function passLudoTurn(
  state: LudoGameState,
  actorId: string,
): { ok: boolean; error?: string } {
  if (state.phase === 'finished') {
    return { ok: false, error: 'Trận đấu đã kết thúc.' };
  }
  const player = state.players[state.currentTurnIndex];
  if (!player || player.id !== actorId) {
    return { ok: false, error: 'Không phải lượt của bạn.' };
  }
  state.pendingBonusTurn = false;
  advanceTurn(state);
  return { ok: true };
}

export function sendLudoEmote(
  state: LudoGameState,
  actorId: string,
  emoteId: string,
): boolean {
  const player = state.players.find((p) => p.id === actorId);
  if (!player) return false;
  emitEvent(state, {
    type: 'emote',
    playerId: player.id,
    color: player.color,
    emoteId,
  });
  return true;
}
