import type {
  GoActionInput,
  GoAtariPoint,
  GoBoardSize,
  GoCell,
  GoColor,
  GoConfig,
  GoDifficulty,
  GoLocalState,
  GoPoint,
  GoScoreBreakdown,
  GoSnapshot,
} from './goTypes';

const GO_COL_LABELS = 'ABCDEFGHJKLMNOPQRST';
const ORTHO_DIRS: readonly [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function nextRand(rng: { rngState: number }): number {
  let t = (rng.rngState + 0x6d2b79f5) | 0;
  rng.rngState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const pointKey = (row: number, col: number): string => `${row},${col}`;
export const parsePointKey = (key: string): GoPoint => {
  const [row, col] = key.split(',').map(Number);
  return { row, col };
};
export const colorToCell = (color: GoColor): GoCell => (color === 'black' ? 1 : 2);
export const cellToColor = (cell: GoCell): GoColor => (cell === 1 ? 'black' : 'white');
export const oppositeColor = (color: GoColor): GoColor => (color === 'black' ? 'white' : 'black');
export const seatToGoColor = (seatIndex: number): GoColor => (seatIndex === 0 ? 'black' : 'white');
export const getGoColLabel = (col: number): string => GO_COL_LABELS[col] ?? '';

export function formatGoCoord(boardSize: GoBoardSize, row: number, col: number): string {
  if (row < 0 || col < 0 || row >= boardSize || col >= boardSize) return 'PASS';
  return `${GO_COL_LABELS[col] ?? '?'}${boardSize - row}`;
}

export function getGoHoshiPoints(boardSize: GoBoardSize): GoPoint[] {
  if (boardSize === 9) {
    return [{ row: 2, col: 2 }, { row: 2, col: 6 }, { row: 4, col: 4 }, { row: 6, col: 2 }, { row: 6, col: 6 }];
  }
  if (boardSize === 13) {
    return [{ row: 3, col: 3 }, { row: 3, col: 9 }, { row: 6, col: 6 }, { row: 9, col: 3 }, { row: 9, col: 9 }];
  }
  const points: GoPoint[] = [];
  for (const row of [3, 9, 15]) {
    for (const col of [3, 9, 15]) points.push({ row, col });
  }
  return points;
}

export function createEmptyGoBoard(size: GoBoardSize): GoCell[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0 as GoCell));
}

export function cloneGoBoard(board: readonly (readonly GoCell[])[]): GoCell[][] {
  return board.map((row) => row.slice() as GoCell[]);
}

export function hashGoBoard(board: readonly (readonly GoCell[])[]): string {
  let out = '';
  for (let r = 0; r < board.length; r += 1) {
    for (let c = 0; c < board[r].length; c += 1) out += board[r][c];
  }
  return out;
}

export interface GoGroupInfo {
  cell: GoCell;
  stones: GoPoint[];
  liberties: GoPoint[];
}

export function inspectGoGroup(
  board: readonly (readonly GoCell[])[],
  startRow: number,
  startCol: number,
): GoGroupInfo {
  const size = board.length;
  const cell = board[startRow]?.[startCol] ?? 0;
  if (cell === 0) return { cell: 0, stones: [], liberties: [] };

  const visited = new Set<string>([pointKey(startRow, startCol)]);
  const libKeys = new Set<string>();
  const stones: GoPoint[] = [];
  const liberties: GoPoint[] = [];
  const queue: GoPoint[] = [{ row: startRow, col: startCol }];

  while (queue.length > 0) {
    const cur = queue.pop();
    if (!cur) continue;
    stones.push(cur);
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = cur.row + dr;
      const nc = cur.col + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
      const neighbor = board[nr][nc];
      const key = pointKey(nr, nc);
      if (neighbor === 0) {
        if (!libKeys.has(key)) {
          libKeys.add(key);
          liberties.push({ row: nr, col: nc });
        }
      } else if (neighbor === cell && !visited.has(key)) {
        visited.add(key);
        queue.push({ row: nr, col: nc });
      }
    }
  }
  return { cell, stones, liberties };
}

export function findGoAtariPoints(board: readonly (readonly GoCell[])[]): GoAtariPoint[] {
  const size = board.length;
  const seen = new Set<string>();
  const atari: GoAtariPoint[] = [];

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const cell = board[r][c];
      if (cell === 0 || seen.has(pointKey(r, c))) continue;
      const group = inspectGoGroup(board, r, c);
      for (const s of group.stones) seen.add(pointKey(s.row, s.col));
      if (group.liberties.length === 1) {
        const color = cellToColor(cell);
        for (const s of group.stones) atari.push({ row: s.row, col: s.col, color });
      }
    }
  }
  return atari;
}

