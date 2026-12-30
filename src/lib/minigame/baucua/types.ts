import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export const BAU_CUA_FACES = [
  'bau',
  'cua',
  'tom',
  'ca',
  'ga',
  'nai',
] as const;

export type BauCuaFace = (typeof BAU_CUA_FACES)[number];

export type BauCuaMode = 'classic_tet' | 'festival_chaos' | 'dealer_duel';

export type BauCuaCharmId = 'double_kim_bai' | 'lucky_shield' | 'lucky_charm';

export type BauCuaRoundEvent =
  | 'none'
  | 'red_envelope_rain'
  | 'golden_die'
  | 'super_finale';

export type BauCuaPhase =
  | 'betting'
  | 'shaking'
  | 'peeking'
  | 'round_result'
  | 'finished';

export type BauCuaBotStyle =
  | 'balanced'
  | 'lucky_chaser'
  | 'high_roller'
  | 'hot_streak'
  | 'contrarian'
  | 'triple_hunter'
  | 'cautious';

export type BauCuaBets = Record<BauCuaFace, number>;

export type BauCuaCharmInventory = Record<BauCuaCharmId, number>;

export interface BauCuaRoundSeatPayout {
  playerId: string;
  displayName: string;
  isDealer: boolean;
  wagered: number;
  baseProfit: number;
  tripleBonus: number;
  luckyMascotBonus: number;
  charmBonus: number;
  streakBonus: number;
  shieldRefund: number;
  eventBonus: number;
  jackpotShare: number;
  dealerDelta: number;
  netDelta: number;
  finalCoins: number;
  wonFaces: BauCuaFace[];
  usedCharm: BauCuaCharmId | null;
}

export interface BauCuaRoundRecord {
  roundNumber: number;
  dice: [BauCuaFace, BauCuaFace, BauCuaFace];
  isTriple: boolean;
  luckyMascot: BauCuaFace;
  event: BauCuaRoundEvent;
  dealerSeatIndex: number | null;
  jackpotPotBefore: number;
  jackpotPotAfter: number;
  jackpotTriggered: boolean;
  seatPayouts: BauCuaRoundSeatPayout[];
}

export interface BauCuaPlayerState {
  id: string;
  seatIndex: number;
  playerType: 'user' | 'guest' | 'bot';
  playerId: string | null;
  displayName: string;
  isBot: boolean;
  botStyle?: BauCuaBotStyle;
  coins: number;
  startingCoins: number;
  totalWagered: number;
  totalReturned: number;
  netProfit: number;
  bets: BauCuaBets;
  lastBets: BauCuaBets;
  locked: boolean;
  activeCharm: BauCuaCharmId | null;
  charmFace: BauCuaFace | null;
  charmsRemaining: BauCuaCharmInventory;
  roundStreak: number;
  bestRoundStreak: number;
  roundsWon: number;
  tripleHits: number;
  jackpotsWon: number;
  dealerWins: number;
  rescuesUsed: number;
  lastRoundDelta: number;
  lastRoundBreakdown: BauCuaRoundSeatPayout | null;
  eloDelta?: number;
}

export interface BauCuaStanding {
  playerId: string;
  displayName: string;
  rank: number;
  finalCoins: number;
  netProfit: number;
  roundsWon: number;
  tripleHits: number;
  jackpotsWon: number;
  dealerWins: number;
  bestRoundStreak: number;
  bestRoundGain?: number;
  rescuesUsed: number;
  isBot: boolean;
  eloDelta?: number;
}

export interface BauCuaGameState {
  matchId: string;
  mode: BauCuaMode;
  phase: BauCuaPhase;
  roundNumber: number;
  totalRounds: number;
  startingCoins: number;
  minBet: number;
  maxBetPerRound: number;
  currentRoundMaxBet: number;
  luckyMascot: BauCuaFace;
  roundEvent: BauCuaRoundEvent;
  dealerSeatIndex: number | null;
  jackpotPot: number;
  currentDice: [BauCuaFace, BauCuaFace, BauCuaFace] | null;
  isTriple: boolean;
  players: BauCuaPlayerState[];
  roundHistory: BauCuaRoundRecord[];
  winnerId: string | null;
  isDraw: boolean;
  standings: BauCuaStanding[];
  rngState: number;
  eventSeq: number;
  startedAt: string;
  finishedAt: string | null;
  endReason?: string;
}

