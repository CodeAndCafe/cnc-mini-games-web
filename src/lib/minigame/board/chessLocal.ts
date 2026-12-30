import type {
  BoardAIDifficulty,
  BoardMatchOutcome,
  ChessLastMove,
  ChessLegalMove,
  ChessMoveRecord,
  ChessSide,
  ChessSnapshot,
} from '@/lib/minigame/board/boardTypes';

const FILES = 'abcdefgh';

const PIECE_VALUES: Record<string, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 22, 22, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const KING_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

export interface LocalChessGame {
  board: string[][];
  turn: ChessSide;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: string;
  halfMoveClock: number;
  fullMoveNumber: number;
  lastMove: ChessLastMove | null;
  capturedByWhite: string[];
  capturedByBlack: string[];
  moves: ChessMoveRecord[];
  drawOfferBy: '' | ChessSide;
  timeLeftMs: { white: number; black: number };
  incrementMs: number;
  positionCounts: Record<string, number>;
  outcome: BoardMatchOutcome | null;
}

interface InternalMove {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  promotion?: 'q' | 'r' | 'b' | 'n';
  isCapture: boolean;
  isCastle?: boolean;
  isEnPassant?: boolean;
}

export function sqName(r: number, c: number): string {
  return `${FILES[c]}${8 - r}`;
}

export function parseSq(sq: string): [number, number] | null {
  if (!sq || sq.length !== 2) return null;
  const c = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]);
  if (c < 0 || !Number.isInteger(rank) || rank < 1 || rank > 8) return null;
  return [8 - rank, c];
}

function sideOf(piece: string): ChessSide | null {
  if (!piece) return null;
  return piece[0] === 'w' ? 'white' : 'black';
}

function oppSide(s: ChessSide): ChessSide {
  return s === 'white' ? 'black' : 'white';
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(b: string[][]): string[][] {
  return b.map((row) => [...row]);
}

function positionKey(g: Pick<LocalChessGame, 'board' | 'turn' | 'castling' | 'enPassant'>): string {
  const bStr = g.board.map((row) => row.map((c) => c || '.').join(',')).join('/');
  const cStr = `${g.castling.wK ? 'K' : ''}${g.castling.wQ ? 'Q' : ''}${g.castling.bK ? 'k' : ''}${g.castling.bQ ? 'q' : ''}`;
  return `${bStr}|${g.turn}|${cStr}|${g.enPassant}`;
}

export function createLocalChessGame(
  timeControlSec = 600,
  incrementSec = 5,
): LocalChessGame {
  const board = [
    ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
    ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
    ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'],
  ];
  const ms = Math.max(0, timeControlSec * 1000);
  const game: LocalChessGame = {
    board,
    turn: 'white',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: '',
    halfMoveClock: 0,
    fullMoveNumber: 1,
    lastMove: null,
    capturedByWhite: [],
    capturedByBlack: [],
    moves: [],
    drawOfferBy: '',
    timeLeftMs: { white: ms, black: ms },
    incrementMs: Math.max(0, incrementSec * 1000),
    positionCounts: {},
    outcome: null,
  };
  game.positionCounts[positionKey(game)] = 1;
  return game;
}

export function isSquareAttacked(
  board: string[][],
  r: number,
  c: number,
  bySide: ChessSide,
): boolean {
  const pref = bySide === 'white' ? 'w' : 'b';
  // Pawns
  const pawnDir = bySide === 'white' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc) && board[pr][pc] === `${pref}P`) return true;
  }
  // Knights
  const kDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of kDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc) && board[nr][nc] === `${pref}N`) return true;
  }
  // King
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === `${pref}K`) return true;
    }
  }
  // Orthogonal (R / Q)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === `${pref}R` || p === `${pref}Q`) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  // Diagonal (B / Q)
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === `${pref}B` || p === `${pref}Q`) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return false;
}

function findKing(board: string[][], side: ChessSide): [number, number] | null {
  const target = side === 'white' ? 'wK' : 'bK';
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      if (board[r][c] === target) return [r, c];
    }
  }
  return null;
}

