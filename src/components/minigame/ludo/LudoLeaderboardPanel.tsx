'use client';

import { Crown, Flame, Swords } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  fetchLudoHistory,
  fetchLudoLeaderboard,
} from '@/lib/minigame/ludo/api';
import type {
  LudoLeaderboardEntry,
  LudoMatchHistoryItem,
} from '@/lib/minigame/ludo/types';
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

export interface LudoLeaderboardPanelProps {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  refreshKey?: number;
  onStartQuickPlay?: () => void;
}

type LudoModeFilter = 'all' | 'classic_vn' | 'turbo_arcade';
type LudoSortKey = 'elo' | 'wins' | 'captures' | 'horses' | 'best_streak';

const PAGE_LIMIT = 25;

const MODE_OPTIONS: ReadonlyArray<{ id: LudoModeFilter; label: string }> = [
  { id: 'all', label: 'Mọi chế độ' },
  { id: 'classic_vn', label: 'Cổ Điển 2 Xúc Xắc' },
  { id: 'turbo_arcade', label: 'Siêu Tốc Turbo' },
];

const FILTER_OPTIONS: ReadonlyArray<{
  id: 'all' | 'registered' | 'guest';
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'registered', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{ id: LudoSortKey; label: string }> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Trận thắng' },
  { id: 'captures', label: 'Đá Ngựa' },
  { id: 'horses', label: 'Vương Miện' },
  { id: 'best_streak', label: 'Chuỗi thắng' },
];

export function LudoLeaderboardPanel({
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  refreshKey = 0,
  onStartQuickPlay,
}: LudoLeaderboardPanelProps) {
  const [mode, setMode] = useState<LudoModeFilter>('all');
  const [filter, setFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sort, setSort] = useState<LudoSortKey>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [entries, setEntries] = useState<LudoLeaderboardEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [myEntry, setMyEntry] = useState<LudoLeaderboardEntry | null>(null);
  const [history, setHistory] = useState<LudoMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchLudoLeaderboard(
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
      fetchLudoHistory({ authToken }),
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
    : guestProfile?.displayName || 'Khách Cờ Cá Ngựa';
  const myElo = myEntry?.eloRating ?? 1200;
  const myTier = myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    myEntry?.winRate ??
    computeWinRate(myEntry?.wins ?? 0, myEntry?.matchesPlayed ?? 0);
  const trophyUrl = '/minigames/ludo/trophy.webp';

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
              toneClass: 'text-violet-700 dark:text-violet-300',
            },
            {
              label: 'Đá Ngựa',
              value: String(row.totalCaptures),
              toneClass: 'text-rose-700 dark:text-rose-300',
            },
            {
              label: 'Vương Miện',
              value: String(row.totalHorsesFinished),
              toneClass: 'text-amber-700 dark:text-amber-300',
            },
          ],
        }))
      : [];

  const historyItems: HistoryRowDisplay[] = history.map((item) => ({
    id: item.id,
    badgeText: `#${item.placement}`,
    badgePositive: item.placement === 1,
    title:
      item.mode === 'classic_vn' ? 'Cổ Điển 2 Xúc Xắc' : 'Siêu Tốc Arcade',
    detail: `${item.horsesFinished}/4 vương miện · ${item.captures} đá ngựa · ${item.score.toLocaleString('vi-VN')} điểm`,
    eloDelta: item.eloDelta,
  }));

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Kỵ Sĩ Cờ Cá Ngựa HD"
        subtitle="Vinh danh cao thủ ELO, số lần Đá Ngựa, số Vương Miện về đích và chuỗi thắng liên tiếp"
        trophyUrl={trophyUrl}
        trophyAlt="Cúp Cờ Cá Ngựa HD"
        accent="violet"
        totalPlayers={total}
        loading={loading}
        onRefresh={() => void loadData()}
        modeOptions={MODE_OPTIONS}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as LudoModeFilter);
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
          setSort(id as LudoSortKey);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm tên kỳ thủ..."
      />

      <LeaderboardMyRankCard
        heading="Thứ hạng Cờ Cá Ngựa của bạn"
        displayName={myEntry?.displayName ?? viewerLabel}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={myEntry?.rank ?? 0}
        totalPlayers={total}
        elo={myElo}
        rankTier={myTier}
        accent="violet"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-violet-700 dark:text-violet-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${myEntry?.wins ?? 0}/${myEntry?.matchesPlayed ?? 0} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Đá Ngựa',
            value: String(myEntry?.totalCaptures ?? 0),
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
          {
            label: 'Vương Miện',
            value: String(myEntry?.totalHorsesFinished ?? 0),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="violet"
        trophyUrl={trophyUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Chưa kết nối được máy chủ Bảng Xếp Hạng Cờ Cá Ngựa"
            offlineHint="Bạn vẫn có thể đấu ngay với Bot AI ngoại tuyến ở cả 2 chế độ Cổ Điển và Siêu Tốc."
            emptyTitle="Chưa có kỳ thủ nào ghi danh ở bộ lọc này"
            emptyHint="Hoàn thành một ván Cờ Cá Ngựa để ghi danh lên Bảng Vàng ELO ngay!"
            accent="violet"
            trophyUrl={trophyUrl}
            ctaLabel={onStartQuickPlay ? 'Về Sảnh Cờ Cá Ngựa HD' : undefined}
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Kỳ Thủ</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="px-3 py-3 text-right">Đá Ngựa</th>
                    <th className="px-3 py-3 text-right">Vương Miện</th>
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
                    const winRate =
                      row.winRate ??
                      computeWinRate(row.wins, row.matchesPlayed);
                    return (
                      <tr
                        key={`${row.playerType}-${row.playerId}`}
                        className={cn(
                          'hover:bg-[var(--surface-elevated)]/70 transition',
                          isMe && 'bg-violet-500/10',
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
                              accent="violet"
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {row.displayName}
                              </span>
                              <LeaderboardTypePill
                                playerType={row.playerType}
                                accent="violet"
                              />
                              <RankTierBadge tier={tier} size="xs" />
                              {isMe ? (
                                <span className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Bạn
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-violet-700 dark:text-violet-300">
                          {row.eloRating}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {row.wins}/{row.matchesPlayed}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          {winRate.toFixed(1)}%
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300">
                          <span className="inline-flex items-center gap-1">
                            <Swords
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {row.totalCaptures}
                          </span>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                          <span className="inline-flex items-center gap-1">
                            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                            {row.totalHorsesFinished}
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
        emptyText="Chưa có lịch sử ván Cờ Cá Ngựa nào."
        accent="violet"
        items={historyItems}
      />
    </div>
  );
}
