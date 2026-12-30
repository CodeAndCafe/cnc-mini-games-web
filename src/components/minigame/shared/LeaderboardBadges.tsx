'use client';

import {
  ChevronLeft,
  ChevronRight,
  History,
  Play,
  ShieldCheck,
  Trophy,
  User,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  type RankTierInfo,
  getRankTierVisual,
} from '@/lib/minigame/shared/rankTier';
import { cn } from '@/lib/utils';

export type LeaderboardAccent =
  | 'emerald'
  | 'sky'
  | 'rose'
  | 'orange'
  | 'amber'
  | 'violet';

export interface AccentPalette {
  activeBtn: string;
  hoverBorder: string;
  myBorder: string;
  myTitle: string;
  myIconBg: string;
  userAvatar: string;
  userPill: string;
  eloText: string;
  rowHighlight: string;
  rowBorderAccent: string;
  youChip: string;
  ctaBtn: string;
  historyIcon: string;
  trophyBg: string;
}

const ACCENT_MAP: Record<LeaderboardAccent, AccentPalette> = {
  emerald: {
    activeBtn: 'bg-emerald-600 text-white shadow-sm',
    hoverBorder: 'hover:border-emerald-500/50',
    myBorder: 'border-emerald-500/45',
    myTitle: 'text-emerald-700 dark:text-emerald-300',
    myIconBg: 'from-emerald-600 to-amber-500',
    userAvatar: 'border-emerald-500/60 from-emerald-600 to-teal-700 text-white',
    userPill:
      'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    eloText: 'text-emerald-700 dark:text-emerald-300',
    rowHighlight: 'bg-emerald-500/10',
    rowBorderAccent: 'border-l-emerald-500',
    youChip: 'bg-emerald-600 text-white',
    ctaBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    historyIcon: 'text-emerald-500',
    trophyBg: 'from-emerald-950 to-slate-950 border-amber-500/40',
  },
  sky: {
    activeBtn: 'bg-sky-600 text-white shadow-sm',
    hoverBorder: 'hover:border-sky-500/50',
    myBorder: 'border-sky-500/45',
    myTitle: 'text-sky-700 dark:text-sky-300',
    myIconBg: 'from-sky-600 to-indigo-600',
    userAvatar: 'border-sky-400/70 from-sky-600 to-indigo-700 text-white',
    userPill: 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300',
    eloText: 'text-sky-700 dark:text-sky-300',
    rowHighlight: 'bg-sky-500/10',
    rowBorderAccent: 'border-l-sky-500',
    youChip: 'bg-sky-600 text-white',
    ctaBtn: 'bg-sky-600 hover:bg-sky-700 text-white',
    historyIcon: 'text-sky-500',
    trophyBg: 'from-sky-950 to-indigo-950 border-amber-400/45',
  },
  rose: {
    activeBtn: 'bg-rose-600 text-white shadow-sm',
    hoverBorder: 'hover:border-rose-500/50',
    myBorder: 'border-rose-500/45',
    myTitle: 'text-rose-700 dark:text-rose-300',
    myIconBg: 'from-rose-600 to-amber-500',
    userAvatar: 'border-rose-400/70 from-rose-600 to-amber-600 text-white',
    userPill:
      'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300',
    eloText: 'text-rose-700 dark:text-rose-300',
    rowHighlight: 'bg-rose-500/10',
    rowBorderAccent: 'border-l-rose-500',
    youChip: 'bg-rose-600 text-white',
    ctaBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
    historyIcon: 'text-rose-500',
    trophyBg: 'from-rose-950 to-slate-950 border-amber-400/50',
  },
  orange: {
    activeBtn: 'bg-orange-600 text-white shadow-sm',
    hoverBorder: 'hover:border-orange-500/50',
    myBorder: 'border-orange-500/45',
    myTitle: 'text-orange-700 dark:text-orange-300',
    myIconBg: 'from-orange-600 to-amber-500',
    userAvatar: 'border-orange-400/70 from-orange-600 to-red-600 text-white',
    userPill:
      'border-orange-500/40 bg-orange-500/15 text-orange-700 dark:text-orange-300',
    eloText: 'text-orange-700 dark:text-orange-300',
    rowHighlight: 'bg-orange-500/10',
    rowBorderAccent: 'border-l-orange-500',
    youChip: 'bg-orange-600 text-white',
    ctaBtn: 'bg-orange-600 hover:bg-orange-700 text-white',
    historyIcon: 'text-orange-500',
    trophyBg: 'from-orange-950 to-slate-950 border-orange-400/50',
  },
  amber: {
    activeBtn: 'bg-amber-500 text-slate-950 shadow-sm',
    hoverBorder: 'hover:border-amber-500/50',
    myBorder: 'border-amber-500/45',
    myTitle: 'text-amber-700 dark:text-amber-300',
    myIconBg: 'from-amber-500 to-orange-600',
    userAvatar:
      'border-amber-400/70 from-amber-500 to-orange-600 text-slate-950',
    userPill:
      'border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200',
    eloText: 'text-amber-700 dark:text-amber-300',
    rowHighlight: 'bg-amber-500/10',
    rowBorderAccent: 'border-l-amber-500',
    youChip: 'bg-amber-500 text-slate-950',
    ctaBtn: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    historyIcon: 'text-amber-500',
    trophyBg: 'from-amber-950 to-slate-950 border-amber-400/50',
  },
  violet: {
    activeBtn: 'bg-violet-600 text-white shadow-sm',
    hoverBorder: 'hover:border-violet-500/50',
    myBorder: 'border-violet-500/45',
    myTitle: 'text-violet-700 dark:text-violet-300',
    myIconBg: 'from-violet-600 to-purple-600',
    userAvatar:
      'border-violet-400/70 from-violet-600 to-purple-700 text-white',
    userPill:
      'border-violet-500/40 bg-violet-500/15 text-violet-700 dark:text-violet-300',
    eloText: 'text-violet-700 dark:text-violet-300',
    rowHighlight: 'bg-violet-500/10',
    rowBorderAccent: 'border-l-violet-500',
    youChip: 'bg-violet-600 text-white',
    ctaBtn: 'bg-violet-600 hover:bg-violet-700 text-white',
    historyIcon: 'text-violet-500',
    trophyBg: 'from-violet-950 to-slate-950 border-amber-400/45',
  },
};

