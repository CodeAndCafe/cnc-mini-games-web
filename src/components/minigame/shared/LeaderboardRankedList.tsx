'use client';

import { Sparkles } from 'lucide-react';
import React from 'react';

import type { RankTierInfo } from '@/lib/minigame/shared/rankTier';
import { cn } from '@/lib/utils';

import {
  type LeaderboardAccent,
  getLeaderboardAccent,
  LeaderboardAvatar,
  LeaderboardPagination,
  LeaderboardTypePill,
  RankNumberBadge,
  RankTierBadge,
} from '@/components/minigame/shared/LeaderboardBadges';

export interface LeaderboardTableColumn {
  key: string;
  label: string;
  responsiveClass?: string;
}

export interface LeaderboardMobileMetric {
  label: string;
  value: React.ReactNode;
  toneClass?: string;
}

export interface LeaderboardRankedRowItem {
  key: string;
  rank: number;
  displayName: string;
  playerType: 'user' | 'guest';
  avatarUrl?: string | null;
  rankTier: RankTierInfo;
  isMe: boolean;
  primaryMetric: {
    label: string;
    value: string;
    toneClass?: string;
  };
  mobileMetrics: readonly LeaderboardMobileMetric[];
  mobileAction?: React.ReactNode;
  cells: Record<string, React.ReactNode>;
}

export interface LeaderboardRankedListProps {
  accent: LeaderboardAccent;
  playerColumnLabel: string;
  columns: readonly LeaderboardTableColumn[];
  rows: readonly LeaderboardRankedRowItem[];
  sectionBadge?: string;
  allOnPodiumMessage?: string;
  total: number;
  limit: number;
  offset: number;
  loading: boolean;
  onOffsetChange: (nextOffset: number) => void;
}

export function LeaderboardRankedList({
  accent,
  playerColumnLabel,
  columns,
  rows,
  sectionBadge,
  allOnPodiumMessage = 'Toàn bộ cao thủ hiện tại đã được vinh danh trên Bục Vinh Quang ở trên.',
  total,
  limit,
  offset,
  loading,
  onOffsetChange,
}: LeaderboardRankedListProps) {
  const pal = getLeaderboardAccent(accent);

  if (rows.length === 0) {
    return (
      <>
        <div className="flex items-center justify-center gap-2 px-4 py-6 text-center text-xs font-semibold text-[var(--ink-secondary)]">
          <Sparkles className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
          <span>{allOnPodiumMessage}</span>
        </div>
        <LeaderboardPagination
          total={total}
          limit={limit}
          offset={offset}
          loading={loading}
          onOffsetChange={onOffsetChange}
        />
      </>
    );
  }

  return (
    <>
      {sectionBadge ? (
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-2.5">
          <span className="text-[11px] font-black uppercase tracking-wider text-[var(--ink-secondary)]">
            {sectionBadge}
          </span>
          <span className="font-mono text-[11px] font-bold text-[var(--ink-muted)]">
            {rows.length} người chơi
          </span>
        </div>
      ) : null}

      {/* Mobile Ranked Cards (< md): zero horizontal scrolling */}
      <div className="space-y-2.5 p-3 md:hidden">
        {rows.map((row) => (
          <article
            key={row.key}
            className={cn(
              'rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 shadow-xs transition',
              row.isMe && cn('border-l-4', pal.rowBorderAccent, pal.rowHighlight),
            )}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <RankNumberBadge rank={row.rank} />
                <LeaderboardAvatar
                  displayName={row.displayName}
                  playerType={row.playerType}
                  avatarUrl={row.avatarUrl}
                  accent={accent}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
                      {row.displayName}
                    </span>
                    {row.isMe ? (
                      <span
                        className={cn(
                          'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black',
                          pal.youChip,
                        )}
                      >
                        Bạn
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <RankTierBadge tier={row.rankTier} size="xs" />
                    <LeaderboardTypePill
                      playerType={row.playerType}
                      accent={accent}
                    />
                  </div>
                </div>
              </div>

              <div className="font-mono shrink-0 text-right">
                <span className="block text-[10px] font-semibold uppercase text-[var(--ink-muted)]">
                  {row.primaryMetric.label}
                </span>
                <strong
                  className={cn(
                    'text-base font-black text-[var(--ink-primary)]',
                    row.primaryMetric.toneClass,
                  )}
                >
                  {row.primaryMetric.value}
                </strong>
              </div>
            </div>

            {row.mobileMetrics.length > 0 ? (
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-2 text-center">
                {row.mobileMetrics.slice(0, 3).map((metric) => (
                  <div key={metric.label} className="min-w-0">
                    <span className="block truncate text-[10px] font-semibold text-[var(--ink-muted)]">
                      {metric.label}
                    </span>
                    <span
                      className={cn(
                        'font-mono mt-0.5 inline-flex items-center justify-center gap-0.5 text-xs font-extrabold text-[var(--ink-primary)]',
                        metric.toneClass,
                      )}
                    >
                      {metric.value}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {row.mobileAction ? (
              <div className="mt-2 flex justify-end">{row.mobileAction}</div>
            ) : null}
          </article>
        ))}
      </div>

      {/* Desktop Ranked Table (>= md) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-xs lg:text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              <th className="w-16 px-4 py-3">Hạng</th>
              <th className="px-4 py-3">{playerColumnLabel}</th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn('px-3 py-3 text-right', col.responsiveClass)}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {rows.map((row) => (
              <tr
                key={row.key}
                className={cn(
                  'transition hover:bg-[var(--surface-elevated)]',
                  row.isMe &&
                    cn('border-l-4', pal.rowBorderAccent, pal.rowHighlight),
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
                      avatarUrl={row.avatarUrl}
                      accent={accent}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="max-w-[180px] truncate font-bold text-[var(--ink-primary)]">
                          {row.displayName}
                        </span>
                        <LeaderboardTypePill
                          playerType={row.playerType}
                          accent={accent}
                        />
                        <RankTierBadge tier={row.rankTier} size="xs" />
                        {row.isMe ? (
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 text-[10px] font-black',
                              pal.youChip,
                            )}
                          >
                            Bạn
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </td>
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'font-mono px-3 py-3 text-right',
                      col.responsiveClass,
                    )}
                  >
                    {row.cells[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <LeaderboardPagination
        total={total}
        limit={limit}
        offset={offset}
        loading={loading}
        onOffsetChange={onOffsetChange}
      />
    </>
  );
}
