'use client';

import { Flame } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  fetchMonopolyHistory,
  fetchMonopolyLeaderboard,
} from '@/lib/minigame/monopoly/api';
import { formatVndK } from '@/lib/minigame/monopoly/boardData';
import type {
  GuestProfile,
  LeaderboardFilter,
  LeaderboardResponse,
  LeaderboardRuleFilter,
  LeaderboardSort,
  MatchHistoryItem,
  MonopolyLeaderboardMode,
} from '@/lib/minigame/monopoly/types';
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

export interface LeaderboardPanelProps {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  refreshTrigger?: number;
  onStartQuickPlay?: () => void;
}

const PAGE_LIMIT = 25;

const MODE_OPTIONS: ReadonlyArray<{
  id: MonopolyLeaderboardMode;
  label: string;
}> = [
  { id: 'all', label: 'Mọi chế độ' },
  { id: 'solo_ai', label: 'Đấu Bot AI' },
  { id: 'online_pvp', label: 'Online PvP' },
  { id: 'online_mixed', label: 'Phòng Hỗn Hợp' },
];

const FILTER_OPTIONS: ReadonlyArray<{ id: LeaderboardFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'registered', label: 'Thành viên' },
  { id: 'guest', label: 'Khách' },
];

const RULE_OPTIONS: ReadonlyArray<{
  id: LeaderboardRuleFilter;
  label: string;
}> = [
  { id: 'official', label: 'Luật Chuẩn' },
  { id: 'all', label: 'Tất cả trận' },
];

const SORT_OPTIONS: ReadonlyArray<{ id: LeaderboardSort; label: string }> = [
  { id: 'elo', label: 'ELO' },
  { id: 'best_score', label: 'Điểm cao nhất' },
  { id: 'wins', label: 'Số trận thắng' },
  { id: 'peak_net_worth', label: 'Tài sản đỉnh' },
  { id: 'best_streak', label: 'Chuỗi thắng' },
];

const EMPTY_RESPONSE: LeaderboardResponse = {
  entries: [],
  total: 0,
  limit: PAGE_LIMIT,
  offset: 0,
  filter: 'all',
  ruleMode: 'official',
  sort: 'elo',
  myEntry: null,
};

function formatMonopolyModeLabel(mode: MatchHistoryItem['mode']): string {
  if (mode === 'online_pvp') return 'Online PvP';
  if (mode === 'online_mixed') return 'Phòng Hỗn Hợp';
  return 'Solo Bot AI';
}

