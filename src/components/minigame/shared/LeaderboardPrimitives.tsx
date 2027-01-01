'use client';

import { Award, Crown, RefreshCw, Search, Trophy, Users, X } from 'lucide-react';
import React from 'react';

import {
  formatRankDisplay,
  type RankTierInfo,
} from '@/lib/minigame/shared/rankTier';
import { cn } from '@/lib/utils';

import {
  getLeaderboardAccent,
  type LeaderboardAccent,
  LeaderboardAvatar,
  LeaderboardTypePill,
  RankTierBadge,
} from '@/components/minigame/shared/LeaderboardBadges';

export {
  getLeaderboardAccent,
  type HistoryRowDisplay,
  type LeaderboardAccent,
  LeaderboardAvatar,
  LeaderboardEmptyOrSkeleton,
  LeaderboardHistorySection,
  LeaderboardPagination,
  LeaderboardTypePill,
  RankNumberBadge,
  RankTierBadge,
} from '@/components/minigame/shared/LeaderboardBadges';
export {
  type LeaderboardMobileMetric,
  LeaderboardRankedList,
  type LeaderboardRankedListProps,
  type LeaderboardRankedRowItem,
  type LeaderboardTableColumn,
} from '@/components/minigame/shared/LeaderboardRankedList';

export interface LeaderboardFilterOption {
  id: string;
  label: string;
}

export interface LeaderboardToolbarProps {
  title: string;
  subtitle: string;
  trophyUrl?: string;
  trophyAlt: string;
  accent: LeaderboardAccent;
  totalPlayers: number;
  loading: boolean;
  onRefresh: () => void;
  modeOptions?: readonly LeaderboardFilterOption[];
  activeMode?: string;
  onModeChange?: (id: string) => void;
  filterOptions: readonly LeaderboardFilterOption[];
  activeFilter: string;
  onFilterChange: (id: string) => void;
  sortOptions?: readonly LeaderboardFilterOption[];
  activeSort?: string;
  onSortChange?: (id: string) => void;
  extraControls?: React.ReactNode;
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onSearchClear?: () => void;
  searchPlaceholder?: string;
}

