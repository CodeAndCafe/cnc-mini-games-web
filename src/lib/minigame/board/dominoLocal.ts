import type {
  DominoActionInput,
  DominoChainLayout,
  DominoChainTile,
  DominoConfig,
  DominoDifficulty,
  DominoDropAnchor,
  DominoHandView,
  DominoLayoutSlot,
  DominoLegalPlay,
  DominoLocalState,
  DominoSide,
  DominoSnapshot,
  DominoTile,
} from './dominoTypes';

const TILES_PER_HAND = 7;

export const DOMINO_TILE_LONG = 84;
export const DOMINO_TILE_SHORT = 44;
export const DOMINO_TILE_GAP = 4;

function nextRand(rng: { rngState: number }): number {
  let t = (rng.rngState + 0x6d2b79f5) | 0;
  rng.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createDoubleSixSet(): DominoTile[] {
  const deck: DominoTile[] = [];
  for (let a = 0; a <= 6; a += 1) {
    for (let b = a; b <= 6; b += 1) deck.push({ id: `${a}-${b}`, a, b });
  }
  return deck;
}

function shuffleTiles(
  tiles: DominoTile[],
  rng: { rngState: number },
): DominoTile[] {
  const out = tiles.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand(rng) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function tilePipSum(tile: DominoTile): number {
  return tile.a + tile.b;
}

export function handPipTotal(hand: readonly DominoTile[]): number {
  let sum = 0;
  for (const tile of hand) sum += tile.a + tile.b;
  return sum;
}

function seatLabel(state: DominoLocalState, seatIndex: number): string {
  return state.seatNames[seatIndex] ?? `Người chơi ${seatIndex + 1}`;
}

function pickRoundOneStarter(hands: DominoTile[][]): number {
  let bestDoubleSeat = -1;
  let bestDoublePip = -1;
  for (let s = 0; s < hands.length; s += 1) {
    for (const t of hands[s]) {
      if (t.a === t.b && t.a > bestDoublePip) {
        bestDoublePip = t.a;
        bestDoubleSeat = s;
      }
    }
  }
  if (bestDoubleSeat >= 0) return bestDoubleSeat;

  let bestSeat = 0;
  let bestSum = -1;
  let bestHigh = -1;
  for (let s = 0; s < hands.length; s += 1) {
    for (const t of hands[s]) {
      const sum = t.a + t.b;
      if (sum > bestSum || (sum === bestSum && t.b > bestHigh)) {
        bestSum = sum;
        bestHigh = t.b;
        bestSeat = s;
      }
    }
  }
  return bestSeat;
}

function dealRoundIntoState(
  state: DominoLocalState,
  forcedStarterSeat: number | null,
): void {
  const rng = { rngState: state.rngState };
  const shuffled = shuffleTiles(createDoubleSixSet(), rng);
  state.rngState = rng.rngState;

  const hands: DominoTile[][] = [];
  let cursor = 0;
  for (let s = 0; s < state.maxPlayers; s += 1) {
    hands.push(shuffled.slice(cursor, cursor + TILES_PER_HAND));
    cursor += TILES_PER_HAND;
  }
  state.hands = hands;
  state.boneyard = shuffled.slice(cursor);
  state.chain = [];
  state.leftEnd = -1;
  state.rightEnd = -1;
  state.consecutivePasses = 0;
  state.roundResult = null;
  state.phase = 'playing';

  const starter =
    forcedStarterSeat !== null &&
    forcedStarterSeat >= 0 &&
    forcedStarterSeat < state.maxPlayers
      ? forcedStarterSeat
      : pickRoundOneStarter(hands);
  state.roundStarterSeat = starter;
  state.turnSeat = starter;
}

export function createDominoLocalState(
  config: DominoConfig = {},
): DominoLocalState {
  const rawPlayers = config.maxPlayers ?? 2;
  const maxPlayers = (
    rawPlayers === 3 || rawPlayers === 4 ? rawPlayers : 2
  ) as 2 | 3 | 4;
  const dominoMode = config.dominoMode === 'block' ? 'block' : 'draw';
  const targetScore =
    typeof config.targetScore === 'number' && config.targetScore >= 1
      ? Math.floor(config.targetScore)
      : 100;
  const seatNames = Array.from({ length: maxPlayers }, (_, idx) => {
    const provided = config.seatNames?.[idx]?.trim();
    return provided || (idx === 0 ? 'Bạn' : `Bot ${idx}`);
  });
  const seed =
    typeof config.seed === 'number'
      ? config.seed | 0
      : Math.floor(Math.random() * 2_000_000_000);

  const state: DominoLocalState = {
    maxPlayers,
    dominoMode,
    targetScore,
    aiDifficulty: config.aiDifficulty ?? 'medium',
    seatNames,
    rngState: seed,
    phase: 'playing',
    roundNumber: 1,
    roundStarterSeat: 0,
    turnSeat: 0,
    chain: [],
    leftEnd: -1,
    rightEnd: -1,
    boneyard: [],
    hands: [],
    consecutivePasses: 0,
    scores: Array.from({ length: maxPlayers }, () => 0),
    lastAction: null,
    roundResult: null,
    outcome: null,
  };
  dealRoundIntoState(state, null);
  return state;
}

export function cloneDominoState(state: DominoLocalState): DominoLocalState {
  return {
    ...state,
    seatNames: state.seatNames.slice(),
    chain: state.chain.map((c) => ({ ...c })),
    boneyard: state.boneyard.map((t) => ({ ...t })),
    hands: state.hands.map((h) => h.map((t) => ({ ...t }))),
    scores: state.scores.slice(),
    lastAction: state.lastAction ? { ...state.lastAction } : null,
    roundResult: state.roundResult
      ? { ...state.roundResult, seatPips: state.roundResult.seatPips.slice() }
      : null,
    outcome: state.outcome
      ? { ...state.outcome, scores: state.outcome.scores.slice() }
      : null,
  };
}

export function computeDominoLegalPlays(
  hand: readonly DominoTile[],
  leftEnd: number,
  rightEnd: number,
): DominoLegalPlay[] {
  if (leftEnd < 0 || rightEnd < 0) {
    return hand.map((tile) => ({ tileId: tile.id, side: 'right' }));
  }
  const plays: DominoLegalPlay[] = [];
  for (const tile of hand) {
    const fitsLeft = tile.a === leftEnd || tile.b === leftEnd;
    const fitsRight = tile.a === rightEnd || tile.b === rightEnd;
    if (fitsLeft) plays.push({ tileId: tile.id, side: 'left' });
    if (fitsRight && (leftEnd !== rightEnd || !fitsLeft)) {
      plays.push({ tileId: tile.id, side: 'right' });
    }
  }
  return plays;
}

function resolveBlockedWinner(hands: readonly DominoTile[][]): {
  winnerSeat: number;
  seatPips: number[];
} {
  const seatPips = hands.map((h) => handPipTotal(h));
  const minTotal = Math.min(...seatPips);
  const tiedSeats = seatPips
    .map((v, idx) => (v === minTotal ? idx : -1))
    .filter((idx) => idx >= 0);
  if (tiedSeats.length === 1) return { winnerSeat: tiedSeats[0], seatPips };

  let bestSeat = -1;
  let bestLowestTile = Number.POSITIVE_INFINITY;
  let tieOnLowest = false;
  for (const s of tiedSeats) {
    const hand = hands[s];
    const lowest =
      hand.length > 0
        ? Math.min(...hand.map((t) => t.a + t.b))
        : Number.POSITIVE_INFINITY;
    if (lowest < bestLowestTile) {
      bestLowestTile = lowest;
      bestSeat = s;
      tieOnLowest = false;
    } else if (lowest === bestLowestTile) {
      tieOnLowest = true;
    }
  }
  return { winnerSeat: tieOnLowest ? -1 : bestSeat, seatPips };
}

function finalizeRound(
  state: DominoLocalState,
  winnerSeat: number,
  reason: 'domino' | 'blocked' | 'resign',
): void {
  const seatPips = state.hands.map((h) => handPipTotal(h));
  let pointsAwarded = 0;
  if (winnerSeat >= 0) {
    for (let s = 0; s < seatPips.length; s += 1) {
      if (s !== winnerSeat) pointsAwarded += seatPips[s];
    }
    state.scores[winnerSeat] += pointsAwarded;
  }

  state.roundResult = { winnerSeat, reason, pointsAwarded, seatPips };
  const singleRound = state.targetScore <= 1;
  const reachedTarget =
    winnerSeat >= 0 &&
    (singleRound || state.scores[winnerSeat] >= state.targetScore);

  if (reachedTarget || reason === 'resign' || (singleRound && winnerSeat < 0)) {
    state.phase = 'match_end';
    const summaryText =
      winnerSeat < 0
        ? 'Ván đấu bị chặn hòa điểm (0 điểm).'
        : reason === 'domino'
          ? `${seatLabel(state, winnerSeat)} hết bài (Domino) thắng +${pointsAwarded} điểm.`
          : reason === 'blocked'
            ? `${seatLabel(state, winnerSeat)} thắng thế chặn với +${pointsAwarded} điểm.`
            : `${seatLabel(state, winnerSeat)} chiến thắng do đối thủ đầu hàng.`;
    state.outcome = {
      finished: true,
      winnerSeat,
      winnerSide: winnerSeat >= 0 ? `p${winnerSeat}` : 'draw',
      reason,
      scores: state.scores.slice(),
      summaryText,
    };
  } else {
    state.phase = 'round_end';
  }
}

export function applyDominoAction(
  prevState: DominoLocalState,
  action: DominoActionInput,
): { state: DominoLocalState; error?: string } {
  const state = cloneDominoState(prevState);

  if (action.type === 'next_round') {
    if (state.phase !== 'round_end') {
      return { state: prevState, error: 'Chưa kết thúc ván hiện tại.' };
    }
    state.roundNumber += 1;
    const prevWinner = state.roundResult?.winnerSeat ?? -1;
    const nextStarter =
      prevWinner >= 0
        ? prevWinner
        : (state.roundStarterSeat + 1) % state.maxPlayers;
    dealRoundIntoState(state, nextStarter);
    state.lastAction = {
      seatIndex: nextStarter,
      type: 'next_round',
      message: `Bắt đầu ván ${state.roundNumber}.`,
    };
    return { state };
  }

  if (action.type === 'resign') {
    if (state.phase === 'match_end') {
      return { state: prevState, error: 'Trận đấu đã kết thúc.' };
    }
    let bestOpponent = (action.seatIndex + 1) % state.maxPlayers;
    let bestScore = -1;
    for (let s = 0; s < state.maxPlayers; s += 1) {
      if (s !== action.seatIndex && state.scores[s] > bestScore) {
        bestScore = state.scores[s];
        bestOpponent = s;
      }
    }
    state.lastAction = {
      seatIndex: action.seatIndex,
      type: 'resign',
      message: `${seatLabel(state, action.seatIndex)} đầu hàng.`,
    };
    finalizeRound(state, bestOpponent, 'resign');
    return { state };
  }

  if (state.phase !== 'playing') {
    return { state: prevState, error: 'Ván đấu không ở trạng thái đang chơi.' };
  }
  if (action.seatIndex !== state.turnSeat) {
    return { state: prevState, error: 'Chưa tới lượt của bạn.' };
  }

  const hand = state.hands[action.seatIndex];
  const legalPlays = computeDominoLegalPlays(
    hand,
    state.leftEnd,
    state.rightEnd,
  );

  if (action.type === 'play') {
    const tileId = action.payload?.tileId;
    const requestedSide: DominoSide =
      action.payload?.side === 'left' ? 'left' : 'right';
    const tileIdx = hand.findIndex((t) => t.id === tileId);
    if (tileIdx < 0) {
      return { state: prevState, error: 'Quân bài không có trên tay.' };
    }
    const tile = hand[tileIdx];
    const isDouble = tile.a === tile.b;
    let actualSide: DominoSide = requestedSide;

    if (state.chain.length === 0) {
      state.chain.push({
        id: tile.id,
        left: tile.a,
        right: tile.b,
        isDouble,
        playedBySeat: action.seatIndex,
      });
      state.leftEnd = tile.a;
      state.rightEnd = tile.b;
      actualSide = 'right';
    } else if (requestedSide === 'left') {
      if (tile.a !== state.leftEnd && tile.b !== state.leftEnd) {
        return { state: prevState, error: 'Quân bài không khớp đầu trái.' };
      }
      const left = tile.b === state.leftEnd ? tile.a : tile.b;
      state.chain.unshift({
        id: tile.id,
        left,
        right: state.leftEnd,
        isDouble,
        playedBySeat: action.seatIndex,
      });
      state.leftEnd = left;
    } else {
      if (tile.a !== state.rightEnd && tile.b !== state.rightEnd) {
        return { state: prevState, error: 'Quân bài không khớp đầu phải.' };
      }
      const right = tile.a === state.rightEnd ? tile.b : tile.a;
      state.chain.push({
        id: tile.id,
        left: state.rightEnd,
        right,
        isDouble,
        playedBySeat: action.seatIndex,
      });
      state.rightEnd = right;
    }

    hand.splice(tileIdx, 1);
    state.consecutivePasses = 0;
    state.lastAction = {
      seatIndex: action.seatIndex,
      type: 'play',
      tileId: tile.id,
      side: actualSide,
      message: `${seatLabel(state, action.seatIndex)} đánh [${tile.a}|${tile.b}].`,
    };
    if (hand.length === 0) finalizeRound(state, action.seatIndex, 'domino');
    else state.turnSeat = (state.turnSeat + 1) % state.maxPlayers;
    return { state };
  }

  if (action.type === 'draw') {
    if (state.dominoMode !== 'draw') {
      return { state: prevState, error: 'Chế độ Chặn không cho phép rút bài.' };
    }
    if (legalPlays.length > 0) {
      return { state: prevState, error: 'Bạn vẫn còn quân đánh được.' };
    }
    const drawn = state.boneyard.pop();
    if (!drawn) {
      return { state: prevState, error: 'Kho rút đã hết bài.' };
    }
    hand.push(drawn);
    state.lastAction = {
      seatIndex: action.seatIndex,
      type: 'draw',
      message: `${seatLabel(state, action.seatIndex)} rút 1 quân từ kho.`,
    };
    return { state };
  }

  if (action.type === 'pass') {
    if (legalPlays.length > 0) {
      return { state: prevState, error: 'Bạn vẫn còn quân đánh hợp lệ.' };
    }
    if (state.dominoMode === 'draw' && state.boneyard.length > 0) {
      return {
        state: prevState,
        error: 'Cần rút bài từ kho trước khi bỏ lượt.',
      };
    }
    state.consecutivePasses += 1;
    state.lastAction = {
      seatIndex: action.seatIndex,
      type: 'pass',
      message: `${seatLabel(state, action.seatIndex)} bỏ lượt.`,
    };
    if (state.consecutivePasses >= state.maxPlayers) {
      const { winnerSeat } = resolveBlockedWinner(state.hands);
      finalizeRound(state, winnerSeat, 'blocked');
    } else {
      state.turnSeat = (state.turnSeat + 1) % state.maxPlayers;
    }
    return { state };
  }

  return { state: prevState, error: 'Hành động không hợp lệ.' };
}

export function getDominoSnapshot(
  state: DominoLocalState,
  viewerSeat: number,
): DominoSnapshot {
  const revealAll = state.phase !== 'playing';
  const hands: DominoHandView[] = state.hands.map((hand, idx) => ({
    seatIndex: idx,
    count: hand.length,
    pipTotal: handPipTotal(hand),
    tiles:
      revealAll || idx === viewerSeat ? hand.map((t) => ({ ...t })) : undefined,
  }));

  const isViewerTurn =
    state.phase === 'playing' && state.turnSeat === viewerSeat;
  const viewerHand = state.hands[viewerSeat] ?? [];
  const legalPlays = isViewerTurn
    ? computeDominoLegalPlays(viewerHand, state.leftEnd, state.rightEnd)
    : [];
  const canDraw =
    isViewerTurn &&
    legalPlays.length === 0 &&
    state.dominoMode === 'draw' &&
    state.boneyard.length > 0;
  const canPass =
    isViewerTurn &&
    legalPlays.length === 0 &&
    (state.dominoMode === 'block' || state.boneyard.length === 0);

  return {
    phase: state.phase,
    roundNumber: state.roundNumber,
    targetScore: state.targetScore,
    dominoMode: state.dominoMode,
    turnSeat: state.turnSeat,
    chain: state.chain.map((c) => ({ ...c })),
    leftEnd: state.leftEnd,
    rightEnd: state.rightEnd,
    boneyardCount: state.boneyard.length,
    hands,
    legalPlays,
    canDraw,
    canPass,
    consecutivePasses: state.consecutivePasses,
    scores: state.scores.slice(),
    lastAction: state.lastAction ? { ...state.lastAction } : null,
    roundResult: state.roundResult
      ? { ...state.roundResult, seatPips: state.roundResult.seatPips.slice() }
      : null,
    outcome: state.outcome
      ? { ...state.outcome, scores: state.outcome.scores.slice() }
      : null,
  };
}

export function chooseDominoAiAction(
  state: DominoLocalState,
  difficulty: DominoDifficulty = state.aiDifficulty,
): DominoActionInput {
  const seatIndex = state.turnSeat;
  if (state.phase === 'round_end') return { seatIndex, type: 'next_round' };
  const hand = state.hands[seatIndex] ?? [];
  const legalPlays = computeDominoLegalPlays(
    hand,
    state.leftEnd,
    state.rightEnd,
  );
  if (legalPlays.length === 0) {
    return {
      seatIndex,
      type:
        state.dominoMode === 'draw' && state.boneyard.length > 0
          ? 'draw'
          : 'pass',
    };
  }
  if (difficulty === 'easy') {
    const rng = { rngState: (state.rngState ^ (state.chain.length * 997)) | 0 };
    const chosen = legalPlays[Math.floor(nextRand(rng) * legalPlays.length)];
    return {
      seatIndex,
      type: 'play',
      payload: { tileId: chosen.tileId, side: chosen.side },
    };
  }

  const tileById = new Map(hand.map((t) => [t.id, t]));
  const playedSuitCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const c of state.chain) {
    playedSuitCounts[c.left] += 1;
    if (c.right !== c.left) playedSuitCounts[c.right] += 1;
  }

  let bestPlay = legalPlays[0];
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const play of legalPlays) {
    const tile = tileById.get(play.tileId);
    if (!tile) continue;
    if (hand.length === 1) {
      return {
        seatIndex,
        type: 'play',
        payload: { tileId: play.tileId, side: play.side },
      };
    }

    const isDouble = tile.a === tile.b;
    const pips = tile.a + tile.b;
    if (difficulty === 'medium') {
      const score = pips * 2.5 + (isDouble ? 8 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestPlay = play;
      }
      continue;
    }

    let newLeft = state.leftEnd;
    let newRight = state.rightEnd;
    if (state.chain.length === 0) {
      newLeft = tile.a;
      newRight = tile.b;
    } else if (play.side === 'left') {
      newLeft = tile.b === state.leftEnd ? tile.a : tile.b;
    } else {
      newRight = tile.a === state.rightEnd ? tile.b : tile.a;
    }

    let matchLeft = 0;
    let matchRight = 0;
    let strandedDoubleRisk = 0;
    const remCounts = [0, 0, 0, 0, 0, 0, 0];
    for (const rem of hand) {
      if (rem.id === tile.id) continue;
      if (rem.a === newLeft || rem.b === newLeft) matchLeft += 1;
      if (rem.a === newRight || rem.b === newRight) matchRight += 1;
      remCounts[rem.a] += 1;
      if (rem.b !== rem.a) remCounts[rem.b] += 1;
    }
    for (const rem of hand) {
      if (rem.id !== tile.id && rem.a === rem.b && remCounts[rem.a] <= 1) {
        strandedDoubleRisk += 2.2;
      }
    }

    let score = pips * 2.4 + (isDouble ? 6.5 : 0) - strandedDoubleRisk;
    score += matchLeft * 3.4 + matchRight * 3.4;
    if (matchLeft > 0 && matchRight > 0) score += 3.5;
    if (matchLeft === 0 && matchRight === 0) score -= 9.5;
    const exposedEnd = play.side === 'left' ? newLeft : newRight;
    if (playedSuitCounts[exposedEnd] + remCounts[exposedEnd] + 1 >= 6) {
      score += 5.0;
    }
    if (newLeft === newRight && matchLeft > 0) score += 4.2;

    if (score > bestScore) {
      bestScore = score;
      bestPlay = play;
    }
  }

  return {
    seatIndex,
    type: 'play',
    payload: { tileId: bestPlay.tileId, side: bestPlay.side },
  };
}

