'use client';

import { Flame, Skull, Target } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  getGunnyHistory,
  getGunnyLeaderboard,
} from '@/lib/minigame/gunny/api';
import type {
  GunnyLeaderboardFilter,
  GunnyLeaderboardModeFilter,
  GunnyLeaderboardResponse,
  GunnyLeaderboardSort,
  GunnyMatchHistoryItem,
} from '@/lib/minigame/gunny/types';
import { resolveGunnyAssetUrl } from '@/lib/minigame/gunny/weapons';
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

export interface GunnyLeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const PAGE_LIMIT = 25;

const MODE_OPTIONS: ReadonlyArray<{
  id: GunnyLeaderboardModeFilter;
  label: string;
}> = [
  { id: 'all', label: 'Mọi chế độ' },
  { id: 'solo_pvp', label: 'Solo PvP' },
  { id: 'online_pvp', label: 'Online PvP' },
  { id: 'pvp_2v2', label: '2v2 Đội' },
  { id: 'pvp_4p_ffa', label: '4P Hỗn Chiến' },
  { id: 'boss_raid', label: 'Boss Raid' },
  { id: 'boss_rush', label: 'Boss Rush' },
  { id: 'nightmare', label: 'Ác Mộng' },
  { id: 'chaos_mutator', label: 'Biến Dị' },
  { id: 'timed_raid', label: 'Tốc Chiến' },
];

const FILTER_OPTIONS: ReadonlyArray<{
  id: GunnyLeaderboardFilter;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'member', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{
  id: GunnyLeaderboardSort;
  label: string;
}> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Thắng' },
  { id: 'boss_clears', label: 'Diệt Boss' },
  { id: 'pit_kos', label: 'Đào Hố KO' },
  { id: 'total_kills', label: 'Hạ Gục' },
  { id: 'best_streak', label: 'Chuỗi Thắng' },
  { id: 'best_score', label: 'Điểm Đỉnh' },
];

const EMPTY_RESPONSE: GunnyLeaderboardResponse = {
  entries: [],
  myEntry: null,
  total: 0,
  filter: 'all',
  sort: 'elo',
  limit: PAGE_LIMIT,
  offset: 0,
};

function formatGunnyHistoryTitle(item: GunnyMatchHistoryItem): string {
  if (item.mode === 'boss_raid') {
    if (item.pveMode === 'boss_rush') return 'Boss Rush 5 Đại Boss';
    if (item.pveMode === 'nightmare') return 'Phó Bản Ác Mộng';
    if (item.pveMode === 'chaos_mutator') return 'Phó Bản Biến Dị';
    if (item.pveMode === 'timed_raid') return 'Phó Bản Tốc Chiến';
    return 'Phó Bản Boss Raid';
  }
  if (item.pvpFormat === 'ffa') return 'Đấu Trường 4P FFA';
  return item.mode === 'online_pvp' ? 'Online PvP' : 'Solo vs Bot';
}

