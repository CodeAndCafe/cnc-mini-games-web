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
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Chiến Binh</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="px-3 py-3 text-right">Màn Max</th>
                    <th className="px-3 py-3 text-right">Diệt Boss</th>
                    <th className="hidden px-3 py-3 text-right md:table-cell">
                      Chuỗi / Egg
                    </th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">
                      Điểm Đỉnh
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
                          isMe && 'bg-amber-500/10',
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
                              accent="amber"
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {row.displayName}
                              </span>
                              <LeaderboardTypePill
                                playerType={row.playerType}
                                accent="amber"
                              />
                              <RankTierBadge tier={tier} size="xs" />
                              {isMe ? (
                                <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                  Bạn
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-amber-700 dark:text-amber-300">
                          {row.eloRating}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {row.wins}/{row.matchesPlayed}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          {winRate.toFixed(1)}%
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          Màn {row.campaignBestStage}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300">
                          <span className="inline-flex items-center gap-1">
                            <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                            {row.bossKills}
                          </span>
                        </td>
                        <td className="font-mono hidden px-3 py-3 text-right text-[var(--ink-secondary)] md:table-cell">
                          <span className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-300">
                              <Flame
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              {row.currentStreak}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-purple-600 dark:text-purple-300">
                              <Sparkles
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              {row.easterEggsTotal}
                            </span>
                          </span>
                        </td>
                        <td className="font-mono hidden px-4 py-3 text-right font-bold text-[var(--ink-primary)] lg:table-cell">
                          {row.bestScore.toLocaleString('vi-VN')}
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
        emptyText="Chưa có lịch sử trận đấu Đặt Boom nào."
        accent="amber"
        items={historyItems}
      />
    </div>
  );
}
