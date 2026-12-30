export type RankTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'challenger';

export interface RankTierInfo {
  id: RankTierId;
  labelVi: string;
  minElo: number;
  nextTierElo: number | null;
  progressPct: number;
}

export interface RankTierVisual {
  badgeClass: string;
  barClass: string;
  dotClass: string;
  shortCode: string;
}

interface TierSpec {
  id: RankTierId;
  labelVi: string;
  minElo: number;
  nextTierElo: number | null;
}

export const RANK_TIER_SPECS: readonly TierSpec[] = [
  { id: 'bronze', labelVi: 'Đồng', minElo: 0, nextTierElo: 1150 },
  { id: 'silver', labelVi: 'Bạc', minElo: 1150, nextTierElo: 1300 },
  { id: 'gold', labelVi: 'Vàng', minElo: 1300, nextTierElo: 1450 },
  { id: 'platinum', labelVi: 'Bạch Kim', minElo: 1450, nextTierElo: 1600 },
  { id: 'diamond', labelVi: 'Kim Cương', minElo: 1600, nextTierElo: 1800 },
  { id: 'master', labelVi: 'Cao Thủ', minElo: 1800, nextTierElo: 2000 },
  { id: 'challenger', labelVi: 'Thách Đấu', minElo: 2000, nextTierElo: null },
] as const;

const VALID_TIER_IDS = new Set<RankTierId>(RANK_TIER_SPECS.map((t) => t.id));

const TIER_VISUALS: Record<RankTierId, RankTierVisual> = {
  bronze: {
    badgeClass:
      'border-orange-700/45 bg-orange-900/15 text-orange-800 dark:border-orange-500/45 dark:bg-orange-500/15 dark:text-orange-300',
    barClass: 'bg-gradient-to-r from-orange-700 to-amber-600',
    dotClass: 'bg-orange-600',
    shortCode: 'ĐỒNG',
  },
  silver: {
    badgeClass:
      'border-slate-400/55 bg-slate-500/15 text-slate-700 dark:border-slate-400/45 dark:bg-slate-400/15 dark:text-slate-200',
    barClass: 'bg-gradient-to-r from-slate-400 to-slate-300',
    dotClass: 'bg-slate-400',
    shortCode: 'BẠC',
  },
  gold: {
    badgeClass:
      'border-amber-500/55 bg-amber-500/15 text-amber-800 dark:border-amber-400/50 dark:bg-amber-400/15 dark:text-amber-300',
    barClass: 'bg-gradient-to-r from-amber-500 to-yellow-400',
    dotClass: 'bg-amber-500',
    shortCode: 'VÀNG',
  },
  platinum: {
    badgeClass:
      'border-teal-500/55 bg-teal-500/15 text-teal-800 dark:border-teal-400/50 dark:bg-teal-400/15 dark:text-teal-200',
    barClass: 'bg-gradient-to-r from-teal-500 to-cyan-400',
    dotClass: 'bg-teal-500',
    shortCode: 'BẠCH KIM',
  },
  diamond: {
    badgeClass:
      'border-sky-500/55 bg-sky-500/15 text-sky-800 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-200',
    barClass: 'bg-gradient-to-r from-sky-500 to-indigo-400',
    dotClass: 'bg-sky-500',
    shortCode: 'KIM CƯƠNG',
  },
  master: {
    badgeClass:
      'border-purple-500/55 bg-purple-500/15 text-purple-800 dark:border-purple-400/50 dark:bg-purple-500/20 dark:text-purple-200',
    barClass: 'bg-gradient-to-r from-purple-500 to-fuchsia-400',
    dotClass: 'bg-purple-500',
    shortCode: 'CAO THỦ',
  },
  challenger: {
    badgeClass:
      'border-rose-500/65 bg-gradient-to-r from-rose-500/20 to-amber-500/20 text-rose-800 dark:border-rose-400/60 dark:text-amber-200',
    barClass: 'bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-300',
    dotClass: 'bg-rose-500',
    shortCode: 'THÁCH ĐẤU',
  },
};

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(val)));
}

/**
 * Canonical 7-tier ELO rank system matching backend and mobile 1:1.
 */