export function LeaderboardPanel({
  authToken,
  isAuthenticated,
  username,
  guestProfile,
  refreshTrigger = 0,
  onStartQuickPlay,
}: LeaderboardPanelProps) {
  const [mode, setMode] = useState<MonopolyLeaderboardMode>('all');
  const [filter, setFilter] = useState<LeaderboardFilter>('all');
  const [ruleMode, setRuleMode] = useState<LeaderboardRuleFilter>('official');
  const [sort, setSort] = useState<LeaderboardSort>('elo');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [data, setData] = useState<LeaderboardResponse>(EMPTY_RESPONSE);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchMonopolyLeaderboard({
        filter,
        ruleMode,
        mode,
        sort,
        search: searchQuery || undefined,
        limit: PAGE_LIMIT,
        offset,
        authToken,
      }),
      fetchMonopolyHistory({ limit: 8, authToken }),
    ]);
    setData(lbRes.data);
    setOffline(lbRes.offline);
    setHistory(histRes.items);
    setLoading(false);
  }, [authToken, filter, mode, offset, ruleMode, searchQuery, sort]);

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
    : guestProfile?.displayName || 'Khách Tỷ Phú';
  const myElo = data.myEntry?.elo ?? guestProfile?.stats?.elo ?? 1200;
  const myTier = data.myEntry?.rankTier ?? computeRankTier(myElo);
  const myWins = data.myEntry?.wins ?? guestProfile?.stats?.wins ?? 0;
  const myGames =
    data.myEntry?.gamesPlayed ?? guestProfile?.stats?.gamesPlayed ?? 0;
  const myWinRate =
    data.myEntry?.winRate ?? computeWinRate(myWins, myGames);

  const trophyUrl = '/minigames/monopoly/trophy-gold.webp';

  const podiumItems: PodiumItem[] =
    offset === 0
      ? data.entries.slice(0, 3).map((entry) => ({
          key: `${entry.playerType}-${entry.playerId}`,
          rank: entry.rank,
          displayName: entry.displayName,
          playerType: entry.playerType,
          avatarUrl: entry.avatarUrl,
          rankTier: entry.rankTier ?? computeRankTier(entry.elo),
          stats: [
            {
              label: 'ELO',
              value: String(entry.elo),
              toneClass: 'text-emerald-700 dark:text-emerald-300',
            },
            {
              label: 'Điểm Cao',
              value: entry.bestScore.toLocaleString('vi-VN'),
              toneClass: 'text-amber-700 dark:text-amber-300',
            },
            {
              label: 'Tỷ Lệ Thắng',
              value: `${Math.round(entry.winRate)}%`,
            },
          ],
        }))
      : [];

  const historyItems: HistoryRowDisplay[] = history.map((item) => ({
    id: item.matchId,
    badgeText: `#${item.myPlacement}`,
    badgePositive: item.myPlacement === 1,
    title: `${formatMonopolyModeLabel(item.mode)} (${item.ruleMode === 'official' ? 'Chuẩn' : 'Luật Nhà'})`,
    code: item.roomCode,
    detail: `Điểm: ${item.myScore.toLocaleString('vi-VN')} · Tài sản: ${formatVndK(item.myNetWorth)} · ${item.totalTurns} lượt`,
    eloDelta: item.myEloDelta,
  }));

  return (
    <div className="space-y-6 pb-4">
      <LeaderboardToolbar
        title="Bảng Vàng Tỷ Phú Việt Nam"
        subtitle="Xếp hạng thời gian thực theo ELO, điểm đỉnh và tài sản cho cả Thành viên & Khách"
        trophyUrl={trophyUrl}
        trophyAlt="Cúp Bảng Xếp Hạng Ai Là Tỷ Phú?"
        accent="emerald"
        totalPlayers={data.total}
        loading={loading}
        onRefresh={() => void loadLeaderboard()}
        modeOptions={MODE_OPTIONS}
        activeMode={mode}
        onModeChange={(id) => {
          setOffset(0);
          setMode(id as MonopolyLeaderboardMode);
        }}
        filterOptions={FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(id) => {
          setOffset(0);
          setFilter(id as LeaderboardFilter);
        }}
        sortOptions={SORT_OPTIONS}
        activeSort={sort}
        onSortChange={(id) => {
          setOffset(0);
          setSort(id as LeaderboardSort);
        }}
        extraControls={
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1">
            {RULE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={ruleMode === opt.id}
                onClick={() => {
                  setOffset(0);
                  setRuleMode(opt.id);
                }}
                className={cn(
                  'min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition',
                  ruleMode === opt.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearchSubmit}
        onSearchClear={() => {
          setSearchInput('');
          setSearchQuery('');
          setOffset(0);
        }}
        searchPlaceholder="Tìm tên Tỷ Phú..."
      />

      <LeaderboardMyRankCard
        heading="Thứ hạng của bạn"
        displayName={data.myEntry?.displayName ?? myDisplayName}
        playerType={isAuthenticated ? 'user' : 'guest'}
        rank={data.myEntry?.rank ?? 0}
        totalPlayers={data.total}
        elo={myElo}
        rankTier={myTier}
        accent="emerald"
        metrics={[
          {
            label: 'ELO / Đỉnh',
            value: `${myElo}/${data.myEntry?.peakElo ?? myElo}`,
            toneClass: 'text-emerald-700 dark:text-emerald-300',
          },
          {
            label: 'Điểm Cao',
            value: (
              data.myEntry?.bestScore ??
              guestProfile?.stats?.bestScore ??
              0
            ).toLocaleString('vi-VN'),
            toneClass: 'text-amber-700 dark:text-amber-300',
          },
          {
            label: 'Thắng / Trận',
            value: `${myWins}/${myGames} (${myWinRate.toFixed(0)}%)`,
          },
          {
            label: 'Chuỗi Đỉnh',
            value: String(data.myEntry?.bestStreak ?? 0),
          },
        ]}
      />

      <LeaderboardPodium
        items={podiumItems}
        accent="emerald"
        trophyUrl={trophyUrl}
      />

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {data.entries.length === 0 ? (
          <LeaderboardEmptyOrSkeleton
            loading={loading}
            offline={offline}
            offlineTitle="Chưa kết nối được máy chủ Bảng Xếp Hạng"
            offlineHint="Bạn vẫn có thể chơi ngay chế độ Bot AI ngoại tuyến với 100% luật chuẩn. Kết quả online sẽ tự đồng bộ khi có mạng."
            emptyTitle="Chưa có trận đấu nào trong bộ lọc này"
            emptyHint="Hãy trở thành Tỷ Phú đầu tiên ghi danh trên bảng xếp hạng bằng một chiến thắng ngay hôm nay!"
            accent="emerald"
            trophyUrl={trophyUrl}
            ctaLabel={onStartQuickPlay ? 'Vào Sảnh Chơi Ngay' : undefined}
            onStartQuickPlay={onStartQuickPlay}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    <th className="px-4 py-3">Hạng</th>
                    <th className="px-4 py-3">Người Chơi</th>
                    <th className="px-3 py-3 text-right">ELO</th>
                    <th className="px-3 py-3 text-right">Điểm Cao</th>
                    <th className="px-3 py-3 text-right">Tài Sản Đỉnh</th>
                    <th className="px-3 py-3 text-right">Thắng / Trận</th>
                    <th className="px-3 py-3 text-right">Tỷ Lệ</th>
                    <th className="hidden px-3 py-3 text-right md:table-cell">
                      Chuỗi
                    </th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">
                      Loại Đối Thủ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {data.entries.map((entry) => {
                    const isMe =
                      data.myEntry &&
                      data.myEntry.playerId === entry.playerId &&
                      data.myEntry.playerType === entry.playerType;
                    const tier = entry.rankTier ?? computeRankTier(entry.elo);
                    return (
                      <tr
                        key={`${entry.playerType}-${entry.playerId}`}
                        className={cn(
                          'hover:bg-[var(--surface-elevated)]/70 transition',
                          isMe && 'bg-emerald-500/10',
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
                              accent="emerald"
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="max-w-[160px] truncate font-bold text-[var(--ink-primary)]">
                                  {entry.displayName}
                                </span>
                                <LeaderboardTypePill
                                  playerType={entry.playerType}
                                  accent="emerald"
                                />
                                <RankTierBadge tier={tier} size="xs" />
                                {isMe ? (
                                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                    Bạn
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-extrabold text-emerald-700 dark:text-emerald-300">
                          {entry.elo}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                          {entry.bestScore.toLocaleString('vi-VN')}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-semibold text-[var(--ink-primary)]">
                          {formatVndK(entry.peakNetWorth)}
                        </td>
                        <td className="font-mono px-3 py-3 text-right text-[var(--ink-secondary)]">
                          {entry.wins}/{entry.gamesPlayed}
                        </td>
                        <td className="font-mono px-3 py-3 text-right font-bold text-[var(--ink-primary)]">
                          {entry.winRate.toFixed(1)}%
                        </td>
                        <td className="font-mono hidden px-3 py-3 text-right font-bold text-amber-700 dark:text-amber-300 md:table-cell">
                          {entry.currentStreak ?? 0}
                        </td>
                        <td className="font-mono hidden px-4 py-3 text-right text-[var(--ink-secondary)] lg:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Flame
                              className="h-3.5 w-3.5 text-rose-500"
                              aria-hidden="true"
                            />
                            {entry.bankruptciesInflicted}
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
        emptyText="Chưa có lịch sử trận đấu Tỷ Phú nào."
        accent="emerald"
        items={historyItems}
      />
    </div>
  );
}
