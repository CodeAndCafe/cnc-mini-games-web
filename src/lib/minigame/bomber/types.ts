import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export const BOMBER_COLS = 15;
export const BOMBER_ROWS = 11;

export type BomberMode = 'campaign' | 'ai_battle' | 'online_pvp' | 'survival';

export type BomberMapId =
  | 'cafe_plaza'
  | 'ice_cavern'
  | 'conveyor_factory'
  | 'portal_lab'
  | 'lava_forge'
  | 'neon_cyber'
  | 'server_404';

export type BomberCharacterId =
  | 'classic'
  | 'cyber'
  | 'ninja'
  | 'barista'
  | 'golden'
  | 'glitch';

export type BomberDifficulty = 'easy' | 'medium' | 'hard';

export type BomberDirection = 'up' | 'down' | 'left' | 'right';

export type BomberTileKind =
  | 'empty'
  | 'wall'
  | 'brick'
  | 'barrel'
  | 'ice'
  | 'conveyor_u'
  | 'conveyor_d'
  | 'conveyor_l'
  | 'conveyor_r'
  | 'portal_a'
  | 'portal_b'
  | 'cracked'
  | 'lava'
  | 'lava_vent'
  | 'switch'
  | 'gate'
  | 'mine'
  | 'bush'
  | 'oneway_u'
  | 'oneway_d'
  | 'oneway_l'
  | 'oneway_r'
  | 'laser_h'
  | 'laser_v'
  | 'crush';

export type BomberPowerUpKind =
  | 'bomb'
  | 'flame'
  | 'speed'
  | 'shield'
  | 'kick'
  | 'throw'
  | 'remote'
  | 'pierce'
  | 'ice_bomb'
  | 'star'
  | 'skull'
  | 'bug_shard'
  | 'phin_coffee'
  | 'rubber_duck'
  | 'kitten_bomb'
  | 'uno_reverse'
  | 'monopoly_box'
  | 'gunny_chicken';

export type BomberEnemyKind =
  | 'slime'
  | 'frost_slime'
  | 'ghost'
  | 'gremlin'
  | 'knight'
  | 'drone'
  | 'hunter'
  | 'bug_red'
  | 'mem_leak'
  | 'boss_golem'
  | 'boss_king'
  | 'boss_friday';

export type BomberEasterEggId =
  | 'konami_gold'
  | 'dont_press_red'
  | 'phin_coffee_rush'
  | 'rubber_duck'
  | 'exploding_kitten_bomb'
  | 'uno_reverse_panic'
  | 'monopoly_jackpot'
  | 'gunny_chicken_toss'
  | 'domino_oppenheimer'
  | 'portal_trickshot'
  | 'afk_coffee_nap'
  | 'self_deploy_friday';

export type BomberSkullCurse = 'slow' | 'reverse' | 'auto_bomb' | 'no_bomb';

export type BomberBombKind =
  | 'normal'
  | 'remote'
  | 'pierce'
  | 'ice'
  | 'kitten'
  | 'boss';

export type BomberBlastKind =
  | 'fire'
  | 'ice'
  | 'pierce'
  | 'rainbow'
  | 'kitten'
  | 'lava'
  | 'laser';

export interface BomberPlayerState {
  id: string;
  playerType: 'user' | 'guest' | 'bot';
  playerId?: string | null;
  displayName: string;
  characterId: BomberCharacterId;
  x: number;
  y: number;
  col: number;
  row: number;
  facing: BomberDirection;
  alive: boolean;
  hp: number;
  maxHp: number;
  isBot: boolean;
  botDifficulty?: BomberDifficulty;
  bombsMax: number;
  bombsPlaced: number;
  flameRange: number;
  speed: number;
  hasShield: boolean;
  hasKick: boolean;
  hasThrow: boolean;
  hasRemote: boolean;
  hasPierce: boolean;
  hasIceBomb: boolean;
  invulnTimer: number;
  caffeineTimer: number;
  skullCurse: BomberSkullCurse | null;
  skullTimer: number;
  duckFamiliar: boolean;
  nextBombKitten: boolean;
  nextThrowChicken: boolean;
  afkTimer: number;
  afkNapTriggered: boolean;
  score: number;
  kills: number;
  monstersKilled: number;
  cratesBroken: number;
  powerupsCollected: number;
  selfKills: number;
  eliminatedOrder: number;
  portalCooldown: number;
  slideDir: BomberDirection | null;
}

