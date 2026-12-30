export type DominoDifficulty = 'easy' | 'medium' | 'hard';
export type DominoMode = 'draw' | 'block';
export type DominoSide = 'left' | 'right';
export type DominoPhase = 'playing' | 'round_end' | 'match_end';
export type DominoThemeSkin =
  | 'monte_carlo_emerald'
  | 'obsidian_velvet'
  | 'ivory_walnut';

export interface DominoTile {
  id: string;
  a: number;
  b: number;
}

export interface DominoChainTile {
  id: string;
  left: number;
  right: number;
  isDouble: boolean;
  playedBySeat: number;
}

export interface DominoHandView {
  seatIndex: number;
  count: number;
  pipTotal: number;
  tiles?: DominoTile[];
}

export interface DominoLegalPlay {
  tileId: string;
  side: DominoSide;
}

export interface DominoLastAction {
  seatIndex: number;
  type: string;
  tileId?: string;
  side?: string;
  message: string;
}

export interface DominoRoundResult {
  winnerSeat: number;
  reason: 'domino' | 'blocked' | 'resign';
  pointsAwarded: number;
  seatPips: number[];
}

export interface DominoMatchOutcome {
  finished: boolean;
  winnerSeat: number;
  winnerSide: string;
  reason: string;
  scores: number[];
  summaryText: string;
}

export interface DominoSnapshot {
  phase: DominoPhase;
  roundNumber: number;
  targetScore: number;
  dominoMode: DominoMode;
  turnSeat: number;
  chain: DominoChainTile[];
  leftEnd: number;
  rightEnd: number;
  boneyardCount: number;
  hands: DominoHandView[];
  legalPlays: DominoLegalPlay[];
  canDraw: boolean;
  canPass: boolean;
  consecutivePasses: number;
  scores: number[];
  lastAction: DominoLastAction | null;
  roundResult: DominoRoundResult | null;
  outcome: DominoMatchOutcome | null;
}

export interface DominoConfig {
  maxPlayers?: 2 | 3 | 4;
  dominoMode?: DominoMode;
  targetScore?: number;
  aiDifficulty?: DominoDifficulty;
  seatNames?: string[];
  seed?: number;
}

export interface DominoActionInput {
  seatIndex: number;
  type: 'play' | 'draw' | 'pass' | 'next_round' | 'resign';
  payload?: {
    tileId?: string;
    side?: DominoSide;
  };
}

export interface DominoLocalState {
  maxPlayers: 2 | 3 | 4;
  dominoMode: DominoMode;
  targetScore: number;
  aiDifficulty: DominoDifficulty;
  seatNames: string[];
  rngState: number;
  phase: DominoPhase;
  roundNumber: number;
  roundStarterSeat: number;
  turnSeat: number;
  chain: DominoChainTile[];
  leftEnd: number;
  rightEnd: number;
  boneyard: DominoTile[];
  hands: DominoTile[][];
  consecutivePasses: number;
  scores: number[];
  lastAction: DominoLastAction | null;
  roundResult: DominoRoundResult | null;
  outcome: DominoMatchOutcome | null;
}

export interface DominoLayoutSlot {
  index: number;
  tile: DominoChainTile;
  cx: number;
  cy: number;
  width: number;
  height: number;
  orientation: 'horizontal' | 'vertical';
  firstPip: number;
  secondPip: number;
  flowDir: 1 | -1 | 0;
}

export interface DominoDropAnchor {
  side: DominoSide;
  cx: number;
  cy: number;
  width: number;
  height: number;
  orientation: 'horizontal' | 'vertical';
  requiredPip: number;
}

export interface DominoChainLayout {
  slots: DominoLayoutSlot[];
  leftAnchor: DominoDropAnchor;
  rightAnchor: DominoDropAnchor;
  bounds: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    width: number;
    height: number;
  };
}