export function getLeaderboardAccent(accent: LeaderboardAccent): AccentPalette {
  return ACCENT_MAP[accent];
}

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'CC';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function RankTierBadge({
  tier,
  size = 'sm',
  showProgress = false,
  currentElo,
}: {
  tier: RankTierInfo;
  size?: 'xs' | 'sm';
  showProgress?: boolean;
  currentElo?: number;
}) {
  const vis = getRankTierVisual(tier.id);
  return (
    <div
      className={cn(
        'inline-flex flex-col gap-1',
        showProgress && 'min-w-[118px]',
      )}
    >
      <span
        className={cn(
          'inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full border font-extrabold',
          size === 'xs'
            ? 'px-1.5 py-0.5 text-[10px]'
            : 'px-2 py-0.5 text-[11px]',
          vis.badgeClass,
        )}
      >
        <span
          className={cn('h-1.5 w-1.5 rounded-full', vis.dotClass)}
          aria-hidden="true"
        />
        <span>{tier.labelVi}</span>
      </span>
      {showProgress ? (
        <div className="space-y-0.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-white/10">
            <div
              className={cn('h-full rounded-full transition-all', vis.barClass)}
              style={{ width: `${tier.progressPct}%` }}
            />
          </div>
          <p className="font-mono text-[10px] text-[var(--ink-muted)]">
            {tier.nextTierElo
              ? `${currentElo ?? tier.minElo}/${tier.nextTierElo} (${tier.progressPct}%)`
              : 'Bậc cao nhất'}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function LeaderboardAvatar({
  displayName,
  playerType,
  avatarUrl,
  accent,
  size = 'md',
}: {
  displayName: string;
  playerType: 'user' | 'guest';
  avatarUrl?: string | null;
  accent: LeaderboardAccent;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const pal = ACCENT_MAP[accent];
  const dim =
    size === 'lg'
      ? 'h-14 w-14 text-base'
      : size === 'sm'
        ? 'h-9 w-9 text-xs'
        : 'h-11 w-11 text-sm';

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={displayName}
        width={size === 'lg' ? 56 : size === 'sm' ? 36 : 44}
        height={size === 'lg' ? 56 : size === 'sm' ? 36 : 44}
        onError={() => setImgFailed(true)}
        className={cn(
          dim,
          'shrink-0 rounded-full border-2 border-amber-400/60 object-cover shadow-sm',
        )}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        dim,
        'inline-flex shrink-0 items-center justify-center rounded-full border-2 bg-gradient-to-br font-black shadow-sm',
        playerType === 'user'
          ? pal.userAvatar
          : 'border-amber-400/70 from-amber-500 to-orange-600 text-slate-950',
      )}
    >
      {getInitials(displayName)}
    </span>
  );
}

export function LeaderboardTypePill({
  playerType,
  accent,
}: {
  playerType: 'user' | 'guest';
  accent: LeaderboardAccent;
}) {
  const pal = ACCENT_MAP[accent];
  if (playerType === 'user') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold',
          pal.userPill,
        )}
      >
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Thành viên
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
      <User className="h-3 w-3" aria-hidden="true" />
      Khách
    </span>
  );
}

export function RankNumberBadge({ rank }: { rank: number }) {
  return (
    <span
      className={cn(
        'font-mono inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold',
        rank === 1
          ? 'bg-amber-400 text-slate-950'
          : rank === 2
            ? 'bg-slate-300 text-slate-900'
            : rank === 3
              ? 'bg-orange-400 text-slate-950'
              : 'text-[var(--ink-secondary)]',
      )}
    >
      {rank > 0 ? rank : '--'}
    </span>
  );
}