function applyRawMove(board: string[][], m: InternalMove): string[][] {
  const next = cloneBoard(board);
  const piece = next[m.fr][m.fc];
  next[m.fr][m.fc] = '';
  if (m.isEnPassant) {
    next[m.fr][m.tc] = '';
  }
  if (m.isCastle) {
    if (m.tc === 6) {
      next[m.fr][5] = next[m.fr][7];
      next[m.fr][7] = '';
    } else if (m.tc === 2) {
      next[m.fr][3] = next[m.fr][0];
      next[m.fr][0] = '';
    }
  }
  next[m.tr][m.tc] = m.promotion
    ? `${piece[0]}${m.promotion.toUpperCase()}`
    : piece;
  return next;
}

function generateLegalInternalMoves(
  board: string[][],
  side: ChessSide,
  castling: LocalChessGame['castling'],
  enPassant: string,
): InternalMove[] {
  const pseudo: InternalMove[] = [];
  const opp = oppSide(side);
  const epCoord = parseSq(enPassant);

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = board[r][c];
      if (!p || sideOf(p) !== side) continue;
      const kind = p[1];
      if (kind === 'P') {
        const dir = side === 'white' ? -1 : 1;
        const startRow = side === 'white' ? 6 : 1;
        const promoRow = side === 'white' ? 0 : 7;
        const nr = r + dir;
        if (inBounds(nr, c) && !board[nr][c]) {
          if (nr === promoRow) {
            for (const pr of ['q', 'r', 'b', 'n'] as const) {
              pseudo.push({ fr: r, fc: c, tr: nr, tc: c, promotion: pr, isCapture: false });
            }
          } else {
            pseudo.push({ fr: r, fc: c, tr: nr, tc: c, isCapture: false });
            const nr2 = r + dir * 2;
            if (r === startRow && !board[nr2][c]) {
              pseudo.push({ fr: r, fc: c, tr: nr2, tc: c, isCapture: false });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (target && sideOf(target) === opp) {
            if (nr === promoRow) {
              for (const pr of ['q', 'r', 'b', 'n'] as const) {
                pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, promotion: pr, isCapture: true });
              }
            } else {
              pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCapture: true });
            }
          } else if (epCoord && epCoord[0] === nr && epCoord[1] === nc) {
            pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCapture: true, isEnPassant: true });
          }
        }
      } else if (kind === 'N') {
        for (const [dr, dc] of [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || sideOf(t) === opp) {
            pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCapture: Boolean(t) });
          }
        }
      } else if (kind === 'B' || kind === 'R' || kind === 'Q') {
        const dirs: Array<[number, number]> = [];
        if (kind === 'B' || kind === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (kind === 'R' || kind === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const t = board[nr][nc];
            if (!t) {
              pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCapture: false });
            } else {
              if (sideOf(t) === opp) {
                pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCapture: true });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (kind === 'K') {
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const t = board[nr][nc];
            if (!t || sideOf(t) === opp) {
              pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, isCapture: Boolean(t) });
            }
          }
        }
        // Castling
        const homeRow = side === 'white' ? 7 : 0;
        const rookPiece = side === 'white' ? 'wR' : 'bR';
        if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
          const canK = side === 'white' ? castling.wK : castling.bK;
          const canQ = side === 'white' ? castling.wQ : castling.bQ;
          if (
            canK &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7] === rookPiece &&
            !isSquareAttacked(board, homeRow, 5, opp) &&
            !isSquareAttacked(board, homeRow, 6, opp)
          ) {
            pseudo.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 6, isCapture: false, isCastle: true });
          }
          if (
            canQ &&
            !board[homeRow][1] &&
            !board[homeRow][2] &&
            !board[homeRow][3] &&
            board[homeRow][0] === rookPiece &&
            !isSquareAttacked(board, homeRow, 3, opp) &&
            !isSquareAttacked(board, homeRow, 2, opp)
          ) {
            pseudo.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 2, isCapture: false, isCastle: true });
          }
        }
      }
    }
  }

  return pseudo.filter((m) => {
    const next = applyRawMove(board, m);
    const king = findKing(next, side);
    return king ? !isSquareAttacked(next, king[0], king[1], opp) : false;
  });
}

