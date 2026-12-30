'use client';

import { Flame, Skull, Sparkles } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  computeRankTier,
  computeWinRate,
} from '@/lib/minigame/shared/rankTier';
import { fetchUnoHistory, fetchUnoLeaderboard } from '@/lib/minigame/uno/api';
import { UNO_EMBLEM_URLS, UNO_MODES } from '@/lib/minigame/uno/decks';
import type {
  UnoHistoryItem,
  UnoLeaderboardFilter,
  UnoLeaderboardModeFilter,
  UnoLeaderboardResponse,
  UnoLeaderboardSort,
} from '@/lib/minigame/uno/types';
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

export interface UnoLeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const PAGE_LIMIT = 25;

const FILTER_OPTIONS: ReadonlyArray<{
  id: UnoLeaderboardFilter;
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'member', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const SORT_OPTIONS: ReadonlyArray<{ id: UnoLeaderboardSort; label: string }> = [
  { id: 'elo', label: 'ELO' },
  { id: 'wins', label: 'Trận thắng' },
  { id: 'uno_catches', label: 'Bắt UNO' },
  { id: 'mercy_kos', label: 'Mercy KO' },
  { id: 'best_round_score', label: 'Điểm ván đỉnh' },
  { id: 'best_streak', label: 'Chuỗi thắng' },
];

const EMPTY_RESPONSE: UnoLeaderboardResponse = {
  entries: [],
  myEntry: null,
  total: 0,
  mode: 'all',
  filter: 'all',
  limit: PAGE_LIMIT,
  offset: 0,
};

export function UnoLeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: UnoLeaderboardPanelProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<UnoLeaderboardModeFilter>('all');
  const [filter, setFilter] = useState<UnoLeaderboardFilter>('all');
  const [sort, setSort] = useState<UnoLeaderboardSort>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [data, setData] = useState<UnoLeaderboardResponse>(EMPTY_RESPONSE);
  const [history, setHistory] = useState<UnoHistoryItem[]>([]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchUnoLeaderboard({
        mode,
        filter,
        sort,
        search: searchQuery || undefined,
        limit: PAGE_LIMIT,
        offset,
        authToken,
      }),
      fetchUnoHistory({ limit: 8, authToken }),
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
    : guestProfile?.displayName || 'Bài Thủ Khách';
  const myElo = data.myEntry?.eloRating ?? 1200;
  const myTier = data.myEntry?.rankTier ?? computeRankTier(myElo);
  const myWinRate =
    data.myEntry?.winRate ??
    computeWinRate(data.myEntry?.wins ?? 0, data.myEntry?.matchesPlayed ?? 0);
  const crownUrl = UNO_EMBLEM_URLS.unoCrown;

  const modeOptions = [
    { id: 'all', label: t('minigame.uno.leaderboard.modeAll', 'Mọi chế độ') },
    { id: 'classic', label: t('minigame.uno.leaderboard.modeClassic', 'Classic') },
    { id: 'party', label: t('minigame.uno.leaderboard.modeParty', 'Party') },
    {
      id: 'no_mercy',
      label: t('minigame.uno.leaderboard.modeNoMercy', 'No Mercy'),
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
              toneClass: 'text-rose-700 dark:text-rose-300',
            },
            {
              label: 'Bắt UNO',
              value: String(entry.unoCatches),
              toneClass: 'text-amber-700 dark:text-amber-300',
            },
            {
              label: 'Mercy KO',
              value: String(entry.mercyKos),
              toneClass: 'text-rose-700 dark:text-rose-300',
            },
          ],
        }))
      : [];

  const historyItems: HistoryRowDisplay[] = history.map((item) => {
    const modeSpec = UNO_MODES[item.mode] ?? UNO_MODES.classic;
    return {
      id: item.id,
      badgeText: `#${item.finalRank}`,
      badgePositive: item.won,
      title: modeSpec.nameVi,
      code: item.roomCode,
      detail: `${item.finalScore} pts · ${item.turnsPlayed} lượt${item.mercyEliminated ? ' · Mercy KO' : ''}`,
      eloDelta: item.eloDelta,
    };
  });

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title={t('minigame.uno.leaderboard.title', 'Bảng Vàng Cao Thủ UNO HD')}
        subtitle={t(
          'minigame.uno.leaderboard.subtitle',
          'Xếp hạng ELO đa người chơi, số lần Bắt UNO và hạ gục Mercy KO cho Thành viên & Khách',
        )}
        trophyUrl={crownUrl}
        trophyAlt="Vương Miện Cao Thủ UNO Studio-HD"
        accent="rose"
        totalPlayers={data.total}
        loading={loading}
        onRefresh={() => void loadBoard()}
        modeOptions={modeOptions}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as UnoLeaderboardModeFilter);
        }}
        filterOptions={FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(id) => {
          setOffset(0);
          setFilter(id as UnoLeaderboardFilter);
        }}
        sortOptions={SORT_OPTIONS}
        activeSort={sort}
        onSortChange={(id) => {
          setOffset(0);
          setSort(id as UnoLeaderboardSort);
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
          'minigame.uno.leaderboard.searchPlaceholder',
          'Tìm tên người chơi...',
        )}
      />

      <LeaderboardMyRankCard
        heading={t('minigame.uno.leaderboard.yourRank', 'Thứ hạng UNO của bạn')}
        displayName={data.myEntry?.displayName ?? myDisplayName}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={data.myEntry?.rank ?? 0}
        totalPlayers={data.total}
        elo={myElo}
        rankTier={myTier}
        accent="rose"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${data.myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${data.myEntry?.wins ?? 0}/${data.myEntry?.matchesPlayed ?? 0} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Bắt UNO',
            value: String(data.myEntry?.unoCatches ?? 0),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'Mercy KO',
            value: String(data.myEntry?.mercyKos ?? 0),
            toneClass: 'text-rose-700 dark:text-rose-300',
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="rose"
        trophyUrl={crownUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {data.entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle={t(
              'minigame.uno.leaderboard.emptyOffline',
              'Chưa kết nối được máy chủ Bảng Xếp Hạng UNO',
            )}
            offlineHint={t(
              'minigame.uno.leaderboard.emptyOfflineHint',
              'Bạn vẫn có thể chơi ngay chế độ Solo vs Bot AI ngoại tuyến ở cả 3 chế độ.',
            )}
            emptyTitle={t(
              'minigame.uno.leaderboard.emptyOnline',
              'Chưa có bài thủ nào ghi danh ở bộ lọc này',
            )}
            emptyHint={t(
              'minigame.uno.leaderboard.emptyOnlineHint',
              'Hoàn thành một trận UNO để ghi danh lên Bảng Vàng ELO ngay!',
            )}
            accent="rose"
            trophyUrl={crownUrl}
            ctaLabel={
              onStartQuickPlay
                ? t('minigame.uno.leaderboard.quickPlayCta', 'Về Sảnh UNO HD')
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
                    <th className="px-4 py-3">Bài Thủ</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="px-3 py-3 text-right">Chuỗi</th>
                    <th className="px-3 py-3 text-right">Bắt UNO</th>
                    <th className="hidden px-3 py-3 text-right md:table-cell">
                      Mercy KO
                    </th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">
                      Ván Đỉnh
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
                          isMe && 'bg-rose-500/10',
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
                              accent="rose"
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                {entry.displayName}
                              </span>
                              <LeaderboardTypePill
                                playerType={entry.playerType}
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
                        <td className="font-mono px-3 py-3 text-right font-bold text-sky-700 dark:text-sky-300">
                          <span className="inline-flex items-center gap-1">
                            <Sparkles
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {entry.unoCatches}
                          </span>
                        </td>
                        <td className="font-mono hidden px-3 py-3 text-right font-bold text-rose-700 dark:text-rose-300 md:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                            {entry.mercyKos}
                          </span>
                        </td>
                        <td className="font-mono hidden px-4 py-3 text-right font-semibold text-[var(--ink-primary)] lg:table-cell">
                          {entry.bestRoundScore.toLocaleString('vi-VN')}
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
          'minigame.uno.leaderboard.historyTitle',
          'Lịch Sử Trận Đấu Gần Đây',
        )}
        emptyText={t(
          'minigame.uno.leaderboard.historyEmpty',
          'Chưa có lịch sử trận đấu nào.',
        )}
        accent="rose"
        items={historyItems}
      />
    </div>
  );
}