export function LeaderboardEmptyOrSkeleton({
  loading,
  offline,
  offlineTitle,
  offlineHint,
  emptyTitle,
  emptyHint,
  accent,
  trophyUrl,
  ctaLabel,
  onStartQuickPlay,
}: {
  loading: boolean;
  offline: boolean;
  offlineTitle: string;
  offlineHint: string;
  emptyTitle: string;
  emptyHint: string;
  accent: LeaderboardAccent;
  trophyUrl?: string;
  ctaLabel?: string;
  onStartQuickPlay?: () => void;
}) {
  const pal = ACCENT_MAP[accent];

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Đang tải bảng xếp hạng"
        className="space-y-2.5 p-4"
      >
        {[1, 2, 3, 4, 5].map((slot) => (
          <div
            key={slot}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3"
          >
            <div className="flex items-center gap-3">
              <div className="h-7 w-7 animate-pulse rounded-lg bg-slate-200/80 dark:bg-white/10" />
              <div className="h-9 w-9 animate-pulse rounded-full bg-slate-200/80 dark:bg-white/10" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200/80 dark:bg-white/10" />
                <div className="h-2.5 w-20 animate-pulse rounded bg-slate-200/80 dark:bg-white/10" />
              </div>
            </div>
            <div className="h-5 w-16 animate-pulse rounded-md bg-slate-200/80 dark:bg-white/10" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      {trophyUrl ? (
        <img
          src={trophyUrl}
          alt={emptyTitle}
          width={64}
          height={64}
          className={cn(
            'h-16 w-16 rounded-2xl border bg-gradient-to-br object-contain p-1.5 shadow-md',
            pal.trophyBg,
          )}
        />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
          <Trophy className="h-7 w-7" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-extrabold text-[var(--ink-primary)]">
        {offline ? offlineTitle : emptyTitle}
      </h3>
      <p className="max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
        {offline ? offlineHint : emptyHint}
      </p>
      {onStartQuickPlay && ctaLabel ? (
        <button
          type="button"
          onClick={onStartQuickPlay}
          className={cn(
            'mt-1 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-extrabold shadow-sm transition',
            pal.ctaBtn,
          )}
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>{ctaLabel}</span>
        </button>
      ) : null}
    </div>
  );
}

export function LeaderboardPagination({
  total,
  limit,
  offset,
  loading,
  onOffsetChange,
}: {
  total: number;
  limit: number;
  offset: number;
  loading: boolean;
  onOffsetChange: (nextOffset: number) => void;
}) {
  if (total <= limit) return null;
  const start = offset + 1;
  const end = Math.min(total, offset + limit);
  const canPrev = offset > 0;
  const canNext = offset + limit < total;

  return (
    <div className="bg-[var(--surface-elevated)]/60 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-4 py-3 text-xs">
      <span className="font-mono font-semibold text-[var(--ink-secondary)]">
        Hiển thị {start}-{end} / {total.toLocaleString('vi-VN')}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!canPrev || loading}
          onClick={() => onOffsetChange(Math.max(0, offset - limit))}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 font-bold text-[var(--ink-primary)] disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Trang trước</span>
        </button>
        <button
          type="button"
          disabled={!canNext || loading}
          onClick={() => onOffsetChange(offset + limit)}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 font-bold text-[var(--ink-primary)] disabled:opacity-40"
        >
          <span>Trang sau</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export interface HistoryRowDisplay {
  id: string;
  badgeText: string;
  badgePositive: boolean;
  title: string;
  code?: string;
  detail: string;
  eloDelta: number;
}

export function LeaderboardHistorySection({
  title = 'Lịch Sử Trận Đấu Gần Đây',
  emptyText = 'Chưa có lịch sử trận đấu nào.',
  accent,
  items,
}: {
  title?: string;
  emptyText?: string;
  accent: LeaderboardAccent;
  items: readonly HistoryRowDisplay[];
}) {
  const pal = ACCENT_MAP[accent];

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-2">
        <History
          className={cn('h-4 w-4', pal.historyIcon)}
          aria-hidden="true"
        />
        <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
          {title}
        </h3>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-[var(--ink-secondary)]">{emptyText}</p>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 text-[10px] font-black text-white',
                      item.badgePositive ? 'bg-emerald-600' : 'bg-slate-600',
                    )}
                  >
                    {item.badgeText}
                  </span>
                  <span className="truncate font-extrabold text-[var(--ink-primary)]">
                    {item.title}
                  </span>
                  {item.code ? (
                    <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                      {item.code}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate text-[11px] text-[var(--ink-secondary)]">
                  {item.detail}
                </p>
              </div>
              <span
                className={cn(
                  'font-mono shrink-0 rounded-lg px-2 py-1 text-xs font-black',
                  item.eloDelta >= 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
                )}
              >
                {item.eloDelta >= 0 ? `+${item.eloDelta}` : item.eloDelta} ELO
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