export function computeGoTerritoryAndScore(
  board: readonly (readonly GoCell[])[],
  deadStones: ReadonlySet<string>,
  komi: number,
): { territoryMap: GoCell[][]; breakdown: GoScoreBreakdown } {
  const size = board.length;
  const effective: GoCell[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => (deadStones.has(pointKey(r, c)) ? 0 : board[r][c])),
  );

  let blackStones = 0;
  let whiteStones = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (effective[r][c] === 1) blackStones += 1;
      else if (effective[r][c] === 2) whiteStones += 1;
    }
  }

  const territoryMap: GoCell[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => 0 as GoCell));
  const visited = new Set<string>();
  let blackTerritory = 0;
  let whiteTerritory = 0;

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (effective[r][c] !== 0) continue;
      const startKey = pointKey(r, c);
      if (visited.has(startKey)) continue;

      const region: GoPoint[] = [];
      const queue: GoPoint[] = [{ row: r, col: c }];
      visited.add(startKey);
      let touchesBlack = false;
      let touchesWhite = false;

      while (queue.length > 0) {
        const cur = queue.pop();
        if (!cur) continue;
        region.push(cur);
        for (const [dr, dc] of ORTHO_DIRS) {
          const nr = cur.row + dr;
          const nc = cur.col + dc;
          if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
          const nCell = effective[nr][nc];
          if (nCell === 1) touchesBlack = true;
          else if (nCell === 2) touchesWhite = true;
          else {
            const nKey = pointKey(nr, nc);
            if (!visited.has(nKey)) {
              visited.add(nKey);
              queue.push({ row: nr, col: nc });
            }
          }
        }
      }

      if (touchesBlack && !touchesWhite) {
        blackTerritory += region.length;
        for (const pt of region) territoryMap[pt.row][pt.col] = 1;
      } else if (touchesWhite && !touchesBlack) {
        whiteTerritory += region.length;
        for (const pt of region) territoryMap[pt.row][pt.col] = 2;
      }
    }
  }

  const blackTotal = blackStones + blackTerritory;
  const whiteTotal = Number((whiteStones + whiteTerritory + komi).toFixed(1));
  const leader: GoColor = blackTotal > whiteTotal ? 'black' : 'white';
  const margin = Number(Math.abs(blackTotal - whiteTotal).toFixed(1));

  return {
    territoryMap,
    breakdown: {
      blackStones,
      blackTerritory,
      whiteStones,
      whiteTerritory,
      komi,
      blackTotal,
      whiteTotal,
      margin,
      leader,
    },
  };
}

export function estimateGoInfluence(
  board: readonly (readonly GoCell[])[],
  exactTerritory?: readonly (readonly GoCell[])[],
): number[][] {
  const size = board.length;
  const influence = Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
  const stones: { r: number; c: number; sign: number }[] = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (board[r][c] === 1) stones.push({ r, c, sign: 1 });
      else if (board[r][c] === 2) stones.push({ r, c, sign: -1 });
    }
  }
  if (stones.length === 0) return influence;

  const radius = size >= 19 ? 5 : 4;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (board[r][c] !== 0) continue;
      if (exactTerritory && exactTerritory[r][c] !== 0) {
        influence[r][c] = exactTerritory[r][c] === 1 ? 1 : -1;
        continue;
      }
      let score = 0;
      for (const s of stones) {
        const dist = Math.abs(r - s.r) + Math.abs(c - s.c);
        if (dist <= radius) score += s.sign / (dist * dist + 0.5);
      }
      influence[r][c] = Math.max(-1, Math.min(1, score * 1.15));
    }
  }
  return influence;
}

