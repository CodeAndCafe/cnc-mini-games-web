'use client';

import { Flame, Skull, Sparkles } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  fetchBomberHistory,
  fetchBomberLeaderboard,
} from '@/lib/minigame/bomber/api';
import type {
  BomberLeaderboardEntry,
  BomberMatchHistoryItem,
} from '@/lib/minigame/bomber/types';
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

export interface BomberLeaderboardPanelProps {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  refreshKey?: number;
  onStartQuickPlay?: () => void;
}

type BomberModeFilter =
  | 'all'
  | 'campaign'
  | 'survival'
  | 'ai_battle'
  | 'online_pvp';
type BomberSortKey =
  | 'elo'
  | 'wins'
  | 'campaign'
  | 'survival'
  | 'kills'
  | 'boss_kills'
  | 'easter_eggs'
  | 'best_score'
  | 'best_streak';

const PAGE_LIMIT = 25;

const MODE_OPTIONS: ReadonlyArray<{ id: BomberModeFilter; label: string }> = [
  { id: 'all', label: 'Mọi chế độ' },
  { id: 'campaign', label: 'Chiến Dịch 10+1' },
  { id: 'survival', label: 'Sinh Tồn' },
  { id: 'ai_battle', label: 'Đấu Bot AI' },
  { id: 'online_pvp', label: 'Online PvP' },
];

const FILTER_OPTIONS: ReadonlyArray<{
  id: 'all' | 'registered' | 'guest';
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'registered', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{ id: BomberSortKey; label: string }> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Trận thắng' },
  { id: 'campaign', label: 'Màn Chiến Dịch' },
  { id: 'survival', label: 'Điểm Sinh Tồn' },
  { id: 'kills', label: 'Hạ gục' },
  { id: 'boss_kills', label: 'Diệt Boss' },
  { id: 'easter_eggs', label: 'Easter Eggs' },
  { id: 'best_score', label: 'Điểm đỉnh' },
  { id: 'best_streak', label: 'Chuỗi thắng' },
];

const BOMBER_COLUMNS: readonly LeaderboardTableColumn[] = [
  { key: 'elo', label: 'ELO' },
  { key: 'record', label: 'Thắng / Trận' },
  { key: 'winRate', label: 'Tỷ Lệ' },
  { key: 'stage', label: 'Màn Max' },
  { key: 'bossKills', label: 'Diệt Boss' },
  { key: 'streakEgg', label: 'Chuỗi / Egg', responsiveClass: 'hidden md:table-cell' },
  { key: 'bestScore', label: 'Điểm Đỉnh', responsiveClass: 'hidden lg:table-cell' },
];