function formatSan(
  board: string[][],
  m: InternalMove,
  allLegal: InternalMove[],
  side: ChessSide,
): string {
  if (m.isCastle) return m.tc === 6 ? 'O-O' : 'O-O-O';
  const piece = board[m.fr][m.fc];
  const kind = piece[1];
  let san = '';
  if (kind === 'P') {
    if (m.isCapture) san += FILES[m.fc];
  } else {
    san += kind;
    const amb = allLegal.filter(
      (o) =>
        o !== m &&
        board[o.fr][o.fc] === piece &&
        o.tr === m.tr &&
        o.tc === m.tc,
    );
    if (amb.length > 0) {
      const sameFile = amb.some((o) => o.fc === m.fc);
      const sameRank = amb.some((o) => o.fr === m.fr);
      if (!sameFile) san += FILES[m.fc];
      else if (!sameRank) san += String(8 - m.fr);
      else san += sqName(m.fr, m.fc);
    }
  }
  if (m.isCapture) san += 'x';
  san += sqName(m.tr, m.tc);
  if (m.promotion) san += `=${m.promotion.toUpperCase()}`;

  const next = applyRawMove(board, m);
  const opp = oppSide(side);
  const oppKing = findKing(next, opp);
  if (oppKing && isSquareAttacked(next, oppKing[0], oppKing[1], side)) {
    const oppMoves = generateLegalInternalMoves(
      next,
      opp,
      { wK: false, wQ: false, bK: false, bQ: false },
      '',
    );
    san += oppMoves.length === 0 ? '#' : '+';
  }
  return san;
}

function hasInsufficientMaterial(board: string[][]): boolean {
  const minors: Array<{ piece: string; colorSq: number }> = [];
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = board[r][c];
      if (!p || p[1] === 'K') continue;
      if (p[1] === 'P' || p[1] === 'R' || p[1] === 'Q') return false;
      minors.push({ piece: p, colorSq: (r + c) % 2 });
    }
  }
  if (minors.length <= 1) return true;
  if (
    minors.length === 2 &&
    minors[0].piece[1] === 'B' &&
    minors[1].piece[1] === 'B' &&
    minors[0].piece[0] !== minors[1].piece[0] &&
    minors[0].colorSq === minors[1].colorSq
  ) {
    return true;
  }
  return false;
}

function computeMaterialDiff(board: string[][]): number {
  let diff = 0;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = board[r][c];
      if (!p || p[1] === 'K') continue;
      const val = Math.round((PIECE_VALUES[p[1]] ?? 0) / 100);
      diff += p[0] === 'w' ? val : -val;
    }
  }
  return diff;
}

export function getChessSnapshot(g: LocalChessGame): ChessSnapshot {
  const kingPos = findKing(g.board, g.turn);
  const inCheck = kingPos
    ? isSquareAttacked(g.board, kingPos[0], kingPos[1], oppSide(g.turn))
    : false;
  const rawMoves = g.outcome
    ? []
    : generateLegalInternalMoves(g.board, g.turn, g.castling, g.enPassant);
  const legalMoves: ChessLegalMove[] = rawMoves.map((m) => ({
    from: sqName(m.fr, m.fc),
    to: sqName(m.tr, m.tc),
    san: formatSan(g.board, m, rawMoves, g.turn),
    ...(m.promotion ? { promotion: m.promotion } : {}),
    isCapture: m.isCapture,
    ...(m.isCastle ? { isCastle: true } : {}),
    ...(m.isEnPassant ? { isEnPassant: true } : {}),
  }));

  return {
    board: cloneBoard(g.board),
    turn: g.turn,
    castling: { ...g.castling },
    enPassant: g.enPassant,
    halfMoveClock: g.halfMoveClock,
    fullMoveNumber: g.fullMoveNumber,
    inCheck,
    checkSquare: inCheck && kingPos ? sqName(kingPos[0], kingPos[1]) : '',
    legalMoves,
    lastMove: g.lastMove ? { ...g.lastMove } : null,
    capturedByWhite: [...g.capturedByWhite],
    capturedByBlack: [...g.capturedByBlack],
    materialDiff: computeMaterialDiff(g.board),
    moves: [...g.moves],
    drawOfferBy: g.drawOfferBy,
    timeLeftMs: { ...g.timeLeftMs },
    outcome: g.outcome ? { ...g.outcome } : null,
  };
}