export function GunnyLeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: GunnyLeaderboardPanelProps) {
  const [mode, setMode] = useState<GunnyLeaderboardModeFilter>('all');
  const [filter, setFilter] = useState<GunnyLeaderboardFilter>('all');
  const [sort, setSort] = useState<GunnyLeaderboardSort>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [data, setData] = useState<GunnyLeaderboardResponse>(EMPTY_RESPONSE);
  const [history, setHistory] = useState<GunnyMatchHistoryItem[]>([]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      getGunnyLeaderboard({
        filter,
        mode,
        sort,
        search: searchQuery || undefined,
        limit: PAGE_LIMIT,
        offset,
        authToken,
      }),
      getGunnyHistory({ limit: 8, authToken }),
    ]);
    setData(lbRes.data);
    setOffline(lbRes.offline);
    setHistory(histRes.matches);
    setLoading(false);
  }, [authToken, filter, mode, offset, searchQuery, sort]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, refreshTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setSearchQuery(searchInput.trim());
  };

  const myDisplayName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Xạ Thủ Khách';
  const myElo = data.myEntry?.eloRating ?? 1200;
  const myTier = data.myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    data.myEntry?.winRate ??
    computeWinRate(data.myEntry?.wins ?? 0, data.myEntry?.gamesPlayed ?? 0);
  const trophyUrl = resolveGunnyAssetUrl('trophy.webp');

  const podiumItems: PodiumItem[] =
    offset === 0
      ? data.entries.slice(0, 3).map((entry) => ({
          key: `${entry.playerType}-${entry.playerId}`,
          rank: entry.rank,
          displayName: entry.displayName,
          playerType: entry.playerType,
          rankTier: entry.rankTier ?? computeRankTier(entry.eloRating),
          stats: [
            {
              label: 'ELO',
              value: String(entry.eloRating),
              toneClass: 'text-sky-700 dark:text-sky-300',
            },
            {
              label: 'Diệt Boss',
              value: String(entry.bossClears),
              toneClass: 'text-amber-700 dark:text-amber-300',
            },
            {
              label: 'Đào Hố',
              value: String(entry.pitKos),
              toneClass: 'text-rose-700 dark:text-rose-300',
            },
          ],
        }))
      : [];

  const historyItems: HistoryRowDisplay[] = history.map((item) => ({
    id: item.id,
    badgeText: item.won ? 'THẮNG' : `#${item.placement}`,
    badgePositive: item.won,
    title: formatGunnyHistoryTitle(item),
    code: item.roomCode || undefined,
    detail: `ST: ${item.damageDealt.toLocaleString('vi-VN')} · Hạ: ${item.kills} · Đào hố: ${item.pitKos}${item.bossKilled ? ' · Hạ Boss' : ''}`,
    eloDelta: item.eloDelta,
  }));

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Xạ Thủ Gunny II"
        subtitle="Vinh danh cao thủ ELO, thợ săn 5 Đại Boss PvE và bậc thầy đào hố KO cho Thành viên & Khách"
        trophyUrl={trophyUrl}
        trophyAlt="Cúp Vô Địch Gunny II: Huyền Thoại Gà"
        accent="sky"
        totalPlayers={data.total}
        loading={loading}
        onRefresh={() => void loadLeaderboard()}
        modeOptions={MODE_OPTIONS}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as GunnyLeaderboardModeFilter);
        }}
        filterOptions={FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(id) => {
          setOffset(0);
          setFilter(id as GunnyLeaderboardFilter);
        }}
        sortOptions={SORT_OPTIONS}
        activeSort={sort}
        onSortChange={(id) => {
          setOffset(0);
          setSort(id as GunnyLeaderboardSort);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm tên xạ thủ Gunny II..."
      />

      <LeaderboardMyRankCard
        heading="Thứ hạng Gunny của bạn"
        displayName={data.myEntry?.displayName ?? myDisplayName}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={data.myEntry?.rank ?? 0}
        totalPlayers={data.total}
        elo={myElo}
        rankTier={myTier}
        accent="sky"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${data.myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-sky-700 dark:text-sky-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${data.myEntry?.wins ?? 0}/${data.myEntry?.gamesPlayed ?? 0} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Diệt Boss',
            value: String(data.myEntry?.bossClears ?? 0),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'Đào Hố KO',
            value: String(data.myEntry?.pitKos ?? 0),
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="sky"
        trophyUrl={trophyUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {data.entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Chưa kết nối được máy chủ Bảng Xếp Hạng Gunny II"
            offlineHint="Bạn vẫn có thể luyện tập ngay chế độ Solo vs Bot AI và 5 Phó Bản Boss & 5 Chế Độ PvE ngoại tuyến."
            emptyTitle="Chưa có xạ thủ nào ghi danh ở bộ lọc này"
            emptyHint="Hãy làm một trận Solo, PvP hoặc hạ gục 5 Đại Boss Phó Bản để ghi danh lên Bảng Vàng ngay hôm nay!"
            accent="sky"
            trophyUrl={trophyUrl}
            ctaLabel={onStartQuickPlay ? 'Về Sảnh Gunny II' : undefined}
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Xạ Thủ</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="px-3 py-3 text-right">Diệt Boss</th>
                    <th className="px-3 py-3 text-right">Đào Hố KO</th>
                    <th className="hidden px-3 py-3 text-right md:table-cell">
                      Chuỗi
                    </th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">
                      Phát Đỉnh
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.entries.map((entry) => {
                    const isMe =
                      data.myEntry &&
                      data.myEntry.playerId === entry.playerId &&
                      data.myEntry.playerType === entry.playerType;
                    const tier =
                      entry.rankTier ?? computeRankTier(entry.eloRating);
                    const winRate =
                      entry.winRate ??
                      computeWinRate(entry.wins, entry.gamesPlayed);
                    return (
                      <tr
                        key={`${entry.playerType}-${entry.playerId}`}
                        className={cn(
                          'hover:bg-[var(--surface-elevated)]/70 transition',
                          isMe && 'bg-sky-500/10',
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
                              accent="sky"
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {entry.displayName}
                              </span>
                              <LeaderboardTypePill
                                playerType={entry.playerType}
                                accent="sky"
                              />
                              <RankTierBadge tier={tier} size="xs" />
                              {isMe ? (
                                <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Bạn
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-sky-700 dark:text-sky-300">
                          {entry.eloRating}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {entry.wins}/{entry.gamesPlayed}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          {winRate.toFixed(1)}%
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                          <span className="inline-flex items-center gap-1">
                            <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                            {entry.bossClears}
                          </span>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300">
                          <span className="inline-flex items-center gap-1">
                            <Target
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {entry.pitKos}
                          </span>
                        </td>
                        <td className="font-mono hidden px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300 md:table-cell">
                          {entry.currentStreak ?? 0}
                        </td>
                        <td className="font-mono hidden px-4 py-3 text-right font-semibold text-[var(--ink-primary)] lg:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Flame
                              className="h-3.5 w-3.5 text-orange-500"
                              aria-hidden="true"
                            />
                            {entry.bestHit.toLocaleString('vi-VN')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <LeaderboardPagination
              total={data.total}
              limit={data.limit}
              offset={data.offset}
              loading={loading}
              onOffsetChange={setOffset}
            />
          </>
        )}
      </section>

      <LeaderboardHistorySection
        title="Lịch Sử Trận Đấu Gần Đây"
        emptyText="Chưa có lịch sử trận đấu Gunny II nào."
        accent="sky"
        items={historyItems}
      />
    </div>
  );
}
