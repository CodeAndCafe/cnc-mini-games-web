import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export type KittensMode = 'classic' | 'imploding' | 'chaos';

export const KITTENS_MIN_PLAYERS = 2;
export const KITTENS_MAX_PLAYERS = 10;

export type KittensPlayerCount = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const KITTENS_PLAYER_COUNT_OPTIONS: readonly KittensPlayerCount[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10,
] as const;

export type KittensCardCategory =
  | 'hazard'
  | 'defense'
  | 'interrupt'
  | 'action'
  | 'passive'
  | 'cat';

export type KittensCardCode =
  | 'exploding_kitten'
  | 'imploding_kitten'
  | 'defuse'
  | 'nope'
  | 'attack'
  | 'targeted_attack'
  | 'skip'
  | 'super_skip'
  | 'reverse'
  | 'favor'
  | 'shuffle'
  | 'see_future'
  | 'alter_future'
  | 'draw_bottom'
  | 'swap_top_bottom'
  | 'bury'
  | 'catomic_bomb'
  | 'curse_cat_butt'
  | 'streaking_kitten'
  | 'feral_cat'
  | 'tacocat'
  | 'catermelon'
  | 'hairy_potato'
  | 'beard_cat'
  | 'rainbow_ralph';

export type KittensDisplayCardCode = KittensCardCode | 'blind';

export type KittensDifficulty = 'easy' | 'medium' | 'hard';

export type KittensTableTheme = 'cat_cafe' | 'neon_lab' | 'bomb_bunker';

export type KittensAvatarId =
  | 'bomber'
  | 'defuser'
  | 'ninja'
  | 'wizard'
  | 'taco'
  | 'king';

export type KittensEmoteId = 'sweat' | 'boom' | 'nope' | 'evil' | 'cat' | 'gg';

export type KittensComboKind = 'pair' | 'triple' | 'five';

export type KittensPhase =
  | 'waiting_turn'
  | 'nope_window'
  | 'awaiting_favor_give'
  | 'awaiting_defuse_place'
  | 'awaiting_imploding_place'
  | 'awaiting_alter_future'
  | 'awaiting_bury_place'
  | 'match_over';

export type KittensRoomStatus = 'waiting' | 'playing' | 'finished';

export type KittensPlayerType = 'user' | 'guest' | 'bot';

export type KittensActionType =
  | 'play_card'
  | 'play_combo'
  | 'play_nope'
  | 'pass_nope'
  | 'resolve_nope'
  | 'draw_card'
  | 'give_favor_card'
  | 'place_bomb'
  | 'place_imploding'
  | 'commit_alter_future'
  | 'place_bury'
  | 'dismiss_peek'
  | 'send_emote';

export type KittensLeaderboardModeFilter = 'all' | KittensMode;

export type KittensLeaderboardFilter =
  | 'all'
  | 'member'
  | 'registered'
  | 'guest';

export type KittensLeaderboardSort =
  | 'elo'
  | 'wins'
  | 'chaos_wins'
  | 'defuses_used'
  | 'nopes_played'
  | 'combos_played'
  | 'best_streak';

export interface KittensCard {
  id: string;
  code: KittensDisplayCardCode;
  category: KittensCardCategory;
  faceUp?: boolean;
  blindHidden?: boolean;
}

export interface KittensRulesConfig {
  mode: KittensMode;
  turnTimeoutSec: number;
  nopeWindowMs: number;
}

export interface KittensPendingAction {
  id: string;
  kind: 'play_card' | 'play_combo';
  actorId: string;
  lastInterrupterId: string;
  cardCode?: KittensCardCode;
  cardIds: string[];
  comboKind?: KittensComboKind;
  targetPlayerId?: string;
  requestedCode?: KittensCardCode;
  discardCardId?: string;
  nopeCount: number;
  nopeChainActorIds: string[];
  passedActorIds: string[];
  deadlineMs: number;
}

export interface KittensPlayerState {
  id: string;
  seatIndex: number;
  playerType: KittensPlayerType;
  playerId: string | null;
  displayName: string;
  avatarId: KittensAvatarId;
  isAi: boolean;
  aiDifficulty?: KittensDifficulty;
  hand: KittensCard[];
  cardCount: number;
  alive: boolean;
  isBlind: boolean;
  eliminatedOrder: number;
  eliminatedBy: 'exploding_kitten' | 'imploding_kitten' | null;
  defusesUsed: number;
  nopesPlayed: number;
  combosPlayed: number;
  cardsDrawn: number;
  connected?: boolean;
  ready?: boolean;
  isHost?: boolean;
}

