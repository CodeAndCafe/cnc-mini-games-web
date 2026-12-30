'use client';

import { ArrowUpRight, Gamepad2, Sparkles, Trophy } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameSlug,
  MINIGAME_BY_SLUG,
  MINIGAME_CATALOG,
} from '@/lib/minigame/registry';
import {
  type ArcadeLeaderboardFilter,
  type ArcadeLeaderboardGameFilter,
  type ArcadeLeaderboardResponse,
  type ArcadeLeaderboardSort,
  type ArcadeProfileRanksResponse,
  buildEmptyProfileRanks,
  fetchArcadeGlobalLeaderboard,
  fetchArcadeProfileRanks,
} from '@/lib/minigame/shared/arcadeLeaderboardApi';
import {
  computeRankTier,
  formatRankDisplay,
} from '@/lib/minigame/shared/rankTier';
import { cn } from '@/lib/utils';

import {
  type PodiumItem,
  LeaderboardAvatar,
  LeaderboardEmptyOrSkeleton,
  LeaderboardMyRankCard,
  LeaderboardPagination,
  LeaderboardPodium,
  LeaderboardToolbar,
  LeaderboardTypePill,
  RankNumberBadge,
  RankTierBadge,
} from '@/components/minigame/shared/LeaderboardPrimitives';

export interface ArcadeGlobalLeaderboardProps {
  authToken?: string;
  isAuthenticated?: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onOpenGameLeaderboard?: (slug: MiniGameSlug) => void;
  onBackToGames?: () => void;
}

const PAGE_LIMIT = 25;

const GAME_OPTIONS: ReadonlyArray<{
  id: ArcadeLeaderboardGameFilter;
  label: string;
}> = [
  { id: 'all', label: `Tất cả ${MINIGAME_CATALOG.length} Game` },
  ...MINIGAME_CATALOG.map((g) => ({ id: g.slug, label: g.titleVi })),
];