export function computeDominoChainLayout(
  chain: readonly DominoChainTile[],
  maxRowSpan = 520,
): DominoChainLayout {
  if (chain.length === 0) {
    const center: DominoDropAnchor = {
      side: 'right',
      cx: 0,
      cy: 0,
      width: DOMINO_TILE_LONG,
      height: DOMINO_TILE_SHORT,
      orientation: 'horizontal',
      requiredPip: -1,
    };
    return {
      slots: [],
      leftAnchor: { ...center, side: 'left' },
      rightAnchor: center,
      bounds: {
        minX: -DOMINO_TILE_LONG,
        minY: -DOMINO_TILE_LONG,
        maxX: DOMINO_TILE_LONG,
        maxY: DOMINO_TILE_LONG,
        width: DOMINO_TILE_LONG * 2,
        height: DOMINO_TILE_LONG * 2,
      },
    };
  }

  const slots: DominoLayoutSlot[] = [];
  let dir: 1 | -1 = 1;
  let rowY = 0;
  let rowSpanUsed = 0;
  let prevEdgeX = 0;
  let lastWasConnector = false;

  for (let i = 0; i < chain.length; i += 1) {
    const tile = chain[i];
    if (i > 0 && !lastWasConnector && rowSpanUsed >= maxRowSpan) {
      const prev = slots[i - 1];
      const connCx =
        dir === 1
          ? prev.cx + prev.width / 2 - DOMINO_TILE_SHORT / 2
          : prev.cx - prev.width / 2 + DOMINO_TILE_SHORT / 2;
      const connCy =
        prev.cy + prev.height / 2 + DOMINO_TILE_GAP + DOMINO_TILE_LONG / 2;
      slots.push({
        index: i,
        tile,
        cx: connCx,
        cy: connCy,
        width: DOMINO_TILE_SHORT,
        height: DOMINO_TILE_LONG,
        orientation: 'vertical',
        firstPip: tile.left,
        secondPip: tile.right,
        flowDir: 0,
      });
      dir = (dir * -1) as 1 | -1;
      rowY = connCy + (DOMINO_TILE_LONG - DOMINO_TILE_SHORT) / 2;
      prevEdgeX = connCx + dir * (DOMINO_TILE_SHORT / 2);
      rowSpanUsed = DOMINO_TILE_SHORT;
      lastWasConnector = true;
      continue;
    }

    const isVertDouble = tile.isDouble;
    const width = isVertDouble ? DOMINO_TILE_SHORT : DOMINO_TILE_LONG;
    const height = isVertDouble ? DOMINO_TILE_LONG : DOMINO_TILE_SHORT;
    const cx = i > 0 ? prevEdgeX + dir * (DOMINO_TILE_GAP + width / 2) : 0;

    slots.push({
      index: i,
      tile,
      cx,
      cy: rowY,
      width,
      height,
      orientation: isVertDouble ? 'vertical' : 'horizontal',
      firstPip: isVertDouble || dir === 1 ? tile.left : tile.right,
      secondPip: isVertDouble || dir === 1 ? tile.right : tile.left,
      flowDir: dir,
    });
    prevEdgeX = cx + dir * (width / 2);
    rowSpanUsed += width + DOMINO_TILE_GAP;
    lastWasConnector = false;
  }

  const first = slots[0];
  const leftAnchor: DominoDropAnchor = {
    side: 'left',
    cx: first.cx - first.width / 2 - DOMINO_TILE_GAP - DOMINO_TILE_LONG / 2,
    cy: first.cy,
    width: DOMINO_TILE_LONG,
    height: DOMINO_TILE_SHORT,
    orientation: 'horizontal',
    requiredPip: chain[0].left,
  };

  const last = slots[slots.length - 1];
  const nextWillTurn = !lastWasConnector && rowSpanUsed >= maxRowSpan;
  const rightAnchor: DominoDropAnchor = nextWillTurn
    ? {
        side: 'right',
        cx:
          dir === 1
            ? last.cx + last.width / 2 - DOMINO_TILE_SHORT / 2
            : last.cx - last.width / 2 + DOMINO_TILE_SHORT / 2,
        cy: last.cy + last.height / 2 + DOMINO_TILE_GAP + DOMINO_TILE_LONG / 2,
        width: DOMINO_TILE_SHORT,
        height: DOMINO_TILE_LONG,
        orientation: 'vertical',
        requiredPip: chain[chain.length - 1].right,
      }
    : {
        side: 'right',
        cx: prevEdgeX + dir * (DOMINO_TILE_GAP + DOMINO_TILE_LONG / 2),
        cy: rowY,
        width: DOMINO_TILE_LONG,
        height: DOMINO_TILE_SHORT,
        orientation: 'horizontal',
        requiredPip: chain[chain.length - 1].right,
      };

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const includeRect = (cx: number, cy: number, w: number, h: number) => {
    minX = Math.min(minX, cx - w / 2);
    maxX = Math.max(maxX, cx + w / 2);
    minY = Math.min(minY, cy - h / 2);
    maxY = Math.max(maxY, cy + h / 2);
  };
  for (const s of slots) includeRect(s.cx, s.cy, s.width, s.height);
  includeRect(leftAnchor.cx, leftAnchor.cy, leftAnchor.width, leftAnchor.height);
  includeRect(
    rightAnchor.cx,
    rightAnchor.cy,
    rightAnchor.width,
    rightAnchor.height,
  );

  return {
    slots,
    leftAnchor,
    rightAnchor,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}
