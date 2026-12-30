import {
  type MiniGameSlug,
  isValidMiniGameSlug,
  MINIGAME_CATALOG,
} from '@/lib/minigame/registry';
import {
  type RankTierInfo,
  computeRankTier,
  computeWinRate,
  normalizeRankNumber,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';
import {
  type ArcadeApiCallOptions,
  arcadeFetch,
} from '@/lib/minigame/shared/transport';

export type ArcadeLeaderboardFilter = 'all' | 'member' | 'guest';

export type ArcadeLeaderboardSort =
  | 'arcade_power'
  | 'avg_elo'
  | 'total_wins'
  | 'total_matches'
  | 'games_played';

export type ArcadeLeaderboardGameFilter = 'all' | MiniGameSlug;

export interface ArcadeGameRankBreakdown {
  game: MiniGameSlug;
  elo: number;
  peakElo: number;
  matches: number;
  wins: number;
  winRate: number;
  rankTier: RankTierInfo;
}

export interface ArcadeLeaderboardEntry {
  rank: number;
  playerType: 'user' | 'guest';
  playerId: string;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  arcadePower: number;
  avgElo: number;
  bestElo: number;
  peakElo: number;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  winRate: number;
  gamesPlayedCount: number;
  bestGame: MiniGameSlug | null;
  rankTier: RankTierInfo;
  games: Partial<Record<MiniGameSlug, ArcadeGameRankBreakdown>>;
  lastPlayedAt: string | null;
}

export interface ArcadeLeaderboardResponse {
  entries: ArcadeLeaderboardEntry[];
  myEntry: ArcadeLeaderboardEntry | null;
  total: number;
  filter: ArcadeLeaderboardFilter;
  sort: ArcadeLeaderboardSort;
  game: ArcadeLeaderboardGameFilter;
  search: string;
  limit: number;
  offset: number;
}

export interface ArcadeProfileGameRank {
  game: MiniGameSlug;
  ranked: boolean;
  rank: number;
  totalPlayers: number;
  elo: number;
  peakElo: number;
  matches: number;
  wins: number;
  losses: number;
  winRate: number;
  bestStreak: number;
  rankTier: RankTierInfo;
}

export interface ArcadeProfileRanksResponse {
  overall: ArcadeLeaderboardEntry | null;
  totalArcadePlayers: number;
  games: Record<MiniGameSlug, ArcadeProfileGameRank>;
}

const ALL_GAME_SLUGS: readonly MiniGameSlug[] = MINIGAME_CATALOG.map(
  (g) => g.slug,
);

type AnyRec = Record<string, unknown>;

function asRec(val: unknown): AnyRec | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as AnyRec)
    : null;
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeGameBreakdown(
  slug: MiniGameSlug,
  raw: unknown,
): ArcadeGameRankBreakdown | null {
  const r = asRec(raw);
  if (!r) return null;
  const elo = asNum(r.elo ?? r.eloRating, 1200);
  const peakElo = Math.max(elo, asNum(r.peakElo, elo));
  const matches = Math.max(0, Math.floor(asNum(r.matches ?? r.gamesPlayed, 0)));
  const wins = Math.max(0, Math.floor(asNum(r.wins, 0)));
  const winRate =
    typeof r.winRate === 'number' && Number.isFinite(r.winRate)
      ? r.winRate
      : computeWinRate(wins, matches);
  return {
    game: slug,
    elo,
    peakElo,
    matches,
    wins,
    winRate,
    rankTier: normalizeRankTier(r.rankTier, elo),
  };
}

function normalizeArcadeEntry(
  raw: unknown,
  fallbackRank: number,
): ArcadeLeaderboardEntry | null {
  const r = asRec(raw);
  if (!r) return null;
  const playerId = asStr(r.playerId ?? r.id).trim();
  if (!playerId) return null;
  const arcadePower = asNum(r.arcadePower, 1200);
  const avgElo = asNum(r.avgElo, 1200);
  const bestElo = asNum(r.bestElo, avgElo);
  const peakElo = Math.max(bestElo, asNum(r.peakElo, bestElo));
  const totalMatches = Math.max(0, Math.floor(asNum(r.totalMatches, 0)));
  const totalWins = Math.max(0, Math.floor(asNum(r.totalWins, 0)));
  const totalLosses = Math.max(
    0,
    Math.floor(asNum(r.totalLosses, Math.max(0, totalMatches - totalWins))),
  );
  const winRate =
    typeof r.winRate === 'number' && Number.isFinite(r.winRate)
      ? r.winRate
      : computeWinRate(totalWins, totalMatches);

  const gamesMap: Partial<Record<MiniGameSlug, ArcadeGameRankBreakdown>> = {};
  const rawGames = asRec(r.games);
  if (rawGames) {
    for (const slug of ALL_GAME_SLUGS) {
      const parsed = normalizeGameBreakdown(slug, rawGames[slug]);
      if (parsed) gamesMap[slug] = parsed;
    }
  }

  const bestGameRaw = asStr(r.bestGame);
  const bestGame: MiniGameSlug | null = isValidMiniGameSlug(bestGameRaw)
    ? bestGameRaw
    : null;

  return {
    rank: normalizeRankNumber(r.rank, fallbackRank),
    playerType: asStr(r.playerType) === 'user' ? 'user' : 'guest',
    playerId,
    displayName: asStr(r.displayName, 'Game Thủ'),
    username: typeof r.username === 'string' ? r.username : null,
    avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : null,
    arcadePower,
    avgElo,
    bestElo,
    peakElo,
    totalMatches,
    totalWins,
    totalLosses,
    winRate,
    gamesPlayedCount: Math.max(
      Object.keys(gamesMap).length,
      Math.floor(asNum(r.gamesPlayedCount, 0)),
    ),
    bestGame,
    rankTier: normalizeRankTier(r.rankTier, arcadePower),
    games: gamesMap,
    lastPlayedAt: typeof r.lastPlayedAt === 'string' ? r.lastPlayedAt : null,
  };
}