export interface BomberBossTelegraph {
  kind: 'flame_slam' | 'portal_barrage' | 'outage_cross';
  cells: Array<{ col: number; row: number }>;
  remaining: number;
  maxDuration: number;
}

export interface BomberEnemyState {
  id: string;
  kind: BomberEnemyKind;
  nameVi: string;
  x: number;
  y: number;
  col: number;
  row: number;
  facing: BomberDirection;
  hp: number;
  maxHp: number;
  speed: number;
  alive: boolean;
  isBoss: boolean;
  bossPhase: number;
  bossActionTimer: number;
  bossTelegraph: BomberBossTelegraph | null;
  freezeTimer: number;
  panicTimer: number;
  shieldFront: boolean;
  moveDir: BomberDirection;
  aiTimer: number;
  invulnTimer: number;
  scoreValue: number;
  portalCooldown: number;
  splitsRemaining?: number;
}

export interface BomberBombSlide {
  dx: number;
  dy: number;
  speed: number;
  kickedBy: string;
  kickedThroughPortal: boolean;
}

export interface BomberBombThrow {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number;
  duration: number;
  isChicken: boolean;
}

export interface BomberBombState {
  id: string;
  ownerId: string;
  col: number;
  row: number;
  x: number;
  y: number;
  fuse: number;
  maxFuse: number;
  range: number;
  kind: BomberBombKind;
  sliding: BomberBombSlide | null;
  thrown: BomberBombThrow | null;
  portalCooldown: number;
  passableByOwner: boolean;
  kickedThroughPortal?: boolean;
}

export interface BomberBlastCell {
  id: string;
  col: number;
  row: number;
  originCol?: number;
  originRow?: number;
  timer: number;
  maxTimer: number;
  ownerId: string;
  kind: BomberBlastKind;
  isCenter: boolean;
  kickedThroughPortal?: boolean;
}

export interface BomberPowerUpItem {
  id: string;
  col: number;
  row: number;
  kind: BomberPowerUpKind;
  ttl: number;
}

export type BomberFxEventType =
  | 'boom'
  | 'chain'
  | 'barrel'
  | 'kick'
  | 'throw'
  | 'portal'
  | 'ice'
  | 'egg'
  | 'boss_warn'
  | 'boss_hit'
  | 'pickup'
  | 'shield_break'
  | 'duck_save'
  | 'kitten_meow'
  | 'uno_panic'
  | 'monopoly_jackpot'
  | 'chicken_toss'
  | 'afk_nap'
  | 'self_deploy'
  | 'switch'
  | 'laser'
  | 'sudden_death'
  | 'shard'
  | 'victory'
  | 'defeat';

export interface BomberFxEvent {
  seq: number;
  type: BomberFxEventType;
  x?: number;
  y?: number;
  text?: string;
  color?: string;
  eggId?: BomberEasterEggId;
  chainCount?: number;
}

export interface BomberInputState {
  moveDir: BomberDirection | null;
  plantBomb: boolean;
  detonateRemote: boolean;
  throwBomb: boolean;
}

export type BomberPhase = 'playing' | 'paused' | 'stage_clear' | 'finished';

export interface BomberGameState {
  matchId: string;
  mode: BomberMode;
  mapId: BomberMapId;
  stageNumber: number;
  stageNameVi: string;
  difficulty: BomberDifficulty;
  phase: BomberPhase;
  tick: number;
  elapsedSec: number;
  timeLimitSec: number;
  cols: number;
  rows: number;
  grid: BomberTileKind[];
  crateTags: Record<string, string>;
  hiddenItems: Record<string, BomberPowerUpKind>;
  visibleItems: BomberPowerUpItem[];
  players: BomberPlayerState[];
  enemies: BomberEnemyState[];
  bombs: BomberBombState[];
  blasts: BomberBlastCell[];
  gatesOpen: boolean;
  lavaCycleTimer: number;
  lavaTelegraph: boolean;
  lavaActive: boolean;
  laserCycleTimer: number;
  laserTelegraph: boolean;
  laserActive: boolean;
  torchlightRadius: number;
  suddenDeathStarted: boolean;
  suddenDeathStep: number;
  suddenDeathTimer: number;
  maxChainThisMatch: number;
  starsEarned: number;
  winnerId: string | null;
  isDraw: boolean;
  bossKilled: boolean;
  easterEggsTriggered: BomberEasterEggId[];
  bugShardsFound: number;
  rainbowTrail: boolean;
  eventSeq: number;
  events: BomberFxEvent[];
  rngState: number;
  startedAt: string;
  finishedAt: string | null;
  nextEntityId: number;
}