export interface KittensEmoteEvent {
  seq: number;
  playerId: string;
  displayName: string;
  emoteId: KittensEmoteId;
  timestampMs: number;
}

export interface KittensCalloutEvent {
  seq: number;
  kind: string;
  label: string;
  code?: KittensCardCode;
  actorId?: string;
  targetId?: string;
}

export interface KittensActionLogEntry {
  seq: number;
  turn: number;
  actorId?: string;
  actorName?: string;
  kind:
    | 'play'
    | 'combo'
    | 'nope'
    | 'yup'
    | 'draw'
    | 'defuse'
    | 'explode'
    | 'implode'
    | 'future'
    | 'favor'
    | 'curse'
    | 'emote'
    | 'match'
    | 'system';
  code?: KittensCardCode;
  callout?: string;
  text: string;
}

export interface KittensStanding {
  playerId: string;
  displayName: string;
  avatarId: KittensAvatarId;
  rank: number;
  survived: boolean;
  defusesUsed: number;
  nopesPlayed: number;
  combosPlayed: number;
  cardsDrawn: number;
  eliminatedBy: 'exploding_kitten' | 'imploding_kitten' | null;
  isAi: boolean;
  eloDelta?: number;
}

export interface KittensMatchState {
  matchId: string;
  mode: KittensMode;
  rules: KittensRulesConfig;
  tableTheme: KittensTableTheme;
  totalDeckSize: number;
  deckScale?: 1 | 2;
  isPartyPack?: boolean;
  seed: number;
  rngState: number;
  phase: KittensPhase;
  turnNumber: number;
  turnsRemaining: number;
  direction: 1 | -1;
  currentPlayerIndex: number;
  currentPlayerId: string;
  drawPile: KittensCard[];
  drawPileCount: number;
  explodingRemaining: number;
  bombChancePct: number;
  topCardPublic: KittensCard | null;
  discardPile: KittensCard[];
  discardCount: number;
  players: KittensPlayerState[];
  pendingAction: KittensPendingAction | null;
  pendingActorId: string | null;
  pendingTargetId: string | null;
  pendingBombCard: KittensCard | null;
  pendingBombEndsTurn: boolean;
  pendingBuryCard: KittensCard | null;
  peekOwnerId: string | null;
  privatePeekCards: KittensCard[];
  nopesPlayed: number;
  defusesUsed: number;
  eliminationCounter: number;
  winnerId: string | null;
  standings: KittensStanding[];
  lastEmote: KittensEmoteEvent | null;
  lastCallout: KittensCalloutEvent | null;
  actionLog: KittensActionLogEntry[];
  turnStartedAtMs: number;
  startedAt: string;
  finishedAt: string | null;
}

export interface KittensActionPayload {
  action: KittensActionType;
  cardId?: string;
  cardIds?: string[];
  comboKind?: KittensComboKind;
  targetPlayerId?: string;
  requestedCode?: KittensCardCode;
  discardCardId?: string;
  insertIndex?: number;
  orderedCardIds?: string[];
  emoteId?: KittensEmoteId;
}

export interface KittensActionResult {
  ok: boolean;
  state: KittensMatchState;
  error?: string;
}

export interface KittensRoomPlayerSummary {
  id: string;
  seatIndex: number;
  playerType: KittensPlayerType;
  playerId: string | null;
  displayName: string;
  avatarId: KittensAvatarId;
  isHost: boolean;
  isAi: boolean;
  aiDifficulty?: KittensDifficulty;
  ready: boolean;
  connected: boolean;
}

export interface KittensRoomSummary {
  id: string;
  roomCode: string;
  name?: string;
  status: KittensRoomStatus;
  mode: KittensMode;
  tableTheme: KittensTableTheme;
  maxPlayers: number;
  playerCount: number;
  humanCount: number;
  hostName: string;
  hostActorId?: string;
  hostPlayerId?: string | null;
  isHost?: boolean;
  aiDifficulty: KittensDifficulty;
  turnTimeoutSec: number;
  isPrivate: boolean;
  hasPassword?: boolean;
  createdAt: string;
}

