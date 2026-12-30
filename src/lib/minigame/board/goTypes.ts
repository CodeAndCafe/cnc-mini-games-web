export type GoBoardSize = 9 | 13 | 19;
export type GoColor = 'black' | 'white';
export type GoCell = 0 | 1 | 2;
export type GoPhase = 'playing' | 'scoring' | 'finished';
export type GoDifficulty = 'easy' | 'medium' | 'hard';
export type GoThemeSkin = 'kyoto_hinoki' | 'obsidian_zen' | 'celadon_mist';

export interface GoPoint {
  row: number;
  col: number;
}

export interface GoAtariPoint {
  row: number;
  col: number;
  color: GoColor;
}

export interface GoLastMove {
  row: number;
  col: number;
  color: GoColor;
  pass: boolean;
  capturedCount: number;
  coord: string;
}

export interface GoMoveRecord {
  ply: number;
  color: GoColor;
  row: number;
  col: number;
  pass: boolean;
  coord: string;
}

export interface GoScoreBreakdown {
  blackStones: number;
  blackTerritory: number;
  whiteStones: number;
  whiteTerritory: number;
  komi: number;
  blackTotal: number;
  whiteTotal: number;
  margin: number;
  leader: GoColor;
}

export interface GoMatchOutcome {
  finished: boolean;
  winnerSeat: number;
  winnerSide: string;
  reason: string;
  scores: number[];
  summaryText: string;
}

export interface GoSnapshot {
  boardSize: GoBoardSize;
  komi: number;
  phase: GoPhase;
  board: GoCell[][];
  turn: GoColor;
  koPoint: GoPoint | null;
  capturesBlack: number;
  capturesWhite: number;
  consecutivePasses: number;
  lastMove: GoLastMove | null;
  atariPoints: GoAtariPoint[];
  territoryMap: GoCell[][];
  deadStones: GoPoint[];
  scoreConfirmedBy: { black: boolean; white: boolean };
  scoreBreakdown: GoScoreBreakdown;
  moves: GoMoveRecord[];
  timeLeftMs: { black: number; white: number };
  outcome: GoMatchOutcome | null;
}

export interface GoConfig {
  boardSize?: GoBoardSize;
  komi?: number;
  timeControlSec?: number;
  incrementSec?: number;
  aiDifficulty?: GoDifficulty;
  seed?: number;
}

export interface GoActionInput {
  seatIndex: number;
  type:
    | 'place'
    | 'pass'
    | 'toggle_dead'
    | 'confirm_score'
    | 'resume_play'
    | 'resign'
    | 'claim_timeout';
  payload?: {
    row?: number;
    col?: number;
  };
}

export interface GoLocalState {
  boardSize: GoBoardSize;
  komi: number;
  incrementMs: number;
  aiDifficulty: GoDifficulty;
  rngState: number;
  phase: GoPhase;
  board: GoCell[][];
  turn: GoColor;
  koPoint: GoPoint | null;
  capturesBlack: number;
  capturesWhite: number;
  consecutivePasses: number;
  lastMove: GoLastMove | null;
  deadStones: Set<string>;
  scoreConfirmedBy: { black: boolean; white: boolean };
  moves: GoMoveRecord[];
  positionHistory: Set<string>;
  timeLeftMs: { black: number; white: number };
  outcome: GoMatchOutcome | null;
}
