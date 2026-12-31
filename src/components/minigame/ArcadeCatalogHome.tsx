'use client';

import {
  ArrowRight,
  Gamepad2,
  Lock,
  LogIn,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameCatalogEntry,
  type MiniGameCategory,
  type MiniGameSlug,
  getVisibleMiniGameCatalog,
  isAuthRequiredMiniGame,
  MINIGAME_BY_SLUG,
} from '@/lib/minigame/registry';
import type {
  ArcadeLobbySummary,
  ArcadeMyRoomItem,
} from '@/lib/minigame/shared/lobbyApi';
import {
  formatLobbyLiveSummary,
  formatRoomDisplayName,
} from '@/lib/minigame/shared/roomFormatting';
import { cn } from '@/lib/utils';

import { ArcadeGlobalLeaderboard } from '@/components/minigame/ArcadeGlobalLeaderboard';

type CatalogFilterId = 'all' | MiniGameCategory;

const CATALOG_FILTERS: ReadonlyArray<{
  id: CatalogFilterId;
  labelVi: string;
}> = [
  { id: 'all', labelVi: 'Tất cả' },
  { id: 'board', labelVi: 'Cờ & Bàn Cờ' },
  { id: 'card', labelVi: 'Bài & Chiến Thuật' },
  { id: 'action', labelVi: 'Hành Động & Boss' },
];

function getToneClasses(tone: MiniGameCatalogEntry['accentTone']) {
  switch (tone) {
    case 'sky':
      return {
        hoverBorder: 'hover:border-sky-500/70 hover:shadow-sky-500/15',
        badge: 'bg-sky-600/95 text-white',
        cta: 'bg-sky-600 text-white group-hover:bg-sky-500',
      };
    case 'rose':
      return {
        hoverBorder: 'hover:border-rose-500/70 hover:shadow-rose-500/15',
        badge: 'bg-rose-600/95 text-white',
        cta: 'bg-rose-600 text-white group-hover:bg-rose-500',
      };
    case 'orange':
      return {
        hoverBorder: 'hover:border-orange-500/70 hover:shadow-orange-500/15',
        badge: 'bg-orange-600/95 text-white',
        cta: 'bg-orange-600 text-white group-hover:bg-orange-500',
      };
    case 'amber':
      return {
        hoverBorder: 'hover:border-amber-500/75 hover:shadow-amber-500/15',
        badge: 'bg-amber-500/95 text-slate-950',
        cta: 'bg-amber-500 text-slate-950 group-hover:bg-amber-400',
      };
    case 'violet':
      return {
        hoverBorder: 'hover:border-violet-500/75 hover:shadow-violet-500/15',
        badge: 'bg-violet-600/95 text-white',
        cta: 'bg-violet-600 text-white group-hover:bg-violet-500',
      };
    default:
      return {
        hoverBorder: 'hover:border-emerald-500/70 hover:shadow-emerald-500/15',
        badge: 'bg-emerald-600/95 text-white',
        cta: 'bg-emerald-600 text-white group-hover:bg-emerald-500',
      };
  }
}

export interface ArcadeCatalogHomeProps {
  onSelectGame: (slug: MiniGameSlug) => void;
  onOpenGameLeaderboard?: (slug: MiniGameSlug) => void;
  onRejoinRoom?: (item: ArcadeMyRoomItem) => void;
  lobbySummary?: ArcadeLobbySummary | null;
  authToken?: string;
  isAuthenticated?: boolean;
  username?: string;
  guestProfile?: GuestProfile | null;
  leaderboardRefreshKey?: number;
  initialView?: 'games' | 'leaderboard';
}