export function BomberLeaderboardPanel({
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  refreshKey = 0,
  onStartQuickPlay,
}: BomberLeaderboardPanelProps) {
  const [mode, setMode] = useState<BomberModeFilter>('all');
  const [filter, setFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sort, setSort] = useState<BomberSortKey>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [entries, setEntries] = useState<BomberLeaderboardEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [myEntry, setMyEntry] = useState<BomberLeaderboardEntry | null>(null);
  const [history, setHistory] = useState<BomberMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchBomberLeaderboard(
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
      fetchBomberHistory({ authToken }),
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
    : guestProfile?.displayName || 'Khách Đặt Boom';
  const myElo = myEntry?.eloRating ?? 1200;
  const myTier = myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    myEntry?.winRate ??
    computeWinRate(myEntry?.wins ?? 0, myEntry?.matchesPlayed ?? 0);
  const trophyUrl = '/minigames/bomber/trophy.webp';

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
            label: mode === 'campaign' ? 'Màn Max' : 'ELO',
            value:
              mode === 'campaign'
                ? `Màn ${row.campaignBestStage}`
                : String(row.eloRating),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'Diệt Boss',
            value: String(row.bossKills),
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
          {
            label: 'Hạ Gục',
            value: String(row.totalKills),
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
    const winRate =
      row.winRate ?? computeWinRate(row.wins, row.matchesPlayed);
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
        toneClass: 'text-amber-700 dark:text-amber-300',
      },
      mobileMetrics: [
        {
          label: 'Thắng / Trận',
          value: `${row.wins}/${row.matchesPlayed}`,
        },
        {
          label: 'Màn Max',
          value: `Màn ${row.campaignBestStage}`,
        },
        {
          label: 'Diệt Boss',
          value: String(row.bossKills),
          toneClass: 'text-rose-700 dark:text-rose-300',
        },
      ],
      cells: {
        elo: (
          <span className="font-extrabold text-amber-700 dark:text-amber-300">
            {row.eloRating}
          </span>
        ),
        record: (
          <span className="text-[var(--ink-secondary)]">
            {row.wins}/{row.matchesPlayed}
          </span>
        ),
        winRate: (
          <span className="font-bold text-[var(--ink-primary)]">
            {winRate.toFixed(1)}%
          </span>
        ),
        stage: (
          <span className="font-bold text-[var(--ink-primary)]">
            Màn {row.campaignBestStage}
          </span>
        ),
        bossKills: (
          <span className="inline-flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
            <Skull className="h-3.5 w-3.5" aria-hidden="true" />
            {row.bossKills}
          </span>
        ),
        streakEgg: (
          <span className="inline-flex items-center gap-2 text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-300">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              {row.currentStreak}
            </span>
            <span className="inline-flex items-center gap-0.5 text-purple-600 dark:text-purple-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {row.easterEggsTotal}
            </span>
          </span>
        ),
        bestScore: (
          <span className="font-bold text-[var(--ink-primary)]">
            {row.bestScore.toLocaleString('vi-VN')}
          </span>
        ),
      },
    };
  });

  const historyItems: HistoryRowDisplay[] = history.map((h) => ({
    id: h.id,
    badgeText: `#${h.placement}`,
    badgePositive: h.placement === 1,
    title:
      h.mode === 'campaign'
        ? `Chiến Dịch Màn ${h.stageReached}`
        : h.mode === 'survival'
          ? 'Sinh Tồn Vô Tận'
          : `Đấu Trường (${h.mapId})`,
    detail: `Điểm: ${h.score.toLocaleString('vi-VN')} · Hạ gục: ${h.kills}`,
    eloDelta: h.eloDelta,
  }));

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Cao Thủ Đặt Boom HD"
        subtitle="Vinh danh chiến binh ELO, tiến độ Chiến Dịch 10+1 màn, diệt Boss và săn 12 Easter Egg"
        trophyUrl={trophyUrl}
        trophyAlt="Cúp Đặt Boom Đại Chiến HD"
        accent="amber"
        totalPlayers={total}
        loading={loading}
        onRefresh={() => void loadData()}
        modeOptions={MODE_OPTIONS}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as BomberModeFilter);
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
          setSort(id as BomberSortKey);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm tên chiến binh..."
      />

      <LeaderboardMyRankCard
        heading="Thứ hạng Đặt Boom của bạn"
        displayName={myEntry?.displayName ?? viewerLabel}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={myEntry?.rank ?? 0}
        totalPlayers={total}
        elo={myElo}
        rankTier={myTier}
        accent="amber"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${myEntry?.wins ?? 0}/${myEntry?.matchesPlayed ?? 0} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Màn Max',
            value: `Màn ${myEntry?.campaignBestStage ?? 0}`,
          },
          {
            label: 'Diệt Boss',
            value: String(myEntry?.bossKills ?? 0),
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="amber"
        trophyUrl={trophyUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Máy chủ Bảng Xếp Hạng Đặt Boom tạm ngoại tuyến"
            offlineHint="Bạn vẫn có thể chơi Chiến Dịch 10+1 màn và Đấu Bot AI ngoại tuyến mượt mà."
            emptyTitle="Chưa có chiến binh nào ghi danh ở bộ lọc này"
            emptyHint="Hoàn thành một màn Chiến Dịch hoặc trận Đấu Trường để lên Bảng Vàng ngay!"
            accent="amber"
            trophyUrl={trophyUrl}
            ctaLabel={onStartQuickPlay ? 'Về Sảnh Đặt Boom HD' : undefined}
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <LeaderboardRankedList
            accent="amber"
            playerColumnLabel="Chiến Binh"
            columns={BOMBER_COLUMNS}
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
        emptyText="Chưa có lịch sử trận đấu Đặt Boom nào."
        accent="amber"
        items={historyItems}
      />
    </div>
  );
}
