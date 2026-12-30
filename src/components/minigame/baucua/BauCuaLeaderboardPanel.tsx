'use client';

import { Coins, Flame, Sparkles, Trophy } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  type BauCuaLeaderboardSort,
  fetchBauCuaHistory,
  fetchBauCuaLeaderboard,
} from '@/lib/minigame/baucua/api';
import {
  BAU_CUA_ASSETS,
  BAU_CUA_MODE_CONFIGS,
} from '@/lib/minigame/baucua/rules';
import type {
  BauCuaLeaderboardEntry,
  BauCuaMatchHistoryItem,
  BauCuaMode,
} from '@/lib/minigame/baucua/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  computeRankTier,
  computeWinRate,
} from '@/lib/minigame/shared/rankTier';
import { cn } from '@/lib/utils';

import {
  type HistoryRowDisplay,
  type PodiumItem,
  LeaderboardAvatar,
  LeaderboardEmptyOrSkeleton,
  LeaderboardHistorySection,
  LeaderboardMyRankCard,
  LeaderboardPagination,
  LeaderboardPodium,
  LeaderboardToolbar,
  LeaderboardTypePill,
  RankNumberBadge,
  RankTierBadge,
} from '@/components/minigame/shared/LeaderboardPrimitives';

export interface BauCuaLeaderboardPanelProps {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  refreshKey?: number;
  onStartQuickPlay?: () => void;
}

type BauCuaModeFilter = 'all' | BauCuaMode;

const PAGE_LIMIT = 25;

const MODE_OPTIONS: ReadonlyArray<{ id: BauCuaModeFilter; label: string }> = [
  { id: 'all', label: 'Mọi chế độ' },
  { id: 'classic_tet', label: 'Tết Truyền Thống' },
  { id: 'festival_chaos', label: 'Lễ Hội Nổ Hũ' },
  { id: 'dealer_duel', label: 'Làm Cái Tranh Tài' },
];

const FILTER_OPTIONS: ReadonlyArray<{
  id: 'all' | 'registered' | 'guest';
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'registered', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{
  id: BauCuaLeaderboardSort;
  label: string;
}> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Trận thắng' },
  { id: 'best_coins', label: 'Xu đỉnh' },
  { id: 'total_profit', label: 'Tổng lãi' },
  { id: 'triple_hits', label: 'Tam Bảo' },
  { id: 'jackpots_won', label: 'Nổ Hũ' },
  { id: 'best_streak', label: 'Chuỗi thắng' },
];