export function ArcadeCatalogHome({
  onSelectGame,
  onOpenGameLeaderboard,
  onRejoinRoom,
  lobbySummary,
  authToken,
  isAuthenticated = false,
  username,
  guestProfile = null,
  leaderboardRefreshKey = 0,
  initialView = 'games',
}: ArcadeCatalogHomeProps) {
  const [view, setView] = useState<'games' | 'leaderboard'>(initialView);
  const [filter, setFilter] = useState<CatalogFilterId>('all');

  const catalog = useMemo(
    () => getVisibleMiniGameCatalog(isAuthenticated),
    [isAuthenticated],
  );

  const counts = useMemo(() => {
    const map: Record<CatalogFilterId, number> = {
      all: catalog.length,
      board: 0,
      card: 0,
      action: 0,
    };
    for (const entry of catalog) {
      map[entry.category] += 1;
    }
    return map;
  }, [catalog]);

  const activeFilter: CatalogFilterId =
    filter === 'all' || counts[filter] > 0 ? filter : 'all';

  const visibleFilters = useMemo(
    () =>
      CATALOG_FILTERS.filter((item) => item.id === 'all' || counts[item.id] > 0),
    [counts],
  );

  const visibleGames = useMemo(() => {
    if (activeFilter === 'all') return catalog;
    return catalog.filter((entry) => entry.category === activeFilter);
  }, [activeFilter, catalog]);

  const visibleMyRooms = useMemo(() => {
    const list = lobbySummary?.myRooms ?? [];
    if (isAuthenticated) return list;
    return list.filter((rm) => !isAuthRequiredMiniGame(rm.game));
  }, [isAuthenticated, lobbySummary?.myRooms]);

  return (
    <section
      aria-label="Danh sách Mini-Games Code & Cafe"
      className="space-y-5"
    >
      {/* Arcade Welcome Header & Category Filters */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Code &amp; Cafe Mini-Games Arcade</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              Chọn Trò Chơi Để Bắt Đầu
            </h1>
            <p className="max-w-2xl text-sm text-[var(--ink-secondary)]">
              Trọn bộ {catalog.length} tựa game giải trí kinh điển hỗ trợ đấu
              Bot AI ngoại tuyến, lập phòng Online thời gian thực và lưu Bảng
              Vàng ELO chung một tài khoản.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1.5">
              <Gamepad2
                className="h-3.5 w-3.5 text-amber-500"
                aria-hidden="true"
              />
              <span>{catalog.length} Mini-Games</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1.5">
              <Users
                className="h-3.5 w-3.5 text-emerald-500"
                aria-hidden="true"
              />
              <span>Solo AI &amp; PvP Online</span>
            </span>
            <button
              type="button"
              onClick={() => setView('leaderboard')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-amber-800 transition hover:bg-amber-500/20 dark:text-amber-300"
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bảng Vàng ELO</span>
            </button>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div
            role="tablist"
            aria-label="Chuyển giữa danh sách trò chơi và Bảng Vàng Tổng"
            className="inline-flex items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === 'games'}
              onClick={() => setView('games')}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-black transition',
                view === 'games'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Gamepad2 className="h-4 w-4" aria-hidden="true" />
              <span>Khám Phá {catalog.length} Game</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'leaderboard'}
              onClick={() => setView('leaderboard')}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-black transition',
                view === 'leaderboard'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span>Bảng Vàng Tổng</span>
            </button>
          </div>

          {view === 'games' && visibleFilters.length > 2 ? (
            <div
              role="group"
              aria-label="Lọc danh sách trò chơi theo thể loại"
              className="flex flex-wrap items-center gap-2"
            >
              {visibleFilters.map((item) => {
                const active = activeFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.id)}
                    className={cn(
                      'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold transition',
                      active
                        ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-amber-500/50',
                    )}
                  >
                    <span>{item.labelVi}</span>
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[10px] font-black',
                        active
                          ? 'bg-slate-950/15 text-slate-950'
                          : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                      )}
                    >
                      {counts[item.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {view === 'leaderboard' ? (
        <ArcadeGlobalLeaderboard
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onOpenGameLeaderboard={onOpenGameLeaderboard ?? onSelectGame}
          onBackToGames={() => setView('games')}
        />
      ) : (
        <div className="space-y-4">
          {/* Compact Quick-Rejoin Banner for User's Active / Waiting Rooms */}
          {visibleMyRooms.length > 0 ? (
            <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 p-3.5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-200">
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  Phòng Của Bạn Đang Mở ({visibleMyRooms.length})
                </span>
                <span className="text-[11px] font-semibold text-emerald-900/80 dark:text-emerald-200/80">
                  Nhấn để quay lại phòng ngay lập tức
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {visibleMyRooms.map((rm) => {
                  const gameMeta = MINIGAME_BY_SLUG[rm.game];
                  const roomTitle = formatRoomDisplayName(rm.name, rm.roomCode);
                  return (
                    <button
                      key={`${rm.game}:${rm.roomId}`}
                      type="button"
                      onClick={() => onRejoinRoom?.(rm)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-500/45 bg-[var(--surface-card)] px-3 py-1.5 text-left text-xs font-bold text-[var(--ink-primary)] shadow-sm transition hover:border-emerald-500 hover:bg-emerald-500/10"
                    >
                      <RotateCcw
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="font-black">{gameMeta.titleVi}</span>
                        {' · '}
                        <span className="truncate">{roomTitle}</span>
                        {' · '}
                        <span className="font-mono font-black text-emerald-700 dark:text-emerald-300">
                          #{rm.roomCode}
                        </span>
                        {' · '}
                        <span className="text-[11px] text-[var(--ink-secondary)]">
                          {rm.playerCount}/{rm.maxPlayers} ·{' '}
                          {rm.status === 'playing' ? 'Đang đấu' : 'Đang chờ'}
                        </span>
                      </span>
                      {rm.hasPassword ? (
                        <Lock
                          className="h-3 w-3 shrink-0 text-orange-600"
                          aria-hidden="true"
                        />
                      ) : null}
                      <span className="rounded-lg bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white">
                        Quay Lại Phòng
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleGames.map((entry) => {
              const tone = getToneClasses(entry.accentTone);
              const liveCounts = lobbySummary?.games[entry.slug] ?? null;
              const liveLabel = formatLobbyLiveSummary(liveCounts);
              return (
                <button
                  key={entry.slug}
                  type="button"
                  onClick={() => onSelectGame(entry.slug)}
                  className={cn(
                    'group flex flex-col overflow-hidden rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--surface-card)] text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                    tone.hoverBorder,
                  )}
                >
                  <div className="relative h-44 w-full shrink-0 overflow-hidden bg-slate-950">
                    <img
                      src={entry.heroBanner}
                      alt={entry.titleVi}
                      width={640}
                      height={360}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-black shadow-md',
                          tone.badge,
                        )}
                      >
                        {entry.liveBadgeVi}
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                        <Gamepad2
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{entry.playerRangeVi}</span>
                      </span>
                    </div>
                    <div className="absolute inset-x-3.5 bottom-3">
                      <h2 className="truncate text-lg font-black tracking-tight text-white drop-shadow">
                        {entry.titleVi}
                      </h2>
                      <p className="truncate text-[11px] font-semibold text-slate-200/90">
                        {entry.subtitleVi}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                    <div className="space-y-2.5">
                      <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {entry.taglineVi}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {liveLabel ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:text-emerald-200">
                            <Radio className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{liveLabel}</span>
                          </span>
                        ) : null}
                        {entry.featureChipsVi.map((chip) => (
                          <span
                            key={chip}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                      <span className="text-[11px] font-bold text-[var(--ink-muted)]">
                        {entry.supportsBossRaid
                          ? 'Solo · Boss · Online'
                          : 'Solo AI & Online'}
                      </span>
                      <span
                        className={cn(
                          'inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-black shadow-sm transition',
                          tone.cta,
                        )}
                      >
                        <span>Chơi Ngay</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {!isAuthenticated ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] p-4 shadow-sm sm:flex-row sm:items-center sm:px-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-black text-[var(--ink-primary)]">
                    Kho trò chơi mở rộng dành riêng cho thành viên
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Đăng nhập tài khoản Code &amp; Cafe để mở khóa đầy đủ thư
                    viện trò chơi nội bộ, lập phòng bạn bè và lưu Bảng Vàng ELO
                    vĩnh viễn.
                  </p>
                </div>
              </div>
              <a
                href="/login?redirect=%2F"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-black text-slate-950 shadow-sm transition hover:bg-amber-400"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Đăng nhập thành viên</span>
              </a>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
