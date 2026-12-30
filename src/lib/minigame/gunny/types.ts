import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import type {
  GameResultEnvelope,
  MatchOutcome,
} from '@/lib/minigame/verifier/types';

export type WeaponId =
  | 'lugach'
  | 'samset'
  | 'phao'
  | 'phitieu'
  | 'luudan'
  | 'tulanh'
  | 'boomerang'
  | 'ronglua';

export type ItemId =
  | 'add_two'
  | 'add_one'
  | 'triple'
  | 'dmg_50'
  | 'dmg_40'
  | 'dmg_30'
  | 'dmg_20'
  | 'dmg_10'
  | 'fly'
  | 'frost'
  | 'heal'
  | 'hide'
  | 'guide'
  | 'pierce'
  | 'no_hole'
  | 'vane';

export type MapId = 'bridge' | 'gulu' | 'antcave' | 'icepeak' | 'volcano';

export type BossId =
  | 'ant_queen'
  | 'gulu_king'
  | 'mathias'
  | 'frost_empress'
  | 'sky_dragon';

export type AvatarId = 'knight' | 'mage' | 'ranger' | 'cyber';

export type GunnyMode = 'solo_pvp' | 'boss_raid' | 'online_pvp';

export type GunnyPvpFormat = 'teams' | 'ffa';

export type GunnyPveMode =
  | 'campaign'
  | 'boss_rush'
  | 'nightmare'
  | 'timed_raid'
  | 'chaos_mutator';

export type GunnyMutatorId =
  | 'gale_force'
  | 'fragile_earth'
  | 'glass_cannon'
  | 'overcharge_dander'
  | 'meteor_shower';

export type GunnyTeam = 1 | 2 | 3 | 4;

export type GunnyBotDifficulty = 'easy' | 'medium' | 'hard';

export type GunnyPlayerType = 'user' | 'guest' | 'bot' | 'boss' | 'minion';

export type GunnyRoomStatus = 'waiting' | 'playing' | 'finished';

export type GunnyPhase = 'aiming' | 'resolving' | 'finished';

export type GunnyMinionKind =
  | 'worker_ant'
  | 'gulu_guard'
  | 'bombling'
  | 'ice_golem'
  | 'flame_drake';

export type GunnyLeaderboardFilter = 'all' | 'member' | 'registered' | 'guest';

export type GunnyLeaderboardModeFilter =
  | 'all'
  | 'solo_pvp'
  | 'online_pvp'
  | 'boss_raid'
  | 'boss_rush'
  | 'nightmare'
  | 'chaos_mutator'
  | 'timed_raid'
  | 'pvp_2v2'
  | 'pvp_4p_ffa';

export type GunnyLeaderboardSort =
  | 'elo'
  | 'wins'
  | 'boss_clears'
  | 'pit_kos'
  | 'best_score'
  | 'total_kills'
  | 'best_streak';

export const GUNNY_TEAM_COLORS: Record<GunnyTeam, string> = {
  1: '#38bdf8',
  2: '#f43f5e',
  3: '#10b981',
  4: '#a855f7',
};

export const GUNNY_TEAM_LABELS: Record<GunnyTeam, string> = {
  1: 'Đội Xanh',
  2: 'Đội Đỏ',
  3: 'Đội Lục',
  4: 'Đội Tím',
};

export const GUNNY_WORLD = {
  WORLD_WIDTH: 1600,
  WORLD_HEIGHT: 900,
  ABYSS_Y: 885,
  GRID_W: 800,
  GRID_H: 450,
  CELL_SIZE: 2,
  DT: 0.04,
  MAX_SIM_STEPS: 250,
  STEP_X: 2,
  MAX_CLIMB_Y: 7,
  MAX_DROP_STEP_Y: 12,
  BASE_GRADE: 15,
  BASE_HP: 1650,
  BASE_ATTACK: 120,
  BASE_DEFENCE: 90,
  BASE_AGILITY: 110,
  BASE_LUCKY: 100,
  BASE_GUARD: 95,
  MAX_DANDER: 200,
  WIND_MIN_TENTHS: -40,
  WIND_MAX_TENTHS: 40,
  DEFAULT_TURN_SECONDS: 20,
} as const;

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  nameVi: string;
  nameEn: string;
  taglineVi: string;
  minAngle: number;
  maxAngle: number;
  baseDamage: number;
  attack: number;
  defence: number;
  agility: number;
  lucky: number;
  delay: number;
  craterRadius: number;
  blastRadius: number;
  weight: number;
  wind: number;
  drag: number;
  mass: number;
  powName: string;
  powDescVi: string;
  powMultiplier: number;
  powCraterRadius: number;
  powBalls: number;
  powCritBonus: number;
  powEffect:
    | 'boulders'
    | 'lightning'
    | 'shockwave'
    | 'darts'
    | 'cluster'
    | 'frost'
    | 'wind_arc'
    | 'burn';
  accentColor: string;
  ballColor: string;
  trailColor: string;
  spriteUrl: string;
}

