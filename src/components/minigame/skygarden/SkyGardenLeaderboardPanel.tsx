'use client';

import { FlaskConical, Plane, Sparkles, Sprout } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  computeRankTier,
  computeWinRate,
} from '@/lib/minigame/shared/rankTier';
import {
  fetchSkyGardenHistory,
  fetchSkyGardenLeaderboard,
  type SkyGardenLeaderboardSort,
} from '@/lib/minigame/skygarden/api';
import {
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_CONFIGS,
} from '@/lib/minigame/skygarden/catalog';
import type {
  SkyGardenLeaderboardEntry,
  SkyGardenMatchHistoryItem,
  SkyGardenMode,
} from '@/lib/minigame/skygarden/types';

import {
  type HistoryRowDisplay,
  LeaderboardEmptyOrSkeleton,
  LeaderboardHistorySection,
  LeaderboardMyRankCard,
  LeaderboardPodium,
  LeaderboardRankedList,
  type LeaderboardRankedRowItem,
  type LeaderboardTableColumn,
  LeaderboardToolbar,
  type PodiumItem,
} from '@/components/minigame/shared/LeaderboardPrimitives';

export interface SkyGardenLeaderboardPanelProps {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  refreshKey?: number;
  onStartQuickPlay?: () => void;
}

type SkyGardenModeFilter = 'all' | SkyGardenMode;
const PAGE_LIMIT = 25;

const MODE_OPTIONS: ReadonlyArray<{ id: SkyGardenModeFilter; label: string }> = [
  { id: 'all', label: 'Mọi chế độ' },
  { id: 'zen_garden', label: 'Vườn Mây Bất Tận' },
  { id: 'harvest_festival', label: 'Lễ Hội Thu Hoạch' },
  { id: 'coop_beanstalk', label: 'Cây Đậu Hợp Tác' },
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
  id: SkyGardenLeaderboardSort;
  label: string;
}> = [
  { id: 'elo', label: 'ELO' },
  { id: 'best_prosperity', label: 'Thịnh Vượng' },
  { id: 'wins', label: 'Trận thắng' },
  { id: 'total_harvests', label: 'Thu hoạch' },
  { id: 'hybrids_bred', label: 'Giống lai' },
  { id: 'airships_launched', label: 'Khinh Khí Cầu' },
];

const SKYGARDEN_COLUMNS: readonly LeaderboardTableColumn[] = [
  { key: 'elo', label: 'ELO' },
  { key: 'prosperity', label: 'Thịnh Vượng' },
  { key: 'record', label: 'Thắng / Trận' },
  { key: 'harvests', label: 'Thu Hoạch' },
  { key: 'hybrids', label: 'Giống Lai', responsiveClass: 'hidden md:table-cell' },
  { key: 'airships', label: 'Tàu Mây', responsiveClass: 'hidden md:table-cell' },
];

