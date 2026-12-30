import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export const LUDO_TRACK_LENGTH = 56;
export const LUDO_HOME_STEPS = 6;
export const LUDO_HORSES_PER_PLAYER = 4;

export const LUDO_SAFE_TILES: readonly number[] = [6, 20, 34, 48];
export const LUDO_BOOST_TILES: readonly number[] = [4, 18, 32, 46];
export const LUDO_LUCKY_TILES: readonly number[] = [10, 24, 38, 52];

export type LudoColor = 'red' | 'yellow' | 'green' | 'blue';
export type LudoMode = 'classic_vn' | 'turbo_arcade';
export type LudoCameraMode = '3d' | '2.5d' | '2d';
export const LUDO_CAMERA_STORAGE_KEY = 'cnc_ludo_camera_mode';
export type LudoBoardThemeId =
  | 'royal_wood'
  | 'jade_cafe'
  | 'sakura_festival'
  | 'neon_arcade';
export type LudoDifficulty = 'easy' | 'medium' | 'hard';
export type LudoPhase = 'waiting_roll' | 'waiting_move' | 'finished';
export type LudoAnimSpeed = 1 | 1.5 | 2;
export type LudoLuckyEffect = 'bonus_turn' | 'shield' | 'boost2' | 'jackpot';

/**
 * Canonical Vietnamese Counter-Clockwise (CCW) seat order:
 * Red (Top-Right) -> Blue (Top-Left) -> Yellow (Bottom-Left) -> Green (Bottom-Right).
 */
export const LUDO_COLOR_ORDER: readonly LudoColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
];

export const LUDO_START_TRACK: Record<LudoColor, number> = {
  red: 0,
  blue: 14,
  yellow: 28,
  green: 42,
};

export const LUDO_ENTRY_TRACK: Record<LudoColor, number> = {
  red: 55,
  blue: 13,
  yellow: 27,
  green: 41,
};

export interface LudoHorseState {
  horseIndex: number; // 0..3
  color: LudoColor;
  location: 'stable' | 'track' | 'home';
  trackPos: number; // 0..55 when on track, else -1
  stepsFromStart: number; // 0..55 when on track, else -1
  homeRank: number; // 1..6 when in home, else 0
  locked: boolean; // locked crown at descending 6 -> 5 -> 4 -> 3
  shielded: boolean;
}

export interface LudoMovePathStep {
  zone: 'stable' | 'track' | 'home';
  color?: LudoColor;
  index: number;
}

export type LudoMoveActionType = 'deploy' | 'move_die' | 'move_combined';

export interface LudoCaptureTarget {
  trackPos: number;
  seatColor: LudoColor;
  horseIndex: number;
}

export interface LudoLegalMove {
  id: string;
  actionType: LudoMoveActionType;
  horseIndex: number;
  dieIndex: number; // 0 or 1 for single die, -1 for combined/deploy pair
  dieValue: number;
  path: LudoMovePathStep[];
  willCapture: boolean;
  captureColor?: LudoColor;
  captureHorseIndex?: number;
  captureTargets?: LudoCaptureTarget[];
  willCrown: boolean;
  targetTrack: number; // 0..55 or -1 if home
  targetHomeRank: number; // 1..6 or 0 if track
  labelVi: string;
}

export type LudoEventType =
  | 'dice_roll'
  | 'horse_deploy'
  | 'horse_hop'
  | 'horse_capture'
  | 'tile_boost'
  | 'tile_lucky'
  | 'horse_crown'
  | 'bonus_turn'
  | 'no_moves'
  | 'triple_double_bust'
  | 'match_win'
  | 'emote';

export interface LudoGameEvent {
  seq: number;
  type: LudoEventType;
  playerId?: string;
  color?: LudoColor;
  horseIndex?: number;
  targetColor?: LudoColor;
  targetHorseIndex?: number;
  dice?: number[];
  path?: LudoMovePathStep[];
  fromTrack?: number;
  toTrack?: number;
  toHomeRank?: number;
  luckyEffect?: LudoLuckyEffect;
  emoteId?: string;
  text?: string;
}

export interface LudoPlayerState {
  id: string;
  seatIndex: number;
  playerType: 'user' | 'guest' | 'bot';
  playerId?: string | null;
  displayName: string;
  color: LudoColor;
  isBot: boolean;
  botDifficulty: LudoDifficulty;
  horses: LudoHorseState[];
  horsesFinished: number;
  captures: number;
  timesCaptured: number;
  doubleRolls: number;
  score: number;
  eloDelta?: number;
}

export interface LudoStanding {
  playerId: string;
  displayName: string;
  color: LudoColor;
  rank: number;
  horsesFinished: number;
  captures: number;
  score: number;
  isBot: boolean;
}

