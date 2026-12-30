import type {
  BoardAIDifficulty,
  BoardMatchOutcome,
  XiangqiCoord,
  XiangqiLastMove,
  XiangqiLegalMove,
  XiangqiMoveRecord,
  XiangqiSide,
  XiangqiSnapshot,
} from '@/lib/minigame/board/boardTypes';

const XQ_VALUES: Record<string, number> = {
  K: 20000,
  R: 900,
  C: 460,
  H: 410,
  E: 210,
  A: 200,
  P: 100,
};

const PIECE_NAME_VI: Record<string, string> = {
  rK: 'Soái',
  rA: 'Sĩ',
  rE: 'Tượng',
  rH: 'Mã',
  rR: 'Xe',
  rC: 'Pháo',
  rP: 'Binh',
  bK: 'Tướng',
  bA: 'Sĩ',
  bE: 'Tịnh',
  bH: 'Mã',
  bR: 'Xe',
  bC: 'Pháo',
  bP: 'Tốt',
};

export interface LocalXiangqiGame {
  board: string[][];
  turn: XiangqiSide;
  nonCapturePlies: number;
  lastMove: XiangqiLastMove | null;
  capturedByRed: string[];
  capturedByBlack: string[];
  moves: XiangqiMoveRecord[];
  drawOfferBy: '' | XiangqiSide;
  timeLeftMs: { red: number; black: number };
  incrementMs: number;
  outcome: BoardMatchOutcome | null;
}

interface InternalXQMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  isCapture: boolean;
  screenPos?: XiangqiCoord;
}

function inGrid(r: number, c: number): boolean {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function sideOf(p: string): XiangqiSide | null {
  if (!p) return null;
  return p[0] === 'r' ? 'red' : 'black';
}

function oppSide(s: XiangqiSide): XiangqiSide {
  return s === 'red' ? 'black' : 'red';
}

function inPalace(r: number, c: number, side: XiangqiSide): boolean {
  if (c < 3 || c > 5) return false;
  return side === 'red' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

function cloneBoard(b: string[][]): string[][] {
  return b.map((row) => [...row]);
}

export function createLocalXiangqiGame(
  timeControlSec = 600,
  incrementSec = 5,
): LocalXiangqiGame {
  const board = [
    ['bR', 'bH', 'bE', 'bA', 'bK', 'bA', 'bE', 'bH', 'bR'],
    ['', '', '', '', '', '', '', '', ''],
    ['', 'bC', '', '', '', '', '', 'bC', ''],
    ['bP', '', 'bP', '', 'bP', '', 'bP', '', 'bP'],
    ['', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', ''],
    ['rP', '', 'rP', '', 'rP', '', 'rP', '', 'rP'],
    ['', 'rC', '', '', '', '', '', 'rC', ''],
    ['', '', '', '', '', '', '', '', ''],
    ['rR', 'rH', 'rE', 'rA', 'rK', 'rA', 'rE', 'rH', 'rR'],
  ];
  const ms = Math.max(0, timeControlSec * 1000);
  return {
    board,
    turn: 'red',
    nonCapturePlies: 0,
    lastMove: null,
    capturedByRed: [],
    capturedByBlack: [],
    moves: [],
    drawOfferBy: '',
    timeLeftMs: { red: ms, black: ms },
    incrementMs: Math.max(0, incrementSec * 1000),
    outcome: null,
  };
}

function findKing(board: string[][], side: XiangqiSide): XiangqiCoord | null {
  const target = side === 'red' ? 'rK' : 'bK';
  const rStart = side === 'red' ? 7 : 0;
  const rEnd = side === 'red' ? 9 : 2;
  for (let r = rStart; r <= rEnd; r += 1) {
    for (let c = 3; c <= 5; c += 1) {
      if (board[r][c] === target) return { row: r, col: c };
    }
  }
  return null;
}

export function kingsFacing(board: string[][]): boolean {
  const rk = findKing(board, 'red');
  const bk = findKing(board, 'black');
  if (!rk || !bk || rk.col !== bk.col) return false;
  for (let r = bk.row + 1; r < rk.row; r += 1) {
    if (board[r][rk.col]) return false;
  }
  return true;
}

function generatePseudoMoves(board: string[][], side: XiangqiSide): InternalXQMove[] {
  const out: InternalXQMove[] = [];
  const opp = oppSide(side);

  for (let r = 0; r < 10; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      const p = board[r][c];
      if (!p || sideOf(p) !== side) continue;
      const k = p[1];

      if (k === 'K') {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inPalace(nr, nc, side)) continue;
          const t = board[nr][nc];
          if (!t || sideOf(t) === opp) {
            out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: Boolean(t) });
          }
        }
      } else if (k === 'A') {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inPalace(nr, nc, side)) continue;
          const t = board[nr][nc];
          if (!t || sideOf(t) === opp) {
            out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: Boolean(t) });
          }
        }
      } else if (k === 'E') {
        for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inGrid(nr, nc)) continue;
          // Cannot cross river
          if (side === 'red' && nr < 5) continue;
          if (side === 'black' && nr > 4) continue;
          // Elephant eye block
          if (board[r + dr / 2][c + dc / 2]) continue;
          const t = board[nr][nc];
          if (!t || sideOf(t) === opp) {
            out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: Boolean(t) });
          }
        }
      } else if (k === 'H') {
        const steps: Array<[number, number, number, number]> = [
          [-2, -1, -1, 0], [-2, 1, -1, 0],
          [2, -1, 1, 0], [2, 1, 1, 0],
          [-1, -2, 0, -1], [1, -2, 0, -1],
          [-1, 2, 0, 1], [1, 2, 0, 1],
        ];
        for (const [dr, dc, lr, lc] of steps) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inGrid(nr, nc)) continue;
          // Horse leg block
          if (board[r + lr][c + lc]) continue;
          const t = board[nr][nc];
          if (!t || sideOf(t) === opp) {
            out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: Boolean(t) });
          }
        }
      } else if (k === 'R') {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          let nr = r + dr;
          let nc = c + dc;
          while (inGrid(nr, nc)) {
            const t = board[nr][nc];
            if (!t) {
              out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: false });
            } else {
              if (sideOf(t) === opp) {
                out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: true });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (k === 'C') {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          let nr = r + dr;
          let nc = c + dc;
          let screen: XiangqiCoord | null = null;
          while (inGrid(nr, nc)) {
            const t = board[nr][nc];
            if (!screen) {
              if (!t) {
                out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: false });
              } else {
                screen = { row: nr, col: nc };
              }
            } else if (t) {
              if (sideOf(t) === opp) {
                out.push({
                  fromRow: r,
                  fromCol: c,
                  toRow: nr,
                  toCol: nc,
                  isCapture: true,
                  screenPos: screen,
                });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (k === 'P') {
        const fwd = side === 'red' ? -1 : 1;
        const crossed = side === 'red' ? r <= 4 : r >= 5;
        const dirs: Array<[number, number]> = [[fwd, 0]];
        if (crossed) dirs.push([0, -1], [0, 1]);
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inGrid(nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || sideOf(t) === opp) {
            out.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc, isCapture: Boolean(t) });
          }
        }
      }
    }
  }
  return out;
}

