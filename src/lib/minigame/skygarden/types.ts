import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import type {
  AchievementCategory,
  AchievementSpec,
  BoosterSpec,
  CampaignRunMetrics,
  CampaignRunState,
  CampaignStageGoal,
  CampaignStageSpec,
  ChapterChestSpec,
  DailyChestSpec,
  DecorSpec,
  GardenActiveBuffs,
  GardenCampaignProgress,
  GardenPassState,
  GardenPassTierSpec,
  GardenStreakState,
  MasteryRankSpec,
  OfflineCatchupSummary,
  PlantRarity,
  SkyThemeId,
  StreakRewardSpec,
  VisitorOfferSpec,
  VisitorSpec,
} from '@/lib/minigame/skygarden/typesV2';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export type {
  AchievementCategory,
  AchievementSpec,
  BoosterSpec,
  CampaignRunMetrics,
  CampaignRunState,
  CampaignStageGoal,
  CampaignStageSpec,
  ChapterChestSpec,
  DailyChestSpec,
  DecorSpec,
  GardenActiveBuffs,
  GardenCampaignProgress,
  GardenPassState,
  GardenPassTierSpec,
  GardenStreakState,
  MasteryRankSpec,
  OfflineCatchupSummary,
  PlantRarity,
  SkyThemeId,
  StreakRewardSpec,
  VisitorOfferSpec,
  VisitorSpec,
};

export const SKYGARDEN_SLUG = 'skygarden' as const;
export const CONTRACT_VERSION = 'skygarden-v2' as const;
export const SCHEMA_VERSION = 2;
export const NUM_TIERS = 10;
export const PLOTS_PER_TIER = 8;
export const TOTAL_PLOTS = NUM_TIERS * PLOTS_PER_TIER;
export const LEGACY_TOTAL_PLOTS = 48;
export const DECORS_PER_TIER = 3;
export const PROGRESS_MAX = 10000;
export const WEATHER_CYCLE_SEC = 180;
export const MARKET_EPOCH_SEC = 300;
export const VISITOR_EPOCH_SEC = 1800;
export const OFFLINE_SUMMARY_MIN_SEC = 600;
export const HYBRID_CRAFT_SEC = 45;
export const MAX_POT_LEVEL = 10;
export const MAX_PET_STAGE = 3;
export const GARDEN_PASS_MAX_TIER = 30;
export const MAX_ACTION_LOG = 64;
export const MAX_ROOM_EVENTS = 80;
export const MIN_ROOM_PLAYERS = 2;
export const MAX_ROOM_PLAYERS = 4;
export const DEFAULT_MATCH_SEC = 180;
export const FESTIVAL_TIME_SCALE = 12;
export const COOP_GOAL_SCORE = 14000;
export const DEFAULT_ELO = 1200;
export const MIN_ELO = 100;
export const MAX_ELO_DELTA = 60;
export const WATERED_SPEED_BPS = 2000;
export const BUG_PENALTY_BPS = 3500;
export const CROW_PENALTY_BPS = 5000;
export const MIN_EFF_SPEED_BPS = 4000;
export const MARKET_MIN_MULT_BPS = 7000;
export const MARKET_MAX_MULT_BPS = 15500;
export const MARKET_HOT_DEAL_MULT_BPS = 18000;
export const STARTING_GOLD = 500;
export const STARTING_STAR_DUST = 15;
export const STARTING_GEMS = 20;

export type SkyGardenMode =
  | 'zen_garden'
  | 'harvest_festival'
  | 'coop_beanstalk';

export type SkyGardenAIDifficulty = 'easy' | 'medium' | 'hard';
export type SkyGardenPlayerType = 'user' | 'guest' | 'bot';

export type WeatherID =
  | 'sunny'
  | 'rainy'
  | 'sakura_breeze'
  | 'crystal_mist'
  | 'meteor_shower'
  | 'aurora_storm';

export interface WeatherSpec {
  id: WeatherID;
  nameVi: string;
  speedBps: number;
  pestBps: number;
  mutBonusBps: number;
  xpBonusBps?: number;
  autoWater: boolean;
  sprite: SpriteCell;
}

export type MutationTier = 'none' | 'golden' | 'crystal' | 'nebula' | 'prism';
export type PestType = 'none' | 'bug' | 'crow';
export type PlantFamily =
  | 'sun'
  | 'aqua'
  | 'frost'
  | 'ember'
  | 'wind'
  | 'cosmic'
  | 'storm'
  | 'aurora';