export function SkyGardenLeaderboardPanel({
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  refreshKey = 0,
  onStartQuickPlay,
}: SkyGardenLeaderboardPanelProps) {
  const [mode, setMode] = useState<SkyGardenModeFilter>('all');
  const [filter, setFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sort, setSort] = useState<SkyGardenLeaderboardSort>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [entries, setEntries] = useState<SkyGardenLeaderboardEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [myEntry, setMyEntry] = useState<SkyGardenLeaderboardEntry | null>(null);
  const [history, setHistory] = useState<SkyGardenMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchSkyGardenLeaderboard(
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
      fetchSkyGardenHistory({ authToken }),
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
    : guestProfile?.displayName || 'Nông Dân Mây';
  const myElo = myEntry?.eloRating ?? 1200;
  const myTier = myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    myEntry?.winRate ??
    computeWinRate(myEntry?.wins ?? 0, myEntry?.gamesPlayed ?? 0);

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
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'Thịnh Vượng',
            value: row.bestProsperity.toLocaleString('vi-VN'),
            toneClass: 'text-sky-700 dark:text-sky-300',
          },
          {
            label: 'Lai / Tàu',
            value: `${row.hybridsBred} / ${row.airshipsLaunched}`,
            toneClass: 'text-violet-700 dark:text-violet-300',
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
        toneClass: 'text-emerald-700 dark:text-emerald-300',
      },
      mobileMetrics: [
        {
          label: 'Thịnh Vượng',
          value: row.bestProsperity.toLocaleString('vi-VN'),
          toneClass: 'text-sky-700 dark:text-sky-300',
        },
        { label: 'Thắng / Trận', value: `${row.wins}/${row.gamesPlayed}` },
        {
          label: 'Thu Hoạch',
          value: row.totalHarvests.toLocaleString('vi-VN'),
          toneClass: 'text-emerald-700 dark:text-emerald-300',
        },
      ],
      cells: {
        elo: (
          <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
            {row.eloRating}
          </span>
        ),
        prosperity: (
          <span className="inline-flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {row.bestProsperity.toLocaleString('vi-VN')}
          </span>
        ),
        record: (
          <span className="text-[var(--ink-secondary)]">
            {row.wins}/{row.gamesPlayed}
          </span>
        ),
        harvests: (
          <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
            <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
            {row.totalHarvests}
          </span>
        ),
        hybrids: (
          <span className="inline-flex items-center gap-1 font-bold text-violet-700 dark:text-violet-300">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            {row.hybridsBred}
          </span>
        ),
        airships: (
          <span className="inline-flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300">
            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            {row.airshipsLaunched}
          </span>
        ),
      },
    };
  });

  const historyItems: HistoryRowDisplay[] = history.map((item) => ({
    id: item.id,
    badgeText: `#${item.placement}`,
    badgePositive: item.placement === 1,
    title: SKYGARDEN_MODE_CONFIGS[item.mode].nameVi,
    detail: `${item.prosperityScore.toLocaleString('vi-VN')} Thịnh Vượng · ${item.totalHarvests} thu hoạch · ${item.hybridsBred} giống lai`,
    eloDelta: item.eloDelta,
  }));

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Nghệ Nhân Vườn Mây"
        subtitle="Vinh danh cao thủ ELO, điểm Thịnh Vượng, tổng thu hoạch, lai tạo giống bí mật & Khinh Khí Cầu"
        trophyUrl={SKYGARDEN_ASSETS.trophy}
        trophyAlt="Cúp Vườn Mây"
        accent="emerald"
        totalPlayers={total}
        loading={loading}
        onRefresh={() => void loadData()}
        modeOptions={MODE_OPTIONS}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as SkyGardenModeFilter);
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
          setSort(id as SkyGardenLeaderboardSort);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm nghệ nhân Vườn Mây..."
      />

      <LeaderboardMyRankCard
        heading="Thứ hạng Vườn Mây của bạn"
        displayName={myEntry?.displayName || viewerLabel}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={myEntry?.rank ?? 0}
        totalPlayers={total}
        elo={myElo}
        rankTier={myTier}
        accent="emerald"
        metrics={[
          {
            label: 'Thịnh Vượng',
            value: (myEntry?.bestProsperity ?? 0).toLocaleString('vi-VN'),
            toneClass: 'text-sky-700 dark:text-sky-300',
          },
          { label: 'Tỉ lệ thắng', value: `${myWinRate}%` },
          {
            label: 'Thu hoạch',
            value: String(myEntry?.totalHarvests ?? 0),
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'Giống lai',
            value: String(myEntry?.hybridsBred ?? 0),
            toneClass: 'text-violet-700 dark:text-violet-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="emerald"
        trophyUrl={SKYGARDEN_ASSETS.trophy}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Chưa kết nối được máy chủ Bảng Xếp Hạng Vườn Mây"
            offlineHint="Bạn vẫn có thể chăm Vườn Mây Bất Tận ngoại tuyến hoặc đấu Lễ Hội Thu Hoạch 12x với Bot AI."
            emptyTitle="Chưa có nghệ nhân Vườn Mây trên bảng xếp hạng"
            emptyHint="Hãy vào Vườn Mây trồng cây, lai giống bí mật hoặc đấu Lễ Hội Thu Hoạch 12x để ghi danh!"
            accent="emerald"
            trophyUrl={SKYGARDEN_ASSETS.trophy}
            ctaLabel={onStartQuickPlay ? 'Mở Vườn Mây Ngay' : undefined}
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <LeaderboardRankedList
            accent="emerald"
            playerColumnLabel="Nghệ Nhân"
            columns={SKYGARDEN_COLUMNS}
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
        title="Lịch Sử Vườn Mây Gần Đây"
        emptyText="Chưa có lịch sử phiên Vườn Mây nào."
        accent="emerald"
        items={historyItems}
      />
    </div>
  );
}