function isSideInCheck(board: string[][], side: XiangqiSide): boolean {
  if (kingsFacing(board)) return true;
  const king = findKing(board, side);
  if (!king) return true;
  const oppMoves = generatePseudoMoves(board, oppSide(side));
  return oppMoves.some((m) => m.toRow === king.row && m.toCol === king.col);
}

function applyRawMove(board: string[][], m: InternalXQMove): string[][] {
  const next = cloneBoard(board);
  next[m.toRow][m.toCol] = next[m.fromRow][m.fromCol];
  next[m.fromRow][m.fromCol] = '';
  return next;
}

function generateLegalMoves(board: string[][], side: XiangqiSide): InternalXQMove[] {
  return generatePseudoMoves(board, side).filter((m) => {
    const next = applyRawMove(board, m);
    return !isSideInCheck(next, side);
  });
}

function formatXQNotation(board: string[][], m: InternalXQMove, side: XiangqiSide): string {
  const p = board[m.fromRow][m.fromCol];
  const name = PIECE_NAME_VI[p] ?? p;
  const fromFile = side === 'red' ? 9 - m.fromCol : m.fromCol + 1;
  const toFile = side === 'red' ? 9 - m.toCol : m.toCol + 1;
  if (m.fromRow === m.toRow) {
    return `${name} ${fromFile} bình ${toFile}`;
  }
  const forward = side === 'red' ? m.toRow < m.fromRow : m.toRow > m.fromRow;
  const dir = forward ? 'tấn' : 'thoái';
  const step =
    m.fromCol === m.toCol ? Math.abs(m.toRow - m.fromRow) : toFile;
  return `${name} ${fromFile} ${dir} ${step}`;
}

