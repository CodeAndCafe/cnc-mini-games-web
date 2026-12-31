import type {
  SkyGardenState,
  SpriteCell,
  WeatherID,
} from '@/lib/minigame/skygarden/types';

export type SkyThemeId =
  | 'daylight'
  | 'sunset'
  | 'sakura'
  | 'storm'
  | 'aurora'
  | 'starlight';

export type PlantRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic';

export interface DecorSpec {
  id: string;
  nameVi: string;
  cost: number;
  scope: 'floor' | 'global';
  speedBps: number;
  mutBps: number;
  goldBonusBps: number;
  xpBonusBps: number;
  pestDefBps: number;
  stealDefBps: number;
  airshipBonusBps: number;
  bonusDustHarvest: number;
  waterBonusBps: number;
  effectLabelVi: string;
  sprite: SpriteCell;
}

export interface BoosterSpec {
  id: string;
  nameVi: string;
  costGold: number;
  costGems: number;
  targetKind: 'plot' | 'global';
  descVi: string;
  sprite: SpriteCell;
}

export interface CampaignStageGoal {
  harvests?: number;
  waters?: number;
  goldEarned?: number;
  cratesDelivered?: number;
  airshipsLaunched?: number;
  pestsCleared?: number;
  rareHarvests?: number;
  prismHarvests?: number;
  hybridsBred?: number;
  productsCrafted?: number;
  peakPotLevel?: number;
  prosperityScore?: number;
}

export interface CampaignStageSpec {
  id: string;
  chapter: number;
  index: number; // 1..18
  titleVi: string;
  hostNpc: string;
  hostVi: string;
  isBoss: boolean;
  isFestival: boolean;
  mechanicVi: string;
  timeScale: number;
  durationSec: number;
  weatherHint: WeatherID;
  forcedWeather?: WeatherID;
  bossPestIntervalSec?: number;
  star1LabelVi: string;
  star2LabelVi: string;
  star3LabelVi: string;
  star1Goal: CampaignStageGoal;
  star2Goal: CampaignStageGoal;
  star3Goal: CampaignStageGoal;
  firstClearGold: number;
  firstClearDust: number;
  firstClearGems: number;
  masteryRewardKind: 'booster' | 'pot' | 'decor' | 'pet';
  masteryRewardId: string;
  masteryRewardQty: number;
  masteryRewardLabelVi: string;
}

export interface ChapterChestSpec {
  id: string;
  chapter: number;
  starsRequired: number;
  titleVi: string;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  boosterId?: string;
  boosterQty?: number;
}

export interface DailyChestSpec {
  id: string;
  index: number;
  requiredCount: number;
  labelVi: string;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  boosterId?: string;
  boosterQty?: number;
  masteryPoints: number;
}

export interface StreakRewardSpec {
  day: number;
  labelVi: string;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  boosterId?: string;
  boosterQty?: number;
  decorId?: string;
}

export interface GardenPassTierSpec {
  tier: number;
  pointsRequired: number;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  rewardKind?: 'booster' | 'pot' | 'decor';
  rewardItemId?: string;
  rewardItemQty?: number;
  titleVi?: string;
}

export interface MasteryRankSpec {
  minPoints: number;
  titleVi: string;
  badgeColor: string;
}

export type AchievementCategory = 'collection' | 'farm' | 'campaign' | 'social';

export interface AchievementSpec {
  id: string;
  category: AchievementCategory;
  labelVi: string;
  kind:
    | 'plants'
    | 'hybrids'
    | 'products'
    | 'mutations'
    | 'harvests'
    | 'peak_pot'
    | 'airships'
    | 'campaign_stars'
    | 'neighbors';
  target: number;
  rewardGold: number;
  rewardStarDust: number;
  rewardGems: number;
  rewardXp: number;
}

export interface VisitorOfferSpec {
  offerIndex: number;
  labelVi: string;
  costKind: 'gold' | 'dust' | 'gems';
  costAmount: number;
  rewardKind: 'booster' | 'pot' | 'decor' | 'gems' | 'gold';
  rewardId?: string;
  rewardQty: number;
  bonusStarDust?: number;
}

export interface VisitorSpec {
  id: string;
  nameVi: string;
  titleVi: string;
  greetingVi: string;
  sprite: SpriteCell;
  offers: readonly VisitorOfferSpec[];
}

export interface GardenActiveBuffs {
  pestWardUntilSec?: number;
  weatherOverrideId?: WeatherID;
  weatherOverrideUntilSec?: number;
  luckyEnhanceCharges?: number;
}

export interface GardenCampaignProgress {
  starsByStage: Record<string, number>;
  bestScoreByStage: Record<string, number>;
  claimedChapterChests: Record<string, boolean>;
}

export interface GardenStreakState {
  day: number;
  lastClaimDayKey: number;
}

export interface GardenPassState {
  points: number;
  claimedTiers: Record<number, boolean>;
}

export interface OfflineCatchupSummary {
  elapsedSec: number;
  newlyRipenedPlots: number;
  readyCrafts: number;
  readyHybrid: boolean;
  pestsSpawned: number;
  pestsBlockedEstimate: number;
  estimatedGoldValue: number;
  ripePlotIndices: number[];
}

export interface CampaignRunMetrics {
  harvests: number;
  waters: number;
  goldEarned: number;
  cratesDelivered: number;
  airshipsLaunched: number;
  pestsCleared: number;
  rareHarvests: number;
  prismHarvests: number;
  hybridsBred: number;
  productsCrafted: number;
  peakPotLevel: number;
  prosperityScore: number;
}

export interface CampaignRunState {
  stageId: string;
  stage: CampaignStageSpec;
  phase: 'playing' | 'finished';
  startedAtSec: number;
  endsAtSec: number;
  lastTickSec: number;
  nextBossWaveSec: number;
  bossWavesTriggered: number;
  garden: SkyGardenState;
  metrics: CampaignRunMetrics;
  earnedStars: number;
  committed: boolean;
}