export function createGoLocalState(config: GoConfig = {}): GoLocalState {
  const boardSize: GoBoardSize = config.boardSize === 13 || config.boardSize === 19 ? config.boardSize : 9;
  const komi = typeof config.komi === 'number' ? config.komi : boardSize === 19 ? 7.5 : 6.5;
  const baseMs = Math.max(0, (config.timeControlSec ?? 600) * 1000);
  const incrementMs = Math.max(0, (config.incrementSec ?? 5) * 1000);
  const board = createEmptyGoBoard(boardSize);
  const seed = typeof config.seed === 'number' ? config.seed | 0 : Math.floor(Math.random() * 2_000_000_000);

  return {
    boardSize, komi, incrementMs, aiDifficulty: config.aiDifficulty ?? 'medium',
    rngState: seed, phase: 'playing', board, turn: 'black', koPoint: null,
    capturesBlack: 0, capturesWhite: 0, consecutivePasses: 0, lastMove: null,
    deadStones: new Set<string>(), scoreConfirmedBy: { black: false, white: false },
    moves: [], positionHistory: new Set<string>([hashGoBoard(board)]),
    timeLeftMs: { black: baseMs, white: baseMs }, outcome: null,
  };
}

export function cloneGoState(state: GoLocalState): GoLocalState {
  return {
    ...state,
    board: cloneGoBoard(state.board),
    koPoint: state.koPoint ? { ...state.koPoint } : null,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    deadStones: new Set(state.deadStones),
    scoreConfirmedBy: { ...state.scoreConfirmedBy },
    moves: state.moves.map((m) => ({ ...m })),
    positionHistory: new Set(state.positionHistory),
    timeLeftMs: { ...state.timeLeftMs },
    outcome: state.outcome ? { ...state.outcome, scores: state.outcome.scores.slice() } : null,
  };
}

export interface GoPlacementSimulation {
  valid: boolean;
  error?: string;
  nextBoard?: GoCell[][];
  nextHash?: string;
  captured?: GoPoint[];
  nextKoPoint?: GoPoint | null;
  ownLiberties?: number;
}

export function simulateGoPlacement(
  board: readonly (readonly GoCell[])[],
  positionHistory: ReadonlySet<string>,
  color: GoColor,
  row: number,
  col: number,
): GoPlacementSimulation {
  const size = board.length;
  if (row < 0 || col < 0 || row >= size || col >= size) return { valid: false, error: 'Tọa độ ngoài bàn cờ.' };
  if (board[row][col] !== 0) return { valid: false, error: 'Giao điểm đã có quân.' };

  const nextBoard = cloneGoBoard(board);
  const myCell = colorToCell(color);
  const oppCell: GoCell = myCell === 1 ? 2 : 1;
  nextBoard[row][col] = myCell;

  const captured: GoPoint[] = [];
  const capturedKeys = new Set<string>();
  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
    if (nextBoard[nr][nc] !== oppCell || capturedKeys.has(pointKey(nr, nc))) continue;
    const oppGroup = inspectGoGroup(nextBoard, nr, nc);
    if (oppGroup.liberties.length === 0) {
      for (const s of oppGroup.stones) {
        nextBoard[s.row][s.col] = 0;
        const sk = pointKey(s.row, s.col);
        if (!capturedKeys.has(sk)) {
          capturedKeys.add(sk);
          captured.push(s);
        }
      }
    }
  }

  const ownGroup = inspectGoGroup(nextBoard, row, col);
  if (ownGroup.liberties.length === 0) {
    return { valid: false, error: 'Nước tự sát không hợp lệ (nhóm quân không còn khí).' };
  }
  const nextHash = hashGoBoard(nextBoard);
  if (positionHistory.has(nextHash)) {
    return { valid: false, error: 'Vi phạm luật Cướp Cờ (Ko / Superko).' };
  }

  let nextKoPoint: GoPoint | null = null;
  if (
    captured.length === 1 &&
    ownGroup.stones.length === 1 &&
    ownGroup.liberties.length === 1 &&
    ownGroup.liberties[0].row === captured[0].row &&
    ownGroup.liberties[0].col === captured[0].col
  ) {
    nextKoPoint = { ...captured[0] };
  }
  return { valid: true, nextBoard, nextHash, captured, nextKoPoint, ownLiberties: ownGroup.liberties.length };
}

function finishByScore(state: GoLocalState): void {
  const { breakdown } = computeGoTerritoryAndScore(state.board, state.deadStones, state.komi);
  const winnerName = breakdown.leader === 'black' ? 'Đen' : 'Trắng';
  state.phase = 'finished';
  state.outcome = {
    finished: true,
    winnerSeat: breakdown.leader === 'black' ? 0 : 1,
    winnerSide: breakdown.leader,
    reason: 'score',
    scores: [Math.round(breakdown.blackTotal), Math.round(breakdown.whiteTotal)],
    summaryText: `${winnerName} thắng +${breakdown.margin} điểm (Đen ${breakdown.blackTotal} - Trắng ${breakdown.whiteTotal}, Komi ${state.komi}).`,
  };
}