function computeMaterialDiff(board: string[][]): number {
  let diff = 0;
  for (let r = 0; r < 10; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      const p = board[r][c];
      if (!p || p[1] === 'K') continue;
      const v = Math.round((XQ_VALUES[p[1]] ?? 0) / 100);
      diff += p[0] === 'r' ? v : -v;
    }
  }
  return diff;
}

export function getXiangqiSnapshot(g: LocalXiangqiGame): XiangqiSnapshot {
  const check = isSideInCheck(g.board, g.turn);
  const king = findKing(g.board, g.turn);
  const raw = g.outcome ? [] : generateLegalMoves(g.board, g.turn);
  const legalMoves: XiangqiLegalMove[] = raw.map((m) => ({
    fromRow: m.fromRow,
    fromCol: m.fromCol,
    toRow: m.toRow,
    toCol: m.toCol,
    notation: formatXQNotation(g.board, m, g.turn),
    isCapture: m.isCapture,
    ...(m.screenPos ? { screenPos: m.screenPos } : {}),
  }));

  return {
    board: cloneBoard(g.board),
    turn: g.turn,
    inCheck: check,
    checkPos: check && king ? king : null,
    legalMoves,
    lastMove: g.lastMove ? { ...g.lastMove } : null,
    capturedByRed: [...g.capturedByRed],
    capturedByBlack: [...g.capturedByBlack],
    materialDiff: computeMaterialDiff(g.board),
    moves: [...g.moves],
    drawOfferBy: g.drawOfferBy,
    timeLeftMs: { ...g.timeLeftMs },
    outcome: g.outcome ? { ...g.outcome } : null,
  };
}

export function applyLocalXiangqiAction(
  g: LocalXiangqiGame,
  seatIndex: number,
  type: string,
  payload: Record<string, unknown> = {},
): { ok: boolean; error?: string; captured?: boolean; check?: boolean } {
  if (g.outcome) return { ok: false, error: 'Ván đấu đã kết thúc.' };
  const actorSide: XiangqiSide = seatIndex === 0 ? 'red' : 'black';

  if (type === 'resign') {
    const winSeat = seatIndex === 0 ? 1 : 0;
    const winSide = winSeat === 0 ? 'red' : 'black';
    g.outcome = {
      finished: true,
      winnerSeat: winSeat,
      winnerSide: winSide,
      reason: 'resign',
      scores: winSeat === 0 ? [1, 0] : [0, 1],
      summaryText: `${winSide === 'red' ? 'Quân Đỏ' : 'Quân Đen'} thắng do đối thủ xin thua.`,
    };
    return { ok: true };
  }
  if (type === 'offer_draw') {
    g.drawOfferBy = actorSide;
    return { ok: true };
  }
  if (type === 'decline_draw') {
    g.drawOfferBy = '';
    return { ok: true };
  }
  if (type === 'accept_draw' && g.drawOfferBy && g.drawOfferBy !== actorSide) {
    g.outcome = {
      finished: true,
      winnerSeat: -1,
      winnerSide: 'draw',
      reason: 'draw_agreement',
      scores: [0, 0],
      summaryText: 'Hai bên đồng ý hòa cờ.',
    };
    return { ok: true };
  }
  if (type !== 'move') return { ok: false, error: 'Hành động không hợp lệ.' };
  if (g.turn !== actorSide) return { ok: false, error: 'Chưa tới lượt bạn.' };

  const fr = Number(payload.fromRow);
  const fc = Number(payload.fromCol);
  const tr = Number(payload.toRow);
  const tc = Number(payload.toCol);
  const legal = generateLegalMoves(g.board, g.turn);
  const chosen = legal.find(
    (m) => m.fromRow === fr && m.fromCol === fc && m.toRow === tr && m.toCol === tc,
  );
  if (!chosen) return { ok: false, error: 'Nước đi Cờ Tướng không hợp lệ.' };

  const piece = g.board[fr][fc];
  const captured = g.board[tr][tc];
  const notation = formatXQNotation(g.board, chosen, g.turn);
  if (captured) {
    if (g.turn === 'red') g.capturedByRed.push(captured);
    else g.capturedByBlack.push(captured);
    g.nonCapturePlies = 0;
  } else {
    g.nonCapturePlies += 1;
  }

  g.board = applyRawMove(g.board, chosen);
  g.drawOfferBy = '';
  if (g.timeLeftMs[g.turn] > 0 && g.incrementMs > 0) {
    g.timeLeftMs[g.turn] += g.incrementMs;
  }
  g.lastMove = {
    fromRow: fr,
    fromCol: fc,
    toRow: tr,
    toCol: tc,
    piece,
    ...(captured ? { captured } : {}),
    notation,
  };
  g.moves.push({
    ply: g.moves.length + 1,
    side: g.turn,
    notation,
    fromRow: fr,
    fromCol: fc,
    toRow: tr,
    toCol: tc,
  });

  g.turn = oppSide(g.turn);
  const nextCheck = isSideInCheck(g.board, g.turn);
  const nextLegal = generateLegalMoves(g.board, g.turn);

  // In Xiangqi, zero legal moves (checkmate OR stalemate / Khốn Tướng) = LOSS for side to move!
  if (nextLegal.length === 0) {
    const winSide = oppSide(g.turn);
    const winSeat = winSide === 'red' ? 0 : 1;
    g.outcome = {
      finished: true,
      winnerSeat: winSeat,
      winnerSide: winSide,
      reason: nextCheck ? 'checkmate' : 'stalemate_loss',
      scores: winSeat === 0 ? [1, 0] : [0, 1],
      summaryText: nextCheck
        ? `Chiếu bí! ${winSide === 'red' ? 'Quân Đỏ' : 'Quân Đen'} chiến thắng.`
        : `Khốn tướng (hết nước đi)! ${winSide === 'red' ? 'Quân Đỏ' : 'Quân Đen'} chiến thắng.`,
    };
  } else if (g.nonCapturePlies >= 120) {
    g.outcome = {
      finished: true,
      winnerSeat: -1,
      winnerSide: 'draw',
      reason: 'non_capture_120',
      scores: [0, 0],
      summaryText: 'Hòa cờ theo luật 120 nước không ăn quân.',
    };
  }

  return { ok: true, captured: Boolean(captured), check: nextCheck };
}