export interface KittensRoomSnapshot {
  id: string;
  roomCode: string;
  name?: string;
  status: KittensRoomStatus;
  mode: KittensMode;
  tableTheme: KittensTableTheme;
  maxPlayers: number;
  aiDifficulty: KittensDifficulty;
  turnTimeoutSec: number;
  isPrivate: boolean;
  hasPassword?: boolean;
  hostActorId: string;
  isHost?: boolean;
  myActorId: string | null;
  players: KittensRoomPlayerSummary[];
  gameState: KittensMatchState | null;
  rematchRoomId?: string | null;
  verifiedResult?: GameResultEnvelope | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateKittensRoomRequest {
  name?: string;
  mode: KittensMode;
  maxPlayers?: KittensPlayerCount;
  tableTheme?: KittensTableTheme;
  avatarId?: KittensAvatarId;
  isSoloAi?: boolean;
  aiCount?: number;
  aiDifficulty?: KittensDifficulty;
  turnTimeoutSec?: 15 | 20 | 30;
  isPrivate?: boolean;
  password?: string;
}

export interface UpdateKittensRoomConfigRequest {
  name?: string;
  mode?: KittensMode;
  maxPlayers?: KittensPlayerCount;
  tableTheme?: KittensTableTheme;
  avatarId?: KittensAvatarId;
  aiDifficulty?: KittensDifficulty;
  turnTimeoutSec?: 15 | 20 | 30;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
  ready?: boolean;
  fillWithAi?: boolean;
}

export interface KittensLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  avatarSeed?: string;
  avatarUrl?: string;
  eloRating: number;
  peakElo: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate?: number;
  classicWins: number;
  implodingWins: number;
  chaosWins: number;
  defusesUsed: number;
  nopesPlayed: number;
  combosPlayed: number;
  currentStreak: number;
  bestStreak: number;
  rankTier?: RankTierInfo;
  lastPlayedAt?: string;
}

export interface KittensLeaderboardResponse {
  entries: KittensLeaderboardEntry[];
  myEntry: KittensLeaderboardEntry | null;
  total: number;
  mode: KittensLeaderboardModeFilter;
  filter: KittensLeaderboardFilter;
  limit: number;
  offset: number;
}

export interface KittensHistoryItem {
  id: string;
  roomCode: string;
  mode: KittensMode;
  finalRank: number;
  survived: boolean;
  defusesUsed: number;
  nopesPlayed: number;
  combosPlayed: number;
  cardsDrawn: number;
  eliminatedBy: string | null;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  turnsPlayed: number;
  durationSec: number;
  finishedAt: string;
}

export interface KittensLocalLaunchConfig {
  mode: KittensMode;
  playerCount: KittensPlayerCount;
  aiDifficulty: KittensDifficulty;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  playerName: string;
  turnTimeoutSec?: 15 | 20 | 30;
  nopeWindowMs?: number;
  seed?: number;
}

export interface KittensCardSpec {
  code: KittensDisplayCardCode;
  category: KittensCardCategory;
  artUrl: string | null;
  glyph: string;
  accentColor: string;
  bgTint: string;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  shortDescVi: string;
  shortDescEn: string;
  shortDescJa: string;
  isCatCard: boolean;
  isPlayableSingle: boolean;
  requiresTarget: boolean;
  isNopeable: boolean;
  modes: readonly KittensMode[];
  baseCounts: Record<KittensMode, number>;
}

export interface KittensAvatarSpec {
  id: KittensAvatarId;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  titleVi: string;
  titleEn: string;
  titleJa: string;
  accentColor: string;
  imageUrl: string;
}

export interface KittensTableThemeSpec {
  id: KittensTableTheme;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  descVi: string;
  descEn: string;
  descJa: string;
  accentColor: string;
  feltUrl: string;
}

export interface KittensModeSpec {
  id: KittensMode;
  defaultTheme: KittensTableTheme;
  eloMultiplier: number;
  accentColor: string;
  nameVi: string;
  nameEn: string;
  nameJa: string;
  taglineVi: string;
  taglineEn: string;
  taglineJa: string;
}

export interface KittensEmoteSpec {
  id: KittensEmoteId;
  symbol: string;
  labelVi: string;
  labelEn: string;
  labelJa: string;
}