export function applyGoAction(
  prevState: GoLocalState,
  action: GoActionInput,
): { state: GoLocalState; error?: string } {
  const state = cloneGoState(prevState);
  const actorColor = seatToGoColor(action.seatIndex);

  if (action.type === 'resign' || action.type === 'claim_timeout') {
    if (state.phase === 'finished') return { state: prevState, error: 'Ván cờ đã kết thúc.' };
    const loserColor = action.type === 'resign' ? actorColor : state.turn;
    const winnerColor = oppositeColor(loserColor);
    const loserName = loserColor === 'black' ? 'Đen' : 'Trắng';
    const winnerName = winnerColor === 'black' ? 'Đen' : 'Trắng';
    state.phase = 'finished';
    state.outcome = {
      finished: true,
      winnerSeat: winnerColor === 'black' ? 0 : 1,
      winnerSide: winnerColor,
      reason: action.type === 'resign' ? 'resign' : 'timeout',
      scores: [state.capturesBlack, state.capturesWhite],
      summaryText:
        action.type === 'resign'
          ? `${loserName} nhận thua. ${winnerName} chiến thắng!`
          : `${loserName} hết giờ. ${winnerName} chiến thắng!`,
    };
    return { state };
  }

  if (state.phase === 'scoring') {
    if (action.type === 'toggle_dead') {
      const row = action.payload?.row ?? -1;
      const col = action.payload?.col ?? -1;
      if (row < 0 || col < 0 || row >= state.boardSize || col >= state.boardSize || state.board[row][col] === 0) {
        return { state: prevState, error: 'Hãy chọn giao điểm có quân cờ.' };
      }
      const group = inspectGoGroup(state.board, row, col);
      const isDead = state.deadStones.has(pointKey(row, col));
      for (const s of group.stones) {
        const k = pointKey(s.row, s.col);
        if (isDead) state.deadStones.delete(k);
        else state.deadStones.add(k);
      }
      state.scoreConfirmedBy = { black: false, white: false };
      return { state };
    }
    if (action.type === 'confirm_score') {
      state.scoreConfirmedBy[actorColor] = true;
      if (state.scoreConfirmedBy.black && state.scoreConfirmedBy.white) finishByScore(state);
      return { state };
    }
    if (action.type === 'resume_play') {
      state.phase = 'playing';
      state.consecutivePasses = 0;
      state.deadStones.clear();
      state.scoreConfirmedBy = { black: false, white: false };
      return { state };
    }
    return { state: prevState, error: 'Đang ở pha đếm điểm, hãy chọn quân chết hoặc xác nhận.' };
  }

  if (state.phase !== 'playing') return { state: prevState, error: 'Ván cờ đã kết thúc.' };
  if (actorColor !== state.turn) return { state: prevState, error: 'Chưa tới lượt của bạn.' };

  if (action.type === 'pass') {
    state.consecutivePasses += 1;
    state.koPoint = null;
    state.lastMove = { row: -1, col: -1, color: actorColor, pass: true, capturedCount: 0, coord: 'PASS' };
    state.moves.push({ ply: state.moves.length + 1, color: actorColor, row: -1, col: -1, pass: true, coord: 'PASS' });
    state.turn = oppositeColor(actorColor);
    if (state.consecutivePasses >= 2) {
      state.phase = 'scoring';
      state.scoreConfirmedBy = { black: false, white: false };
    }
    return { state };
  }

  if (action.type === 'place') {
    const row = action.payload?.row ?? -1;
    const col = action.payload?.col ?? -1;
    const sim = simulateGoPlacement(state.board, state.positionHistory, actorColor, row, col);
    if (!sim.valid || !sim.nextBoard || !sim.nextHash) {
      return { state: prevState, error: sim.error ?? 'Nước đi không hợp lệ.' };
    }
    const capturedCount = sim.captured?.length ?? 0;
    state.board = sim.nextBoard;
    state.positionHistory.add(sim.nextHash);
    state.koPoint = sim.nextKoPoint ?? null;
    if (actorColor === 'black') state.capturesBlack += capturedCount;
    else state.capturesWhite += capturedCount;
    state.consecutivePasses = 0;
    state.deadStones.clear();
    state.scoreConfirmedBy = { black: false, white: false };
    const coord = formatGoCoord(state.boardSize, row, col);
    state.lastMove = { row, col, color: actorColor, pass: false, capturedCount, coord };
    state.moves.push({ ply: state.moves.length + 1, color: actorColor, row, col, pass: false, coord });
    if (state.timeLeftMs[actorColor] > 0 && state.incrementMs > 0) state.timeLeftMs[actorColor] += state.incrementMs;
    state.turn = oppositeColor(actorColor);
    return { state };
  }

  return { state: prevState, error: 'Hành động không hợp lệ.' };
}