export interface AvatarSpec {
  id: AvatarId;
  name: string;
  nameVi: string;
  nameEn: string;
  roleVi: string;
  accentColor: string;
  spriteUrl: string;
}

export interface ItemSpec {
  id: ItemId;
  category: 'combo' | 'utility';
  shortLabel: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  hotkey: string;
  energyCost: number;
  delayCost: number;
  cooldownTurns?: number;
  maxCharges?: number;
  accentColor: string;
}

export interface MapThemePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  crustTop: string;
  crustHighlight: string;
  soilMid: string;
  soilDeep: string;
  bedrockBase: string;
  bedrockHighlight: string;
  ambientGlow: string;
}

export interface MapSpec {
  id: MapId;
  name: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  difficultyLabel: string;
  recommendedBossId?: BossId;
  weight: number;
  dragIndex: number;
  windMinTenths: number;
  windMaxTenths: number;
  atmosphere: 'leaves' | 'clouds' | 'spores' | 'snow' | 'embers';
  backdropUrl: string;
  palette: MapThemePalette;
  playerSpawns: Array<{ x: number; y: number }>;
  enemySpawns: Array<{ x: number; y: number }>;
  ffaSpawns: Array<{ x: number; y: number }>;
  bossSpawn: { x: number; y: number };
}

export interface BossSpec {
  id: BossId;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  name: string;
  nameVi: string;
  nameEn: string;
  titleVi: string;
  descVi: string;
  mapId: MapId;
  maxHp: number;
  baseDamage: number;
  attack: number;
  defence: number;
  baseGuard: number;
  agility: number;
  lucky: number;
  delay: number;
  hitboxHalfW: number;
  hitboxHeight: number;
  proximityRange: number;
  phaseThresholds: number[];
  baseShieldHp: number;
  baseRageThreshold: number;
  minionKind: GunnyMinionKind;
  minionNameVi: string;
  minionHp: number;
  minionDamage: number;
  rewardScore: number;
  accentColor: string;
  spriteUrl: string;
  mechanicsSummaryVi: string[];
}

export interface CraterRecord {
  x: number;
  y: number;
  radius: number;
}

export interface GunnyCrystalWall {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
}

export interface GunnyHazardZone {
  id: string;
  kind: 'meteor' | 'laser' | 'flame_sweep' | 'frost_nova' | 'dragon_breath';
  x: number;
  y: number;
  radius: number;
  width?: number;
  turnsLeft: number;
  damage: number;
  ownerId: string;
  label: string;
}

export interface GunnyActorStatuses {
  frozenTurns: number;
  hideTurns: number;
  noHoleTurns: number;
  burnTurns: number;
  burnDamage: number;
  sealTurns: number;
  fatigueTurns: number;
  armorBuffTurns: number;
}

export interface GunnyTurnBuffs {
  shootCount: number;
  ballCount: number;
  damagePlus: number;
  shootMinus: number;
  controlBall: boolean;
  ignoreArmor: boolean;
  ballMode: 'normal' | 'fly' | 'frost' | 'pow';
  usedItems: ItemId[];
  usedItemDelay: number;
}

export interface GunnyActorState {
  id: string;
  playerType: GunnyPlayerType;
  playerId: string | null;
  displayName: string;
  team: GunnyTeam;
  isBot: boolean;
  botDifficulty?: GunnyBotDifficulty;
  weaponId: WeaponId;
  avatarId: AvatarId;
  bossId?: BossId;
  minionKind?: GunnyMinionKind;
  x: number;
  y: number;
  facing: -1 | 1;
  angle: number;
  lastPower: number | null;
  hp: number;
  maxHp: number;
  alive: boolean;
  koReason?: 'damage' | 'abyss' | 'wipe' | 'self_destruct';
  lastDamageReason?: string;
  grade: number;
  baseDamage: number;
  baseGuard: number;
  attack: number;
  defence: number;
  agility: number;
  lucky: number;
  delay: number;
  energy: number;
  maxEnergy: number;
  dander: number;
  powActive: boolean;
  flyCooldown: number;
  itemCharges: Partial<Record<ItemId, number>>;
  statuses: GunnyActorStatuses;
  turnBuffs: GunnyTurnBuffs;
  damageDealt: number;
  kills: number;
  pitKos: number;
  bestHit: number;
  bossKilled: boolean;
  bossCycleIndex?: number;
  bossRageState?: 'idle' | 'charging' | 'stunned';
  bossRageDamageTaken?: number;
  bossRageThreshold?: number;
  bossSweepSide?: -1 | 1;
  bossPhase?: number;
  bossMaxPhases?: number;
  bossPhaseThresholds?: number[];
  bossShieldHp?: number;
  bossShieldMaxHp?: number;
  bossEnraged?: boolean;
  bossVulnerableTurns?: number;
  bossWeakPointRect?: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
  connected?: boolean;
  ready?: boolean;
}