export function normalizeArcadeLeaderboardPayload(
  raw: unknown,
  fallback: {
    filter: ArcadeLeaderboardFilter;
    sort: ArcadeLeaderboardSort;
    game: ArcadeLeaderboardGameFilter;
    search: string;
    limit: number;
    offset: number;
  },
): ArcadeLeaderboardResponse {
  const outer = asRec(raw) ?? {};
  const body = asRec(outer.data) ?? outer;
  const list = Array.isArray(body.entries) ? body.entries : [];
  const offset = Math.max(0, Math.floor(asNum(body.offset, fallback.offset)));

  const entries = list
    .map((item, idx) => normalizeArcadeEntry(item, offset + idx + 1))
    .filter((e): e is ArcadeLeaderboardEntry => e !== null);
  const myEntry = normalizeArcadeEntry(body.myEntry, 0);

  return {
    entries,
    myEntry,
    total: Math.max(entries.length, Math.floor(asNum(body.total, 0))),
    filter: fallback.filter,
    sort: fallback.sort,
    game: fallback.game,
    search: asStr(body.search, fallback.search),
    limit: Math.max(1, Math.floor(asNum(body.limit, fallback.limit))),
    offset,
  };
}

export function buildEmptyProfileRanks(): ArcadeProfileRanksResponse {
  const games = {} as Record<MiniGameSlug, ArcadeProfileGameRank>;
  for (const slug of ALL_GAME_SLUGS) {
    games[slug] = {
      game: slug,
      ranked: false,
      rank: 0,
      totalPlayers: 0,
      elo: 1200,
      peakElo: 1200,
      matches: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      bestStreak: 0,
      rankTier: computeRankTier(1200),
    };
  }
  return { overall: null, totalArcadePlayers: 0, games };
}

export function normalizeArcadeProfileRanksPayload(
  raw: unknown,
): ArcadeProfileRanksResponse {
  const empty = buildEmptyProfileRanks();
  const outer = asRec(raw);
  if (!outer) return empty;
  const body = asRec(outer.data) ?? outer;

  const overall = normalizeArcadeEntry(body.overall, 0);
  const totalArcadePlayers = Math.max(
    0,
    Math.floor(asNum(body.totalArcadePlayers, 0)),
  );
  const rawGames = asRec(body.games);
  if (rawGames) {
    for (const slug of ALL_GAME_SLUGS) {
      const g = asRec(rawGames[slug]);
      if (!g) continue;
      const elo = asNum(g.elo ?? g.eloRating, 1200);
      const matches = Math.max(0, Math.floor(asNum(g.matches, 0)));
      const wins = Math.max(0, Math.floor(asNum(g.wins, 0)));
      const rank = normalizeRankNumber(g.rank, 0);
      empty.games[slug] = {
        game: slug,
        ranked: Boolean(g.ranked) || rank > 0,
        rank,
        totalPlayers: Math.max(0, Math.floor(asNum(g.totalPlayers, 0))),
        elo,
        peakElo: Math.max(elo, asNum(g.peakElo, elo)),
        matches,
        wins,
        losses: Math.max(
          0,
          Math.floor(asNum(g.losses, Math.max(0, matches - wins))),
        ),
        winRate:
          typeof g.winRate === 'number' && Number.isFinite(g.winRate)
            ? g.winRate
            : computeWinRate(wins, matches),
        bestStreak: Math.max(0, Math.floor(asNum(g.bestStreak, 0))),
        rankTier: normalizeRankTier(g.rankTier, elo),
      };
    }
  }

  return { overall, totalArcadePlayers, games: empty.games };
}

export async function fetchArcadeGlobalLeaderboard(
  params?: {
    filter?: ArcadeLeaderboardFilter;
    sort?: ArcadeLeaderboardSort;
    game?: ArcadeLeaderboardGameFilter;
    search?: string;
    limit?: number;
    offset?: number;
  } & ArcadeApiCallOptions,
): Promise<{ data: ArcadeLeaderboardResponse; offline: boolean }> {
  const filter: ArcadeLeaderboardFilter = params?.filter ?? 'all';
  const sort: ArcadeLeaderboardSort = params?.sort ?? 'arcade_power';
  const game: ArcadeLeaderboardGameFilter = params?.game ?? 'all';
  const search = params?.search?.trim() ?? '';
  const limit = params?.limit ?? 25;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    filter,
    sort,
    game,
    limit: String(limit),
    offset: String(offset),
  });
  if (search) qs.set('search', search);

  const res = await arcadeFetch(`/api/minigames/leaderboard?${qs.toString()}`, {
    method: 'GET',
    options: params,
  });
  if (!res.ok) {
    return {
      data: {
        entries: [],
        myEntry: null,
        total: 0,
        filter,
        sort,
        game,
        search,
        limit,
        offset,
      },
      offline: res.offline,
    };
  }
  return {
    data: normalizeArcadeLeaderboardPayload(res.data, {
      filter,
      sort,
      game,
      search,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function fetchArcadeProfileRanks(
  options?: ArcadeApiCallOptions,
): Promise<{ data: ArcadeProfileRanksResponse; offline: boolean }> {
  const res = await arcadeFetch('/api/minigames/profile/ranks', {
    method: 'GET',
    options,
  });
  if (!res.ok) {
    return { data: buildEmptyProfileRanks(), offline: res.offline };
  }
  return {
    data: normalizeArcadeProfileRanksPayload(res.data),
    offline: false,
  };
}