export function getGoSnapshot(state: GoLocalState): GoSnapshot {
  const { territoryMap, breakdown } = computeGoTerritoryAndScore(state.board, state.deadStones, state.komi);
  return {
    boardSize: state.boardSize,
    komi: state.komi,
    phase: state.phase,
    board: cloneGoBoard(state.board),
    turn: state.turn,
    koPoint: state.koPoint ? { ...state.koPoint } : null,
    capturesBlack: state.capturesBlack,
    capturesWhite: state.capturesWhite,
    consecutivePasses: state.consecutivePasses,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    atariPoints: findGoAtariPoints(state.board),
    territoryMap,
    deadStones: Array.from(state.deadStones).map(parsePointKey),
    scoreConfirmedBy: { ...state.scoreConfirmedBy },
    scoreBreakdown: breakdown,
    moves: state.moves.map((m) => ({ ...m })),
    timeLeftMs: { ...state.timeLeftMs },
    outcome: state.outcome ? { ...state.outcome, scores: state.outcome.scores.slice() } : null,
  };
}

function isOwnTrueEye(board: readonly (readonly GoCell[])[], row: number, col: number, myCell: GoCell): boolean {
  const size = board.length;
  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nc >= 0 && nr < size && nc < size && board[nr][nc] !== myCell) return false;
  }
  const oppCell: GoCell = myCell === 1 ? 2 : 1;
  let diagTotal = 0;
  let diagOpp = 0;
  for (const dr of [-1, 1]) {
    for (const dc of [-1, 1]) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
      diagTotal += 1;
      if (board[nr][nc] === oppCell) diagOpp += 1;
    }
  }
  return diagTotal < 4 ? diagOpp === 0 : diagOpp <= 1;
}

function collectAiCandidates(state: GoLocalState): GoPoint[] {
  const size = state.boardSize;
  const points: GoPoint[] = [];
  if (size <= 13) {
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) if (state.board[r][c] === 0) points.push({ row: r, col: c });
    }
    return points;
  }
  const seen = new Set<string>();
  const add = (r: number, c: number) => {
    if (r < 0 || c < 0 || r >= size || c >= size || state.board[r][c] !== 0) return;
    const key = pointKey(r, c);
    if (!seen.has(key)) {
      seen.add(key);
      points.push({ row: r, col: c });
    }
  };
  for (const h of getGoHoshiPoints(size)) add(h.row, h.col);
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (state.board[r][c] === 0) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) if (Math.abs(dr) + Math.abs(dc) <= 3) add(r + dr, c + dc);
      }
    }
  }
  return points;
}