export type SkyGardenSpriteSheetKey =
  | 'plantsA'
  | 'plantsB'
  | 'plantsC'
  | 'potsPets'
  | 'potsPetsB'
  | 'machinesProps'
  | 'products'
  | 'gemsToolsWeather'
  | 'npcsModes'
  | 'decors'
  | 'boostersWeather'
  | 'workshopExp'
  | 'campaignProps';

export interface SpriteCell {
  sheet: SkyGardenSpriteSheetKey;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export interface TierSpec {
  index: number;
  nameVi: string;
  skyTheme: SkyThemeId;
  unlockLevel: number;
  unlockGold: number;
  unlockStars: number;
  speedBps: number;
  mutBps: number;
  pestDefBps: number;
  goldBonusBps: number;
  xpBonusBps: number;
  bonusDustHarvest: number;
  autoWaterOnStorm: boolean;
  passiveDescVi: string;
}

export interface PlantSpec {
  id: string;
  nameVi: string;
  family: PlantFamily;
  rarity: PlantRarity;
  tier: number;
  seedCost: number;
  baseSell: number;
  growthSec: number;
  xp: number;
  baseMutBps: number;
  isHybrid: boolean;
  parentA?: string;
  parentB?: string;
  sprite: SpriteCell;
}

export interface PotSpec {
  id: string;
  nameVi: string;
  tier: number;
  cost: number;
  speedBps: number;
  mutBps: number;
  pestDefBps: number;
  stealDefBps: number;
  goldBonusBps?: number;
  xpBonusBps?: number;
  perkLabelVi?: string;
  sprite: SpriteCell;
}

export interface GemSpec {
  id: string;
  nameVi: string;
  costGold: number;
  costGems: number;
  speedBps: number;
  mutBps: number;
  pestDefBps: number;
  stealDefBps: number;
  colorHex: string;
  effectLabelVi: string;
  sprite: SpriteCell;
}

export interface MachineSpec {
  id: string;
  nameVi: string;
  cost: number;
  tier: number;
  sprite: SpriteCell;
}

export interface ProductSpec {
  id: string;
  nameVi: string;
  machineId: string;
  ingredients: Record<string, number>;
  craftSec: number;
  baseSell: number;
  xp: number;
  sprite: SpriteCell;
}

export interface PetSpec {
  id: string;
  nameVi: string;
  unlockCost: number;
  evolveCosts: readonly [number, number];
  speedBps: readonly [number, number, number];
  mutBps: readonly [number, number, number];
  pestDefBps: readonly [number, number, number];
  stealDefBps: readonly [number, number, number];
  goldBonusBps?: readonly [number, number, number];
  xpBonusBps?: readonly [number, number, number];
  autoWaterPlots?: readonly [number, number, number];
  pestRewardBps: number;
  airshipBonusBps: number;
  roleVi: string;
  sprite: SpriteCell;
}

export interface AlmanacMilestoneSpec {
  id: string;
  labelVi: string;
  kind: 'plants' | 'hybrids' | 'products' | 'mutations';
  target: number;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  rewardXp: number;
}

export interface PlotState {
  plotIndex: number;
  potId?: string;
  potLevel: number;
  potPityBps: number;
  gemId?: string;
  plantId?: string;
  plantSeq: number;
  progress: number;
  progressRem: number;
  watered: boolean;
  mutation: MutationTier;
  pest: PestType;
  stealLocked: boolean;
  stolenCount: number;
  boostFert?: boolean;
  boostMut?: boolean;
}

export interface MachineState {
  machineId: string;
  owned: boolean;
  activeRecipeId?: string;
  remainingSec: number;
  readyOutputId?: string;
}

export interface HybridBenchState {
  activeHybridId?: string;
  parentA?: string;
  parentB?: string;
  remainingSec: number;
  readyHybridId?: string;
}

export interface AirshipCrate {
  crateIndex: number;
  itemId: string;
  itemKind: 'crop' | 'product';
  quantity: number;
  rewardGold: number;
  rewardXp: number;
  rewardStarDust: number;
  fulfilled: boolean;
}

export interface AirshipOrder {
  orderSeq: number;
  crates: AirshipCrate[];
  grandRewardGold: number;
  grandRewardStarDust: number;
  grandRewardGems: number;
  grandRewardXp: number;
}

export interface PetState {
  petId: string;
  unlocked: boolean;
  stage: number;
}

export interface DailyQuestState {
  id: string;
  labelVi: string;
  progress: number;
  target: number;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  claimed: boolean;
}

export interface GardenStats {
  totalHarvests: number;
  rareHarvests: number;
  hybridsBred: number;
  productsCrafted: number;
  airshipsLaunched: number;
  pestsCleared: number;
  neighborsHelped: number;
  stealsSucceeded: number;
  peakPotLevel: number;
  totalGoldEarned: number;
}

export interface SkyGardenState {
  schemaVersion?: number;
  ownerId: string;
  ownerName: string;
  mode: SkyGardenMode;
  gardenSeed: number;
  timeScale: number;
  lastTickSec: number;
  actionSeq: number;
  plantCounter: number;
  weather: WeatherSpec;
  marketEpoch: number;
  gold: number;
  starDust: number;
  gems: number;
  level: number;
  xp: number;
  nextLevelXp: number;
  unlockedTiers: number;
  plots: PlotState[];
  seeds: Record<string, number>;
  crops: Record<string, number>;
  rareCrops: Record<string, number>;
  sparePots: Record<string, number>;
  gemsBag: Record<string, number>;
  products: Record<string, number>;
  machines: Record<string, MachineState>;
  hybridBench: HybridBenchState;
  airship: AirshipOrder;
  pets: Record<string, PetState>;
  activePetId: string;
  discoveredPlants: Record<string, boolean>;
  discoveredMutations: Record<string, boolean>;
  discoveredProducts: Record<string, boolean>;
  claimedAlmanacMilestones: Record<string, boolean>;
  dailyDayKey: number;
  dailyQuests: DailyQuestState[];
  stats: GardenStats;
  prosperityScore: number;
  appliedActionIds: string[];
  decorsBag?: Record<string, number>;
  floorDecors?: Record<number, Array<string | null>>;
  boostersBag?: Record<string, number>;
  activeBuffs?: GardenActiveBuffs;
  campaign?: GardenCampaignProgress;
  streak?: GardenStreakState;
  gardenPass?: GardenPassState;
  achievementsClaimed?: Record<string, boolean>;
  dailyChestsClaimed?: Record<string, boolean>;
  visitorClaims?: Record<string, boolean>;
}

export interface GardenActionPayload {
  actionId?: string;
  /** When the player acted; the server replays offline actions at this time. */
  atSec?: number;
  type: string;
  plotIndex?: number;
  plotIndices?: number[];
  tierIndex?: number;
  itemId?: string;
  itemKind?: string;
  quantity?: number;
  potId?: string;
  gemId?: string;
  plantId?: string;
  parentA?: string;
  parentB?: string;
  machineId?: string;
  recipeId?: string;
  crateIndex?: number;
  petId?: string;
  questId?: string;
  milestoneId?: string;
  mutation?: string;
  decorId?: string;
  decorSlot?: number;
  boosterId?: string;
  stageId?: string;
  stars?: number;
  score?: number;
  passTier?: number;
  chapter?: number;
  chapterId?: string;
  achievementId?: string;
  chestId?: string;
  chestIndex?: number;
  offerIndex?: number;
}

export interface GardenActionResult {
  deduplicated?: boolean;
  actionType: string;
  messageVi: string;
  goldDelta?: number;
  starDustDelta?: number;
  gemsDelta?: number;
  xpDelta?: number;
  affectedPlots?: number[];
  success: boolean;
}

export interface NeighborSummary {
  targetId: string;
  displayName: string;
  isNpc: boolean;
  avatarSeed?: string;
  level: number;
  unlockedTiers: number;
  prosperityScore: number;
  ripePlots: number;
  pestPlots: number;
  unwateredPlots: number;
  activePetId?: string;
}

export interface NeighborInteractPayload {
  actionId?: string;
  action: 'water' | 'clear_pest' | 'steal';
  plotIndex: number;
}

export interface NeighborInteractResult {
  deduplicated?: boolean;
  action: string;
  plotIndex: number;
  success: boolean;
  caught?: boolean;
  stolenItemId?: string;
  goldEarned?: number;
  starDustEarned?: number;
  xpEarned?: number;
  messageVi: string;
}

export type SkyGardenRoomPhase = 'playing' | 'finished';

export interface SkyGardenRoomPlayerState {
  id: string;
  seatIndex: number;
  playerType: SkyGardenPlayerType;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  avatarSeed?: string;
  isBot: boolean;
  botDifficulty?: SkyGardenAIDifficulty;
  eloBefore: number;
  garden: SkyGardenState;
}

export interface SkyGardenRoomEvent {
  seq: number;
  type: string;
  actorId?: string;
  messageVi: string;
  timestamp: number;
}

export interface SkyGardenStanding {
  playerId: string;
  playerType: SkyGardenPlayerType;
  displayName: string;
  seatIndex: number;
  isBot: boolean;
  placement: number;
  prosperityScore: number;
  gold: number;
  level: number;
  totalHarvests: number;
  rareHarvests: number;
  hybridsBred: number;
  productsCrafted: number;
  airshipsLaunched: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
}

export interface SkyGardenRoomGameState {
  matchId: string;
  mode: SkyGardenMode;
  phase: SkyGardenRoomPhase;
  startedAtSec: number;
  endsAtSec: number;
  lastTickSec: number;
  matchDurationSec: number;
  coopGoalScore?: number;
  coopTotalScore?: number;
  coopCleared?: boolean;
  players: SkyGardenRoomPlayerState[];
  winnerId?: string;
  isDraw?: boolean;
  endReason?: string;
  finalStandings: SkyGardenStanding[];
  events: SkyGardenRoomEvent[];
  eventSeq: number;
}

export interface SkyGardenRoomLobbyPlayer {
  id: string;
  playerType: SkyGardenPlayerType;
  displayName: string;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
  connected: boolean;
  eloRating?: number;
}

export interface SkyGardenRoomSnapshot {
  id: string;
  roomCode: string;
  name?: string;
  mode: SkyGardenMode;
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: number;
  matchDurationSec?: number;
  botDifficulty?: SkyGardenAIDifficulty;
  botFill?: boolean;
  isPrivate: boolean;
  hasPassword?: boolean;
  hostActorId: string;
  myActorId?: string;
  isHost?: boolean;
  players: SkyGardenRoomLobbyPlayer[];
  gameState: SkyGardenRoomGameState | null;
  verifiedResult?: GameResultEnvelope | null;
  rematchRoomId?: string;
  updatedAt?: string;
}

export interface CreateSkyGardenRoomRequest {
  name?: string;
  mode: SkyGardenMode;
  maxPlayers: number;
  matchDurationSec?: number;
  botDifficulty?: SkyGardenAIDifficulty;
  isPrivate: boolean;
  password?: string;
  botFill?: boolean;
}

export interface UpdateSkyGardenRoomConfigRequest {
  name?: string;
  mode?: SkyGardenMode;
  maxPlayers?: number;
  matchDurationSec?: number;
  botDifficulty?: SkyGardenAIDifficulty;
  isPrivate?: boolean;
  password?: string;
  botFill?: boolean;
}

export interface SkyGardenLocalLaunchConfig {
  mode: SkyGardenMode;
  playerCount: number;
  difficulty: SkyGardenAIDifficulty;
  durationSec: number;
  playerName: string;
  isGuest: boolean;
  playerId?: string | null;
  campaignStageId?: string;
}

export interface SkyGardenSoloSubmitPayload {
  matchId: string;
  mode: SkyGardenMode;
  durationSec: number;
  prosperityScore: number;
  gold: number;
  level: number;
  totalHarvests: number;
  rareHarvests: number;
  hybridsBred: number;
  productsCrafted: number;
  airshipsLaunched: number;
  peakPotLevel: number;
  won: boolean;
}

export interface SkyGardenSoloSubmitResponse {
  matchId: string;
  eloBefore?: number;
  eloAfter?: number;
  eloDelta: number;
  verifiedResult: GameResultEnvelope | null;
}

export interface SkyGardenLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  eloRating: number;
  rankTier?: RankTierInfo;
  gamesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  bestProsperity: number;
  totalHarvests: number;
  rareHarvests: number;
  hybridsBred: number;
  productsCrafted: number;
  airshipsLaunched: number;
  bestLevel: number;
  peakPotLevel: number;
}

export interface SkyGardenMatchHistoryItem {
  id: string;
  matchId: string;
  mode: SkyGardenMode;
  placement: number;
  prosperityScore: number;
  totalHarvests: number;
  hybridsBred: number;
  airshipsLaunched: number;
  eloDelta: number;
  playedAt: string;
}

export function isValidSkyGardenMode(raw: unknown): raw is SkyGardenMode {
  return (
    raw === 'zen_garden' ||
    raw === 'harvest_festival' ||
    raw === 'coop_beanstalk'
  );
}