export function BauCuaLeaderboardPanel({
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  refreshKey = 0,
  onStartQuickPlay,
}: BauCuaLeaderboardPanelProps) {
  const [mode, setMode] = useState<BauCuaModeFilter>('all');
  const [filter, setFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sort, setSort] = useState<BauCuaLeaderboardSort>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [entries, setEntries] = useState<BauCuaLeaderboardEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [myEntry, setMyEntry] = useState<BauCuaLeaderboardEntry | null>(null);
  const [history, setHistory] = useState<BauCuaMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchBauCuaLeaderboard(
        {
          filter,
          mode,
          sort,
          search: searchQuery || undefined,
          limit: PAGE_LIMIT,
          offset,
        },
        { authToken },
      ),
      fetchBauCuaHistory({ authToken }),
    ]);
    setEntries(lbRes.entries);
    setTotal(lbRes.total);
    setMyEntry(lbRes.myEntry);
    setOffline(lbRes.offline);
    setHistory(histRes.items.slice(0, 8));
    setLoading(false);
  }, [authToken, filter, mode, offset, searchQuery, sort]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setSearchQuery(searchInput.trim());
  };

  const viewerLabel = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Khách Xuân Bầu Cua';
  const myElo = myEntry?.eloRating ?? 1200;
  const myTier = myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    myEntry?.winRate ??
    computeWinRate(myEntry?.wins ?? 0, myEntry?.gamesPlayed ?? 0);
  const trophyUrl = BAU_CUA_ASSETS.jackpotPouch;

  const podiumItems: PodiumItem[] =
    offset === 0
      ? entries.slice(0, 3).map((row) => ({
          key: `${row.playerType}-${row.playerId}`,
          rank: row.rank,
          displayName: row.displayName,
          playerType: row.playerType,
          rankTier: row.rankTier ?? computeRankTier(row.eloRating),
          stats: [
            {
              label: 'ELO',
              value: String(row.eloRating),
              toneClass: 'text-rose-700 dark:text-rose-300',
            },
            {
              label: 'Xu Đỉnh',
              value: row.bestCoins.toLocaleString('vi-VN'),
              toneClass: 'text-amber-700 dark:text-amber-300',
            },
            {
              label: 'Tam Bảo / Hũ',
              value: `${row.tripleHits} / ${row.jackpotsWon}`,
              toneClass: 'text-emerald-700 dark:text-emerald-300',
            },
          ],
        }))
      : [];

  const historyItems: HistoryRowDisplay[] = history.map((item) => ({
    id: item.id,
    badgeText: `#${item.placement}`,
    badgePositive: item.placement === 1,
    title: BAU_CUA_MODE_CONFIGS[item.mode].nameVi,
    detail: `${item.finalCoins.toLocaleString('vi-VN')} Xu · Lãi ${
      item.netProfit >= 0 ? '+' : ''
    }${item.netProfit.toLocaleString('vi-VN')} · ${item.tripleHits} Tam Bảo`,
    eloDelta: item.eloDelta,
  }));

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Đại Gia Bầu Cua 3D"
        subtitle="Vinh danh cao thủ ELO, Xu đỉnh, tổng lãi ròng, số lần nổ Tam Bảo & Nổ Hũ Lì Xì"
        trophyUrl={trophyUrl}
        trophyAlt="Hũ Lộc Bầu Cua 3D"
        accent="rose"
        totalPlayers={total}
        loading={loading}
        onRefresh={() => void loadData()}
        modeOptions={MODE_OPTIONS}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as BauCuaModeFilter);
        }}
        filterOptions={FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(id) => {
          setOffset(0);
          setFilter(id as 'all' | 'registered' | 'guest');
        }}
        sortOptions={SORT_OPTIONS}
        activeSort={sort}
        onSortChange={(id) => {
          setOffset(0);
          setSort(id as BauCuaLeaderboardSort);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm tên đại gia Bầu Cua..."
      />

      <LeaderboardMyRankCard
        heading="Thứ hạng Bầu Cua 3D của bạn"
        displayName={myEntry?.displayName ?? viewerLabel}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={myEntry?.rank ?? 0}
        totalPlayers={total}
        elo={myElo}
        rankTier={myTier}
        accent="rose"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${myEntry?.wins ?? 0}/${myEntry?.gamesPlayed ?? 0} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Xu Đỉnh',
            value: (myEntry?.bestCoins ?? 0).toLocaleString('vi-VN'),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'Tam Bảo / Nổ Hũ',
            value: `${myEntry?.tripleHits ?? 0} / ${myEntry?.jackpotsWon ?? 0}`,
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="rose"
        trophyUrl={trophyUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Chưa kết nối được máy chủ Bảng Xếp Hạng Bầu Cua 3D"
            offlineHint="Bạn vẫn có thể lắc bát ngoại tuyến với Bot AI ở cả 3 chế độ Tết Truyền Thống, Lễ Hội Nổ Hũ và Làm Cái."
            emptyTitle="Chưa có đại gia nào ghi danh ở bộ lọc này"
            emptyHint="Hoàn thành một trận Bầu Cua 3D để ghi danh lên Bảng Vàng ELO ngay!"
            accent="rose"
            trophyUrl={trophyUrl}
            ctaLabel={onStartQuickPlay ? 'Về Sảnh Bầu Cua 3D' : undefined}
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Đại Gia</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Xu Đỉnh</th>
                    <th className="px-3 py-3 text-right">Tam Bảo</th>
                    <th className="px-3 py-3 text-right">Nổ Hũ</th>
                    <th className="hidden px-4 py-3 text-right md:table-cell">
                      Chuỗi Đỉnh
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {entries.map((row) => {
                    const isMe =
                      myEntry &&
                      myEntry.playerId === row.playerId &&
                      myEntry.playerType === row.playerType;
                    const tier =
                      row.rankTier ?? computeRankTier(row.eloRating);
                    return (
                      <tr
                        key={`${row.playerType}-${row.playerId}`}
                        className={cn(
                          'hover:bg-[var(--surface-elevated)]/70 transition',
                          isMe && 'bg-rose-500/10',
                        )}
                      >
                        <td className="px-4 py-3">
                          <RankNumberBadge rank={row.rank} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <LeaderboardAvatar
                              displayName={row.displayName}
                              playerType={row.playerType}
                              accent="rose"
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {row.displayName}
                              </span>
                              <LeaderboardTypePill
                                playerType={row.playerType}
                                accent="rose"
                              />
                              <RankTierBadge tier={tier} size="xs" />
                              {isMe ? (
                                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Bạn
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-rose-700 dark:text-rose-300">
                          {row.eloRating}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {row.wins}/{row.gamesPlayed}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                          <span className="inline-flex items-center gap-1">
                            <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                            {row.bestCoins.toLocaleString('vi-VN')}
                          </span>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300">
                          <span className="inline-flex items-center gap-1">
                            <Sparkles
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {row.tripleHits}
                          </span>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="inline-flex items-center gap-1">
                            <Trophy
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {row.jackpotsWon}
                          </span>
                        </td>
                        <td className="font-mono hidden px-4 py-3 text-right font-bold text-amber-700 dark:text-amber-300 md:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                            {row.bestStreak}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <LeaderboardPagination
              total={total}
              limit={PAGE_LIMIT}
              offset={offset}
              loading={loading}
              onOffsetChange={setOffset}
            />
          </>
        )}
      </section>

      <LeaderboardHistorySection
        title="Lịch Sử Trận Đấu Gần Đây"
        emptyText="Chưa có lịch sử trận Bầu Cua 3D nào."
        accent="rose"
        items={historyItems}
      />
    </div>
  );
}