export interface BomberLocalLaunchConfig {
  mode: Extract<BomberMode, 'campaign' | 'ai_battle' | 'survival'>;
  stageNumber: number;
  mapId: BomberMapId;
  characterId: BomberCharacterId;
  difficulty: BomberDifficulty;
  botCount: 1 | 2 | 3;
  playerName: string;
  isGuest: boolean;
  playerId?: string | null;
  seed?: number;
}

// --- Online Room & Leaderboard DTOs ---

export interface BomberRoomPlayer {
  id: string;
  seatIndex: number;
  playerType: 'user' | 'guest' | 'bot';
  playerId?: string | null;
  displayName: string;
  characterId: BomberCharacterId;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
}

export interface BomberRoomSnapshot {
  id: string;
  roomCode: string;
  name?: string;
  status: 'waiting' | 'playing' | 'finished';
  mode: BomberMode;
  mapId: BomberMapId;
  maxPlayers: number;
  botDifficulty: BomberDifficulty;
  isPrivate: boolean;
  hasPassword?: boolean;
  hostActorId: string;
  hostPlayerId?: string;
  myActorId?: string | null;
  isHost?: boolean;
  version: number;
  rematchRoomId?: string | null;
  players: BomberRoomPlayer[];
  gameState: BomberGameState | null;
  verifiedResult?: GameResultEnvelope | null;
  createdAt: string;
  updatedAt: string;
}

export interface BomberLeaderboardEntry {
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
  campaignBestStage: number;
  campaignClears: number;
  survivalBestScore: number;
  bestScore: number;
  totalKills: number;
  bossKills: number;
  easterEggsTotal: number;
  currentStreak: number;
  bestStreak: number;
  rankTier?: RankTierInfo;
}

export interface BomberMatchHistoryItem {
  id: string;
  mode: BomberMode;
  mapId: BomberMapId;
  stageReached: number;
  winnerName: string;
  placement: number;
  score: number;
  kills: number;
  eloDelta: number;
  durationSec: number;
  finishedAt: string;
}

export interface CreateBomberRoomRequest {
  name?: string;
  mode: BomberMode;
  mapId: BomberMapId;
  maxPlayers: 2 | 3 | 4;
  characterId: BomberCharacterId;
  aiDifficulty: BomberDifficulty;
  isPrivate: boolean;
  password?: string;
}

export interface UpdateBomberRoomConfigRequest {
  name?: string;
  mapId?: BomberMapId;
  characterId?: BomberCharacterId;
  aiDifficulty?: BomberDifficulty;
  maxPlayers?: 2 | 3 | 4;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
  ready?: boolean;
}

export interface BomberActionPayload {
  action: 'move' | 'place_bomb' | 'detonate' | 'throw' | 'kick';
  direction?: BomberDirection;
}

export interface BomberRunStartResponse {
  runId: string;
  seed: number;
  mode: 'campaign' | 'survival';
  stage: number;
  startedAt: string;
  expiresAt: string;
}

export interface BomberRunCompletePayload {
  victory: boolean;
  won: boolean;
  stageReached: number;
  stageCleared: number;
  monstersKilled: number;
  cratesBroken: number;
  powerupsCollected: number;
  bossKilled: boolean;
  easterEggsFound: number;
  easterEggIds: string[];
  comboMax: number;
  survivalTimeSec: number;
  durationSec: number;
}

export interface BomberRunCompleteResponse {
  matchId: string;
  score: number;
  eloDelta: number;
  verifiedResult: GameResultEnvelope | null;
}

export function tileIndex(col: number, row: number): number {
  return row * BOMBER_COLS + col;
}

export function inBounds(col: number, row: number): boolean {
  return col >= 0 && col < BOMBER_COLS && row >= 0 && row < BOMBER_ROWS;
}

export function directionDelta(dir: BomberDirection): {
  dx: number;
  dy: number;
} {
  switch (dir) {
    case 'up':
      return { dx: 0, dy: -1 };
    case 'down':
      return { dx: 0, dy: 1 };
    case 'left':
      return { dx: -1, dy: 0 };
    case 'right':
      return { dx: 1, dy: 0 };
  }
}
