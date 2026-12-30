'use client';

import { Ban, Flame, Layers, Wrench } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type KittensHistoryItem,
  type KittensLeaderboardFilter,
  type KittensLeaderboardModeFilter,
  type KittensLeaderboardResponse,
  type KittensLeaderboardSort,
  fetchKittensHistory,
  fetchKittensLeaderboard,
  KITTENS_ART_URLS,
  KITTENS_MODES,
} from '@/lib/minigame/kittens';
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

export interface KittensLeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const PAGE_LIMIT = 25;

const FILTER_OPTIONS: ReadonlyArray<{
  id: KittensLeaderboardFilter;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'member', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{
  id: KittensLeaderboardSort;
  label: string;
}> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Trận thắng' },
  { id: 'defuses_used', label: 'Gỡ Bom' },
  { id: 'nopes_played', label: 'Chặn NOPE' },
  { id: 'combos_played', label: 'Combo' },
  { id: 'best_streak', label: 'Chuỗi thắng' },
];

const EMPTY_RESPONSE: KittensLeaderboardResponse = {
  entries: [],
  myEntry: null,
  total: 0,
  mode: 'all',
  filter: 'all',
  limit: PAGE_LIMIT,
  offset: 0,
};

export function KittensLeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: KittensLeaderboardPanelProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<KittensLeaderboardModeFilter>('all');
  const [filter, setFilter] = useState<KittensLeaderboardFilter>('all');
  const [sort, setSort] = useState<KittensLeaderboardSort>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [data, setData] = useState<KittensLeaderboardResponse>(EMPTY_RESPONSE);
  const [history, setHistory] = useState<KittensHistoryItem[]>([]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchKittensLeaderboard({
        mode,
        filter,
        sort,
        search: searchQuery || undefined,
        limit: PAGE_LIMIT,
        offset,
        authToken,
      }),
      fetchKittensHistory({ limit: 8, authToken }),
    ]);
    setData(lbRes.data);
    setOffline(lbRes.offline);
    setHistory(histRes.items);
    setLoading(false);
  }, [authToken, filter, mode, offset, searchQuery, sort]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard, refreshTrigger]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setSearchQuery(searchInput.trim());
  };

  const myDisplayName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Mèo Thủ Khách';
  const myElo = data.myEntry?.eloRating ?? 1200;
  const myTier = data.myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    data.myEntry?.winRate ??
    computeWinRate(data.myEntry?.wins ?? 0, data.myEntry?.matchesPlayed ?? 0);
  const bombEmblemUrl = KITTENS_ART_URLS.explodingKitten;

  const modeOptions = [
    {
      id: 'all',
      label: t('minigame.kittens.leaderboard.modeAll', 'Mọi chế độ'),
    },
    {
      id: 'classic',
      label: t('minigame.kittens.leaderboard.modeClassic', 'Classic'),
    },
    {
      id: 'imploding',
      label: t('minigame.kittens.leaderboard.modeImploding', 'Imploding'),
    },
    {
      id: 'chaos',
      label: t('minigame.kittens.leaderboard.modeChaos', 'Chaos Pro'),
    },
  ];

  const podiumItems: PodiumItem[] =
    offset === 0
      ? data.entries.slice(0, 3).map((entry) => ({
          key: `${entry.playerType}-${entry.playerId}`,
          rank: entry.rank,
          displayName: entry.displayName,
          playerType: entry.playerType,
          avatarUrl: entry.avatarUrl,
          rankTier: entry.rankTier ?? computeRankTier(entry.eloRating),
          stats: [
            {
              label: 'ELO',
              value: String(entry.eloRating),
              toneClass: 'text-orange-700 dark:text-orange-300',
            },
            {
              label: 'Gỡ Bom',
              value: String(entry.defusesUsed),
              toneClass: 'text-emerald-700 dark:text-emerald-300',
            },
            {
              label: 'NOPE',
              value: String(entry.nopesPlayed),
              toneClass: 'text-rose-700 dark:text-rose-300',
            },
          ],
        }))
      : [];

  const historyItems: HistoryRowDisplay[] = history.map((item) => {
    const modeSpec = KITTENS_MODES[item.mode] ?? KITTENS_MODES.classic;
    return {
      id: item.id,
      badgeText: `#${item.finalRank}`,
      badgePositive: item.survived,
      title: modeSpec.nameVi,
      code: item.roomCode,
      detail: `${item.survived ? 'Sống sót' : 'Bị nổ'} · ${item.defusesUsed} Gỡ Bom · ${item.nopesPlayed} NOPE · ${item.combosPlayed} Combo`,
      eloDelta: item.eloDelta,
    };
  });

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title={t(
          'minigame.kittens.leaderboard.title',
          'Bảng Vàng Cao Thủ Mèo Nổ HD',
        )}
        subtitle={t(
          'minigame.kittens.leaderboard.subtitle',
          'Xếp hạng ELO đa người chơi, số pha Gỡ Bom, chặn NOPE và tung Combo cho Thành viên & Khách',
        )}
        trophyUrl={bombEmblemUrl}
        trophyAlt="Biểu tượng Cao Thủ Mèo Nổ HD"
        accent="orange"
        totalPlayers={data.total}
        loading={loading}
        onRefresh={() => void loadBoard()}
        modeOptions={modeOptions}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as KittensLeaderboardModeFilter);
        }}
        filterOptions={FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(id) => {
          setOffset(0);
          setFilter(id as KittensLeaderboardFilter);
        }}
        sortOptions={SORT_OPTIONS}
        activeSort={sort}
        onSortChange={(id) => {
          setOffset(0);
          setSort(id as KittensLeaderboardSort);
        }}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder={t(
          'minigame.kittens.leaderboard.searchPlaceholder',
          'Tìm tên người chơi...',
        )}
      />

      <LeaderboardMyRankCard
        heading={t(
          'minigame.kittens.leaderboard.yourRank',
          'Thứ hạng Mèo Nổ của bạn',
        )}
        displayName={data.myEntry?.displayName ?? myDisplayName}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={data.myEntry?.rank ?? 0}
        totalPlayers={data.total}
        elo={myElo}
        rankTier={myTier}
        accent="orange"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${data.myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-orange-700 dark:text-orange-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${data.myEntry?.wins ?? 0}/${data.myEntry?.matchesPlayed ?? 0} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Gỡ Bom',
            value: String(data.myEntry?.defusesUsed ?? 0),
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'Chặn NOPE',
            value: String(data.myEntry?.nopesPlayed ?? 0),
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="orange"
        trophyUrl={bombEmblemUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {data.entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle={t(
              'minigame.kittens.leaderboard.emptyOffline',
              'Chưa kết nối được máy chủ Bảng Xếp Hạng Mèo Nổ',
            )}
            offlineHint={t(
              'minigame.kittens.leaderboard.emptyOfflineHint',
              'Bạn vẫn có thể chơi ngay chế độ Solo vs Bot AI ngoại tuyến ở cả 3 chế độ.',
            )}
            emptyTitle={t(
              'minigame.kittens.leaderboard.emptyOnline',
              'Chưa có người chơi nào ghi danh ở bộ lọc này',
            )}
            emptyHint={t(
              'minigame.kittens.leaderboard.emptyOnlineHint',
              'Hoàn thành một trận Mèo Nổ để ghi danh lên Bảng Vàng ELO ngay!',
            )}
            accent="orange"
            trophyUrl={bombEmblemUrl}
            ctaLabel={
              onStartQuickPlay
                ? t(
                    'minigame.kittens.leaderboard.quickPlayCta',
                    'Về Sảnh Mèo Nổ HD',
                  )
                : undefined
            }
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Mèo Thủ</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="px-3 py-3 text-right">Chuỗi</th>
                    <th className="px-3 py-3 text-right">Gỡ Bom</th>
                    <th className="hidden px-3 py-3 text-right md:table-cell">
                      NOPE
                    </th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">
                      Combo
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
                      computeWinRate(entry.wins, entry.matchesPlayed);
                    return (
                      <tr
                        key={`${entry.playerType}-${entry.playerId}`}
                        className={cn(
                          'hover:bg-[var(--surface-elevated)]/70 transition',
                          isMe && 'bg-orange-500/10',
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
                              accent="orange"
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {entry.displayName}
                              </span>
                              <LeaderboardTypePill
                                playerType={entry.playerType}
                                accent="orange"
                              />
                              <RankTierBadge tier={tier} size="xs" />
                              {isMe ? (
                                <span className="rounded bg-orange-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  Bạn
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-orange-700 dark:text-orange-300">
                          {entry.eloRating}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {entry.wins}/{entry.matchesPlayed}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          {winRate.toFixed(1)}%
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                          <span className="inline-flex items-center gap-1">
                            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                            {entry.currentStreak}
                          </span>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-emerald-700 dark:text-emerald-300">
                          <span className="inline-flex items-center gap-1">
                            <Wrench
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {entry.defusesUsed}
                          </span>
                        </td>
                        <td className="font-mono hidden px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300 md:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            {entry.nopesPlayed}
                          </span>
                        </td>
                        <td className="font-mono hidden px-4 py-3 text-right font-semibold text-purple-700 dark:text-purple-300 lg:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Layers
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {entry.combosPlayed}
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
        title={t(
          'minigame.kittens.leaderboard.historyTitle',
          'Lịch Sử Trận Đấu Gần Đây',
        )}
        emptyText={t(
          'minigame.kittens.leaderboard.historyEmpty',
          'Chưa có lịch sử trận đấu nào.',
        )}
        accent="orange"
        items={historyItems}
      />
    </div>
  );
}
