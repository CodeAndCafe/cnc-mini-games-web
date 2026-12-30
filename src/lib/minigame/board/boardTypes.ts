export type BoardGameSlug = 'chess' | 'xiangqi' | 'domino' | 'go';

export type BoardAIDifficulty = 'easy' | 'medium' | 'hard';

export type BoardPolarity = 'dark' | 'light';

export type BoardSoundEffect =
  | 'chess_move'
  | 'chess_capture'
  | 'chess_check'
  | 'xiangqi_move'
  | 'xiangqi_capture'
  | 'domino_place'
  | 'domino_draw'
  | 'go_stone'
  | 'go_capture'
  | 'victory'
  | 'defeat'
  | 'ui_click';

export interface BoardMatchOutcome {
  finished: boolean;
  winnerSeat: number; // -1 for draw
  winnerSide: string;
  reason: string;
  scores: number[];
  summaryText: string;
}

export interface BoardRoomPlayerDTO {
  actorId: string;
  displayName: string;
  avatarUrl: string;
  playerType: 'user' | 'guest' | 'bot';
  isHost: boolean;
  isBot: boolean;
  isReady: boolean;
  seatIndex: number;
  seatSide: string;
  timeLeftMs: number;
  score: number;
  connected: boolean;
}

export interface BoardRoomSnapshotDTO {
  game: BoardGameSlug;
  id: string;
  roomCode: string;
  roomName: string;
  status: 'waiting' | 'playing' | 'finished';
  hostActorId: string;
  myActorId: string;
  mySeatIndex: number;
  hasPassword: boolean;
  isPrivate: boolean;
  mode: string;
  boardTheme: string;
  aiDifficulty: BoardAIDifficulty;
  maxPlayers: number;
  timeControlSec: number;
  incrementSec: number;
  boardSize: number;
  komi: number;
  targetScore: number;
  dominoMode: 'draw' | 'block';
  version: number;
  players: BoardRoomPlayerDTO[];
  state: unknown;
  outcome: BoardMatchOutcome | null;
  updatedAt: string;
}

export interface BoardActionInput {
  type: string;
  payload?: Record<string, unknown>;
}

export interface BoardCanvasProps<TSnap = unknown> {
  snapshot: TSnap;
  mySeatIndex: number;
  themeSkin: string;
  polarity: BoardPolarity;
  disabled?: boolean;
  flipped?: boolean;
  onAction: (action: BoardActionInput) => void;
  onPlaySound?: (sfx: BoardSoundEffect) => void;
}

// --- Chess Snapshot Contract (Section 4A) ---

export type ChessSide = 'white' | 'black';

export interface ChessLegalMove {
  from: string;
  to: string;
  san: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  isCapture: boolean;
  isCastle?: boolean;
  isEnPassant?: boolean;
}

export interface ChessLastMove {
  from: string;
  to: string;
  san: string;
  piece: string;
  captured?: string;
}

export interface ChessMoveRecord {
  ply: number;
  color: ChessSide;
  san: string;
  from: string;
  to: string;
}

export interface ChessSnapshot {
  board: string[][];
  turn: ChessSide;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: string;
  halfMoveClock: number;
  fullMoveNumber: number;
  inCheck: boolean;
  checkSquare: string;
  legalMoves: ChessLegalMove[];
  lastMove: ChessLastMove | null;
  capturedByWhite: string[];
  capturedByBlack: string[];
  materialDiff: number;
  moves: ChessMoveRecord[];
  drawOfferBy: '' | ChessSide;
  timeLeftMs: { white: number; black: number };
  outcome: BoardMatchOutcome | null;
}

// --- Xiangqi Snapshot Contract (Section 4B) ---

export type XiangqiSide = 'red' | 'black';

export interface XiangqiCoord {
  row: number;
  col: number;
}

export interface XiangqiLegalMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  notation: string;
  isCapture: boolean;
  screenPos?: XiangqiCoord;
}

export interface XiangqiLastMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  piece: string;
  captured?: string;
  notation: string;
}

export interface XiangqiMoveRecord {
  ply: number;
  side: XiangqiSide;
  notation: string;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
}

export interface XiangqiSnapshot {
  board: string[][];
  turn: XiangqiSide;
  inCheck: boolean;
  checkPos: XiangqiCoord | null;
  legalMoves: XiangqiLegalMove[];
  lastMove: XiangqiLastMove | null;
  capturedByRed: string[];
  capturedByBlack: string[];
  materialDiff: number;
  moves: XiangqiMoveRecord[];
  drawOfferBy: '' | XiangqiSide;
  timeLeftMs: { red: number; black: number };
  outcome: BoardMatchOutcome | null;
}

// --- Local Launch & Leaderboard Types ---

export interface BoardLocalLaunchConfig {
  game: BoardGameSlug;
  mode: string;
  boardTheme: string;
  aiDifficulty: BoardAIDifficulty;
  maxPlayers: number;
  timeControlSec: number;
  incrementSec: number;
  boardSize: 9 | 13 | 19;
  komi: number;
  targetScore: 1 | 50 | 100;
  dominoMode: 'draw' | 'block';
  playerName: string;
  playerId: string;
  isGuest: boolean;
}

export interface BoardLeaderboardEntry {
  rank: number;
  actorId: string;
  displayName: string;
  playerType: 'user' | 'guest';
  elo: number;
  peakElo: number;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  bestStreak: number;
}

export interface BoardMatchHistoryItem {
  id: string;
  game: BoardGameSlug;
  mode: string;
  result: 'win' | 'loss' | 'draw';
  opponentName: string;
  eloDelta: number;
  reason: string;
  playedAt: string;
}

export const BOARD_GAME_SLUGS: readonly BoardGameSlug[] = [
  'chess',
  'xiangqi',
  'domino',
  'go',
] as const;

export function isBoardGameSlug(raw: unknown): raw is BoardGameSlug {
  return (
    raw === 'chess' ||
    raw === 'xiangqi' ||
    raw === 'domino' ||
    raw === 'go'
  );
}
