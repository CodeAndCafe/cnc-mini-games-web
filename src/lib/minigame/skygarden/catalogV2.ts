import {
  type AchievementSpec,
  type BoosterSpec,
  type CampaignStageSpec,
  type ChapterChestSpec,
  type DailyChestSpec,
  type DecorSpec,
  type GardenPassTierSpec,
  type MachineSpec,
  type MasteryRankSpec,
  type PetSpec,
  type PlantRarity,
  type PlantSpec,
  type PotSpec,
  type ProductSpec,
  type SpriteCell,
  type StreakRewardSpec,
  type TierSpec,
  type VisitorSpec,
  GARDEN_PASS_MAX_TIER,
} from '@/lib/minigame/skygarden/types';

export const TIER_CATALOG_V2: readonly TierSpec[] = [
  { index: 0, nameVi: 'Tầng Mây Nắng', skyTheme: 'daylight', unlockLevel: 1, unlockGold: 0, unlockStars: 0, speedBps: 0, mutBps: 0, pestDefBps: 0, goldBonusBps: 0, xpBonusBps: 500, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+5% kinh nghiệm thu hoạch' },
  { index: 1, nameVi: 'Tầng Mây Sương', skyTheme: 'daylight', unlockLevel: 2, unlockGold: 600, unlockStars: 3, speedBps: 500, mutBps: 0, pestDefBps: 0, goldBonusBps: 0, xpBonusBps: 0, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+5% tốc độ phát triển trên tầng mây' },
  { index: 2, nameVi: 'Tầng Mây Băng', skyTheme: 'sunset', unlockLevel: 4, unlockGold: 2200, unlockStars: 8, speedBps: 0, mutBps: 150, pestDefBps: 1500, goldBonusBps: 0, xpBonusBps: 0, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+1.5% đột biến và -15% sâu hại' },
  { index: 3, nameVi: 'Tầng Mây Lửa', skyTheme: 'sunset', unlockLevel: 7, unlockGold: 6500, unlockStars: 14, speedBps: 0, mutBps: 0, pestDefBps: 0, goldBonusBps: 1200, xpBonusBps: 0, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+12% giá trị vàng khi thu hoạch' },
  { index: 4, nameVi: 'Tầng Mây Anh Đào', skyTheme: 'sakura', unlockLevel: 11, unlockGold: 16000, unlockStars: 20, speedBps: 1200, mutBps: 0, pestDefBps: 0, goldBonusBps: 0, xpBonusBps: 1500, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+12% tốc độ lớn và +15% XP thu hoạch' },
  { index: 5, nameVi: 'Tầng Tinh Vân', skyTheme: 'starlight', unlockLevel: 15, unlockGold: 38000, unlockStars: 27, speedBps: 0, mutBps: 300, pestDefBps: 0, goldBonusBps: 0, xpBonusBps: 1500, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+3% đột biến và +15% XP' },
  { index: 6, nameVi: 'Tầng Mây Sấm', skyTheme: 'storm', unlockLevel: 19, unlockGold: 78000, unlockStars: 33, speedBps: 1800, mutBps: 0, pestDefBps: 0, goldBonusBps: 0, xpBonusBps: 0, bonusDustHarvest: 0, autoWaterOnStorm: true, passiveDescVi: '+18% tốc độ lớn và tự tưới khi Mưa/Bão' },
  { index: 7, nameVi: 'Tầng Rừng Pha Lê', skyTheme: 'aurora', unlockLevel: 24, unlockGold: 145000, unlockStars: 40, speedBps: 0, mutBps: 450, pestDefBps: 0, goldBonusBps: 0, xpBonusBps: 0, bonusDustHarvest: 1, autoWaterOnStorm: false, passiveDescVi: '+4.5% đột biến Lăng Kính và +1 Bụi Sao' },
  { index: 8, nameVi: 'Tầng Cực Quang', skyTheme: 'aurora', unlockLevel: 30, unlockGold: 260000, unlockStars: 46, speedBps: 0, mutBps: 0, pestDefBps: 3000, goldBonusBps: 2000, xpBonusBps: 0, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+20% thưởng vàng và -30% sâu hại' },
  { index: 9, nameVi: 'Tầng Ngân Hà Tối Thượng', skyTheme: 'starlight', unlockLevel: 36, unlockGold: 480000, unlockStars: 52, speedBps: 2000, mutBps: 600, pestDefBps: 0, goldBonusBps: 2500, xpBonusBps: 0, bonusDustHarvest: 0, autoWaterOnStorm: false, passiveDescVi: '+20% tốc độ, +6% đột biến, +25% vàng' },
];

export const LEGACY_PLANT_RARITY: Record<string, PlantRarity> = {
  sunflower: 'common',
  sun_rose: 'common',
  dew_fern: 'common',
  sunberry: 'uncommon',
  water_lotus: 'uncommon',
  rainbell: 'uncommon',
  frost_tulip: 'uncommon',
  ice_mint: 'uncommon',
  snow_orchid: 'rare',
  flame_poppy: 'rare',
  pepper_lantern: 'rare',
  cloud_dandelion: 'rare',
  wind_clover: 'rare',
  golden_sunblossom: 'rare',
  rainbow_rose: 'rare',
  cloud_sakura: 'epic',
  star_jasmine: 'epic',
  moonberry: 'epic',
  crystal_lotus: 'epic',
  phoenix_fern: 'epic',
  thunder_clover: 'epic',
  jade_bamboo: 'epic',
  starfruit_vine: 'legendary',
  celestial_bonsai: 'legendary',
};

export const NEW_PLANTS_V2: readonly PlantSpec[] = [
  { id: 'volt_lily', nameVi: 'Huệ Sấm Sét', family: 'storm', rarity: 'rare', tier: 6, seedCost: 640, baseSell: 1850, growthSec: 440, xp: 195, baseMutBps: 900, isHybrid: false, sprite: { sheet: 'plantsC', col: 0, row: 0, cols: 4, rows: 3 } },
  { id: 'thunder_berry', nameVi: 'Dâu Lôi Điện', family: 'storm', rarity: 'epic', tier: 6, seedCost: 780, baseSell: 2280, growthSec: 470, xp: 225, baseMutBps: 950, isHybrid: false, sprite: { sheet: 'plantsC', col: 1, row: 0, cols: 4, rows: 3 } },
  { id: 'prism_orchid', nameVi: 'Lan Lăng Kính', family: 'aurora', rarity: 'epic', tier: 7, seedCost: 960, baseSell: 2850, growthSec: 510, xp: 265, baseMutBps: 1050, isHybrid: false, sprite: { sheet: 'plantsC', col: 2, row: 0, cols: 4, rows: 3 } },
  { id: 'crystal_bell', nameVi: 'Chuông Pha Lê', family: 'aurora', rarity: 'epic', tier: 7, seedCost: 1150, baseSell: 3450, growthSec: 540, xp: 305, baseMutBps: 1100, isHybrid: false, sprite: { sheet: 'plantsC', col: 3, row: 0, cols: 4, rows: 3 } },
  { id: 'aurora_lotus', nameVi: 'Sen Cực Quang', family: 'aurora', rarity: 'legendary', tier: 8, seedCost: 1450, baseSell: 4400, growthSec: 590, xp: 360, baseMutBps: 1200, isHybrid: false, sprite: { sheet: 'plantsC', col: 0, row: 1, cols: 4, rows: 3 } },
  { id: 'glacier_peach', nameVi: 'Đào Băng Tuyết', family: 'frost', rarity: 'legendary', tier: 8, seedCost: 1720, baseSell: 5250, growthSec: 620, xp: 410, baseMutBps: 1250, isHybrid: false, sprite: { sheet: 'plantsC', col: 1, row: 1, cols: 4, rows: 3 } },
  { id: 'nebula_crown_bloom', nameVi: 'Hoa Vương Miện Ngân Hà', family: 'cosmic', rarity: 'mythic', tier: 9, seedCost: 2200, baseSell: 6900, growthSec: 680, xp: 500, baseMutBps: 1400, isHybrid: false, sprite: { sheet: 'plantsC', col: 2, row: 1, cols: 4, rows: 3 } },
  { id: 'eclipse_rose', nameVi: 'Hồng Nhật Thực', family: 'cosmic', rarity: 'mythic', tier: 9, seedCost: 2650, baseSell: 8400, growthSec: 720, xp: 580, baseMutBps: 1500, isHybrid: false, sprite: { sheet: 'plantsC', col: 3, row: 1, cols: 4, rows: 3 } },
  { id: 'sakura_phoenix_bloom', nameVi: 'Anh Đào Phượng Hoàng', family: 'wind', rarity: 'legendary', tier: 4, seedCost: 920, baseSell: 3100, growthSec: 340, xp: 290, baseMutBps: 1150, isHybrid: true, parentA: 'cloud_sakura', parentB: 'flame_poppy', sprite: { sheet: 'plantsC', col: 0, row: 2, cols: 4, rows: 3 } },
  { id: 'storm_dragonfruit', nameVi: 'Thanh Long Lôi Vũ', family: 'storm', rarity: 'legendary', tier: 6, seedCost: 1480, baseSell: 4950, growthSec: 420, xp: 420, baseMutBps: 1300, isHybrid: true, parentA: 'volt_lily', parentB: 'moonberry', sprite: { sheet: 'plantsC', col: 1, row: 2, cols: 4, rows: 3 } },
  { id: 'aurora_crystal_tree', nameVi: 'Cây Pha Lê Cực Quang', family: 'aurora', rarity: 'mythic', tier: 8, seedCost: 2350, baseSell: 7900, growthSec: 520, xp: 620, baseMutBps: 1500, isHybrid: true, parentA: 'prism_orchid', parentB: 'aurora_lotus', sprite: { sheet: 'plantsC', col: 2, row: 2, cols: 4, rows: 3 } },
  { id: 'eternal_world_tree', nameVi: 'Mầm Cây Thế Giới', family: 'cosmic', rarity: 'mythic', tier: 9, seedCost: 3400, baseSell: 12000, growthSec: 640, xp: 880, baseMutBps: 1800, isHybrid: true, parentA: 'celestial_bonsai', parentB: 'eclipse_rose', sprite: { sheet: 'plantsC', col: 3, row: 2, cols: 4, rows: 3 } },
];

export const NEW_POTS_V2: readonly PotSpec[] = [
  { id: 'sakura_porcelain', nameVi: 'Chậu Sứ Anh Đào', tier: 4, cost: 6800, speedBps: 3600, mutBps: 1800, pestDefBps: 4200, stealDefBps: 4800, xpBonusBps: 1500, perkLabelVi: '+15% XP thu hoạch', sprite: { sheet: 'potsPetsB', col: 0, row: 0, cols: 4, rows: 2 } },
  { id: 'thunder_gold', nameVi: 'Chậu Lôi Thần', tier: 5, cost: 13500, speedBps: 4800, mutBps: 2200, pestDefBps: 5800, stealDefBps: 6200, goldBonusBps: 1000, perkLabelVi: 'Tự tưới khi mưa bão & +10% Vàng', sprite: { sheet: 'potsPetsB', col: 1, row: 0, cols: 4, rows: 2 } },
  { id: 'aurora_glass', nameVi: 'Chậu Thủy Tinh Cực Quang', tier: 5, cost: 22000, speedBps: 4600, mutBps: 3200, pestDefBps: 6000, stealDefBps: 6800, perkLabelVi: '+32% tỉ lệ đột biến', sprite: { sheet: 'potsPetsB', col: 2, row: 0, cols: 4, rows: 2 } },
  { id: 'galaxy_throne', nameVi: 'Chậu Ngai Ngân Hà', tier: 6, cost: 42000, speedBps: 5800, mutBps: 3800, pestDefBps: 7200, stealDefBps: 7800, perkLabelVi: 'Thần Thoại: +1 sản lượng khi chậu +10', sprite: { sheet: 'potsPetsB', col: 3, row: 0, cols: 4, rows: 2 } },
];

export const NEW_MACHINES_V2: readonly MachineSpec[] = [
  { id: 'aurora_distillery', nameVi: 'Xưởng Chưng Cất Cực Quang', cost: 9500, tier: 6, sprite: { sheet: 'workshopExp', col: 0, row: 0, cols: 4, rows: 2 } },
  { id: 'celestial_loom', nameVi: 'Khung Cửi Ngân Hà', cost: 18500, tier: 8, sprite: { sheet: 'workshopExp', col: 1, row: 0, cols: 4, rows: 2 } },
];

export const NEW_PRODUCTS_V2: readonly ProductSpec[] = [
  { id: 'volt_tonic', nameVi: 'Nước Tăng Lực Lôi Điện', machineId: 'aurora_distillery', ingredients: { volt_lily: 2 }, craftSec: 115, baseSell: 5600, xp: 310, sprite: { sheet: 'workshopExp', col: 2, row: 0, cols: 4, rows: 2 } },
  { id: 'aurora_essence', nameVi: 'Tinh Chất Cực Quang', machineId: 'aurora_distillery', ingredients: { prism_orchid: 1, aurora_lotus: 1 }, craftSec: 135, baseSell: 11500, xp: 520, sprite: { sheet: 'workshopExp', col: 3, row: 0, cols: 4, rows: 2 } },
  { id: 'glacier_sorbet', nameVi: 'Kem Tuyết Đào Băng', machineId: 'aurora_distillery', ingredients: { glacier_peach: 2 }, craftSec: 140, baseSell: 14800, xp: 640, sprite: { sheet: 'workshopExp', col: 0, row: 1, cols: 4, rows: 2 } },
  { id: 'sakura_silk_scarf', nameVi: 'Khăn Lụa Anh Đào', machineId: 'celestial_loom', ingredients: { sakura_phoenix_bloom: 1, cloud_sakura: 1 }, craftSec: 130, baseSell: 6900, xp: 390, sprite: { sheet: 'workshopExp', col: 1, row: 1, cols: 4, rows: 2 } },
  { id: 'storm_tapestry', nameVi: 'Thảm Dệt Sấm Chớp', machineId: 'celestial_loom', ingredients: { storm_dragonfruit: 1, thunder_berry: 1 }, craftSec: 150, baseSell: 11900, xp: 580, sprite: { sheet: 'workshopExp', col: 2, row: 1, cols: 4, rows: 2 } },
  { id: 'galaxy_crown_mantle', nameVi: 'Áo Choàng Ngân Hà', machineId: 'celestial_loom', ingredients: { nebula_crown_bloom: 1, eclipse_rose: 1 }, craftSec: 180, baseSell: 24500, xp: 1050, sprite: { sheet: 'workshopExp', col: 3, row: 1, cols: 4, rows: 2 } },
];

export const NEW_PETS_V2: readonly PetSpec[] = [
  { id: 'honey_bee', nameVi: 'Ong Mật Mây', unlockCost: 1600, evolveCosts: [2600, 6200], speedBps: [500, 500, 500], mutBps: [0, 0, 0], pestDefBps: [0, 0, 0], stealDefBps: [0, 0, 0], goldBonusBps: [1000, 1800, 2600], pestRewardBps: 0, airshipBonusBps: 0, roleVi: '+10% / +18% / +26% Vàng thu hoạch & +5% Tốc', sprite: { sheet: 'potsPetsB', col: 0, row: 1, cols: 4, rows: 2 } },
  { id: 'sakura_bunny', nameVi: 'Thỏ Anh Đào', unlockCost: 3600, evolveCosts: [5200, 11500], speedBps: [0, 0, 0], mutBps: [0, 0, 0], pestDefBps: [0, 0, 0], stealDefBps: [0, 0, 0], xpBonusBps: [1200, 1200, 1200], autoWaterPlots: [1, 2, 3], pestRewardBps: 0, airshipBonusBps: 0, roleVi: 'Tự tưới 1/2/3 ô khô mỗi chu kỳ & +12% XP', sprite: { sheet: 'potsPetsB', col: 1, row: 1, cols: 4, rows: 2 } },
  { id: 'storm_griffin', nameVi: 'Điểu Sư Sấm', unlockCost: 8500, evolveCosts: [12000, 26000], speedBps: [0, 0, 0], mutBps: [0, 0, 0], pestDefBps: [4500, 6500, 8500], stealDefBps: [4500, 6500, 8500], pestRewardBps: 0, airshipBonusBps: 1500, roleVi: 'Kháng sâu & chống trộm +45..85%, thưởng Khí Cầu +15%', sprite: { sheet: 'potsPetsB', col: 2, row: 1, cols: 4, rows: 2 } },
  { id: 'star_phoenix', nameVi: 'Phượng Hoàng Tinh Tú', unlockCost: 16000, evolveCosts: [24000, 48000], speedBps: [2500, 2500, 2500], mutBps: [600, 1000, 1500], pestDefBps: [0, 0, 0], stealDefBps: [0, 0, 0], pestRewardBps: 0, airshipBonusBps: 0, roleVi: '+6..15% Đột biến (mở Lăng Kính) & +25% Tốc', sprite: { sheet: 'potsPetsB', col: 3, row: 1, cols: 4, rows: 2 } },
];

export const DECOR_CATALOG: readonly DecorSpec[] = [
  { id: 'cloud_windmill', nameVi: 'Cối Xay Gió Mây', cost: 950, scope: 'floor', speedBps: 1000, mutBps: 0, goldBonusBps: 0, xpBonusBps: 0, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 0, bonusDustHarvest: 0, waterBonusBps: 0, effectLabelVi: '+10% Tốc lớn cho cả tầng', sprite: { sheet: 'decors', col: 0, row: 0, cols: 4, rows: 2 } },
  { id: 'dew_fountain', nameVi: 'Đài Phun Sương Mai', cost: 1600, scope: 'floor', speedBps: 500, mutBps: 0, goldBonusBps: 0, xpBonusBps: 0, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 0, bonusDustHarvest: 0, waterBonusBps: 1500, effectLabelVi: '+5% Tốc & +15% hiệu quả tưới cho tầng', sprite: { sheet: 'decors', col: 1, row: 0, cols: 4, rows: 2 } },
  { id: 'honey_hive', nameVi: 'Tổ Ong Vàng', cost: 2800, scope: 'floor', speedBps: 0, mutBps: 0, goldBonusBps: 1200, xpBonusBps: 0, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 0, bonusDustHarvest: 0, waterBonusBps: 0, effectLabelVi: '+12% Vàng thưởng khi thu hoạch tầng', sprite: { sheet: 'decors', col: 2, row: 0, cols: 4, rows: 2 } },
  { id: 'sakura_lantern', nameVi: 'Đèn Lồng Anh Đào', cost: 4200, scope: 'floor', speedBps: 0, mutBps: 150, goldBonusBps: 0, xpBonusBps: 1500, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 0, bonusDustHarvest: 0, waterBonusBps: 0, effectLabelVi: '+15% XP & +1.5% Đột biến trên tầng', sprite: { sheet: 'decors', col: 3, row: 0, cols: 4, rows: 2 } },
  { id: 'crystal_chime', nameVi: 'Chuông Gió Pha Lê', cost: 6800, scope: 'floor', speedBps: 0, mutBps: 0, goldBonusBps: 0, xpBonusBps: 0, pestDefBps: 3500, stealDefBps: 2500, airshipBonusBps: 0, bonusDustHarvest: 0, waterBonusBps: 0, effectLabelVi: '-35% sâu hại & +25% chống trộm tầng', sprite: { sheet: 'decors', col: 0, row: 1, cols: 4, rows: 2 } },
  { id: 'rainbow_arch', nameVi: 'Cổng Cầu Vồng', cost: 11000, scope: 'global', speedBps: 0, mutBps: 300, goldBonusBps: 0, xpBonusBps: 0, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 0, bonusDustHarvest: 0, waterBonusBps: 0, effectLabelVi: 'Toàn vườn: +3% tỉ lệ Đột biến', sprite: { sheet: 'decors', col: 1, row: 1, cols: 4, rows: 2 } },
  { id: 'star_telescope', nameVi: 'Kính Thiên Văn Sao', cost: 16500, scope: 'floor', speedBps: 0, mutBps: 0, goldBonusBps: 0, xpBonusBps: 0, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 0, bonusDustHarvest: 2, waterBonusBps: 0, effectLabelVi: '+2 Bụi Sao mỗi lượt thu hoạch tầng', sprite: { sheet: 'decors', col: 2, row: 1, cols: 4, rows: 2 } },
  { id: 'aurora_statue', nameVi: 'Tượng Tinh Linh Cực Quang', cost: 28000, scope: 'global', speedBps: 1200, mutBps: 0, goldBonusBps: 0, xpBonusBps: 0, pestDefBps: 0, stealDefBps: 0, airshipBonusBps: 1500, bonusDustHarvest: 0, waterBonusBps: 0, effectLabelVi: 'Toàn vườn: +12% Tốc & +15% thưởng Khí Cầu', sprite: { sheet: 'decors', col: 3, row: 1, cols: 4, rows: 2 } },
];

export const DECOR_BY_ID: Record<string, DecorSpec> = Object.fromEntries(
  DECOR_CATALOG.map((d) => [d.id, d]),
);

export const BOOSTER_CATALOG: readonly BoosterSpec[] = [
  { id: 'quick_dew', nameVi: 'Sương Tăng Tốc', costGold: 90, costGems: 0, targetKind: 'plot', descVi: 'Tăng ngay +40% tiến độ lớn & tưới nước 1 ô cây', sprite: { sheet: 'boostersWeather', col: 0, row: 0, cols: 4, rows: 3 } },
  { id: 'golden_fertilizer', nameVi: 'Phân Bón Hoàng Kim', costGold: 180, costGems: 0, targetKind: 'plot', descVi: 'Nhân đôi sản lượng (+2 hoa) cho 1 ô đang lớn', sprite: { sheet: 'boostersWeather', col: 1, row: 0, cols: 4, rows: 3 } },
  { id: 'mutation_serum', nameVi: 'Tinh Chất Đột Biến', costGold: 320, costGems: 6, targetKind: 'plot', descVi: '+35% Đột biến (có thể ra Lăng Kính) cho 1 ô', sprite: { sheet: 'boostersWeather', col: 2, row: 0, cols: 4, rows: 3 } },
  { id: 'pest_ward_bell', nameVi: 'Chuông Đuổi Sâu', costGold: 240, costGems: 0, targetKind: 'global', descVi: 'Bảo vệ toàn bộ vườn khỏi sâu & quạ trong 15 phút', sprite: { sheet: 'boostersWeather', col: 3, row: 0, cols: 4, rows: 3 } },
  { id: 'rain_caller_scroll', nameVi: 'Cuộn Gọi Mưa', costGold: 420, costGems: 8, targetKind: 'global', descVi: 'Đổi thời tiết sang Mưa Rào (Tự tưới +30% tốc) 5 phút', sprite: { sheet: 'boostersWeather', col: 0, row: 1, cols: 4, rows: 3 } },
  { id: 'meteor_charm', nameVi: 'Bùa Mưa Sao Băng', costGold: 850, costGems: 15, targetKind: 'global', descVi: 'Đổi thời tiết sang Mưa Sao Băng (+50% tốc, +14% ĐB) 5 phút', sprite: { sheet: 'boostersWeather', col: 1, row: 1, cols: 4, rows: 3 } },
  { id: 'lucky_clover_talisman', nameVi: 'Bùa Cỏ Bốn Lá', costGold: 500, costGems: 10, targetKind: 'global', descVi: '+25% tỉ lệ thành công cho lần cường hóa chậu tiếp theo', sprite: { sheet: 'boostersWeather', col: 2, row: 1, cols: 4, rows: 3 } },
  { id: 'auto_harvester_drone', nameVi: 'Ong Máy Thu Hoạch', costGold: 350, costGems: 0, targetKind: 'global', descVi: 'Thu hoạch TẤT CẢ cây chín & tưới TẤT CẢ ô khô toàn vườn!', sprite: { sheet: 'boostersWeather', col: 3, row: 1, cols: 4, rows: 3 } },
];

export const BOOSTER_BY_ID: Record<string, BoosterSpec> = Object.fromEntries(
  BOOSTER_CATALOG.map((b) => [b.id, b]),
);

export const SPECIAL_ICON_SPRITES: Record<
  'icon_boss_crow' | 'icon_visitor_balloon',
  SpriteCell
> = {
  icon_boss_crow: { sheet: 'boostersWeather', col: 2, row: 2, cols: 4, rows: 3 },
  icon_visitor_balloon: { sheet: 'boostersWeather', col: 3, row: 2, cols: 4, rows: 3 },
};

export const CAMPAIGN_PROP_SPRITES: Record<
  | 'star_lit'
  | 'star_empty'
  | 'beanstalk_node'
  | 'airship_pier'
  | 'sky_treasure_chest'
  | 'mastery_crown'
  | 'campaign_flag'
  | 'offline_sun_clock',
  SpriteCell
> = {
  star_lit: { sheet: 'campaignProps', col: 0, row: 0, cols: 4, rows: 2 },
  star_empty: { sheet: 'campaignProps', col: 1, row: 0, cols: 4, rows: 2 },
  beanstalk_node: { sheet: 'campaignProps', col: 2, row: 0, cols: 4, rows: 2 },
  airship_pier: { sheet: 'campaignProps', col: 3, row: 0, cols: 4, rows: 2 },
  sky_treasure_chest: { sheet: 'campaignProps', col: 0, row: 1, cols: 4, rows: 2 },
  mastery_crown: { sheet: 'campaignProps', col: 1, row: 1, cols: 4, rows: 2 },
  campaign_flag: { sheet: 'campaignProps', col: 2, row: 1, cols: 4, rows: 2 },
  offline_sun_clock: { sheet: 'campaignProps', col: 3, row: 1, cols: 4, rows: 2 },
};

export const CAMPAIGN_STAGES: readonly CampaignStageSpec[] = [
  { id: '1-1', chapter: 1, index: 1, titleVi: 'Bình Minh Trên Mây', hostNpc: 'npc_cloud_grandma', hostVi: 'Bà Tiên Mây', isBoss: false, isFestival: false, mechanicVi: 'Khởi đầu Nắng Vàng (Tốc 6x, 120s)', timeScale: 6, durationSec: 120, weatherHint: 'sunny', forcedWeather: 'sunny', star1LabelVi: 'Thu 4 Hoa', star2LabelVi: 'Thu 8 Hoa', star3LabelVi: 'Thu 12 Hoa + Tưới 4 lần', star1Goal: { harvests: 4 }, star2Goal: { harvests: 8 }, star3Goal: { harvests: 12, waters: 4 }, firstClearGold: 250, firstClearDust: 8, firstClearGems: 0, masteryRewardKind: 'booster', masteryRewardId: 'quick_dew', masteryRewardQty: 2, masteryRewardLabelVi: '2x Sương Tăng Tốc' },
  { id: '1-2', chapter: 1, index: 2, titleVi: 'Cơn Mưa Đầu Mùa', hostNpc: 'npc_cloud_grandma', hostVi: 'Bà Tiên Mây', isBoss: false, isFestival: false, mechanicVi: 'Mưa Rào tự tưới (Tốc 8x, 150s)', timeScale: 8, durationSec: 150, weatherHint: 'rainy', forcedWeather: 'rainy', star1LabelVi: '400V doanh thu', star2LabelVi: '750V doanh thu', star3LabelVi: '1.100V + 1 Kiện Khí Cầu', star1Goal: { goldEarned: 400 }, star2Goal: { goldEarned: 750 }, star3Goal: { goldEarned: 1100, cratesDelivered: 1 }, firstClearGold: 400, firstClearDust: 10, firstClearGems: 0, masteryRewardKind: 'pot', masteryRewardId: 'bamboo_pot', masteryRewardQty: 1, masteryRewardLabelVi: 'Chậu Tre Mây' },
  { id: '1-3', chapter: 1, index: 3, titleVi: 'Bầy Quạ Mây', hostNpc: 'npc_cloud_grandma', hostVi: 'Bà Tiên Mây', isBoss: true, isFestival: false, mechanicVi: 'Bầy quạ tấn công mỗi 18s (Tốc 10x, 150s)', timeScale: 10, durationSec: 150, weatherHint: 'sunny', bossPestIntervalSec: 18, star1LabelVi: 'Dọn 4 Sâu/Quạ', star2LabelVi: 'Dọn 8 Sâu/Quạ + 600V', star3LabelVi: 'Dọn 10 Sâu/Quạ + 1.200V', star1Goal: { pestsCleared: 4 }, star2Goal: { pestsCleared: 8, goldEarned: 600 }, star3Goal: { pestsCleared: 10, goldEarned: 1200 }, firstClearGold: 700, firstClearDust: 15, firstClearGems: 10, masteryRewardKind: 'decor', masteryRewardId: 'cloud_windmill', masteryRewardQty: 1, masteryRewardLabelVi: 'Cối Xay Gió Mây' },
  { id: '2-1', chapter: 2, index: 4, titleVi: 'Xưởng Ép Nắng Mai', hostNpc: 'npc_wind_chef', hostVi: 'Đầu Bếp Gió', isBoss: false, isFestival: false, mechanicVi: 'Chế biến đặc sản (Tốc 8x, 160s)', timeScale: 8, durationSec: 160, weatherHint: 'sunny', star1LabelVi: 'Chế 2 Nước Ép', star2LabelVi: 'Chế 4 Đặc Sản', star3LabelVi: 'Chế 6 Đặc Sản + 1.800V', star1Goal: { productsCrafted: 2 }, star2Goal: { productsCrafted: 4 }, star3Goal: { productsCrafted: 6, goldEarned: 1800 }, firstClearGold: 850, firstClearDust: 15, firstClearGems: 0, masteryRewardKind: 'booster', masteryRewardId: 'golden_fertilizer', masteryRewardQty: 2, masteryRewardLabelVi: '2x Phân Bón Hoàng Kim' },
  { id: '2-2', chapter: 2, index: 5, titleVi: 'Chuyến Tàu Sương Mai', hostNpc: 'npc_wind_chef', hostVi: 'Đầu Bếp Gió', isBoss: false, isFestival: false, mechanicVi: 'Đua giao kiện Khí Cầu (Tốc 10x, 180s)', timeScale: 10, durationSec: 180, weatherHint: 'rainy', star1LabelVi: 'Giao 3 Kiện (1 Tàu)', star2LabelVi: 'Giao 5 Kiện', star3LabelVi: 'Phóng 2 Chuyến Tàu', star1Goal: { cratesDelivered: 3 }, star2Goal: { cratesDelivered: 5 }, star3Goal: { airshipsLaunched: 2 }, firstClearGold: 1100, firstClearDust: 20, firstClearGems: 8, masteryRewardKind: 'decor', masteryRewardId: 'dew_fountain', masteryRewardQty: 1, masteryRewardLabelVi: 'Đài Phun Sương Mai' },
  { id: '2-3', chapter: 2, index: 6, titleVi: 'Sương Pha Lê', hostNpc: 'npc_star_alchemist', hostVi: 'Giả Kim Tinh Vân', isBoss: true, isFestival: true, mechanicVi: 'Sương Pha Lê tăng đột biến (Tốc 10x, 180s)', timeScale: 10, durationSec: 180, weatherHint: 'crystal_mist', forcedWeather: 'crystal_mist', star1LabelVi: '1 Hoa Đột Biến', star2LabelVi: '3 Hoa Đột Biến', star3LabelVi: '5 Hoa Đột Biến + 2.500V', star1Goal: { rareHarvests: 1 }, star2Goal: { rareHarvests: 3 }, star3Goal: { rareHarvests: 5, goldEarned: 2500 }, firstClearGold: 1500, firstClearDust: 25, firstClearGems: 15, masteryRewardKind: 'pot', masteryRewardId: 'frost_crystal', masteryRewardQty: 1, masteryRewardLabelVi: 'Chậu Pha Lê Tuyết' },
  { id: '3-1', chapter: 3, index: 7, titleVi: 'Bí Mật Lai Giống', hostNpc: 'npc_star_alchemist', hostVi: 'Giả Kim Tinh Vân', isBoss: false, isFestival: false, mechanicVi: 'Bàn Lai tốc hành (Tốc 10x, 180s)', timeScale: 10, durationSec: 180, weatherHint: 'crystal_mist', star1LabelVi: 'Lai 1 Giống Bí Mật', star2LabelVi: 'Lai 2 Giống Bí Mật', star3LabelVi: 'Lai 3 Giống + 3.200V', star1Goal: { hybridsBred: 1 }, star2Goal: { hybridsBred: 2 }, star3Goal: { hybridsBred: 3, goldEarned: 3200 }, firstClearGold: 1800, firstClearDust: 25, firstClearGems: 0, masteryRewardKind: 'booster', masteryRewardId: 'mutation_serum', masteryRewardQty: 2, masteryRewardLabelVi: '2x Tinh Chất Đột Biến' },
  { id: '3-2', chapter: 3, index: 8, titleVi: 'Chợ Trời Bùng Nổ', hostNpc: 'npc_wind_chef', hostVi: 'Đầu Bếp Gió', isBoss: false, isFestival: false, mechanicVi: 'Săn Hot Deal 180% (Tốc 10x, 180s)', timeScale: 10, durationSec: 180, weatherHint: 'sunny', star1LabelVi: 'Thu 2.500V', star2LabelVi: 'Thu 4.500V', star3LabelVi: 'Thu 7.000V', star1Goal: { goldEarned: 2500 }, star2Goal: { goldEarned: 4500 }, star3Goal: { goldEarned: 7000 }, firstClearGold: 2200, firstClearDust: 30, firstClearGems: 0, masteryRewardKind: 'decor', masteryRewardId: 'honey_hive', masteryRewardQty: 1, masteryRewardLabelVi: 'Tổ Ong Vàng' },
  { id: '3-3', chapter: 3, index: 9, titleVi: 'Cơn Bão Lửa Đỏ', hostNpc: 'npc_jade_keeper', hostVi: 'Người Gác Ngọc', isBoss: true, isFestival: false, mechanicVi: 'Nắng nóng + quạ lửa (Tốc 10x, 180s)', timeScale: 10, durationSec: 180, weatherHint: 'sunny', forcedWeather: 'sunny', bossPestIntervalSec: 20, star1LabelVi: 'Thu 10 Hoa', star2LabelVi: 'Thu 16 Hoa + 4.500V', star3LabelVi: 'Thu 22 Hoa + 1 Tàu + 7.500V', star1Goal: { harvests: 10 }, star2Goal: { harvests: 16, goldEarned: 4500 }, star3Goal: { harvests: 22, airshipsLaunched: 1, goldEarned: 7500 }, firstClearGold: 2800, firstClearDust: 35, firstClearGems: 20, masteryRewardKind: 'pot', masteryRewardId: 'ember_phoenix', masteryRewardQty: 1, masteryRewardLabelVi: 'Chậu Phượng Lửa' },
  { id: '4-1', chapter: 4, index: 10, titleVi: 'Vườn Anh Đào Bay', hostNpc: 'npc_cloud_grandma', hostVi: 'Bà Tiên Mây', isBoss: false, isFestival: false, mechanicVi: 'Gió Anh Đào +15% XP (Tốc 12x, 180s)', timeScale: 12, durationSec: 180, weatherHint: 'sakura_breeze', forcedWeather: 'sakura_breeze', star1LabelVi: '5.000 TV', star2LabelVi: '8.000 TV', star3LabelVi: '12.000 TV + Thu 14 Hoa', star1Goal: { prosperityScore: 5000 }, star2Goal: { prosperityScore: 8000 }, star3Goal: { prosperityScore: 12000, harvests: 14 }, firstClearGold: 3500, firstClearDust: 40, firstClearGems: 0, masteryRewardKind: 'decor', masteryRewardId: 'sakura_lantern', masteryRewardQty: 1, masteryRewardLabelVi: 'Đèn Lồng Anh Đào' },
  { id: '4-2', chapter: 4, index: 11, titleVi: 'Cường Hóa Thần Chậu', hostNpc: 'npc_jade_keeper', hostVi: 'Người Gác Ngọc', isBoss: false, isFestival: false, mechanicVi: 'Bùa cường hóa may mắn (Tốc 12x, 180s)', timeScale: 12, durationSec: 180, weatherHint: 'sakura_breeze', star1LabelVi: 'Nâng chậu +4', star2LabelVi: 'Nâng chậu +5', star3LabelVi: 'Nâng chậu +7 + 9.000 TV', star1Goal: { peakPotLevel: 4 }, star2Goal: { peakPotLevel: 5 }, star3Goal: { peakPotLevel: 7, prosperityScore: 9000 }, firstClearGold: 4200, firstClearDust: 50, firstClearGems: 15, masteryRewardKind: 'pot', masteryRewardId: 'sakura_porcelain', masteryRewardQty: 1, masteryRewardLabelVi: 'Chậu Sứ Anh Đào' },
  { id: '4-3', chapter: 4, index: 12, titleVi: 'Đại Tiệc Bánh Mây', hostNpc: 'npc_wind_chef', hostVi: 'Đầu Bếp Gió', isBoss: true, isFestival: true, mechanicVi: 'Xưởng bánh tốc độ (Tốc 12x, 200s)', timeScale: 12, durationSec: 200, weatherHint: 'sakura_breeze', star1LabelVi: 'Chế 5 Đặc Sản', star2LabelVi: 'Chế 9 Đặc Sản', star3LabelVi: 'Chế 14 Đặc Sản + 2 Tàu', star1Goal: { productsCrafted: 5 }, star2Goal: { productsCrafted: 9 }, star3Goal: { productsCrafted: 14, airshipsLaunched: 2 }, firstClearGold: 5500, firstClearDust: 55, firstClearGems: 25, masteryRewardKind: 'pet', masteryRewardId: 'sakura_bunny', masteryRewardQty: 1, masteryRewardLabelVi: 'Linh Thú Thỏ Anh Đào' },
  { id: '5-1', chapter: 5, index: 13, titleVi: 'Thánh Địa Sấm Chớp', hostNpc: 'npc_jade_keeper', hostVi: 'Người Gác Ngọc', isBoss: false, isFestival: false, mechanicVi: 'Bão Cực Quang tự tưới (Tốc 12x, 180s)', timeScale: 12, durationSec: 180, weatherHint: 'aurora_storm', forcedWeather: 'aurora_storm', star1LabelVi: '8.000 TV', star2LabelVi: '13.000 TV', star3LabelVi: '19.000 TV + 3 Đột Biến', star1Goal: { prosperityScore: 8000 }, star2Goal: { prosperityScore: 13000 }, star3Goal: { prosperityScore: 19000, rareHarvests: 3 }, firstClearGold: 6800, firstClearDust: 60, firstClearGems: 0, masteryRewardKind: 'decor', masteryRewardId: 'crystal_chime', masteryRewardQty: 1, masteryRewardLabelVi: 'Chuông Gió Pha Lê' },
  { id: '5-2', chapter: 5, index: 14, titleVi: 'Rừng Pha Lê Cực Quang', hostNpc: 'npc_star_alchemist', hostVi: 'Giả Kim Tinh Vân', isBoss: false, isFestival: false, mechanicVi: 'Săn đột biến Lăng Kính 600% (Tốc 12x, 200s)', timeScale: 12, durationSec: 200, weatherHint: 'aurora_storm', forcedWeather: 'aurora_storm', star1LabelVi: '3 Hoa Đột Biến', star2LabelVi: '6 Hoa Đột Biến', star3LabelVi: '9 Đột Biến (1 Lăng Kính)', star1Goal: { rareHarvests: 3 }, star2Goal: { rareHarvests: 6 }, star3Goal: { rareHarvests: 9, prismHarvests: 1 }, firstClearGold: 8500, firstClearDust: 70, firstClearGems: 25, masteryRewardKind: 'decor', masteryRewardId: 'rainbow_arch', masteryRewardQty: 1, masteryRewardLabelVi: 'Cổng Cầu Vồng' },
  { id: '5-3', chapter: 5, index: 15, titleVi: 'Vua Quạ Sấm Sét', hostNpc: 'npc_jade_keeper', hostVi: 'Người Gác Ngọc', isBoss: true, isFestival: false, mechanicVi: 'Vua Quạ đột kích mỗi 14s (Tốc 12x, 200s)', timeScale: 12, durationSec: 200, weatherHint: 'aurora_storm', forcedWeather: 'aurora_storm', bossPestIntervalSec: 14, star1LabelVi: 'Dọn 12 Sâu/Quạ + 1 Tàu', star2LabelVi: 'Dọn 18 Sâu/Quạ + 2 Tàu', star3LabelVi: 'Dọn 24 Sâu/Quạ + 3 Tàu + 20k TV', star1Goal: { pestsCleared: 12, airshipsLaunched: 1 }, star2Goal: { pestsCleared: 18, airshipsLaunched: 2 }, star3Goal: { pestsCleared: 24, airshipsLaunched: 3, prosperityScore: 20000 }, firstClearGold: 11000, firstClearDust: 85, firstClearGems: 35, masteryRewardKind: 'pot', masteryRewardId: 'thunder_gold', masteryRewardQty: 1, masteryRewardLabelVi: 'Chậu Lôi Thần' },
  { id: '6-1', chapter: 6, index: 16, titleVi: 'Giao Lộ Tinh Vân', hostNpc: 'npc_star_alchemist', hostVi: 'Giả Kim Tinh Vân', isBoss: false, isFestival: false, mechanicVi: 'Đa tầng tinh vân (Tốc 12x, 210s)', timeScale: 12, durationSec: 210, weatherHint: 'meteor_shower', forcedWeather: 'meteor_shower', star1LabelVi: '15.000 TV', star2LabelVi: '24.000 TV', star3LabelVi: '34.000 TV + 2 Lai Giống', star1Goal: { prosperityScore: 15000 }, star2Goal: { prosperityScore: 24000 }, star3Goal: { prosperityScore: 34000, hybridsBred: 2 }, firstClearGold: 14000, firstClearDust: 95, firstClearGems: 0, masteryRewardKind: 'decor', masteryRewardId: 'star_telescope', masteryRewardQty: 1, masteryRewardLabelVi: 'Kính Thiên Văn Sao' },
  { id: '6-2', chapter: 6, index: 17, titleVi: 'Chuyến Tàu Hoàng Gia', hostNpc: 'npc_wind_chef', hostVi: 'Đầu Bếp Gió', isBoss: false, isFestival: false, mechanicVi: 'Tiếp tế Hoàng Gia (Tốc 14x, 210s)', timeScale: 14, durationSec: 210, weatherHint: 'meteor_shower', forcedWeather: 'meteor_shower', star1LabelVi: 'Phóng 1 Chuyến Tàu', star2LabelVi: 'Phóng 2 Chuyến Tàu', star3LabelVi: 'Phóng 3 Tàu + 40.000 TV', star1Goal: { airshipsLaunched: 1 }, star2Goal: { airshipsLaunched: 2 }, star3Goal: { airshipsLaunched: 3, prosperityScore: 40000 }, firstClearGold: 18000, firstClearDust: 110, firstClearGems: 40, masteryRewardKind: 'decor', masteryRewardId: 'aurora_statue', masteryRewardQty: 1, masteryRewardLabelVi: 'Tượng Tinh Linh Cực Quang' },
  { id: '6-3', chapter: 6, index: 18, titleVi: 'Đại Lễ Ngân Hà', hostNpc: 'npc_jade_keeper', hostVi: 'Người Gác Ngọc', isBoss: true, isFestival: true, mechanicVi: 'Đại lễ Ngân Hà + Vua Quạ (Tốc 15x, 240s)', timeScale: 15, durationSec: 240, weatherHint: 'aurora_storm', forcedWeather: 'aurora_storm', bossPestIntervalSec: 16, star1LabelVi: '25.000 TV', star2LabelVi: '42.000 TV', star3LabelVi: '60.000 TV + 1 Lăng Kính + 3 Tàu', star1Goal: { prosperityScore: 25000 }, star2Goal: { prosperityScore: 42000 }, star3Goal: { prosperityScore: 60000, prismHarvests: 1, airshipsLaunched: 3 }, firstClearGold: 30000, firstClearDust: 150, firstClearGems: 60, masteryRewardKind: 'pot', masteryRewardId: 'galaxy_throne', masteryRewardQty: 1, masteryRewardLabelVi: 'Chậu Ngai Ngân Hà' },
];

export const CAMPAIGN_STAGE_BY_ID: Record<string, CampaignStageSpec> =
  Object.fromEntries(CAMPAIGN_STAGES.map((st) => [st.id, st]));

export const CHAPTER_CHESTS: readonly ChapterChestSpec[] = [
  { id: 'ch1', chapter: 1, starsRequired: 6, titleVi: 'Rương Chương 1 (6 Sao)', rewardGold: 800, rewardStarDust: 15, rewardGems: 10, boosterId: 'quick_dew', boosterQty: 2 },
  { id: 'ch2', chapter: 2, starsRequired: 15, titleVi: 'Rương Chương 2 (15 Sao)', rewardGold: 1800, rewardStarDust: 25, rewardGems: 15, boosterId: 'golden_fertilizer', boosterQty: 2 },
  { id: 'ch3', chapter: 3, starsRequired: 24, titleVi: 'Rương Chương 3 (24 Sao)', rewardGold: 3500, rewardStarDust: 40, rewardGems: 20, boosterId: 'mutation_serum', boosterQty: 2 },
  { id: 'ch4', chapter: 4, starsRequired: 33, titleVi: 'Rương Chương 4 (33 Sao)', rewardGold: 6500, rewardStarDust: 60, rewardGems: 30, boosterId: 'lucky_clover_talisman', boosterQty: 2 },
  { id: 'ch5', chapter: 5, starsRequired: 42, titleVi: 'Rương Chương 5 (42 Sao)', rewardGold: 12000, rewardStarDust: 90, rewardGems: 45, boosterId: 'meteor_charm', boosterQty: 2 },
  { id: 'ch6', chapter: 6, starsRequired: 54, titleVi: 'Rương Tối Thượng (54 Sao)', rewardGold: 25000, rewardStarDust: 150, rewardGems: 80, boosterId: 'auto_harvester_drone', boosterQty: 3 },
];

export const CHAPTER_CHEST_BY_ID: Record<string, ChapterChestSpec> =
  Object.fromEntries(CHAPTER_CHESTS.map((c) => [c.id, c]));
export const CHAPTER_CHEST_BY_CHAPTER: Record<number, ChapterChestSpec> =
  Object.fromEntries(CHAPTER_CHESTS.map((c) => [c.chapter, c]));

export const DAILY_CHESTS: readonly DailyChestSpec[] = [
  { id: 'daily_2', index: 0, requiredCount: 2, labelVi: 'Rương Ngày I (2/6)', rewardGold: 350, rewardStarDust: 10, rewardGems: 5, boosterId: 'quick_dew', boosterQty: 1, masteryPoints: 50 },
  { id: 'daily_4', index: 1, requiredCount: 4, labelVi: 'Rương Ngày II (4/6)', rewardGold: 750, rewardStarDust: 20, rewardGems: 10, boosterId: 'golden_fertilizer', boosterQty: 1, masteryPoints: 80 },
  { id: 'daily_6', index: 2, requiredCount: 6, labelVi: 'Rương Ngày III (6/6)', rewardGold: 1500, rewardStarDust: 35, rewardGems: 20, boosterId: 'auto_harvester_drone', boosterQty: 1, masteryPoints: 150 },
];

export const DAILY_CHEST_BY_ID: Record<string, DailyChestSpec> =
  Object.fromEntries(DAILY_CHESTS.map((c) => [c.id, c]));

export const STREAK_DAYS: readonly StreakRewardSpec[] = [
  { day: 1, labelVi: 'Ngày 1', rewardGold: 300, rewardStarDust: 0, rewardGems: 0, boosterId: 'quick_dew', boosterQty: 2 },
  { day: 2, labelVi: 'Ngày 2', rewardGold: 0, rewardStarDust: 15, rewardGems: 0, boosterId: 'golden_fertilizer', boosterQty: 1 },
  { day: 3, labelVi: 'Ngày 3', rewardGold: 0, rewardStarDust: 0, rewardGems: 15, boosterId: 'rain_caller_scroll', boosterQty: 1 },
  { day: 4, labelVi: 'Ngày 4', rewardGold: 800, rewardStarDust: 0, rewardGems: 0, boosterId: 'lucky_clover_talisman', boosterQty: 1 },
  { day: 5, labelVi: 'Ngày 5', rewardGold: 0, rewardStarDust: 30, rewardGems: 0, boosterId: 'mutation_serum', boosterQty: 1 },
  { day: 6, labelVi: 'Ngày 6', rewardGold: 0, rewardStarDust: 0, rewardGems: 25, boosterId: 'auto_harvester_drone', boosterQty: 1 },
  { day: 7, labelVi: 'Ngày 7 - Rương Đại Lễ', rewardGold: 2500, rewardStarDust: 40, rewardGems: 40, decorId: 'cloud_windmill' },
];

export function gardenPassPointsForTier(tier: number): number {
  const t = Math.max(1, Math.floor(tier));
  return t * 100 + (t - 1) * t * 15;
}

export const MASTERY_RANKS: readonly MasteryRankSpec[] = [
  { minPoints: 0, titleVi: 'Tân Binh Mây', badgeColor: '#38bdf8' },
  { minPoints: 500, titleVi: 'Nghệ Nhân Hoa', badgeColor: '#22c55e' },
  { minPoints: 2000, titleVi: 'Bậc Thầy Lai Giống', badgeColor: '#ec4899' },
  { minPoints: 5000, titleVi: 'Chúa Tể Tinh Vân', badgeColor: '#a855f7' },
  { minPoints: 10000, titleVi: 'Huyền Thoại Ngân Hà', badgeColor: '#facc15' },
];

export function getMasteryRank(points: number): MasteryRankSpec {
  let current = MASTERY_RANKS[0];
  for (const rank of MASTERY_RANKS) {
    if (points >= rank.minPoints) current = rank;
  }
  return current;
}

export function masteryRankTitle(points: number): string {
  return getMasteryRank(points).titleVi;
}

export const GARDEN_PASS_TIERS: readonly GardenPassTierSpec[] = Array.from(
  { length: GARDEN_PASS_MAX_TIER },
  (_, idx): GardenPassTierSpec => {
    const t = idx + 1;
    const base: GardenPassTierSpec = {
      tier: t,
      pointsRequired: gardenPassPointsForTier(t),
      rewardGold: 250 + t * 180,
      rewardStarDust: 6 + t * 2,
      rewardGems: 2 + Math.floor(t / 3),
    };
    if (t === 3) return { ...base, rewardKind: 'booster', rewardItemId: 'quick_dew', rewardItemQty: 2 };
    if (t === 5) return { ...base, rewardKind: 'decor', rewardItemId: 'cloud_windmill', rewardItemQty: 1, titleVi: 'Nghệ Nhân Hoa' };
    if (t === 8) return { ...base, rewardKind: 'booster', rewardItemId: 'golden_fertilizer', rewardItemQty: 2 };
    if (t === 10) return { ...base, rewardKind: 'pot', rewardItemId: 'sakura_porcelain', rewardItemQty: 1 };
    if (t === 12) return { ...base, rewardKind: 'booster', rewardItemId: 'rain_caller_scroll', rewardItemQty: 2, titleVi: 'Bậc Thầy Lai Giống' };
    if (t === 15) return { ...base, rewardKind: 'booster', rewardItemId: 'mutation_serum', rewardItemQty: 2 };
    if (t === 18) return { ...base, rewardKind: 'booster', rewardItemId: 'lucky_clover_talisman', rewardItemQty: 2 };
    if (t === 20) return { ...base, rewardKind: 'decor', rewardItemId: 'rainbow_arch', rewardItemQty: 1, titleVi: 'Chúa Tể Tinh Vân' };
    if (t === 25) return { ...base, rewardKind: 'booster', rewardItemId: 'auto_harvester_drone', rewardItemQty: 2 };
    if (t === 30) {
      return {
        ...base,
        rewardGold: 12000,
        rewardStarDust: 120,
        rewardGems: 60,
        rewardKind: 'decor',
        rewardItemId: 'aurora_statue',
        rewardItemQty: 1,
        titleVi: 'Huyền Thoại Ngân Hà',
      };
    }
    return base;
  },
);

export const ACHIEVEMENT_CATALOG: readonly AchievementSpec[] = [
  // Legacy 8 Almanac Milestone IDs (0..7)
  { id: 'plants_4', category: 'collection', labelVi: 'Khám phá 4 loài cây', kind: 'plants', target: 4, rewardGold: 300, rewardStarDust: 10, rewardGems: 5, rewardXp: 40 },
  { id: 'plants_8', category: 'collection', labelVi: 'Khám phá 8 loài cây', kind: 'plants', target: 8, rewardGold: 800, rewardStarDust: 20, rewardGems: 10, rewardXp: 90 },
  { id: 'plants_16', category: 'collection', labelVi: 'Bộ sưu tập 16 cây cơ bản', kind: 'plants', target: 16, rewardGold: 2200, rewardStarDust: 45, rewardGems: 20, rewardXp: 200 },
  { id: 'hybrids_4', category: 'collection', labelVi: 'Lai tạo 4 giống bí mật', kind: 'hybrids', target: 4, rewardGold: 1800, rewardStarDust: 40, rewardGems: 15, rewardXp: 160 },
  { id: 'hybrids_8', category: 'collection', labelVi: 'Bậc thầy 8 giống lai', kind: 'hybrids', target: 8, rewardGold: 5500, rewardStarDust: 90, rewardGems: 35, rewardXp: 400 },
  { id: 'products_6', category: 'collection', labelVi: 'Chế biến 6 sản phẩm mây', kind: 'products', target: 6, rewardGold: 1200, rewardStarDust: 25, rewardGems: 12, rewardXp: 120 },
  { id: 'products_18', category: 'collection', labelVi: 'Đủ 18 đặc sản Vườn Mây', kind: 'products', target: 18, rewardGold: 6000, rewardStarDust: 100, rewardGems: 40, rewardXp: 450 },
  { id: 'mutations_3', category: 'collection', labelVi: 'Thu hoạch đủ 3 đột biến quý', kind: 'mutations', target: 3, rewardGold: 2500, rewardStarDust: 50, rewardGems: 25, rewardXp: 220 },
  // 16 New v2.0 Achievements (8..23)
  { id: 'plants_28', category: 'collection', labelVi: 'Nhà thực vật 28 loài cây', kind: 'plants', target: 28, rewardGold: 6500, rewardStarDust: 90, rewardGems: 35, rewardXp: 380 },
  { id: 'plants_36', category: 'collection', labelVi: 'Trọn bộ 36 loài cây Vườn Mây', kind: 'plants', target: 36, rewardGold: 15000, rewardStarDust: 160, rewardGems: 65, rewardXp: 750 },
  { id: 'hybrids_12', category: 'collection', labelVi: 'Huyền thoại 12 giống lai thần thoại', kind: 'hybrids', target: 12, rewardGold: 14000, rewardStarDust: 150, rewardGems: 60, rewardXp: 700 },
  { id: 'products_24', category: 'collection', labelVi: 'Nghệ nhân 24 đặc sản mây', kind: 'products', target: 24, rewardGold: 13000, rewardStarDust: 140, rewardGems: 55, rewardXp: 650 },
  { id: 'mutations_4', category: 'collection', labelVi: 'Chinh phục đột biến Lăng Kính', kind: 'mutations', target: 4, rewardGold: 9500, rewardStarDust: 120, rewardGems: 50, rewardXp: 520 },
  { id: 'harvests_25', category: 'farm', labelVi: 'Thu hoạch 25 lượt cây', kind: 'harvests', target: 25, rewardGold: 600, rewardStarDust: 12, rewardGems: 6, rewardXp: 80 },
  { id: 'harvests_150', category: 'farm', labelVi: 'Thu hoạch 150 lượt cây', kind: 'harvests', target: 150, rewardGold: 2600, rewardStarDust: 45, rewardGems: 18, rewardXp: 240 },
  { id: 'harvests_500', category: 'farm', labelVi: 'Thu hoạch 500 lượt cây', kind: 'harvests', target: 500, rewardGold: 8500, rewardStarDust: 100, rewardGems: 40, rewardXp: 550 },
  { id: 'pot_plus5', category: 'farm', labelVi: 'Cường hóa chậu đạt +5', kind: 'peak_pot', target: 5, rewardGold: 1800, rewardStarDust: 35, rewardGems: 15, rewardXp: 180 },
  { id: 'pot_plus10', category: 'farm', labelVi: 'Cường hóa chậu tối đa +10', kind: 'peak_pot', target: 10, rewardGold: 9000, rewardStarDust: 110, rewardGems: 45, rewardXp: 600 },
  { id: 'airships_5', category: 'farm', labelVi: 'Phóng 5 chuyến Khinh Khí Cầu', kind: 'airships', target: 5, rewardGold: 2400, rewardStarDust: 40, rewardGems: 18, rewardXp: 220 },
  { id: 'airships_25', category: 'farm', labelVi: 'Phóng 25 chuyến Khinh Khí Cầu', kind: 'airships', target: 25, rewardGold: 11000, rewardStarDust: 120, rewardGems: 50, rewardXp: 650 },
  { id: 'campaign_stars_12', category: 'campaign', labelVi: 'Đạt 12 Sao Hành Trình Mây', kind: 'campaign_stars', target: 12, rewardGold: 2200, rewardStarDust: 35, rewardGems: 18, rewardXp: 220 },
  { id: 'campaign_stars_36', category: 'campaign', labelVi: 'Đạt 36 Sao Hành Trình Mây', kind: 'campaign_stars', target: 36, rewardGold: 8000, rewardStarDust: 95, rewardGems: 40, rewardXp: 520 },
  { id: 'campaign_stars_54', category: 'campaign', labelVi: 'Chinh phục 54/54 Sao Vườn Mây', kind: 'campaign_stars', target: 54, rewardGold: 22000, rewardStarDust: 200, rewardGems: 90, rewardXp: 1200 },
  { id: 'neighbors_10', category: 'social', labelVi: 'Giúp đỡ vườn hàng xóm 10 lần', kind: 'neighbors', target: 10, rewardGold: 1500, rewardStarDust: 30, rewardGems: 15, rewardXp: 160 },
];

export const ACHIEVEMENT_BY_ID: Record<string, AchievementSpec> =
  Object.fromEntries(ACHIEVEMENT_CATALOG.map((a) => [a.id, a]));

export const VISITOR_CATALOG: readonly VisitorSpec[] = [
  {
    id: 'visitor_merchant',
    nameVi: 'Thương Nhân Bầu Trời',
    titleVi: 'Đổi Vật Phẩm Giảm Giá',
    greetingVi: 'Chào nhà vườn! Khinh khí cầu vừa cập bến mang theo vật phẩm ưu đãi!',
    sprite: SPECIAL_ICON_SPRITES.icon_visitor_balloon,
    offers: [
      { offerIndex: 0, labelVi: 'Gói 2x Sương Tăng Tốc', costKind: 'gold', costAmount: 120, rewardKind: 'booster', rewardId: 'quick_dew', rewardQty: 2 },
      { offerIndex: 1, labelVi: 'Gói 2x Phân Bón Hoàng Kim', costKind: 'gold', costAmount: 280, rewardKind: 'booster', rewardId: 'golden_fertilizer', rewardQty: 2 },
      { offerIndex: 2, labelVi: 'Ong Máy Thu Hoạch + 5 Bụi Sao', costKind: 'gold', costAmount: 600, rewardKind: 'booster', rewardId: 'auto_harvester_drone', rewardQty: 1, bonusStarDust: 5 },
    ],
  },
  {
    id: 'visitor_collector',
    nameVi: 'Nhà Sưu Tầm Hiếm',
    titleVi: 'Đổi Ngọc & Chậu Hiếm',
    greetingVi: 'Ta đang sưu tầm những bảo vật rực rỡ nhất tầng mây!',
    sprite: SPECIAL_ICON_SPRITES.icon_visitor_balloon,
    offers: [
      { offerIndex: 0, labelVi: 'Đổi 15 Bụi Sao lấy 12 Ngọc Mây', costKind: 'dust', costAmount: 15, rewardKind: 'gems', rewardQty: 12 },
      { offerIndex: 1, labelVi: 'Gói 2x Tinh Chất Đột Biến', costKind: 'gold', costAmount: 450, rewardKind: 'booster', rewardId: 'mutation_serum', rewardQty: 2 },
      { offerIndex: 2, labelVi: 'Chậu Pha Lê Tuyết ưu đãi', costKind: 'gems', costAmount: 12, rewardKind: 'pot', rewardId: 'frost_crystal', rewardQty: 1 },
    ],
  },
  {
    id: 'visitor_sakura_fairy',
    nameVi: 'Tiên Hoa Anh Đào',
    titleVi: 'Quà Tặng Mùa Xuân',
    greetingVi: 'Cánh hoa anh đào mang đến phước lành cho khu vườn trên mây!',
    sprite: SPECIAL_ICON_SPRITES.icon_visitor_balloon,
    offers: [
      { offerIndex: 0, labelVi: 'Gói 2x Cuộn Gọi Mưa', costKind: 'gold', costAmount: 350, rewardKind: 'booster', rewardId: 'rain_caller_scroll', rewardQty: 2 },
      { offerIndex: 1, labelVi: 'Gói 2x Chuông Đuổi Sâu', costKind: 'gold', costAmount: 380, rewardKind: 'booster', rewardId: 'pest_ward_bell', rewardQty: 2 },
      { offerIndex: 2, labelVi: 'Đèn Lồng Anh Đào đặc biệt', costKind: 'gems', costAmount: 15, rewardKind: 'decor', rewardId: 'sakura_lantern', rewardQty: 1 },
    ],
  },
  {
    id: 'visitor_master_chef',
    nameVi: 'Bếp Trưởng Trên Mây',
    titleVi: 'Đặt Hàng Đặc Biệt',
    greetingVi: 'Hoàng cung mở tiệc! Đổi ưu đãi lấy Bùa và kho báu lớn!',
    sprite: SPECIAL_ICON_SPRITES.icon_visitor_balloon,
    offers: [
      { offerIndex: 0, labelVi: 'Bùa Cỏ Bốn Lá + 8 Bụi Sao', costKind: 'gold', costAmount: 300, rewardKind: 'booster', rewardId: 'lucky_clover_talisman', rewardQty: 1, bonusStarDust: 8 },
      { offerIndex: 1, labelVi: 'Bùa Mưa Sao Băng + 10 Bụi Sao', costKind: 'gold', costAmount: 650, rewardKind: 'booster', rewardId: 'meteor_charm', rewardQty: 1, bonusStarDust: 10 },
      { offerIndex: 2, labelVi: 'Kho Báu 1,200 Vàng + 15 Bụi Sao', costKind: 'gems', costAmount: 10, rewardKind: 'gold', rewardQty: 1200, bonusStarDust: 15 },
    ],
  },
];

export const VISITOR_BY_ID: Record<string, VisitorSpec> = Object.fromEntries(
  VISITOR_CATALOG.map((v) => [v.id, v]),
);