export function LeaderboardToolbar({
  title,
  subtitle,
  trophyUrl,
  trophyAlt,
  accent,
  totalPlayers,
  loading,
  onRefresh,
  modeOptions,
  activeMode,
  onModeChange,
  filterOptions,
  activeFilter,
  onFilterChange,
  sortOptions,
  activeSort,
  onSortChange,
  extraControls,
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  onSearchClear,
  searchPlaceholder = 'Tìm tên người chơi...',
}: LeaderboardToolbarProps) {
  const pal = getLeaderboardAccent(accent);

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-sm sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {trophyUrl ? (
            <img
              src={trophyUrl}
              alt={trophyAlt}
              width={48}
              height={48}
              className={cn(
                'h-12 w-12 shrink-0 rounded-xl border bg-gradient-to-br object-contain p-1.5 shadow-sm',
                pal.trophyBg,
              )}
            />
          ) : (
            <div
              className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
                pal.myIconBg,
              )}
            >
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
                {title}
              </h2>
              <span className="font-mono rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                {totalPlayers.toLocaleString('vi-VN')} người chơi
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--ink-secondary)]">
              {subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className={cn(
            'inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-xs font-bold text-[var(--ink-primary)] transition sm:self-auto',
            pal.hoverBorder,
          )}
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
            aria-hidden="true"
          />
          <span>Làm mới</span>
        </button>
      </div>

      {modeOptions && modeOptions.length > 0 && onModeChange ? (
        <div
          role="group"
          aria-label="Lọc theo chế độ chơi"
          className="arcade-scroll-rail mt-3 flex snap-x snap-mandatory flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] pt-3 md:flex-wrap md:overflow-visible"
        >
          {modeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={activeMode === opt.id}
              onClick={() => onModeChange(opt.id)}
              className={cn(
                'min-h-[38px] shrink-0 snap-start whitespace-nowrap rounded-xl px-3 text-xs font-extrabold transition',
                activeMode === opt.id
                  ? pal.activeBtn
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-3 xl:flex-row xl:flex-wrap xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc loại tài khoản"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1"
          >
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={activeFilter === opt.id}
                onClick={() => onFilterChange(opt.id)}
                className={cn(
                  'min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition',
                  activeFilter === opt.id
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {extraControls}

          {sortOptions && sortOptions.length > 0 && onSortChange ? (
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]">
              <span>Sắp xếp:</span>
              <select
                value={activeSort}
                onChange={(e) => onSortChange(e.target.value)}
                aria-label="Sắp xếp bảng xếp hạng"
                className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] focus:outline-none"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <form
          onSubmit={onSearchSubmit}
          className="flex w-full items-center gap-1.5 xl:w-72"
        >
          <div className="relative min-w-0 flex-1">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-3 pr-8 text-xs font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            {searchInput && onSearchClear ? (
              <button
                type="button"
                onClick={onSearchClear}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <button
            type="submit"
            aria-label="Tìm kiếm"
            className={cn(
              'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition',
              pal.activeBtn,
            )}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}

export interface MyRankMetric {
  label: string;
  value: string;
  toneClass?: string;
}

export function LeaderboardMyRankCard({
  heading,
  displayName,
  playerType,
  rank,
  totalPlayers,
  elo,
  rankTier,
  accent,
  metrics,
}: {
  heading: string;
  displayName: string;
  playerType: 'user' | 'guest';
  rank: number;
  totalPlayers?: number;
  elo: number;
  rankTier: RankTierInfo;
  accent: LeaderboardAccent;
  metrics: readonly MyRankMetric[];
}) {
  const pal = getLeaderboardAccent(accent);
  const rankLabel = formatRankDisplay(rank);

  return (
    <aside
      aria-label={heading}
      className={cn(
        'rounded-2xl border-2 bg-[var(--surface-card)] p-4 shadow-sm sm:px-5',
        pal.myBorder,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm',
              pal.myIconBg,
            )}
          >
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'text-xs font-extrabold uppercase tracking-wider',
                  pal.myTitle,
                )}
              >
                {heading}
              </span>
              <LeaderboardTypePill playerType={playerType} accent={accent} />
            </div>
            <p className="mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              {rank > 0 ? (
                <>
                  {rankLabel}
                  {totalPlayers && totalPlayers >= rank
                    ? ` / ${totalPlayers.toLocaleString('vi-VN')}`
                    : ''}{' '}
                  · {displayName}
                </>
              ) : (
                <>{displayName} · Chưa xếp hạng ở bộ lọc này</>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <RankTierBadge tier={rankTier} showProgress currentElo={elo} />
          <div className="font-mono flex flex-wrap items-center gap-4 text-xs">
            {metrics.map((m) => (
              <div key={m.label}>
                <span className="block text-[10px] uppercase text-[var(--ink-muted)]">
                  {m.label}
                </span>
                <strong
                  className={cn(
                    'text-sm text-[var(--ink-primary)]',
                    m.toneClass,
                  )}
                >
                  {m.value}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

export interface PodiumItem {
  key: string;
  rank: number;
  displayName: string;
  playerType: 'user' | 'guest';
  avatarUrl?: string | null;
  rankTier: RankTierInfo;
  stats: readonly { label: string; value: string; toneClass?: string }[];
}

export function LeaderboardPodium({
  items,
  accent,
  trophyUrl,
}: {
  items: readonly PodiumItem[];
  accent: LeaderboardAccent;
  trophyUrl?: string;
}) {
  if (items.length === 0) return null;
  // Ordered #1 -> #2 -> #3 in DOM for mobile (Champion full-width top, #2 & #3 2-col below),
  // rearranged into Olympic order (#2 left, #1 raised center, #3 right) on md+ desktop!
  const ordered: PodiumItem[] = [items[0], items[1], items[2]].filter(
    (item): item is PodiumItem => Boolean(item),
  );

  return (
    <section
      aria-label="Bục Vinh Quang Top 3"
      className="grid grid-cols-2 items-stretch gap-2.5 md:grid-cols-3 md:items-end md:gap-4"
    >
      {ordered.map((entry) => {
        const isGold = entry.rank === 1;
        const isSilver = entry.rank === 2;
        const medalClasses = isGold
          ? 'border-amber-400/85 bg-gradient-to-b from-amber-500/20 via-[var(--surface-card)] to-[var(--surface-card)] shadow-lg md:-mt-3'
          : isSilver
            ? 'border-slate-400/70 bg-gradient-to-b from-slate-400/15 via-[var(--surface-card)] to-[var(--surface-card)] shadow-sm'
            : 'border-orange-500/65 bg-gradient-to-b from-orange-500/15 via-[var(--surface-card)] to-[var(--surface-card)] shadow-sm';
        const placementClasses = isGold
          ? 'col-span-2 md:col-span-1 md:order-2'
          : isSilver
            ? 'col-span-1 md:order-1'
            : 'col-span-1 md:order-3';

        return (
          <article
            key={entry.key}
            className={cn(
              'relative flex flex-col items-center justify-between rounded-2xl border-2 text-center transition',
              isGold ? 'p-4 sm:p-5' : 'p-3 sm:p-4',
              medalClasses,
              placementClasses,
            )}
          >
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black shadow-sm sm:px-3 sm:py-1 sm:text-xs',
                isGold
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950'
                  : isSilver
                    ? 'bg-slate-300 text-slate-900'
                    : 'bg-orange-400 text-slate-950',
              )}
            >
              {isGold ? (
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Hạng #{entry.rank}
            </span>

            <div className="mt-2.5 flex w-full flex-col items-center gap-1.5">
              <div className="relative">
                <LeaderboardAvatar
                  displayName={entry.displayName}
                  playerType={entry.playerType}
                  avatarUrl={entry.avatarUrl}
                  accent={accent}
                  size={isGold ? 'lg' : 'md'}
                />
                {isGold && trophyUrl ? (
                  <img
                    src={trophyUrl}
                    alt=""
                    width={26}
                    height={26}
                    aria-hidden="true"
                    className="absolute -bottom-1 -right-2 h-7 w-7 rounded-full border border-amber-400 bg-slate-950 object-contain p-0.5"
                  />
                ) : null}
              </div>
              <h3
                className={cn(
                  'max-w-full truncate font-extrabold text-[var(--ink-primary)]',
                  isGold ? 'text-base' : 'text-xs sm:text-sm',
                )}
              >
                {entry.displayName}
              </h3>
              <div className="flex flex-wrap items-center justify-center gap-1">
                <RankTierBadge tier={entry.rankTier} size="xs" />
                {isGold ? (
                  <LeaderboardTypePill
                    playerType={entry.playerType}
                    accent={accent}
                  />
                ) : null}
              </div>
            </div>

            <div
              className={cn(
                'mt-3 grid w-full gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center',
                isGold
                  ? 'grid-cols-3 p-2.5'
                  : 'grid-cols-2 p-2 sm:grid-cols-3',
              )}
            >
              {entry.stats.slice(0, 3).map((st, sIdx) => (
                <div
                  key={st.label}
                  className={cn(
                    'min-w-0',
                    !isGold && sIdx === 2 && 'hidden sm:block',
                  )}
                >
                  <p className="truncate text-[10px] font-semibold text-[var(--ink-muted)]">
                    {st.label}
                  </p>
                  <p
                    className={cn(
                      'font-mono truncate font-black text-[var(--ink-primary)]',
                      isGold ? 'text-sm' : 'text-xs sm:text-sm',
                      st.toneClass,
                    )}
                  >
                    {st.value}
                  </p>
                </div>
              ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}
