import type {
  BotDifficulty,
  GameMode,
  LeaderboardEntry,
  LeaderboardFilter,
  LeaderboardRuleFilter,
  LeaderboardSort,
  MatchHistoryItem,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import {
  computeWinRate,
  normalizeRankNumber,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';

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

function safeGameMode(val: unknown): GameMode {
  const s = asStr(val, 'solo_ai');
  if (s === 'online_pvp' || s === 'online_mixed') return s;
  return 'solo_ai';
}

function safeDifficulty(val: unknown): BotDifficulty {
  const s = asStr(val, 'medium');
  if (s === 'easy' || s === 'hard') return s;
  return 'medium';
}

const VALID_TOKENS = new Set<TokenId>([
  'nonla',
  'xichlo',
  'dragon',
  'coffee',
  'lotus',
  'vespa',
]);

function safeTokenId(val: unknown): TokenId {
  const s = asStr(val, 'nonla') as TokenId;
  return VALID_TOKENS.has(s) ? s : 'nonla';
}

function normalizeMonopolyLeaderboardEntry(
  raw: unknown,
  fallbackRank: number,
): LeaderboardEntry | null {
  const r = asRec(raw);
  if (!r) return null;
  const gamesPlayed = Math.max(0, Math.floor(asNum(r.gamesPlayed, 0)));
  const wins = Math.max(0, Math.floor(asNum(r.wins, 0)));
  const elo = asNum(r.elo, 1200);
  const peakElo = Math.max(elo, asNum(r.peakElo, elo));
  const losses = Math.max(
    0,
    Math.floor(asNum(r.losses, Math.max(0, gamesPlayed - wins))),
  );
  return {
    rank: normalizeRankNumber(r.rank, fallbackRank),
    playerType: asStr(r.playerType) === 'guest' ? 'guest' : 'user',
    playerId: asStr(r.playerId ?? r.id),
    displayName: asStr(r.displayName, 'Tỷ Phú'),
    username: typeof r.username === 'string' ? r.username : null,
    avatarUrl: typeof r.avatarUrl === 'string' ? r.avatarUrl : null,
    avatarSeed: typeof r.avatarSeed === 'string' ? r.avatarSeed : null,
    elo,
    peakElo,
    bestScore: asNum(r.bestScore, 0),
    totalScore: asNum(r.totalScore, 0),
    gamesPlayed,
    officialGamesPlayed: asNum(r.officialGamesPlayed, gamesPlayed),
    wins,
    losses,
    winRate:
      typeof r.winRate === 'number' && Number.isFinite(r.winRate)
        ? r.winRate
        : computeWinRate(wins, gamesPlayed),
    currentStreak: Math.max(0, Math.floor(asNum(r.currentStreak, 0))),
    bestStreak: Math.max(0, Math.floor(asNum(r.bestStreak, 0))),
    peakNetWorth: asNum(r.peakNetWorth, 0),
    bankruptciesInflicted: asNum(r.bankruptciesInflicted, 0),
    bestTurnWin: typeof r.bestTurnWin === 'number' ? r.bestTurnWin : null,
    lastPlayedAt: typeof r.lastPlayedAt === 'string' ? r.lastPlayedAt : null,
    rankTier: normalizeRankTier(r.rankTier, elo),
  };
}

export function normalizeLeaderboardPayload(
  raw: unknown,
  fallbackParams: {
    filter: LeaderboardFilter;
    ruleMode: LeaderboardRuleFilter;
    sort: LeaderboardSort;
    limit: number;
    offset: number;
  },
) {
  const outer = asRec(raw) ?? {};
  const body = asRec(outer.data) ?? outer;
  const rawList = Array.isArray(body.entries)
    ? body.entries
    : Array.isArray(body.items)
      ? body.items
      : Array.isArray(body.leaderboard)
        ? body.leaderboard
        : [];
  const offset = asNum(body.offset, fallbackParams.offset);
  const entries = rawList
    .map((item, idx) =>
      normalizeMonopolyLeaderboardEntry(item, offset + idx + 1),
    )
    .filter((x): x is LeaderboardEntry => Boolean(x));

  const myEntry = normalizeMonopolyLeaderboardEntry(
    body.myEntry ?? body.me ?? body.currentPlayer,
    0,
  );

  return {
    entries,
    total: asNum(body.total, entries.length),
    limit: asNum(body.limit, fallbackParams.limit),
    offset,
    filter: fallbackParams.filter,
    ruleMode: fallbackParams.ruleMode,
    sort: fallbackParams.sort,
    myEntry,
  };
}

export function normalizeMatchHistoryPayload(raw: unknown): MatchHistoryItem[] {
  const outer = asRec(raw) ?? {};
  const body = asRec(outer.data) ?? outer;
  const list = Array.isArray(body.items)
    ? body.items
    : Array.isArray(body.history)
      ? body.history
      : Array.isArray(body.matches)
        ? body.matches
        : Array.isArray(raw)
          ? raw
          : [];

  return list
    .map((item): MatchHistoryItem | null => {
      const r = asRec(item);
      if (!r) return null;
      const wType = asStr(r.winnerPlayerType, 'bot');
      const winnerPlayerType: MatchHistoryItem['winnerPlayerType'] =
        wType === 'user' || wType === 'guest' || wType === 'bot'
          ? wType
          : 'bot';
      const ruleMode: MatchHistoryItem['ruleMode'] =
        asStr(r.ruleMode) === 'house' ? 'house' : 'official';
      return {
        matchId: asStr(r.matchId ?? r.id),
        roomCode: asStr(r.roomCode, 'SOLO'),
        mode: safeGameMode(r.mode),
        ruleMode,
        botDifficulty: r.botDifficulty ? safeDifficulty(r.botDifficulty) : null,
        winnerName: asStr(r.winnerName, ''),
        winnerPlayerType,
        totalTurns: asNum(r.totalTurns, 0),
        durationSeconds: asNum(r.durationSeconds, 0),
        myPlacement: asNum(r.myPlacement ?? r.placement, 1),
        myScore: asNum(r.myScore ?? r.score, 0),
        myNetWorth: asNum(r.myNetWorth ?? r.netWorth, 0),
        myEloDelta: asNum(r.myEloDelta ?? r.eloDelta, 0),
        myTokenId: safeTokenId(r.myTokenId ?? r.tokenId),
        finishedAt: asStr(r.finishedAt ?? r.createdAt, new Date().toISOString()),
      };
    })
    .filter((x): x is MatchHistoryItem => x !== null);
}