export function applyLocalChessAction(
  g: LocalChessGame,
  seatIndex: number,
  type: string,
  payload: Record<string, unknown> = {},
): { ok: boolean; error?: string; captured?: boolean; check?: boolean } {
  if (g.outcome) return { ok: false, error: 'Ván đấu đã kết thúc.' };
  const actorSide: ChessSide = seatIndex === 0 ? 'white' : 'black';

  if (type === 'resign') {
    const winSeat = seatIndex === 0 ? 1 : 0;
    const winSide = winSeat === 0 ? 'white' : 'black';
    g.outcome = {
      finished: true,
      winnerSeat: winSeat,
      winnerSide: winSide,
      reason: 'resign',
      scores: winSeat === 0 ? [1, 0] : [0, 1],
      summaryText: `${winSide === 'white' ? 'Quân Trắng' : 'Quân Đen'} thắng do đối thủ xin thua.`,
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

  const from = String(payload.from ?? '');
  const to = String(payload.to ?? '');
  const promo = payload.promotion ? String(payload.promotion).toLowerCase() : undefined;
  const legal = generateLegalInternalMoves(g.board, g.turn, g.castling, g.enPassant);
  const chosen = legal.find(
    (m) =>
      sqName(m.fr, m.fc) === from &&
      sqName(m.tr, m.tc) === to &&
      (!m.promotion || m.promotion === (promo ?? 'q')),
  );
  if (!chosen) return { ok: false, error: 'Nước đi không hợp lệ.' };

  const san = formatSan(g.board, chosen, legal, g.turn);
  const movingPiece = g.board[chosen.fr][chosen.fc];
  const capturedPiece = chosen.isEnPassant
    ? g.board[chosen.fr][chosen.tc]
    : g.board[chosen.tr][chosen.tc];

  if (capturedPiece) {
    if (g.turn === 'white') g.capturedByWhite.push(capturedPiece);
    else g.capturedByBlack.push(capturedPiece);
  }

  g.board = applyRawMove(g.board, chosen);
  g.drawOfferBy = '';

  // Update castling rights
  if (movingPiece === 'wK') { g.castling.wK = false; g.castling.wQ = false; }
  if (movingPiece === 'bK') { g.castling.bK = false; g.castling.bQ = false; }
  if (from === 'a1' || to === 'a1') g.castling.wQ = false;
  if (from === 'h1' || to === 'h1') g.castling.wK = false;
  if (from === 'a8' || to === 'a8') g.castling.bQ = false;
  if (from === 'h8' || to === 'h8') g.castling.bK = false;

  // En passant target
  if (movingPiece[1] === 'P' && Math.abs(chosen.tr - chosen.fr) === 2) {
    g.enPassant = sqName((chosen.fr + chosen.tr) / 2, chosen.fc);
  } else {
    g.enPassant = '';
  }

  g.halfMoveClock =
    movingPiece[1] === 'P' || chosen.isCapture ? 0 : g.halfMoveClock + 1;
  if (g.turn === 'black') g.fullMoveNumber += 1;

  if (g.timeLeftMs[g.turn] > 0 && g.incrementMs > 0) {
    g.timeLeftMs[g.turn] += g.incrementMs;
  }

  g.lastMove = {
    from,
    to,
    san,
    piece: movingPiece,
    ...(capturedPiece ? { captured: capturedPiece } : {}),
  };
  g.moves.push({ ply: g.moves.length + 1, color: g.turn, san, from, to });

  g.turn = oppSide(g.turn);
  const key = positionKey(g);
  g.positionCounts[key] = (g.positionCounts[key] ?? 0) + 1;

  const nextKing = findKing(g.board, g.turn);
  const inCheck = nextKing
    ? isSquareAttacked(g.board, nextKing[0], nextKing[1], oppSide(g.turn))
    : false;
  const nextMoves = generateLegalInternalMoves(
    g.board,
    g.turn,
    g.castling,
    g.enPassant,
  );

  if (nextMoves.length === 0) {
    if (inCheck) {
      const winSide = oppSide(g.turn);
      const winSeat = winSide === 'white' ? 0 : 1;
      g.outcome = {
        finished: true,
        winnerSeat: winSeat,
        winnerSide: winSide,
        reason: 'checkmate',
        scores: winSeat === 0 ? [1, 0] : [0, 1],
        summaryText: `Chiếu hết! ${winSide === 'white' ? 'Quân Trắng' : 'Quân Đen'} giành chiến thắng.`,
      };
    } else {
      g.outcome = {
        finished: true,
        winnerSeat: -1,
        winnerSide: 'draw',
        reason: 'stalemate',
        scores: [0, 0],
        summaryText: 'Hòa cờ do hết nước đi hợp lệ (Stalemate).',
      };
    }
  } else if (g.halfMoveClock >= 100) {
    g.outcome = {
      finished: true,
      winnerSeat: -1,
      winnerSide: 'draw',
      reason: 'fifty_move',
      scores: [0, 0],
      summaryText: 'Hòa cờ theo luật 50 nước không ăn quân.',
    };
  } else if (g.positionCounts[key] >= 3) {
    g.outcome = {
      finished: true,
      winnerSeat: -1,
      winnerSide: 'draw',
      reason: 'threefold',
      scores: [0, 0],
      summaryText: 'Hòa cờ do lặp thế cờ 3 lần.',
    };
  } else if (hasInsufficientMaterial(g.board)) {
    g.outcome = {
      finished: true,
      winnerSeat: -1,
      winnerSide: 'draw',
      reason: 'insufficient_material',
      scores: [0, 0],
      summaryText: 'Hòa cờ do không đủ lực lượng chiếu hết.',
    };
  }

  return { ok: true, captured: Boolean(capturedPiece), check: inCheck };
}

function evaluateBoard(board: string[][]): number {
  let score = 0;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const p = board[r][c];
      if (!p) continue;
      const isW = p[0] === 'w';
      const kind = p[1];
      const idx = isW ? r * 8 + c : (7 - r) * 8 + c;
      let pst = 0;
      if (kind === 'P') pst = PAWN_PST[idx];
      else if (kind === 'N') pst = KNIGHT_PST[idx];
      else if (kind === 'B') pst = BISHOP_PST[idx];
      else if (kind === 'K') pst = KING_PST[idx];
      const val = (PIECE_VALUES[kind] ?? 0) + pst;
      score += isW ? val : -val;
    }
  }
  return score;
}