export function computeRankTier(eloInput: number): RankTierInfo {
  const elo = Number.isFinite(eloInput) ? Math.floor(eloInput) : 1200;
  if (elo < 1150) {
    return {
      id: 'bronze',
      labelVi: 'Đồng',
      minElo: 0,
      nextTierElo: 1150,
      progressPct: clampInt((elo * 100) / 1150, 0, 99),
    };
  }
  if (elo < 1300) {
    return {
      id: 'silver',
      labelVi: 'Bạc',
      minElo: 1150,
      nextTierElo: 1300,
      progressPct: clampInt(((elo - 1150) * 100) / 150, 0, 99),
    };
  }
  if (elo < 1450) {
    return {
      id: 'gold',
      labelVi: 'Vàng',
      minElo: 1300,
      nextTierElo: 1450,
      progressPct: clampInt(((elo - 1300) * 100) / 150, 0, 99),
    };
  }
  if (elo < 1600) {
    return {
      id: 'platinum',
      labelVi: 'Bạch Kim',
      minElo: 1450,
      nextTierElo: 1600,
      progressPct: clampInt(((elo - 1450) * 100) / 150, 0, 99),
    };
  }
  if (elo < 1800) {
    return {
      id: 'diamond',
      labelVi: 'Kim Cương',
      minElo: 1600,
      nextTierElo: 1800,
      progressPct: clampInt(((elo - 1600) * 100) / 200, 0, 99),
    };
  }
  if (elo < 2000) {
    return {
      id: 'master',
      labelVi: 'Cao Thủ',
      minElo: 1800,
      nextTierElo: 2000,
      progressPct: clampInt(((elo - 1800) * 100) / 200, 0, 99),
    };
  }
  return {
    id: 'challenger',
    labelVi: 'Thách Đấu',
    minElo: 2000,
    nextTierElo: null,
    progressPct: 100,
  };
}

export function normalizeRankTier(
  raw: unknown,
  fallbackElo: number,
): RankTierInfo {
  const computed = computeRankTier(fallbackElo);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return computed;
  }
  const r = raw as Record<string, unknown>;
  const idRaw = typeof r.id === 'string' ? (r.id as RankTierId) : null;
  if (!idRaw || !VALID_TIER_IDS.has(idRaw)) {
    return computed;
  }
  const spec = RANK_TIER_SPECS.find((s) => s.id === idRaw);
  const minElo =
    typeof r.minElo === 'number' && Number.isFinite(r.minElo)
      ? Math.floor(r.minElo)
      : (spec?.minElo ?? computed.minElo);
  const nextTierElo =
    r.nextTierElo === null
      ? null
      : typeof r.nextTierElo === 'number' && Number.isFinite(r.nextTierElo)
        ? Math.floor(r.nextTierElo)
        : (spec?.nextTierElo ?? computed.nextTierElo);
  const progressPct =
    typeof r.progressPct === 'number' && Number.isFinite(r.progressPct)
      ? clampInt(r.progressPct, 0, 100)
      : computed.progressPct;

  return {
    id: idRaw,
    labelVi:
      typeof r.labelVi === 'string' && r.labelVi.trim()
        ? r.labelVi.trim()
        : (spec?.labelVi ?? computed.labelVi),
    minElo,
    nextTierElo,
    progressPct,
  };
}

export function getRankTierVisual(id: RankTierId): RankTierVisual {
  return TIER_VISUALS[id] ?? TIER_VISUALS.silver;
}

export function computeWinRate(wins: number, matches: number): number {
  if (!Number.isFinite(matches) || matches <= 0) return 0;
  const safeWins = Math.max(0, Math.min(matches, wins));
  return Math.round((safeWins / matches) * 1000) / 10;
}

export function formatRankDisplay(rank: number): string {
  if (!Number.isFinite(rank) || rank <= 0) return 'Chưa xếp hạng';
  return `#${Math.floor(rank)}`;
}

export function normalizeRankNumber(raw: unknown, fallback = 0): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

/**
 * Deterministic cross-game Arcade Power formula matching PostgreSQL and Go 1:1.
 */
export function computeArcadePower(
  gameElos: readonly number[],
  totalWins: number,
): { avgElo: number; bestElo: number; arcadePower: number } {
  const validElos = gameElos.filter((e) => Number.isFinite(e) && e > 0);
  const k = validElos.length;
  if (k === 0) {
    return { avgElo: 1200, bestElo: 1200, arcadePower: 1200 };
  }
  const sum = validElos.reduce((acc, v) => acc + v, 0);
  const avgElo = Math.round(sum / k);
  const bestElo = Math.max(...validElos);
  const safeWins = Math.max(0, Math.floor(totalWins));
  const arcadePower =
    Math.round(avgElo * 0.65 + bestElo * 0.35) +
    (k - 1) * 45 +
    Math.min(150, safeWins * 2);
  return { avgElo, bestElo, arcadePower };
}