export interface GunnyShotHit {
  targetId: string;
  damage: number;
  isCrit: boolean;
  reason?: string;
  sourceLabelVi?: string;
  shieldAbsorbed?: number;
  staggerAdded?: number;
  rageInterrupted?: boolean;
  thawed?: boolean;
  froze?: boolean;
  burned?: boolean;
  sealed?: boolean;
  killed?: boolean;
  abyssKo?: boolean;
  weakPointHit?: boolean;
  shieldBroken?: boolean;
  newHp: number;
  newX: number;
  newY: number;
}

export interface GunnyStatusTickEvent {
  actorId: string;
  actorName: string;
  kind: 'burn' | 'frozen_skip';
  damage: number;
  newHp: number;
  labelVi: string;
}

export type GunnyBallStyle =
  | 'normal'
  | 'pow'
  | 'fly'
  | 'frost'
  | 'acid'
  | 'boss_cannon'
  | 'meteor'
  | 'cryo'
  | 'dragon_fire';

export interface GunnyProjectileReplay {
  index: number;
  delayMs: number;
  ballStyle: GunnyBallStyle;
  guidedLock?: boolean;
  points: Array<{ x: number; y: number; t: number }>;
  impact: {
    x: number;
    y: number;
    hitType: 'terrain' | 'entity' | 'out_of_bounds' | 'wall';
    craterRadius: number;
    dug: boolean;
    hits: GunnyShotHit[];
  };
}

export type GunnyBossEventKind =
  | 'phase_transition'
  | 'telegraph'
  | 'meteor_impact'
  | 'laser_beam'
  | 'flame_sweep'
  | 'magma_shield'
  | 'cryo_shield'
  | 'dragon_shield'
  | 'frost_nova'
  | 'shield_break'
  | 'minion_melee'
  | 'seal_curse'
  | 'rage_charge'
  | 'rage_interrupt'
  | 'rage_wipe'
  | 'quake'
  | 'crystal_wall'
  | 'shatter'
  | 'summon'
  | 'heal'
  | 'proximity_slam'
  | 'bombling_explode'
  | 'bombling_march'
  | 'boss_wave_spawn'
  | 'mutator_trigger'
  | 'sweep';

export interface GunnyBossEvent {
  kind: GunnyBossEventKind;
  label: string;
  hazardKind?: GunnyHazardZone['kind'];
  reason?: string;
  sourceLabelVi?: string;
  mechanicSummaryVi?: string;
  hits?: GunnyShotHit[];
  x?: number;
  y?: number;
  damage?: number;
  targetIds?: string[];
  phase?: number;
  targetX?: number;
  targetY?: number;
  radius?: number;
  width?: number;
  intensity?: 'normal' | 'heavy' | 'ultimate';
  sfxCue?: string;
}

export interface GunnyShotReplay {
  seq: number;
  shooterId: string;
  shooterName: string;
  weaponId: WeaponId;
  usedItems: ItemId[];
  isPow: boolean;
  isFly: boolean;
  isFrost: boolean;
  angle: number;
  power: number;
  facing: -1 | 1;
  windBefore: number;
  projectiles: GunnyProjectileReplay[];
  bossEvents?: GunnyBossEvent[];
  statusTicks?: GunnyStatusTickEvent[];
}

export interface GunnyBattleLogEntry {
  seq: number;
  turn: number;
  actorId?: string;
  kind: 'info' | 'shot' | 'crit' | 'abyss' | 'boss' | 'item' | 'system';
  text: string;
}

export interface GunnyGameState {
  matchId: string;
  mode: GunnyMode;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  mapId: MapId;
  bossId?: BossId;
  terrainSeed: number;
  rngState: number;
  phase: GunnyPhase;
  turnNumber: number;
  roundNumber: number;
  activeActorId: string;
  windTenths: number;
  nextWindTenths: number;
  wind: number;
  turnStartedAt: number;
  turnTimeLimitSec: number;
  actors: GunnyActorState[];
  craters: CraterRecord[];
  crystalWalls: GunnyCrystalWall[];
  hazardZones?: GunnyHazardZone[];
  activeMutators?: GunnyMutatorId[];
  bossWaveIndex?: number;
  bossWaveTotal?: number;
  raidTurnLimit?: number;
  raidTurnsUsed?: number;
  lastShotReplay: GunnyShotReplay | null;
  statusTicks?: GunnyStatusTickEvent[];
  bossBannerAlert?: string | null;
  winnerTeam: GunnyTeam | null;
  winnerActorId: string | null;
  finishedReason?: string | null;
  battleLog: GunnyBattleLogEntry[];
  startedAt: string;
  finishedAt?: string | null;
}