function evaluateXQ(board: string[][]): number {
  let score = 0;
  for (let r = 0; r < 10; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      const p = board[r][c];
      if (!p) continue;
      const isR = p[0] === 'r';
      const k = p[1];
      let val = XQ_VALUES[k] ?? 0;
      if (k === 'P') {
        const crossed = isR ? r <= 4 : r >= 5;
        if (crossed) val += 85 + (4 - Math.abs(c - 4)) * 12;
      } else if (k === 'C' || k === 'H') {
        val += (4 - Math.abs(c - 4)) * 10;
      } else if (k === 'R') {
        val += (4 - Math.abs(c - 4)) * 8;
      }
      score += isR ? val : -val;
    }
  }
  return score;
}

function minimaxXQ(
  board: string[][],
  side: XiangqiSide,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const moves = generateLegalMoves(board, side);
  if (moves.length === 0) {
    return side === 'red' ? -50000 - depth : 50000 + depth;
  }
  if (depth === 0) return evaluateXQ(board);
  moves.sort((a, b) => (b.isCapture ? 1 : 0) - (a.isCapture ? 1 : 0));

  let a = alpha;
  let b = beta;
  if (side === 'red') {
    let best = -999999;
    for (const m of moves) {
      const v = minimaxXQ(applyRawMove(board, m), 'black', depth - 1, a, b);
      if (v > best) best = v;
      if (best > a) a = best;
      if (b <= a) break;
    }
    return best;
  }
  let best = 999999;
  for (const m of moves) {
    const v = minimaxXQ(applyRawMove(board, m), 'red', depth - 1, a, b);
    if (v < best) best = v;
    if (best < b) b = best;
    if (b <= a) break;
  }
  return best;
}

export function chooseLocalXiangqiAIMove(
  g: LocalXiangqiGame,
  difficulty: BoardAIDifficulty,
): { fromRow: number; fromCol: number; toRow: number; toCol: number } | null {
  if (g.outcome) return null;
  const moves = generateLegalMoves(g.board, g.turn);
  if (moves.length === 0) return null;
  const depth = difficulty === 'hard' ? 2 : difficulty === 'medium' ? 1 : 0;
  const maximizing = g.turn === 'red';
  let bestScore = maximizing ? -999999 : 999999;
  let bestMove = moves[0];
  for (const m of moves) {
    const next = applyRawMove(g.board, m);
    let sc =
      depth === 0
        ? evaluateXQ(next) + (Math.random() - 0.5) * 160
        : minimaxXQ(next, oppSide(g.turn), depth, -999999, 999999);
    if (difficulty === 'medium') sc += (Math.random() - 0.5) * 32;
    if ((maximizing && sc > bestScore) || (!maximizing && sc < bestScore)) {
      bestScore = sc;
      bestMove = m;
    }
  }
  return {
    fromRow: bestMove.fromRow,
    fromCol: bestMove.fromCol,
    toRow: bestMove.toRow,
    toCol: bestMove.toCol,
  };
}