export type BauCuaActionPayload =
  | { type: 'bet'; face: BauCuaFace; amount: number }
  | { type: 'clear_bets' }
  | { type: 'repeat_bets' }
  | { type: 'use_charm'; charm: BauCuaCharmId; face?: BauCuaFace }
  | { type: 'lock_bets' }
  | { type: 'shake_reveal' }
  | { type: 'next_round' };

export interface BauCuaRoomPlayer {
  id: string;
  seatIndex: number;
  playerType: 'user' | 'guest' | 'bot';
  playerId: string | null;
  displayName: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
}

export interface BauCuaRoomSnapshot {
  id: string;
  roomCode: string;
  name?: string;
  status: 'waiting' | 'playing' | 'finished';
  mode: BauCuaMode;
  maxPlayers: number;
  isPrivate: boolean;
  hasPassword?: boolean;
  botFill?: boolean;
  hostActorId: string;
  hostPlayerId?: string;
  myActorId?: string | null;
  isHost?: boolean;
  version: number;
  rematchRoomId?: string | null;
  players: BauCuaRoomPlayer[];
  gameState: BauCuaGameState | null;
  verifiedResult?: GameResultEnvelope | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBauCuaRoomRequest {
  name?: string;
  mode: BauCuaMode;
  maxPlayers: number;
  isPrivate: boolean;
  password?: string;
  botFill?: boolean;
}

export interface UpdateBauCuaRoomConfigRequest {
  name?: string;
  mode?: BauCuaMode;
  maxPlayers?: number;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
  botFill?: boolean;
  ready?: boolean;
}

export interface BauCuaLocalLaunchConfig {
  mode: BauCuaMode;
  playerCount: number;
  playerName: string;
  isGuest: boolean;
  playerId?: string | null;
  seed?: number;
}

export interface BauCuaSoloRecordPayload {
  matchId: string;
  mode: BauCuaMode;
  durationSec: number;
  finalCoins: number;
  startingCoins: number;
  netProfit: number;
  roundsPlayed: number;
  roundsWon: number;
  tripleHits: number;
  jackpotsWon: number;
  dealerWins: number;
  bestRoundStreak: number;
  bestRoundGain?: number;
  rescuesUsed: number;
  placement: number;
  playerCount: number;
  won: boolean;
  isDraw: boolean;
  roundHistory: Array<{
    roundNumber: number;
    dice: [BauCuaFace, BauCuaFace, BauCuaFace];
    luckyMascot: BauCuaFace;
    event: BauCuaRoundEvent;
    isTriple: boolean;
  }>;
  standings: BauCuaStanding[];
}

export interface BauCuaSoloRecordResponse {
  matchId: string;
  eloDelta: number;
  verifiedResult: GameResultEnvelope | null;
}

export interface BauCuaLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  username: string | null;
  eloRating: number;
  peakElo: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
  bestCoins: number;
  totalProfit: number;
  tripleHits: number;
  jackpotsWon: number;
  dealerWins: number;
  classicWins: number;
  festivalWins: number;
  dealerDuelWins: number;
  rankTier?: RankTierInfo;
}

export interface BauCuaMatchHistoryItem {
  id: string;
  mode: BauCuaMode;
  winnerName: string;
  placement: number;
  finalCoins: number;
  netProfit: number;
  tripleHits: number;
  jackpotsWon: number;
  eloDelta: number;
  durationSec: number;
  finishedAt: string;
}

export function isValidBauCuaFace(raw: unknown): raw is BauCuaFace {
  return (
    raw === 'bau' ||
    raw === 'cua' ||
    raw === 'tom' ||
    raw === 'ca' ||
    raw === 'ga' ||
    raw === 'nai'
  );
}

export function isValidBauCuaMode(raw: unknown): raw is BauCuaMode {
  return (
    raw === 'classic_tet' ||
    raw === 'festival_chaos' ||
    raw === 'dealer_duel'
  );
}

export function isValidBauCuaCharm(raw: unknown): raw is BauCuaCharmId {
  return (
    raw === 'double_kim_bai' ||
    raw === 'lucky_shield' ||
    raw === 'lucky_charm'
  );
}

export function isValidBauCuaRoundEvent(
  raw: unknown,
): raw is BauCuaRoundEvent {
  return (
    raw === 'none' ||
    raw === 'red_envelope_rain' ||
    raw === 'golden_die' ||
    raw === 'super_finale'
  );
}