function minimax(
  board: string[][],
  side: ChessSide,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const moves = generateLegalInternalMoves(
    board,
    side,
    { wK: false, wQ: false, bK: false, bQ: false },
    '',
  );
  if (moves.length === 0) {
    const k = findKing(board, side);
    if (k && isSquareAttacked(board, k[0], k[1], oppSide(side))) {
      return side === 'white' ? -50000 - depth : 50000 + depth;
    }
    return 0;
  }
  if (depth === 0) return evaluateBoard(board);

  // MVV-LVA ordering
  moves.sort((a, b) => (b.isCapture ? 1 : 0) - (a.isCapture ? 1 : 0));

  let a = alpha;
  let b = beta;
  if (side === 'white') {
    let best = -999999;
    for (const m of moves) {
      const v = minimax(applyRawMove(board, m), 'black', depth - 1, a, b);
      if (v > best) best = v;
      if (best > a) a = best;
      if (b <= a) break;
    }
    return best;
  }
  let best = 999999;
  for (const m of moves) {
    const v = minimax(applyRawMove(board, m), 'white', depth - 1, a, b);
    if (v < best) best = v;
    if (best < b) b = best;
    if (b <= a) break;
  }
  return best;
}

export function chooseLocalChessAIMove(
  g: LocalChessGame,
  difficulty: BoardAIDifficulty,
): { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null {
  if (g.outcome) return null;
  const moves = generateLegalInternalMoves(
    g.board,
    g.turn,
    g.castling,
    g.enPassant,
  );
  if (moves.length === 0) return null;
  const depth = difficulty === 'hard' ? 2 : difficulty === 'medium' ? 1 : 0;
  const maximizing = g.turn === 'white';

  let bestScore = maximizing ? -999999 : 999999;
  let bestMove = moves[0];
  for (const m of moves) {
    const next = applyRawMove(g.board, m);
    let sc =
      depth === 0
        ? evaluateBoard(next) + (Math.random() - 0.5) * 140
        : minimax(next, oppSide(g.turn), depth, -999999, 999999);
    if (difficulty === 'medium') sc += (Math.random() - 0.5) * 28;
    if ((maximizing && sc > bestScore) || (!maximizing && sc < bestScore)) {
      bestScore = sc;
      bestMove = m;
    }
  }
  return {
    from: sqName(bestMove.fr, bestMove.fc),
    to: sqName(bestMove.tr, bestMove.tc),
    ...(bestMove.promotion ? { promotion: bestMove.promotion } : {}),
  };
}