const FILTER_OPTIONS: ReadonlyArray<{
  id: ArcadeLeaderboardFilter;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'member', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{
  id: ArcadeLeaderboardSort;
  label: string;
}> = [
  { id: 'arcade_power', label: 'Sức Mạnh Arcade' },
  { id: 'avg_elo', label: 'ELO Trung Bình' },
  { id: 'total_wins', label: 'Tổng Trận Thắng' },
  { id: 'total_matches', label: 'Tổng Số Trận' },
  { id: 'games_played', label: 'Đa Tựa Game' },
];

const EMPTY_BOARD: ArcadeLeaderboardResponse = {
  entries: [],
  myEntry: null,
  total: 0,
  filter: 'all',
  sort: 'arcade_power',
  game: 'all',
  search: '',
  limit: PAGE_LIMIT,
  offset: 0,
};

export function ArcadeGlobalLeaderboard({
  authToken,
  isAuthenticated = false,
  username,
  guestProfile = null,
  refreshTrigger = 0,
  onOpenGameLeaderboard,
  onBackToGames,
}: ArcadeGlobalLeaderboardProps) {
  const [gameFilter, setGameFilter] =
    useState<ArcadeLeaderboardGameFilter>('all');
  const [filter, setFilter] = useState<ArcadeLeaderboardFilter>('all');
  const [sort, setSort] = useState<ArcadeLeaderboardSort>('arcade_power');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [board, setBoard] = useState<ArcadeLeaderboardResponse>(EMPTY_BOARD);
  const [profileRanks, setProfileRanks] = useState<ArcadeProfileRanksResponse>(
    buildEmptyProfileRanks,
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, rankRes] = await Promise.all([
      fetchArcadeGlobalLeaderboard({
        filter,
        sort,
        game: gameFilter,
        search: searchQuery || undefined,
        limit: PAGE_LIMIT,
        offset,
        authToken,
      }),
      fetchArcadeProfileRanks({ authToken }),
    ]);
    setBoard(lbRes.data);
    setOffline(lbRes.offline);
    setProfileRanks(rankRes.data);
    setLoading(false);
  }, [authToken, filter, gameFilter, offset, searchQuery, sort]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setSearchQuery(searchInput.trim());
  };

  const myDisplayName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Game Thủ Khách';

  const myOverall = board.myEntry ?? profileRanks.overall;
  const myArcadePower = myOverall?.arcadePower ?? 1200;
  const myTier = myOverall?.rankTier ?? computeRankTier(myArcadePower);

  const podiumItems: PodiumItem[] =
    offset === 0
      ? board.entries.slice(0, 3).map((entry) => ({
          key: `${entry.playerType}-${entry.playerId}`,
          rank: entry.rank,
          displayName: entry.displayName,
          playerType: entry.playerType,
          avatarUrl: entry.avatarUrl,
          rankTier: entry.rankTier,
          stats: [
            {
              label: 'Sức Mạnh',
              value: String(entry.arcadePower),
              toneClass: 'text-amber-700 dark:text-amber-300',
            },
            {
              label: 'ELO TB',
              value: String(entry.avgElo),
              toneClass: 'text-emerald-700 dark:text-emerald-300',
            },
            {
              label: 'Game / Thắng',
              value: `${entry.gamesPlayedCount}/${MINIGAME_CATALOG.length} · ${entry.totalWins}W`,
            },
          ],
        }))
      : [];

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Tổng Code & Cafe Arcade"
        subtitle={`Vinh danh cao thủ đa tựa game dựa trên Sức Mạnh Arcade (ELO trung bình + ELO đỉnh + thưởng đa game) trên cả ${MINIGAME_CATALOG.length} Mini-Games`}
        trophyAlt="Bảng Vàng Tổng Code & Cafe"
        accent="amber"
        totalPlayers={board.total || profileRanks.totalArcadePlayers}
        loading={loading}
        onRefresh={() => void loadData()}
        modeOptions={GAME_OPTIONS}
        activeMode={gameFilter}
        onModeChange={(id) => {
          setOffset(0);
          setGameFilter(id as ArcadeLeaderboardGameFilter);
        }}
        filterOptions={FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(id) => {
          setOffset(0);
          setFilter(id as ArcadeLeaderboardFilter);
        }}
        sortOptions={SORT_OPTIONS}
        activeSort={sort}
        onSortChange={(id) => {
          setOffset(0);
          setSort(id as ArcadeLeaderboardSort);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm cao thủ trên toàn Arcade..."
      />

      {/* Viewer Overall Rank Card */}
      <LeaderboardMyRankCard
        heading="Thứ hạng Tổng Arcade của bạn"
        displayName={myOverall?.displayName ?? myDisplayName}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={myOverall?.rank ?? 0}
        totalPlayers={profileRanks.totalArcadePlayers || board.total}
        elo={myArcadePower}
        rankTier={myTier}
        accent="amber"
        metrics={[
          {
            label: 'Sức Mạnh',
            value: String(myArcadePower),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'ELO TB',
            value: String(myOverall?.avgElo ?? 1200),
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${myOverall?.totalWins ?? 0}/${myOverall?.totalMatches ?? 0}`,
          },
          {
            label: 'Đã Chơi',
            value: `${myOverall?.gamesPlayedCount ?? 0}/${MINIGAME_CATALOG.length} game`,
          },
        ]}
      />

      {/* Viewer Personal Breakdown Strip */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
              Hồ Sơ Xếp Hạng {MINIGAME_CATALOG.length} Tựa Game Của Bạn
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
            Bấm vào từng game để xem Bảng Vàng chi tiết
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {MINIGAME_CATALOG.map((entry) => {
            const gRank = profileRanks.games[entry.slug];
            return (
              <button
                key={entry.slug}
                type="button"
                onClick={() => onOpenGameLeaderboard?.(entry.slug)}
                className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-left transition hover:border-amber-500/60 hover:shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={entry.trophyIcon}
                    alt={entry.titleVi}
                    width={40}
                    height={40}
                    className="h-10 w-10 shrink-0 rounded-lg border border-white/15 bg-slate-950 object-contain p-1"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-[var(--ink-primary)]">
                      {entry.titleVi}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        {formatRankDisplay(gRank.rank)}
                      </span>
                      <RankTierBadge tier={gRank.rankTier} size="xs" />
                    </div>
                  </div>
                </div>
                <div className="font-mono shrink-0 text-right">
                  <p className="text-xs font-black text-[var(--ink-primary)]">
                    {gRank.elo} ELO
                  </p>
                  <p className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--ink-muted)] group-hover:text-amber-600 dark:group-hover:text-amber-300">
                    <span>
                      {gRank.wins}/{gRank.matches}W
                    </span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <LeaderboardPodium items={podiumItems} accent="amber" />

      {/* Main Global Table */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {board.entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Chưa kết nối được máy chủ Bảng Vàng Tổng"
            offlineHint={`Bạn vẫn có thể chơi ngoại tuyến với Bot AI ở cả ${MINIGAME_CATALOG.length} tựa game. Thành tích online sẽ tự đồng bộ khi có mạng.`}
            emptyTitle="Chưa có cao thủ nào ghi danh ở bộ lọc này"
            emptyHint="Hoàn thành một trận đấu ở bất kỳ tựa game nào để lên Bảng Vàng Tổng Code & Cafe ngay!"
            accent="amber"
            ctaLabel={
              onBackToGames
                ? `Khám Phá ${MINIGAME_CATALOG.length} Trò Chơi`
                : undefined
            }
            onStartQuickPlay={onBackToGames}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Cao Thủ</th>
                    <th className="px-3 py-3 text-right">Sức Mạnh</th>
                    <th className="px-3 py-3 text-right">ELO TB</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="hidden px-3 py-3 text-right md:table-cell">
                      Số Game
                    </th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">
                      Sở Trường
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {board.entries.map((entry) => {
                    const isMe =
                      board.myEntry &&
                      board.myEntry.playerId === entry.playerId &&
                      board.myEntry.playerType === entry.playerType;
                    const bestSpec = entry.bestGame
                      ? MINIGAME_BY_SLUG[entry.bestGame]
                      : null;

                    return (
                      <tr
                        key={`${entry.playerType}-${entry.playerId}`}
                        className={cn(
                          'hover:bg-[var(--surface-elevated)]/70 transition',
                          isMe && 'bg-amber-500/10',
                        )}
                      >
                        <td className="px-4 py-3">
                          <RankNumberBadge rank={entry.rank} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <LeaderboardAvatar
                              displayName={entry.displayName}
                              playerType={entry.playerType}
                              avatarUrl={entry.avatarUrl}
                              accent="amber"
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                  {entry.displayName}
                                </span>
                                <LeaderboardTypePill
                                  playerType={entry.playerType}
                                  accent="amber"
                                />
                                <RankTierBadge
                                  tier={entry.rankTier}
                                  size="xs"
                                />
                                {isMe ? (
                                  <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                    Bạn
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-black text-amber-700 dark:text-amber-300">
                          {entry.arcadePower}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-emerald-700 dark:text-emerald-300">
                          {entry.avgElo}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {entry.totalWins}/{entry.totalMatches}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          {entry.winRate.toFixed(1)}%
                        </td>
                        <td className="font-mono hidden px-3 py-3 text-right font-bold text-[var(--ink-primary)] md:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Gamepad2
                              className="h-3.5 w-3.5 text-amber-500"
                              aria-hidden="true"
                            />
                            {entry.gamesPlayedCount}/{MINIGAME_CATALOG.length}
                          </span>
                        </td>
                        <td className="hidden px-4 py-3 text-right lg:table-cell">
                          {bestSpec ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenGameLeaderboard?.(bestSpec.slug)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1 text-[11px] font-bold text-[var(--ink-primary)] hover:border-amber-500/60"
                            >
                              <Trophy
                                className="h-3 w-3 text-amber-500"
                                aria-hidden="true"
                              />
                              <span>{bestSpec.liveBadgeVi}</span>
                            </button>
                          ) : (
                            <span className="text-[var(--ink-muted)]">--</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <LeaderboardPagination
              total={board.total}
              limit={board.limit}
              offset={board.offset}
              loading={loading}
              onOffsetChange={setOffset}
            />
          </>
        )}
      </section>
    </div>
  );
}