export type GunnyAction =
  | {
      type: 'move';
      direction: -1 | 1;
      steps: number;
    }
  | {
      type: 'use_item';
      itemId: ItemId;
    }
  | {
      type: 'toggle_pow';
    }
  | {
      type: 'fire';
      angle: number;
      power: number;
      facing?: -1 | 1;
      turnSecondsUsed?: number;
    }
  | {
      type: 'skip';
      turnSecondsUsed?: number;
    };

export interface GunnyRoomPlayerSummary {
  id: string;
  playerType: 'user' | 'guest' | 'bot';
  playerId: string | null;
  displayName: string;
  team: GunnyTeam;
  weaponId: WeaponId;
  avatarId: AvatarId;
  isHost: boolean;
  isBot: boolean;
  botDifficulty?: GunnyBotDifficulty;
  ready: boolean;
  connected: boolean;
}

export interface GunnyRoomSnapshot {
  id: string;
  /** Grows with every server-side change; null when the server omits it. */
  version?: number | null;
  roomCode: string;
  name?: string;
  status: GunnyRoomStatus;
  mode: GunnyMode;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  allyBotCount?: number;
  mapId: MapId;
  bossId?: BossId;
  maxPlayers: number;
  botDifficulty: GunnyBotDifficulty;
  isPrivate: boolean;
  hasPassword?: boolean;
  hostActorId: string;
  hostPlayerId?: string | null;
  isHost?: boolean;
  myActorId?: string | null;
  players: GunnyRoomPlayerSummary[];
  gameState: GunnyGameState | null;
  rematchRoomId?: string | null;
  verifiedResult?: GameResultEnvelope | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGunnyRoomRequest {
  name?: string;
  mode: GunnyMode;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  allyBotCount?: 0 | 1 | 2 | 3;
  includeAllyBot?: boolean;
  mapId: MapId;
  bossId?: BossId;
  maxPlayers: number;
  botDifficulty?: GunnyBotDifficulty;
  weaponId: WeaponId;
  avatarId: AvatarId;
  isPrivate?: boolean;
  password?: string;
}

export interface GunnyLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  eloRating: number;
  peakElo?: number;
  gamesPlayed: number;
  wins: number;
  losses?: number;
  winRate?: number;
  currentStreak?: number;
  bestStreak?: number;
  bossClears: number;
  bossRushClears?: number;
  pvpWins?: number;
  totalKills?: number;
  totalDamage: number;
  pitKos: number;
  bestHit: number;
  bestScore: number;
  rankTier?: RankTierInfo;
  updatedAt?: string;
}

export interface GunnyLeaderboardResponse {
  entries: GunnyLeaderboardEntry[];
  myEntry: GunnyLeaderboardEntry | null;
  total: number;
  filter: GunnyLeaderboardFilter;
  sort: GunnyLeaderboardSort;
  limit: number;
  offset: number;
}

export interface GunnyMatchHistoryItem {
  id: string;
  roomCode: string;
  mode: GunnyMode;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  mapId: MapId;
  bossId?: BossId | null;
  won: boolean;
  placement: number;
  weaponId: WeaponId;
  avatarId: AvatarId;
  damageDealt: number;
  kills: number;
  pitKos: number;
  bossKilled: boolean;
  score: number;
  eloDelta: number;
  totalTurns: number;
  durationSeconds: number;
  finishedAt: string;
}

export interface GunnyFinishStandingRow {
  actorId: string;
  displayName: string;
  team: GunnyTeam;
  damageDealt: number;
  kills: number;
  pitKos: number;
  alive: boolean;
  isBot: boolean;
  rank: number;
  score: number;
}

export interface GunnyMatchFinishSummary {
  mode: GunnyMode;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  mapId: MapId;
  bossId?: BossId;
  won: boolean;
  isDraw: boolean;
  outcome: MatchOutcome;
  winnerTeam: GunnyTeam | null;
  mvpName: string;
  myDamageDealt: number;
  myKills: number;
  myPitKos: number;
  myBestHit: number;
  bossCleared: boolean;
  score: number;
  eloDelta: number;
  totalTurns: number;
  isOffline: boolean;
  defeatReasonVi?: string;
  standings?: GunnyFinishStandingRow[];
  verifiedResult?: GameResultEnvelope | null;
}