export function chooseGoAiAction(
  state: GoLocalState,
  difficulty: GoDifficulty = state.aiDifficulty,
): GoActionInput {
  const seatIndex = state.turn === 'black' ? 0 : 1;
  if (state.phase === 'scoring') {
    const pendingSeat = !state.scoreConfirmedBy.black ? 0 : !state.scoreConfirmedBy.white ? 1 : seatIndex;
    return { seatIndex: pendingSeat, type: 'confirm_score' };
  }
  const size = state.boardSize;
  if (state.moves.length >= Math.floor(size * size * 1.15)) return { seatIndex, type: 'pass' };

  const myCell = colorToCell(state.turn);
  const oppCell: GoCell = myCell === 1 ? 2 : 1;
  const hoshiSet = new Set(getGoHoshiPoints(size).map((p) => pointKey(p.row, p.col)));
  const ownAtariLibs = new Map<string, number>();
  const seenGroups = new Set<string>();
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (state.board[r][c] !== myCell || seenGroups.has(pointKey(r, c))) continue;
      const g = inspectGoGroup(state.board, r, c);
      for (const s of g.stones) seenGroups.add(pointKey(s.row, s.col));
      if (g.liberties.length === 1) {
        const lk = pointKey(g.liberties[0].row, g.liberties[0].col);
        ownAtariLibs.set(lk, (ownAtariLibs.get(lk) ?? 0) + g.stones.length);
      }
    }
  }

  const rng = { rngState: (state.rngState ^ (state.moves.length * 131)) | 0 };
  let bestMove: GoPoint | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  const easySafePool: GoPoint[] = [];

  for (const pt of collectAiCandidates(state)) {
    if (isOwnTrueEye(state.board, pt.row, pt.col, myCell)) continue;
    const sim = simulateGoPlacement(state.board, state.positionHistory, state.turn, pt.row, pt.col);
    if (!sim.valid || !sim.nextBoard) continue;

    const capturedCount = sim.captured?.length ?? 0;
    const ownLibs = sim.ownLiberties ?? 0;
    const isSelfAtari = ownLibs <= 1 && capturedCount === 0;
    const pk = pointKey(pt.row, pt.col);

    if (difficulty === 'easy') {
      if (!isSelfAtari) easySafePool.push(pt);
      const score = capturedCount * 35 + (isSelfAtari ? -25 : 5) + (hoshiSet.has(pk) ? 4 : 0) + nextRand(rng) * 14;
      if (score > bestScore) {
        bestScore = score;
        bestMove = pt;
      }
      continue;
    }

    let score = capturedCount * (difficulty === 'hard' ? 60 : 48);
    const savedStones = ownAtariLibs.get(pk) ?? 0;
    if (savedStones > 0 && ownLibs >= 2) score += savedStones * (difficulty === 'hard' ? 46 : 36);
    if (isSelfAtari) score -= 38;

    let adjFriend = 0;
    let adjOpp = 0;
    let oppAtariHits = 0;
    const checkedOpp = new Set<string>();
    for (const [dr, dc] of ORTHO_DIRS) {
      const nr = pt.row + dr;
      const nc = pt.col + dc;
      if (nr < 0 || nc < 0 || nr >= size || nc >= size) continue;
      if (state.board[nr][nc] === myCell) adjFriend += 1;
      else if (state.board[nr][nc] === oppCell) {
        adjOpp += 1;
        const nk = pointKey(nr, nc);
        if (sim.nextBoard[nr][nc] === oppCell && !checkedOpp.has(nk)) {
          const og = inspectGoGroup(sim.nextBoard, nr, nc);
          for (const s of og.stones) checkedOpp.add(pointKey(s.row, s.col));
          if (og.liberties.length === 1) oppAtariHits += 1;
        }
      }
    }
    if (oppAtariHits > 0 && !isSelfAtari) {
      score += oppAtariHits * (difficulty === 'hard' ? 24 : 16) + (oppAtariHits >= 2 ? 32 : 0);
    }

    const edgeDist = Math.min(pt.row, pt.col, size - 1 - pt.row, size - 1 - pt.col);
    if (state.moves.length < size * 2) {
      if (hoshiSet.has(pk)) score += 16;
      if (edgeDist === 2 || edgeDist === 3) score += 8;
      if (edgeDist === 0) score -= 9;
    } else if (edgeDist === 0 && adjOpp === 0 && capturedCount === 0) {
      score -= 6;
    }

    if (adjFriend > 0 && adjOpp > 0) score += difficulty === 'hard' ? 12 : 8;
    else if (adjOpp > 0) score += 5;
    else if (adjFriend === 1) score += 4;
    else if (adjFriend >= 3 && adjOpp === 0) score -= 8;

    score += Math.min(ownLibs, 4) * 2.2 + nextRand(rng) * (difficulty === 'hard' ? 1.8 : 4.5);
    if (score > bestScore) {
      bestScore = score;
      bestMove = pt;
    }
  }

  if (!bestMove || (state.consecutivePasses >= 1 && bestScore < 4) || bestScore < -6) {
    return { seatIndex, type: 'pass' };
  }
  if (difficulty === 'easy' && easySafePool.length > 0 && bestScore < 20 && nextRand(rng) < 0.45) {
    const pick = easySafePool[Math.floor(nextRand(rng) * easySafePool.length)];
    return { seatIndex, type: 'place', payload: { row: pick.row, col: pick.col } };
  }
  return { seatIndex, type: 'place', payload: { row: bestMove.row, col: bestMove.col } };
}