export interface LudoLastEmote {
  seq: number;
  playerId: string;
  emoteId: string;
  sentAt?: string;
}

export interface LudoGameState {
  matchId: string;
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  phase: LudoPhase;
  turnNumber: number;
  currentTurnIndex: number;
  currentPlayerId: string;
  currentColor: LudoColor;
  dice: number[];
  usedDiceIndices: number[];
  pendingBonusTurn: boolean;
  consecutiveDoubles: number;
  turnDeadlineMs: number;
  players: LudoPlayerState[];
  legalMoves: LudoLegalMove[];
  eventSeq: number;
  lastEvents: LudoGameEvent[];
  winnerId: string | null;
  winnerColor: LudoColor | null;
  isDraw: boolean;
  endReason?: string;
  lastEmote?: LudoLastEmote | null;
  standings: LudoStanding[];
  totalCaptures: number;
  rngState: number;
  startedAt: string;
  finishedAt: string | null;
}

export interface LudoLocalLaunchConfig {
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  playerCount: 2 | 3 | 4;
  difficulty: LudoDifficulty;
  playerName: string;
  playerColor?: LudoColor;
  isGuest: boolean;
  playerId?: string | null;
  seed?: number;
}

// --- Online Room & Leaderboard DTOs ---

export interface LudoRoomPlayer {
  id: string;
  seatIndex: number;
  playerType: 'user' | 'guest' | 'bot';
  playerId?: string | null;
  displayName: string;
  color: LudoColor;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
}

export interface LudoRoomSnapshot {
  id: string;
  roomCode: string;
  name?: string;
  status: 'waiting' | 'playing' | 'finished';
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  maxPlayers: number;
  aiDifficulty: LudoDifficulty;
  isPrivate: boolean;
  hasPassword?: boolean;
  hostActorId: string;
  hostPlayerId?: string;
  myActorId?: string | null;
  isHost?: boolean;
  version: number;
  rematchRoomId?: string | null;
  players: LudoRoomPlayer[];
  gameState: LudoGameState | null;
  lastEmote?: LudoLastEmote | null;
  verifiedResult?: GameResultEnvelope | null;
  createdAt: string;
  updatedAt: string;
}

export interface LudoLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  username?: string | null;
  eloRating: number;
  peakElo: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate?: number;
  classicVnWins?: number;
  turboArcadeWins?: number;
  totalCaptures: number;
  totalHorsesFinished: number;
  bestScore: number;
  currentStreak: number;
  bestStreak: number;
  rankTier?: RankTierInfo;
}

export interface LudoMatchHistoryItem {
  id: string;
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  winnerName: string;
  placement: number;
  horsesFinished: number;
  captures: number;
  score: number;
  eloDelta: number;
  durationSec: number;
  finishedAt: string;
}

export interface CreateLudoRoomRequest {
  name?: string;
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  maxPlayers: 2 | 3 | 4;
  aiDifficulty: LudoDifficulty;
  isPrivate: boolean;
  password?: string;
}

export interface UpdateLudoRoomConfigRequest {
  name?: string;
  mode?: LudoMode;
  boardTheme?: LudoBoardThemeId;
  maxPlayers?: 2 | 3 | 4;
  aiDifficulty?: LudoDifficulty;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
  ready?: boolean;
}

export interface LudoActionPayload {
  action: 'roll' | 'move' | 'pass' | 'send_emote';
  moveId?: string;
  horseIndex?: number;
  dieIndex?: number;
  emoteId?: string;
}

export function isValidLudoColor(raw: unknown): raw is LudoColor {
  return raw === 'red' || raw === 'yellow' || raw === 'green' || raw === 'blue';
}

export function isValidLudoMode(raw: unknown): raw is LudoMode {
  return raw === 'classic_vn' || raw === 'turbo_arcade';
}

export function isValidLudoTheme(raw: unknown): raw is LudoBoardThemeId {
  return (
    raw === 'royal_wood' ||
    raw === 'jade_cafe' ||
    raw === 'sakura_festival' ||
    raw === 'neon_arcade'
  );
}

export function isValidLudoDifficulty(raw: unknown): raw is LudoDifficulty {
  return raw === 'easy' || raw === 'medium' || raw === 'hard';
}

export function isValidLudoCameraMode(raw: unknown): raw is LudoCameraMode {
  return raw === '3d' || raw === '2.5d' || raw === '2d';
}

export function getSeatColorsForCount(count: 2 | 3 | 4): readonly LudoColor[] {
  if (count === 2) return ['red', 'yellow'];
  if (count === 3) return ['red', 'blue', 'yellow'];
  return ['red', 'blue', 'yellow', 'green'];
}
