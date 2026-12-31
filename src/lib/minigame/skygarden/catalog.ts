import {
  ACHIEVEMENT_BY_ID,
  ACHIEVEMENT_CATALOG,
  BOOSTER_BY_ID,
  BOOSTER_CATALOG,
  CAMPAIGN_PROP_SPRITES,
  CAMPAIGN_STAGE_BY_ID,
  CAMPAIGN_STAGES,
  CHAPTER_CHEST_BY_CHAPTER,
  CHAPTER_CHEST_BY_ID,
  CHAPTER_CHESTS,
  DAILY_CHEST_BY_ID,
  DAILY_CHESTS,
  DECOR_BY_ID,
  DECOR_CATALOG,
  GARDEN_PASS_TIERS,
  gardenPassPointsForTier,
  getMasteryRank,
  LEGACY_PLANT_RARITY,
  MASTERY_RANKS,
  masteryRankTitle,
  NEW_MACHINES_V2,
  NEW_PETS_V2,
  NEW_PLANTS_V2,
  NEW_POTS_V2,
  NEW_PRODUCTS_V2,
  SPECIAL_ICON_SPRITES,
  STREAK_DAYS,
  TIER_CATALOG_V2,
  VISITOR_BY_ID,
  VISITOR_CATALOG,
} from '@/lib/minigame/skygarden/catalogV2';
import {
  type AlmanacMilestoneSpec,
  type GemSpec,
  type MachineSpec,
  type MutationTier,
  type PetSpec,
  type PlantSpec,
  type PotSpec,
  type ProductSpec,
  type SkyGardenMode,
  type SkyGardenSpriteSheetKey,
  type SkyThemeId,
  type SpriteCell,
  type TierSpec,
  type WeatherID,
  type WeatherSpec,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

export {
  ACHIEVEMENT_BY_ID,
  ACHIEVEMENT_CATALOG,
  BOOSTER_BY_ID,
  BOOSTER_CATALOG,
  CAMPAIGN_PROP_SPRITES,
  CAMPAIGN_STAGE_BY_ID,
  CAMPAIGN_STAGES,
  CHAPTER_CHEST_BY_CHAPTER,
  CHAPTER_CHEST_BY_ID,
  CHAPTER_CHESTS,
  DAILY_CHEST_BY_ID,
  DAILY_CHESTS,
  DECOR_BY_ID,
  DECOR_CATALOG,
  GARDEN_PASS_TIERS,
  gardenPassPointsForTier,
  getMasteryRank,
  MASTERY_RANKS,
  masteryRankTitle,
  SPECIAL_ICON_SPRITES,
  STREAK_DAYS,
  VISITOR_BY_ID,
  VISITOR_CATALOG,
};

export const SKYGARDEN_ASSETS = {
  poster: '/minigames/skygarden/poster.webp',
  backdrop: '/minigames/skygarden/backdrop.webp',
  backdropSunset: '/minigames/skygarden/backdrop-sunset.webp',
  backdropCosmos: '/minigames/skygarden/backdrop-cosmos.webp',
  backdropSakura: '/minigames/skygarden/backdrop-sakura.webp',
  backdropStorm: '/minigames/skygarden/backdrop-storm.webp',
  backdropAurora: '/minigames/skygarden/backdrop-aurora.webp',
  trophy: '/minigames/skygarden/trophy.webp',
  plantsA: '/minigames/skygarden/plants-sheet-a.webp',
  plantsB: '/minigames/skygarden/plants-sheet-b.webp',
  plantsC: '/minigames/skygarden/plants-sheet-c.webp',
  potsPets: '/minigames/skygarden/pots-pets-sheet.webp',
  potsPetsB: '/minigames/skygarden/pots-pets-sheet-b.webp',
  machinesProps: '/minigames/skygarden/machines-props-sheet.webp',
  products: '/minigames/skygarden/products-sheet.webp',
  gemsToolsWeather: '/minigames/skygarden/gems-tools-weather-sheet.webp',
  npcsModes: '/minigames/skygarden/npcs-modes-sheet.webp',
  decors: '/minigames/skygarden/decors-sheet.webp',
  boostersWeather: '/minigames/skygarden/boosters-weather-sheet.webp',
  workshopExp: '/minigames/skygarden/workshop-exp-sheet.webp',
  campaignProps: '/minigames/skygarden/campaign-props-sheet.webp',
  sceneProps: '/minigames/skygarden/scene-props.webp',
  shelf: '/minigames/skygarden/shelf.webp',
} as const;

export const SKYGARDEN_SHEET_URLS: Record<SkyGardenSpriteSheetKey, string> = {
  plantsA: SKYGARDEN_ASSETS.plantsA,
  plantsB: SKYGARDEN_ASSETS.plantsB,
  plantsC: SKYGARDEN_ASSETS.plantsC,
  potsPets: SKYGARDEN_ASSETS.potsPets,
  potsPetsB: SKYGARDEN_ASSETS.potsPetsB,
  machinesProps: SKYGARDEN_ASSETS.machinesProps,
  products: SKYGARDEN_ASSETS.products,
  gemsToolsWeather: SKYGARDEN_ASSETS.gemsToolsWeather,
  npcsModes: SKYGARDEN_ASSETS.npcsModes,
  decors: SKYGARDEN_ASSETS.decors,
  boostersWeather: SKYGARDEN_ASSETS.boostersWeather,
  workshopExp: SKYGARDEN_ASSETS.workshopExp,
  campaignProps: SKYGARDEN_ASSETS.campaignProps,
};

export function getTierSkyTheme(tierIndex: number): SkyThemeId {
  return TIER_CATALOG_V2[tierIndex]?.skyTheme ?? 'daylight';
}

export function getTierBackdropUrl(tierIndex: number): string {
  const theme = getTierSkyTheme(tierIndex);
  if (theme === 'sakura') return SKYGARDEN_ASSETS.backdropSakura;
  if (theme === 'storm') return SKYGARDEN_ASSETS.backdropStorm;
  if (theme === 'aurora') return SKYGARDEN_ASSETS.backdropAurora;
  if (theme === 'starlight') return SKYGARDEN_ASSETS.backdropCosmos;
  if (theme === 'sunset') return SKYGARDEN_ASSETS.backdropSunset;
  return SKYGARDEN_ASSETS.backdrop;
}

export const PROP_SPRITES: Record<
  'airship' | 'hybrid_bench' | 'cloud_platform',
  SpriteCell
> = {
  airship: { sheet: 'machinesProps', col: 0, row: 2, cols: 3, rows: 3 },
  hybrid_bench: { sheet: 'machinesProps', col: 1, row: 2, cols: 3, rows: 3 },
  cloud_platform: { sheet: 'machinesProps', col: 2, row: 2, cols: 3, rows: 3 },
};

export const TOOL_SPRITES: Record<
  'tool_water' | 'tool_enhance' | 'tool_pest_net' | 'tool_harvest',
  SpriteCell
> = {
  tool_water: { sheet: 'gemsToolsWeather', col: 0, row: 2, cols: 4, rows: 4 },
  tool_enhance: { sheet: 'gemsToolsWeather', col: 1, row: 2, cols: 4, rows: 4 },
  tool_pest_net: { sheet: 'gemsToolsWeather', col: 2, row: 2, cols: 4, rows: 4 },
  tool_harvest: { sheet: 'gemsToolsWeather', col: 3, row: 2, cols: 4, rows: 4 },
};

export const UI_ICON_SPRITES: Record<
  'icon_gold' | 'icon_stardust' | 'icon_sky_gem' | 'icon_crate' | 'icon_almanac',
  SpriteCell
> = {
  icon_gold: { sheet: 'gemsToolsWeather', col: 0, row: 3, cols: 4, rows: 4 },
  icon_stardust: { sheet: 'gemsToolsWeather', col: 1, row: 3, cols: 4, rows: 4 },
  icon_sky_gem: { sheet: 'gemsToolsWeather', col: 2, row: 3, cols: 4, rows: 4 },
  icon_crate: { sheet: 'gemsToolsWeather', col: 3, row: 3, cols: 4, rows: 4 },
  icon_almanac: { sheet: 'npcsModes', col: 3, row: 1, cols: 4, rows: 3 },
};

export const GUIDE_STEP_SPRITES: Record<
  'guide_plant' | 'guide_care' | 'guide_craft' | 'guide_airship',
  SpriteCell
> = {
  guide_plant: { sheet: 'npcsModes', col: 0, row: 2, cols: 4, rows: 3 },
  guide_care: { sheet: 'npcsModes', col: 1, row: 2, cols: 4, rows: 3 },
  guide_craft: { sheet: 'npcsModes', col: 2, row: 2, cols: 4, rows: 3 },
  guide_airship: { sheet: 'npcsModes', col: 3, row: 2, cols: 4, rows: 3 },
};

export interface SkyGardenGuideStep {
  id: 'guide_plant' | 'guide_care' | 'guide_craft' | 'guide_airship';
  stepNumber: number;
  titleVi: string;
  descVi: string;
  sprite: SpriteCell;
}

export const GUIDE_STEPS_VI: readonly SkyGardenGuideStep[] = [
  {
    id: 'guide_plant',
    stepNumber: 1,
    titleVi: 'Gieo Hạt & Đặt Chậu',
    descVi: 'Chạm ô chậu trên đảo mây mở Vòng Tròn Thao Tác hoặc đặt trang trí tăng chỉ số tầng.',
    sprite: GUIDE_STEP_SPRITES.guide_plant,
  },
  {
    id: 'guide_care',
    stepNumber: 2,
    titleVi: 'Vuốt Thu Hoạch & Săn Đột Biến',
    descVi: 'Kéo vuốt qua hoa chín để thu liên hoàn, canh Bão Cực Quang săn đột biến Lăng Kính 600%!',
    sprite: GUIDE_STEP_SPRITES.guide_care,
  },
  {
    id: 'guide_craft',
    stepNumber: 3,
    titleVi: 'Lai Tạo & Xưởng Đặc Sản',
    descVi: 'Lai tạo 12 giống bí mật và chế biến 24 đặc sản thượng hạng trên 8 xưởng máy mây.',
    sprite: GUIDE_STEP_SPRITES.guide_craft,
  },
  {
    id: 'guide_airship',
    stepNumber: 4,
    titleVi: 'Khinh Khí Cầu & Hành Trình 10 Tầng',
    descVi: 'Chinh phục 18 màn Hành Trình Mây, giao Khí Cầu, nâng chậu +10 và mở đủ 10 tầng mây!',
    sprite: GUIDE_STEP_SPRITES.guide_airship,
  },
];

export interface SkyGardenModeConfig {
  id: SkyGardenMode;
  nameVi: string;
  badgeVi: string;
  shortSummaryVi: string;
  descVi: string;
  timeScale: number;
  defaultDurationSec: number;
  supportsOnlineRoom: boolean;
  sprite: SpriteCell;
}

export const SKYGARDEN_MODE_CONFIGS: Record<
  SkyGardenMode,
  SkyGardenModeConfig
> = {
  zen_garden: {
    id: 'zen_garden',
    nameVi: 'Vườn Mây Bất Tận',
    badgeVi: 'Lâu Dài · 10 Tầng Mây',
    shortSummaryVi: 'Chăm 10 tầng mây 80 chậu, 18 màn Hành Trình, trang trí & tự lớn ngoại tuyến.',
    descVi:
      'Xây dựng 10 tầng mây 80 chậu, chinh phục 18 màn Hành Trình, lai 12 giống bí mật, vận hành 8 xưởng máy, trang trí đảo mây và gặp Thương Nhân Khí Cầu.',
    timeScale: 1,
    defaultDurationSec: 0,
    supportsOnlineRoom: true,
    sprite: { sheet: 'npcsModes', col: 0, row: 1, cols: 4, rows: 3 },
  },
  harvest_festival: {
    id: 'harvest_festival',
    nameVi: 'Lễ Hội Thu Hoạch',
    badgeVi: 'Đấu Tốc Độ 12x · 3 Phút',
    shortSummaryVi: 'Đua tốc độ 12x trong 180s tranh điểm Thịnh Vượng với Bot AI / 2-4P.',
    descVi:
      'Tăng tốc 12x trong 180 giây cạnh tranh điểm Thịnh Vượng với Bot AI hoặc 2-4 người Online. Ai thu hoạch, cường hóa và phóng Khinh Khí Cầu tốt nhất sẽ vô địch!',
    timeScale: 12,
    defaultDurationSec: 180,
    supportsOnlineRoom: true,
    sprite: { sheet: 'npcsModes', col: 1, row: 1, cols: 4, rows: 3 },
  },
  coop_beanstalk: {
    id: 'coop_beanstalk',
    nameVi: 'Cây Đậu Hợp Tác',
    badgeVi: 'Co-op 12x · 2-4 Người',
    shortSummaryVi: 'Hợp lực 12x góp Thịnh Vượng nuôi Cây Đậu Thần chạm Tầng Ngân Hà!',
    descVi:
      'Cùng đồng đội tăng tốc 12x góp điểm Thịnh Vượng nuôi Cây Đậu Thần vươn tới Tầng Ngân Hà trước khi hết giờ để cùng nhận thưởng ELO!',
    timeScale: 12,
    defaultDurationSec: 180,
    supportsOnlineRoom: true,
    sprite: { sheet: 'npcsModes', col: 2, row: 1, cols: 4, rows: 3 },
  },
};

export const SKYGARDEN_MODE_LIST: readonly SkyGardenModeConfig[] = [
  SKYGARDEN_MODE_CONFIGS.zen_garden,
  SKYGARDEN_MODE_CONFIGS.harvest_festival,
  SKYGARDEN_MODE_CONFIGS.coop_beanstalk,
];

export const TIER_CATALOG: readonly TierSpec[] = TIER_CATALOG_V2;

export const TIER_SIGNATURE_PLANT_IDS: readonly string[] = [
  'sunflower',
  'water_lotus',
  'frost_tulip',
  'flame_poppy',
  'cloud_sakura',
  'star_jasmine',
  'volt_lily',
  'prism_orchid',
  'aurora_lotus',
  'nebula_crown_bloom',
];

export const WEATHER_CATALOG: Record<WeatherID, WeatherSpec> = {
  sunny: {
    id: 'sunny',
    nameVi: 'Nắng Vàng',
    speedBps: 11500,
    pestBps: 10000,
    mutBonusBps: 0,
    xpBonusBps: 0,
    autoWater: false,
    sprite: { sheet: 'gemsToolsWeather', col: 0, row: 1, cols: 4, rows: 4 },
  },
  rainy: {
    id: 'rainy',
    nameVi: 'Mưa Rào',
    speedBps: 13000,
    pestBps: 14000,
    mutBonusBps: 150,
    xpBonusBps: 0,
    autoWater: true,
    sprite: { sheet: 'gemsToolsWeather', col: 1, row: 1, cols: 4, rows: 4 },
  },
  sakura_breeze: {
    id: 'sakura_breeze',
    nameVi: 'Gió Anh Đào',
    speedBps: 12500,
    pestBps: 8000,
    mutBonusBps: 400,
    xpBonusBps: 1500,
    autoWater: false,
    sprite: { sheet: 'boostersWeather', col: 0, row: 2, cols: 4, rows: 3 },
  },
  crystal_mist: {
    id: 'crystal_mist',
    nameVi: 'Sương Pha Lê',
    speedBps: 11000,
    pestBps: 7000,
    mutBonusBps: 550,
    xpBonusBps: 0,
    autoWater: false,
    sprite: { sheet: 'gemsToolsWeather', col: 2, row: 1, cols: 4, rows: 4 },
  },
  meteor_shower: {
    id: 'meteor_shower',
    nameVi: 'Mưa Sao Băng',
    speedBps: 15000,
    pestBps: 4000,
    mutBonusBps: 1400,
    xpBonusBps: 0,
    autoWater: false,
    sprite: { sheet: 'gemsToolsWeather', col: 3, row: 1, cols: 4, rows: 4 },
  },
  aurora_storm: {
    id: 'aurora_storm',
    nameVi: 'Bão Cực Quang',
    speedBps: 14000,
    pestBps: 5500,
    mutBonusBps: 1200,
    xpBonusBps: 0,
    autoWater: true,
    sprite: { sheet: 'boostersWeather', col: 1, row: 2, cols: 4, rows: 3 },
  },
};

const LEGACY_PLANTS_RAW: readonly Omit<PlantSpec, 'rarity'>[] = [
  { id: 'sunflower', nameVi: 'Hướng Dương Mây', family: 'sun', tier: 0, seedCost: 15, baseSell: 36, growthSec: 30, xp: 8, baseMutBps: 300, isHybrid: false, sprite: { sheet: 'plantsA', col: 0, row: 0, cols: 4, rows: 3 } },
  { id: 'sun_rose', nameVi: 'Hồng Ánh Dương', family: 'sun', tier: 0, seedCost: 28, baseSell: 68, growthSec: 55, xp: 14, baseMutBps: 350, isHybrid: false, sprite: { sheet: 'plantsA', col: 1, row: 0, cols: 4, rows: 3 } },
  { id: 'sunberry', nameVi: 'Dâu Nắng Mai', family: 'sun', tier: 1, seedCost: 45, baseSell: 112, growthSec: 85, xp: 22, baseMutBps: 400, isHybrid: false, sprite: { sheet: 'plantsA', col: 2, row: 0, cols: 4, rows: 3 } },
  { id: 'dew_fern', nameVi: 'Dương Xỉ Sương', family: 'aqua', tier: 0, seedCost: 22, baseSell: 54, growthSec: 45, xp: 12, baseMutBps: 320, isHybrid: false, sprite: { sheet: 'plantsA', col: 3, row: 0, cols: 4, rows: 3 } },
  { id: 'water_lotus', nameVi: 'Sen Bạch Thủy', family: 'aqua', tier: 1, seedCost: 58, baseSell: 145, growthSec: 105, xp: 26, baseMutBps: 420, isHybrid: false, sprite: { sheet: 'plantsA', col: 0, row: 1, cols: 4, rows: 3 } },
  { id: 'rainbell', nameVi: 'Chuông Mưa Xanh', family: 'aqua', tier: 1, seedCost: 72, baseSell: 180, growthSec: 125, xp: 32, baseMutBps: 450, isHybrid: false, sprite: { sheet: 'plantsA', col: 1, row: 1, cols: 4, rows: 3 } },
  { id: 'frost_tulip', nameVi: 'Tulip Băng Giá', family: 'frost', tier: 2, seedCost: 95, baseSell: 240, growthSec: 150, xp: 40, baseMutBps: 480, isHybrid: false, sprite: { sheet: 'plantsA', col: 2, row: 1, cols: 4, rows: 3 } },
  { id: 'snow_orchid', nameVi: 'Lan Tuyết Trắng', family: 'frost', tier: 2, seedCost: 120, baseSell: 310, growthSec: 180, xp: 48, baseMutBps: 520, isHybrid: false, sprite: { sheet: 'plantsA', col: 3, row: 1, cols: 4, rows: 3 } },
  { id: 'ice_mint', nameVi: 'Bạc Hà Băng', family: 'frost', tier: 2, seedCost: 110, baseSell: 280, growthSec: 165, xp: 44, baseMutBps: 500, isHybrid: false, sprite: { sheet: 'plantsA', col: 0, row: 2, cols: 4, rows: 3 } },
  { id: 'flame_poppy', nameVi: 'Anh Túc Lửa', family: 'ember', tier: 3, seedCost: 165, baseSell: 430, growthSec: 210, xp: 60, baseMutBps: 560, isHybrid: false, sprite: { sheet: 'plantsA', col: 1, row: 2, cols: 4, rows: 3 } },
  { id: 'pepper_lantern', nameVi: 'Ớt Lồng Đèn', family: 'ember', tier: 3, seedCost: 195, baseSell: 510, growthSec: 240, xp: 68, baseMutBps: 600, isHybrid: false, sprite: { sheet: 'plantsA', col: 2, row: 2, cols: 4, rows: 3 } },
  { id: 'cloud_dandelion', nameVi: 'Bồ Công Anh Mây', family: 'wind', tier: 4, seedCost: 240, baseSell: 640, growthSec: 270, xp: 82, baseMutBps: 650, isHybrid: false, sprite: { sheet: 'plantsA', col: 3, row: 2, cols: 4, rows: 3 } },
  { id: 'wind_clover', nameVi: 'Cỏ Ba Lá Gió', family: 'wind', tier: 4, seedCost: 275, baseSell: 740, growthSec: 290, xp: 90, baseMutBps: 680, isHybrid: false, sprite: { sheet: 'plantsB', col: 0, row: 0, cols: 4, rows: 3 } },
  { id: 'cloud_sakura', nameVi: 'Anh Đào Tầng Mây', family: 'wind', tier: 4, seedCost: 320, baseSell: 880, growthSec: 330, xp: 105, baseMutBps: 720, isHybrid: false, sprite: { sheet: 'plantsB', col: 1, row: 0, cols: 4, rows: 3 } },
  { id: 'star_jasmine', nameVi: 'Nhài Sao Đêm', family: 'cosmic', tier: 5, seedCost: 420, baseSell: 1180, growthSec: 380, xp: 135, baseMutBps: 780, isHybrid: false, sprite: { sheet: 'plantsB', col: 2, row: 0, cols: 4, rows: 3 } },
  { id: 'moonberry', nameVi: 'Dâu Ánh Trăng', family: 'cosmic', tier: 5, seedCost: 520, baseSell: 1480, growthSec: 420, xp: 160, baseMutBps: 850, isHybrid: false, sprite: { sheet: 'plantsB', col: 3, row: 0, cols: 4, rows: 3 } },
  { id: 'golden_sunblossom', nameVi: 'Kim Dương Hoa', family: 'sun', tier: 1, seedCost: 140, baseSell: 420, growthSec: 120, xp: 65, baseMutBps: 800, isHybrid: true, parentA: 'sunflower', parentB: 'sun_rose', sprite: { sheet: 'plantsB', col: 0, row: 1, cols: 4, rows: 3 } },
  { id: 'crystal_lotus', nameVi: 'Liên Hoa Pha Lê', family: 'aqua', tier: 2, seedCost: 240, baseSell: 720, growthSec: 180, xp: 95, baseMutBps: 850, isHybrid: true, parentA: 'water_lotus', parentB: 'snow_orchid', sprite: { sheet: 'plantsB', col: 1, row: 1, cols: 4, rows: 3 } },
  { id: 'phoenix_fern', nameVi: 'Dương Xỉ Phượng Hoàng', family: 'ember', tier: 3, seedCost: 280, baseSell: 860, growthSec: 200, xp: 115, baseMutBps: 900, isHybrid: true, parentA: 'dew_fern', parentB: 'flame_poppy', sprite: { sheet: 'plantsB', col: 2, row: 1, cols: 4, rows: 3 } },
  { id: 'rainbow_rose', nameVi: 'Hồng Cầu Vồng', family: 'sun', tier: 1, seedCost: 180, baseSell: 540, growthSec: 145, xp: 78, baseMutBps: 820, isHybrid: true, parentA: 'sun_rose', parentB: 'rainbell', sprite: { sheet: 'plantsB', col: 3, row: 1, cols: 4, rows: 3 } },
  { id: 'starfruit_vine', nameVi: 'Khế Tinh Tú', family: 'cosmic', tier: 5, seedCost: 520, baseSell: 1650, growthSec: 300, xp: 190, baseMutBps: 950, isHybrid: true, parentA: 'sunberry', parentB: 'star_jasmine', sprite: { sheet: 'plantsB', col: 0, row: 2, cols: 4, rows: 3 } },
  { id: 'thunder_clover', nameVi: 'Cỏ Sấm Sét', family: 'wind', tier: 4, seedCost: 380, baseSell: 1180, growthSec: 240, xp: 145, baseMutBps: 920, isHybrid: true, parentA: 'wind_clover', parentB: 'pepper_lantern', sprite: { sheet: 'plantsB', col: 1, row: 2, cols: 4, rows: 3 } },
  { id: 'jade_bamboo', nameVi: 'Trúc Ngọc Bích', family: 'frost', tier: 4, seedCost: 410, baseSell: 1290, growthSec: 260, xp: 155, baseMutBps: 920, isHybrid: true, parentA: 'ice_mint', parentB: 'cloud_sakura', sprite: { sheet: 'plantsB', col: 2, row: 2, cols: 4, rows: 3 } },
  { id: 'celestial_bonsai', nameVi: 'Bonsai Thiên Hà', family: 'cosmic', tier: 5, seedCost: 680, baseSell: 2250, growthSec: 360, xp: 240, baseMutBps: 1000, isHybrid: true, parentA: 'cloud_dandelion', parentB: 'moonberry', sprite: { sheet: 'plantsB', col: 3, row: 2, cols: 4, rows: 3 } },
];

const LEGACY_PLANT_CATALOG: readonly PlantSpec[] = LEGACY_PLANTS_RAW.map((p) => ({
  ...p,
  rarity: LEGACY_PLANT_RARITY[p.id] ?? 'common',
}));

export const PLANT_CATALOG: readonly PlantSpec[] = [
  ...LEGACY_PLANT_CATALOG,
  ...NEW_PLANTS_V2,
];

export const POT_CATALOG: readonly PotSpec[] = [
  { id: 'terracotta', nameVi: 'Chậu Đất Nung', tier: 1, cost: 80, speedBps: 0, mutBps: 0, pestDefBps: 0, stealDefBps: 500, sprite: { sheet: 'potsPets', col: 0, row: 0, cols: 4, rows: 4 } },
  { id: 'bamboo_pot', nameVi: 'Chậu Tre Mây', tier: 1, cost: 160, speedBps: 600, mutBps: 100, pestDefBps: 800, stealDefBps: 800, sprite: { sheet: 'potsPets', col: 1, row: 0, cols: 4, rows: 4 } },
  { id: 'sky_ceramic', nameVi: 'Chậu Gốm Thiên Thanh', tier: 1, cost: 280, speedBps: 1000, mutBps: 200, pestDefBps: 1000, stealDefBps: 1200, sprite: { sheet: 'potsPets', col: 2, row: 0, cols: 4, rows: 4 } },
  { id: 'sun_brass', nameVi: 'Chậu Đồng Ánh Dương', tier: 2, cost: 520, speedBps: 1600, mutBps: 300, pestDefBps: 1200, stealDefBps: 1600, sprite: { sheet: 'potsPets', col: 3, row: 0, cols: 4, rows: 4 } },
  { id: 'dew_porcelain', nameVi: 'Chậu Sứ Sương Mai', tier: 2, cost: 680, speedBps: 1800, mutBps: 420, pestDefBps: 1800, stealDefBps: 1800, sprite: { sheet: 'potsPets', col: 0, row: 1, cols: 4, rows: 4 } },
  { id: 'frost_crystal', nameVi: 'Chậu Pha Lê Tuyết', tier: 2, cost: 880, speedBps: 1500, mutBps: 650, pestDefBps: 2200, stealDefBps: 2200, sprite: { sheet: 'potsPets', col: 1, row: 1, cols: 4, rows: 4 } },
  { id: 'cloud_silver', nameVi: 'Chậu Bạc Tầng Mây', tier: 3, cost: 1450, speedBps: 2400, mutBps: 700, pestDefBps: 2600, stealDefBps: 2800, sprite: { sheet: 'potsPets', col: 2, row: 1, cols: 4, rows: 4 } },
  { id: 'ember_phoenix', nameVi: 'Chậu Phượng Lửa', tier: 3, cost: 1950, speedBps: 2800, mutBps: 900, pestDefBps: 2800, stealDefBps: 3200, sprite: { sheet: 'potsPets', col: 3, row: 1, cols: 4, rows: 4 } },
  { id: 'star_obsidian', nameVi: 'Chậu Hắc Diệu Tinh', tier: 3, cost: 2600, speedBps: 2600, mutBps: 1250, pestDefBps: 3200, stealDefBps: 3800, sprite: { sheet: 'potsPets', col: 0, row: 2, cols: 4, rows: 4 } },
  { id: 'dragon_jade', nameVi: 'Chậu Ngọc Long', tier: 4, cost: 4200, speedBps: 3400, mutBps: 1400, pestDefBps: 4200, stealDefBps: 4600, sprite: { sheet: 'potsPets', col: 1, row: 2, cols: 4, rows: 4 } },
  { id: 'nebula_prism', nameVi: 'Chậu Lăng Kính Tinh Vân', tier: 4, cost: 5800, speedBps: 3600, mutBps: 1900, pestDefBps: 4400, stealDefBps: 5000, sprite: { sheet: 'potsPets', col: 2, row: 2, cols: 4, rows: 4 } },
  { id: 'celestial_crown', nameVi: 'Chậu Vương Miện Thiên Hà', tier: 4, cost: 8500, speedBps: 4200, mutBps: 2400, pestDefBps: 5200, stealDefBps: 6000, sprite: { sheet: 'potsPets', col: 3, row: 2, cols: 4, rows: 4 } },
  ...NEW_POTS_V2,
];

export const GEM_CATALOG: readonly GemSpec[] = [
  { id: 'gem_sun', nameVi: 'Ngọc Mặt Trời', costGold: 180, costGems: 12, speedBps: 1800, mutBps: 0, pestDefBps: 0, stealDefBps: 0, colorHex: '#fb923c', effectLabelVi: '+18% Tốc lớn', sprite: { sheet: 'gemsToolsWeather', col: 0, row: 0, cols: 4, rows: 4 } },
  { id: 'gem_crystal', nameVi: 'Ngọc Pha Lê', costGold: 220, costGems: 12, speedBps: 0, mutBps: 450, pestDefBps: 0, stealDefBps: 0, colorHex: '#38bdf8', effectLabelVi: '+4.5% Đột biến', sprite: { sheet: 'gemsToolsWeather', col: 1, row: 0, cols: 4, rows: 4 } },
  { id: 'gem_jade', nameVi: 'Ngọc Bích Hộ Vườn', costGold: 260, costGems: 12, speedBps: 0, mutBps: 0, pestDefBps: 4000, stealDefBps: 0, colorHex: '#10b981', effectLabelVi: '+40% Kháng sâu', sprite: { sheet: 'gemsToolsWeather', col: 2, row: 0, cols: 4, rows: 4 } },
  { id: 'gem_shield', nameVi: 'Ngọc Khiên Mây', costGold: 320, costGems: 12, speedBps: 0, mutBps: 0, pestDefBps: 0, stealDefBps: 4500, colorHex: '#a78bfa', effectLabelVi: '+45% Chống trộm', sprite: { sheet: 'gemsToolsWeather', col: 3, row: 0, cols: 4, rows: 4 } },
];

export const MACHINE_CATALOG: readonly MachineSpec[] = [
  { id: 'juice_press', nameVi: 'Máy Ép Hoa Quả Mây', cost: 350, tier: 0, sprite: { sheet: 'machinesProps', col: 0, row: 0, cols: 3, rows: 3 } },
  { id: 'tea_mill', nameVi: 'Xưởng Trà Tiên', cost: 750, tier: 1, sprite: { sheet: 'machinesProps', col: 1, row: 0, cols: 3, rows: 3 } },
  { id: 'perfumery', nameVi: 'Xưởng Nước Hoa Mây', cost: 1400, tier: 1, sprite: { sheet: 'machinesProps', col: 2, row: 0, cols: 3, rows: 3 } },
  { id: 'cloud_bakery', nameVi: 'Lò Bánh Tầng Mây', cost: 2200, tier: 3, sprite: { sheet: 'machinesProps', col: 0, row: 1, cols: 3, rows: 3 } },
  { id: 'alchemist_lab', nameVi: 'Phòng Giả Kim', cost: 3600, tier: 2, sprite: { sheet: 'machinesProps', col: 1, row: 1, cols: 3, rows: 3 } },
  { id: 'star_confectionery', nameVi: 'Tiệm Kẹo Tinh Tú', cost: 5200, tier: 4, sprite: { sheet: 'machinesProps', col: 2, row: 1, cols: 3, rows: 3 } },
  ...NEW_MACHINES_V2,
];

const LEGACY_PRODUCT_CATALOG: readonly ProductSpec[] = [
  { id: 'sun_juice', nameVi: 'Nước Ép Hướng Dương', machineId: 'juice_press', ingredients: { sunflower: 2 }, craftSec: 35, baseSell: 135, xp: 20, sprite: { sheet: 'products', col: 0, row: 0, cols: 6, rows: 3 } },
  { id: 'berry_smoothie', nameVi: 'Sinh Tố Dâu Nắng', machineId: 'juice_press', ingredients: { sunberry: 2 }, craftSec: 55, baseSell: 360, xp: 38, sprite: { sheet: 'products', col: 1, row: 0, cols: 6, rows: 3 } },
  { id: 'star_nectar', nameVi: 'Mật Hoa Tinh Tú', machineId: 'juice_press', ingredients: { starfruit_vine: 1, sunberry: 1 }, craftSec: 90, baseSell: 2450, xp: 140, sprite: { sheet: 'products', col: 2, row: 0, cols: 6, rows: 3 } },
  { id: 'lotus_tea', nameVi: 'Trà Sen Bạch Thủy', machineId: 'tea_mill', ingredients: { water_lotus: 2 }, craftSec: 55, baseSell: 450, xp: 44, sprite: { sheet: 'products', col: 3, row: 0, cols: 6, rows: 3 } },
  { id: 'mint_iced_tea', nameVi: 'Trà Bạc Hà Tuyết', machineId: 'tea_mill', ingredients: { ice_mint: 2 }, craftSec: 70, baseSell: 820, xp: 68, sprite: { sheet: 'products', col: 4, row: 0, cols: 6, rows: 3 } },
  { id: 'jade_oolong', nameVi: 'Ô Long Trúc Ngọc', machineId: 'tea_mill', ingredients: { jade_bamboo: 1, dew_fern: 1 }, craftSec: 95, baseSell: 1950, xp: 120, sprite: { sheet: 'products', col: 5, row: 0, cols: 6, rows: 3 } },
  { id: 'rose_perfume', nameVi: 'Nước Hoa Hồng Nắng', machineId: 'perfumery', ingredients: { sun_rose: 2 }, craftSec: 50, baseSell: 230, xp: 30, sprite: { sheet: 'products', col: 0, row: 1, cols: 6, rows: 3 } },
  { id: 'sakura_mist', nameVi: 'Sương Anh Đào Mây', machineId: 'perfumery', ingredients: { cloud_sakura: 2 }, craftSec: 95, baseSell: 2450, xp: 135, sprite: { sheet: 'products', col: 1, row: 1, cols: 6, rows: 3 } },
  { id: 'rainbow_elixir', nameVi: 'Tinh Chất Cầu Vồng', machineId: 'perfumery', ingredients: { rainbow_rose: 1, golden_sunblossom: 1 }, craftSec: 110, baseSell: 1680, xp: 115, sprite: { sheet: 'products', col: 2, row: 1, cols: 6, rows: 3 } },
  { id: 'dandelion_puff', nameVi: 'Bánh Su Bồ Công Anh', machineId: 'cloud_bakery', ingredients: { cloud_dandelion: 2 }, craftSec: 85, baseSell: 1780, xp: 110, sprite: { sheet: 'products', col: 3, row: 1, cols: 6, rows: 3 } },
  { id: 'chili_tart', nameVi: 'Bánh Tart Ớt Lửa', machineId: 'cloud_bakery', ingredients: { pepper_lantern: 2 }, craftSec: 80, baseSell: 1450, xp: 95, sprite: { sheet: 'products', col: 4, row: 1, cols: 6, rows: 3 } },
  { id: 'moonberry_pie', nameVi: 'Bánh Nướng Dâu Trăng', machineId: 'cloud_bakery', ingredients: { moonberry: 2 }, craftSec: 115, baseSell: 3950, xp: 210, sprite: { sheet: 'products', col: 5, row: 1, cols: 6, rows: 3 } },
  { id: 'frost_tonic', nameVi: 'Dược Liệu Băng Tuyết', machineId: 'alchemist_lab', ingredients: { frost_tulip: 2 }, craftSec: 65, baseSell: 720, xp: 60, sprite: { sheet: 'products', col: 0, row: 2, cols: 6, rows: 3 } },
  { id: 'phoenix_oil', nameVi: 'Tinh Dầu Phượng Hoàng', machineId: 'alchemist_lab', ingredients: { phoenix_fern: 1, flame_poppy: 1 }, craftSec: 105, baseSell: 2100, xp: 130, sprite: { sheet: 'products', col: 1, row: 2, cols: 6, rows: 3 } },
  { id: 'crystal_serum', nameVi: 'Huyết Thanh Pha Lê', machineId: 'alchemist_lab', ingredients: { crystal_lotus: 1, snow_orchid: 1 }, craftSec: 110, baseSell: 1820, xp: 120, sprite: { sheet: 'products', col: 2, row: 2, cols: 6, rows: 3 } },
  { id: 'jasmine_candy', nameVi: 'Kẹo Nhài Ánh Sao', machineId: 'star_confectionery', ingredients: { star_jasmine: 2 }, craftSec: 100, baseSell: 3100, xp: 175, sprite: { sheet: 'products', col: 3, row: 2, cols: 6, rows: 3 } },
  { id: 'thunder_drop', nameVi: 'Kẹo Chớp Gió', machineId: 'star_confectionery', ingredients: { thunder_clover: 1, wind_clover: 1 }, craftSec: 105, baseSell: 2850, xp: 165, sprite: { sheet: 'products', col: 4, row: 2, cols: 6, rows: 3 } },
  { id: 'celestial_macaron', nameVi: 'Macaron Thiên Hà', machineId: 'star_confectionery', ingredients: { celestial_bonsai: 1, star_jasmine: 1 }, craftSec: 130, baseSell: 4950, xp: 260, sprite: { sheet: 'products', col: 5, row: 2, cols: 6, rows: 3 } },
];

export const PRODUCT_CATALOG: readonly ProductSpec[] = [
  ...LEGACY_PRODUCT_CATALOG,
  ...NEW_PRODUCTS_V2,
];

export const PET_CATALOG: readonly PetSpec[] = [
  { id: 'cloud_puppy', nameVi: 'Cún Mây', unlockCost: 0, evolveCosts: [600, 2400], speedBps: [0, 0, 0], mutBps: [0, 0, 0], pestDefBps: [0, 0, 0], stealDefBps: [3000, 4500, 6000], pestRewardBps: 0, airshipBonusBps: 0, roleVi: 'Chống trộm +30% / +45% / +60%', sprite: { sheet: 'potsPets', col: 0, row: 3, cols: 4, rows: 4 } },
  { id: 'sky_owl', nameVi: 'Cú Thiên Thanh', unlockCost: 900, evolveCosts: [1500, 4200], speedBps: [0, 0, 0], mutBps: [0, 0, 0], pestDefBps: [2800, 4200, 5800], stealDefBps: [0, 0, 0], pestRewardBps: 3500, airshipBonusBps: 0, roleVi: 'Kháng sâu +28..58% & thưởng dọn sâu +35%', sprite: { sheet: 'potsPets', col: 1, row: 3, cols: 4, rows: 4 } },
  { id: 'jade_fox', nameVi: 'Hồ Ly Ngọc Bích', unlockCost: 2200, evolveCosts: [3200, 7800], speedBps: [0, 0, 0], mutBps: [300, 520, 750], pestDefBps: [0, 0, 0], stealDefBps: [0, 0, 0], pestRewardBps: 0, airshipBonusBps: 0, roleVi: 'Tỉ lệ đột biến +3% / +5.2% / +7.5%', sprite: { sheet: 'potsPets', col: 2, row: 3, cols: 4, rows: 4 } },
  { id: 'cloud_dragon', nameVi: 'Rồng Mây', unlockCost: 4800, evolveCosts: [6500, 15000], speedBps: [1500, 2500, 3500], mutBps: [0, 0, 0], pestDefBps: [0, 0, 0], stealDefBps: [0, 0, 0], pestRewardBps: 0, airshipBonusBps: 2000, roleVi: 'Tốc lớn +15..35% & thưởng Khinh Khí Cầu +20%', sprite: { sheet: 'potsPets', col: 3, row: 3, cols: 4, rows: 4 } },
  ...NEW_PETS_V2,
];

export const ALMANAC_MILESTONES: readonly AlmanacMilestoneSpec[] = [
  { id: 'plants_4', labelVi: 'Khám phá 4 loài cây', kind: 'plants', target: 4, rewardGold: 300, rewardStarDust: 10, rewardGems: 5, rewardXp: 40 },
  { id: 'plants_8', labelVi: 'Khám phá 8 loài cây', kind: 'plants', target: 8, rewardGold: 800, rewardStarDust: 20, rewardGems: 10, rewardXp: 90 },
  { id: 'plants_16', labelVi: 'Bộ sưu tập 16 cây cơ bản', kind: 'plants', target: 16, rewardGold: 2200, rewardStarDust: 45, rewardGems: 20, rewardXp: 200 },
  { id: 'hybrids_4', labelVi: 'Lai tạo 4 giống bí mật', kind: 'hybrids', target: 4, rewardGold: 1800, rewardStarDust: 40, rewardGems: 15, rewardXp: 160 },
  { id: 'hybrids_8', labelVi: 'Bậc thầy 8 giống lai', kind: 'hybrids', target: 8, rewardGold: 5500, rewardStarDust: 90, rewardGems: 35, rewardXp: 400 },
  { id: 'products_6', labelVi: 'Chế biến 6 sản phẩm mây', kind: 'products', target: 6, rewardGold: 1200, rewardStarDust: 25, rewardGems: 12, rewardXp: 120 },
  { id: 'products_18', labelVi: 'Đủ 18 đặc sản Vườn Mây', kind: 'products', target: 18, rewardGold: 6000, rewardStarDust: 100, rewardGems: 40, rewardXp: 450 },
  { id: 'mutations_3', labelVi: 'Thu hoạch đủ 3 đột biến quý', kind: 'mutations', target: 3, rewardGold: 2500, rewardStarDust: 50, rewardGems: 25, rewardXp: 220 },
];

export interface NPCNeighborSpec {
  targetId: string;
  displayName: string;
  avatarSeed: string;
  seed: number;
  level: number;
  unlockedTiers: number;
  activePetId: string;
  petStage: number;
  potId: string;
  potLevel: number;
  plants: readonly string[];
  sprite: SpriteCell;
}

export const NPC_NEIGHBORS: readonly NPCNeighborSpec[] = [
  { targetId: 'npc_cloud_grandma', displayName: 'Bà Tiên Mây', avatarSeed: 'npc-cloud-grandma', seed: 0x10104a3b, level: 4, unlockedTiers: 2, activePetId: 'cloud_puppy', petStage: 1, potId: 'sky_ceramic', potLevel: 2, plants: ['sunflower', 'sun_rose', 'dew_fern', 'water_lotus', 'sunberry', 'rainbell'], sprite: { sheet: 'npcsModes', col: 0, row: 0, cols: 4, rows: 3 } },
  { targetId: 'npc_star_alchemist', displayName: 'Giả Kim Tinh Vân', avatarSeed: 'npc-star-alchemist', seed: 0x20208b5d, level: 8, unlockedTiers: 3, activePetId: 'jade_fox', petStage: 2, potId: 'frost_crystal', potLevel: 4, plants: ['frost_tulip', 'snow_orchid', 'ice_mint', 'golden_sunblossom', 'crystal_lotus', 'water_lotus'], sprite: { sheet: 'npcsModes', col: 1, row: 0, cols: 4, rows: 3 } },
  { targetId: 'npc_wind_chef', displayName: 'Đầu Bếp Gió', avatarSeed: 'npc-wind-chef', seed: 0x3030c27f, level: 12, unlockedTiers: 5, activePetId: 'sky_owl', petStage: 2, potId: 'ember_phoenix', potLevel: 5, plants: ['flame_poppy', 'pepper_lantern', 'cloud_dandelion', 'wind_clover', 'cloud_sakura', 'phoenix_fern'], sprite: { sheet: 'npcsModes', col: 2, row: 0, cols: 4, rows: 3 } },
  { targetId: 'npc_jade_keeper', displayName: 'Người Gác Ngọc', avatarSeed: 'npc-jade-keeper', seed: 0x4040e691, level: 16, unlockedTiers: 6, activePetId: 'cloud_dragon', petStage: 3, potId: 'dragon_jade', potLevel: 7, plants: ['star_jasmine', 'moonberry', 'starfruit_vine', 'thunder_clover', 'jade_bamboo', 'celestial_bonsai'], sprite: { sheet: 'npcsModes', col: 3, row: 0, cols: 4, rows: 3 } },
];

export const NPC_BY_ID: Record<string, NPCNeighborSpec> = Object.fromEntries(
  NPC_NEIGHBORS.map((n) => [n.targetId, n]),
);
export const PLANT_BY_ID: Record<string, PlantSpec> = Object.fromEntries(
  PLANT_CATALOG.map((p) => [p.id, p]),
);
export const HYBRID_PLANTS: readonly PlantSpec[] = PLANT_CATALOG.filter(
  (p) => p.isHybrid,
);
export const HYBRID_RECIPE_BY_AB: Record<string, PlantSpec> = {};
for (const p of HYBRID_PLANTS) {
  if (p.parentA && p.parentB) {
    HYBRID_RECIPE_BY_AB[`${p.parentA}+${p.parentB}`] = p;
    HYBRID_RECIPE_BY_AB[`${p.parentB}+${p.parentA}`] = p;
  }
}

export const POT_BY_ID: Record<string, PotSpec> = Object.fromEntries(
  POT_CATALOG.map((p) => [p.id, p]),
);
export const GEM_BY_ID: Record<string, GemSpec> = Object.fromEntries(
  GEM_CATALOG.map((g) => [g.id, g]),
);
export const MACHINE_BY_ID: Record<string, MachineSpec> = Object.fromEntries(
  MACHINE_CATALOG.map((m) => [m.id, m]),
);
export const PRODUCT_BY_ID: Record<string, ProductSpec> = Object.fromEntries(
  PRODUCT_CATALOG.map((pr) => [pr.id, pr]),
);
export const PET_BY_ID: Record<string, PetSpec> = Object.fromEntries(
  PET_CATALOG.map((pet) => [pet.id, pet]),
);
export const MILESTONE_BY_ID: Record<string, AlmanacMilestoneSpec> =
  Object.fromEntries(ALMANAC_MILESTONES.map((ms) => [ms.id, ms]));

/**
 * Exact 2.0 MarketItemOrder (60 entries):
 * - 0..23: legacy 24 plants
 * - 24..41: legacy 18 products
 * - 42..53: 12 new v2 plants (exact Blueprint 4.3A order)
 * - 54..59: 6 new v2 products (exact Blueprint 4.3C order)
 */
export const MARKET_ITEM_ORDER: readonly string[] = [
  ...LEGACY_PLANT_CATALOG.map((p) => p.id),
  ...LEGACY_PRODUCT_CATALOG.map((pr) => pr.id),
  ...NEW_PLANTS_V2.map((p) => p.id),
  ...NEW_PRODUCTS_V2.map((pr) => pr.id),
];
export const MARKET_INDEX_BY_ID: Record<string, number> = Object.fromEntries(
  MARKET_ITEM_ORDER.map((id, idx) => [id, idx]),
);

/** Unified SpriteCell registry for all 151 cells across all 13 sprite sheets. */
export const SKYGARDEN_SPRITES: Record<string, SpriteCell> = {
  ...Object.fromEntries(PLANT_CATALOG.map((p) => [p.id, p.sprite])),
  ...Object.fromEntries(POT_CATALOG.map((p) => [p.id, p.sprite])),
  ...Object.fromEntries(PET_CATALOG.map((p) => [p.id, p.sprite])),
  ...Object.fromEntries(MACHINE_CATALOG.map((m) => [m.id, m.sprite])),
  ...Object.fromEntries(PRODUCT_CATALOG.map((pr) => [pr.id, pr.sprite])),
  ...Object.fromEntries(GEM_CATALOG.map((g) => [g.id, g.sprite])),
  ...Object.fromEntries(DECOR_CATALOG.map((d) => [d.id, d.sprite])),
  ...Object.fromEntries(BOOSTER_CATALOG.map((b) => [b.id, b.sprite])),
  ...Object.fromEntries(
    Object.values(WEATHER_CATALOG).map((w) => [`weather_${w.id}`, w.sprite]),
  ),
  ...Object.fromEntries(NPC_NEIGHBORS.map((n) => [n.targetId, n.sprite])),
  ...Object.fromEntries(
    SKYGARDEN_MODE_LIST.map((m) => [`mode_${m.id}`, m.sprite]),
  ),
  ...PROP_SPRITES,
  ...TOOL_SPRITES,
  ...UI_ICON_SPRITES,
  ...GUIDE_STEP_SPRITES,
  ...SPECIAL_ICON_SPRITES,
  ...CAMPAIGN_PROP_SPRITES,
};

export function mutationValueMultiplierBps(m: MutationTier): number {
  if (m === 'prism') return 60000;
  if (m === 'nebula') return 45000;
  if (m === 'crystal') return 30000;
  if (m === 'golden') return 22000;
  return 10000;
}

export function mutationLabelVi(m: MutationTier): string {
  if (m === 'prism') return 'Lăng Kính (600%)';
  if (m === 'nebula') return 'Tinh Vân (450%)';
  if (m === 'crystal') return 'Pha Lê (300%)';
  if (m === 'golden') return 'Hoàng Kim (220%)';
  return 'Thường';
}

export function growthStage(progress: number): 0 | 1 | 2 | 3 {
  if (progress >= PROGRESS_MAX) return 3;
  if (progress >= 6000) return 2;
  if (progress >= 2500) return 1;
  return 0;
}

export function xpForNextLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return 80 + (lv - 1) * 65 + (lv - 1) * (lv - 1) * 12;
}

export function enhancePotCost(
  potTier: number,
  curLevel: number,
): { goldCost: number; dustCost: number } {
  const tier = Math.max(1, Math.floor(potTier));
  return {
    goldCost: 90 * (curLevel + 1) * tier,
    dustCost: (curLevel + 1) * 2,
  };
}

export function enhanceSuccessBps(curLevel: number, pityBps: number): number {
  return Math.max(2500, Math.min(10000, 9500 - curLevel * 750 + pityBps));
}
