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

import {
  type HistoryRowDisplay,
  type LeaderboardRankedRowItem,
  type LeaderboardTableColumn,
  type PodiumItem,
  LeaderboardEmptyOrSkeleton,
  LeaderboardHistorySection,
  LeaderboardMyRankCard,
  LeaderboardPodium,
  LeaderboardRankedList,
  LeaderboardToolbar,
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

const BAUCUA_COLUMNS: readonly LeaderboardTableColumn[] = [
  { key: 'elo', label: 'ELO' },
  { key: 'record', label: 'Thắng / Trận' },
  { key: 'bestCoins', label: 'Xu Đỉnh' },
  { key: 'triples', label: 'Tam Bảo' },
  { key: 'jackpots', label: 'Nổ Hũ' },
  { key: 'streak', label: 'Chuỗi Đỉnh', responsiveClass: 'hidden md:table-cell' },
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

  const showPodium = offset === 0 && !searchQuery && entries.length > 0;
  const podiumItems: PodiumItem[] = showPodium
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

  const listEntries = showPodium ? entries.slice(3) : entries;
  const rankedRows: LeaderboardRankedRowItem[] = listEntries.map((row) => {
    const isMe = Boolean(
      myEntry &&
        myEntry.playerId === row.playerId &&
        myEntry.playerType === row.playerType,
    );
    return {
      key: `${row.playerType}-${row.playerId}`,
      rank: row.rank,
      displayName: row.displayName,
      playerType: row.playerType,
      rankTier: row.rankTier ?? computeRankTier(row.eloRating),
      isMe,
      primaryMetric: {
        label: 'ELO',
        value: String(row.eloRating),
        toneClass: 'text-rose-700 dark:text-rose-300',
      },
      mobileMetrics: [
        {
          label: 'Thắng / Trận',
          value: `${row.wins}/${row.gamesPlayed}`,
        },
        {
          label: 'Xu Đỉnh',
          value: row.bestCoins.toLocaleString('vi-VN'),
          toneClass: 'text-amber-700 dark:text-amber-300',
        },
        {
          label: 'Tam Bảo / Hũ',
          value: `${row.tripleHits}/${row.jackpotsWon}`,
          toneClass: 'text-emerald-700 dark:text-emerald-300',
        },
      ],
      cells: {
        elo: (
          <span className="font-extrabold text-rose-700 dark:text-rose-300">
            {row.eloRating}
          </span>
        ),
        record: (
          <span className="text-[var(--ink-secondary)]">
            {row.wins}/{row.gamesPlayed}
          </span>
        ),
        bestCoins: (
          <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
            <Coins className="h-3.5 w-3.5" aria-hidden="true" />
            {row.bestCoins.toLocaleString('vi-VN')}
          </span>
        ),
        triples: (
          <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {row.tripleHits}
          </span>
        ),
        jackpots: (
          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {row.jackpotsWon}
          </span>
        ),
        streak: (
          <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            {row.bestStreak}
          </span>
        ),
      },
    };
  });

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
          <LeaderboardRankedList
            accent="rose"
            playerColumnLabel="Đại Gia"
            columns={BAUCUA_COLUMNS}
            rows={rankedRows}
            sectionBadge={
              searchQuery
                ? `Kết quả tìm kiếm "${searchQuery}"`
                : showPodium
                  ? 'Hạng #4 trở đi'
                  : undefined
            }
            total={total}
            limit={PAGE_LIMIT}
            offset={offset}
            loading={loading}
            onOffsetChange={setOffset}
          />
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
