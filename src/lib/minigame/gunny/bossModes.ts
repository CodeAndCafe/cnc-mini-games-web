import type {
  BossId,
  BossSpec,
  GunnyMutatorId,
  GunnyPveMode,
} from '@/lib/minigame/gunny/types';

export interface GunnyPveModeSpec {
  id: GunnyPveMode;
  nameVi: string;
  shortLabel: string;
  descVi: string;
  badgeVi: string;
  scoreMult: number;
  accentColor: string;
}

export interface GunnyMutatorSpec {
  id: GunnyMutatorId;
  nameVi: string;
  shortLabel: string;
  descVi: string;
  accentColor: string;
}

export interface PartyBossScaling {
  squadCount: 1 | 2 | 3 | 4;
  hpMult: number;
  shieldMult: number;
  rageThresholdMult: number;
  delayMult: number;
  minionCap: number;
}

export const GUNNY_PVE_MODES: Record<GunnyPveMode, GunnyPveModeSpec> = {
  campaign: {
    id: 'campaign',
    nameVi: 'Chiến Dịch Tiêu Chuẩn',
    shortLabel: 'Chiến Dịch',
    descVi: 'Chinh phục từng Ải Boss (1 đến 5) với cân bằng động theo đội 1-4 xạ thủ.',
    badgeVi: '1.0x Điểm',
    scoreMult: 1.0,
    accentColor: '#38bdf8',
  },
  boss_rush: {
    id: 'boss_rush',
    nameVi: 'Liên Hoàn Boss (Boss Rush)',
    shortLabel: 'Liên Hoàn',
    descVi:
      'Đấu liên tiếp 3 hoặc 5 Boss trong một trận! Qua ải hồi +40% HP tối đa & +1 đạo cụ chiến thuật.',
    badgeVi: '1.55x-1.85x',
    scoreMult: 1.55,
    accentColor: '#f43f5e',
  },
  nightmare: {
    id: 'nightmare',
    nameVi: 'Ác Mộng Anh Hùng',
    shortLabel: 'Ác Mộng',
    descVi:
      'Boss +45% HP, +25% sát thương, nhanh hơn 15%, chuyển pha sớm (75%/40%) và thêm 1 vùng cảnh báo!',
    badgeVi: '1.65x + ELO',
    scoreMult: 1.65,
    accentColor: '#a855f7',
  },
  timed_raid: {
    id: 'timed_raid',
    nameVi: 'Đua Tốc Độ (20 Lượt)',
    shortLabel: '20 Lượt',
    descVi:
      'Hạ gục Boss trong tối đa 20 lượt của cả đội! Hết lượt Boss sẽ Cuồng Nộ quét sạch bản đồ.',
    badgeVi: '1.45x + Tốc Độ',
    scoreMult: 1.45,
    accentColor: '#10b981',
  },
  chaos_mutator: {
    id: 'chaos_mutator',
    nameVi: 'Hỗn Loạn Biến Số',
    shortLabel: 'Biến Số',
    descVi:
      'Mỗi 3 vòng kích hoạt ngẫu nhiên 2 Biến Số: Bão Gió, Đất Mỏng, Sát Thương Kép, Nộ Siêu Tốc hoặc Mưa Thiên Thạch!',
    badgeVi: '1.50x Điểm',
    scoreMult: 1.5,
    accentColor: '#f97316',
  },
};

export const GUNNY_PVE_MODE_LIST: GunnyPveModeSpec[] = [
  GUNNY_PVE_MODES.campaign,
  GUNNY_PVE_MODES.boss_rush,
  GUNNY_PVE_MODES.nightmare,
  GUNNY_PVE_MODES.timed_raid,
  GUNNY_PVE_MODES.chaos_mutator,
];

export const GUNNY_MUTATORS: Record<GunnyMutatorId, GunnyMutatorSpec> = {
  gale_force: {
    id: 'gale_force',
    nameVi: 'Bão Gió Cực Mạnh',
    shortLabel: 'Bão Gió',
    descVi: 'Gió giật mạnh liên tục biên độ lớn sau mỗi lượt bắn.',
    accentColor: '#38bdf8',
  },
  fragile_earth: {
    id: 'fragile_earth',
    nameVi: 'Địa Hình Giòn Vỡ',
    shortLabel: 'Đất Mỏng',
    descVi: 'Mọi vụ nổ tăng +35% bán kính đào hố trên địa hình.',
    accentColor: '#d97706',
  },
  glass_cannon: {
    id: 'glass_cannon',
    nameVi: 'Pháo Thủy Tinh',
    shortLabel: 'Sát Thương +35%',
    descVi: 'Cả xạ thủ và Boss đều tăng +35% sát thương gây ra!',
    accentColor: '#f43f5e',
  },
  overcharge_dander: {
    id: 'overcharge_dander',
    nameVi: 'Siêu Nạp Nộ POW',
    shortLabel: 'Nộ x2',
    descVi: 'Tốc độ tích Nộ khí của xạ thủ tăng gấp đôi!',
    accentColor: '#a855f7',
  },
  meteor_shower: {
    id: 'meteor_shower',
    nameVi: 'Mưa Thiên Thạch',
    shortLabel: 'Thiên Thạch',
    descVi: 'Mỗi chu kỳ giáng thêm vùng cảnh báo thiên thạch từ bầu trời.',
    accentColor: '#ef4444',
  },
};

export const GUNNY_MUTATOR_POOL: readonly GunnyMutatorId[] = [
  'gale_force',
  'fragile_earth',
  'glass_cannon',
  'overcharge_dander',
  'meteor_shower',
];

export const BOSS_RUSH_ORDER_3: readonly BossId[] = [
  'ant_queen',
  'gulu_king',
  'mathias',
];

export const BOSS_RUSH_ORDER_5: readonly BossId[] = [
  'ant_queen',
  'gulu_king',
  'mathias',
  'frost_empress',
  'sky_dragon',
];

export const TIMED_RAID_TURN_LIMIT = 20;

const HP_SCALING = [1.0, 1.45, 1.9, 2.35] as const;
const SHIELD_SCALING = [1.0, 1.4, 1.8, 2.2] as const;
const RAGE_SCALING = [1.0, 1.45, 1.85, 2.25] as const;
const DELAY_SCALING = [1.0, 0.94, 0.88, 0.82] as const;
const MINION_CAP_SCALING = [4, 4, 5, 6] as const;

export function getPartyBossScaling(rawSquadCount: number): PartyBossScaling {
  const clamped = Math.max(1, Math.min(4, Math.floor(rawSquadCount || 1))) as
    | 1
    | 2
    | 3
    | 4;
  const idx = clamped - 1;
  return {
    squadCount: clamped,
    hpMult: HP_SCALING[idx],
    shieldMult: SHIELD_SCALING[idx],
    rageThresholdMult: RAGE_SCALING[idx],
    delayMult: DELAY_SCALING[idx],
    minionCap: MINION_CAP_SCALING[idx],
  };
}

export function resolveBossPhaseThresholds(
  spec: BossSpec,
  pveMode: GunnyPveMode = 'campaign',
): number[] {
  if (pveMode === 'nightmare') {
    return spec.phaseThresholds.length >= 2 ? [75, 40] : [60];
  }
  return [...spec.phaseThresholds];
}

export function getBossRushRoster(count?: 3 | 5): readonly BossId[] {
  return count === 5 ? BOSS_RUSH_ORDER_5 : BOSS_RUSH_ORDER_3;
}

export function computePveScoreMultiplier(
  pveMode?: GunnyPveMode,
  bossRushCount?: 3 | 5,
): number {
  if (!pveMode || pveMode === 'campaign') return 1.0;
  if (pveMode === 'boss_rush') {
    return bossRushCount === 5 ? 1.85 : 1.55;
  }
  return GUNNY_PVE_MODES[pveMode]?.scoreMult ?? 1.0;
}

export function pickDeterministicMutators(
  seed: number,
  cycleBlock: number,
): GunnyMutatorId[] {
  let h = (seed ^ Math.imul(cycleBlock + 1, 0x9e3779b1)) >>> 0;
  const nextIdx = (mod: number): number => {
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    return h % mod;
  };
  const first = nextIdx(GUNNY_MUTATOR_POOL.length);
  let second = nextIdx(GUNNY_MUTATOR_POOL.length - 1);
  if (second >= first) second += 1;
  return [GUNNY_MUTATOR_POOL[first], GUNNY_MUTATOR_POOL[second]];
}
