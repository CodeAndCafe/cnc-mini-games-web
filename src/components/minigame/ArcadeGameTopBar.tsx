'use client';

import {
  ArrowLeft,
  Check,
  ChevronDown,
  Gamepad2,
  LayoutGrid,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import {
  type MiniGameSlug,
  getVisibleMiniGameCatalog,
  MINIGAME_BY_SLUG,
} from '@/lib/minigame/registry';
import { cn } from '@/lib/utils';

export interface ArcadeGameTopBarProps {
  activeGame: MiniGameSlug;
  isAuthenticated?: boolean;
  onBackToCatalog: () => void;
  onSwitchGame: (slug: MiniGameSlug) => void;
}

export function ArcadeGameTopBar({
  activeGame,
  isAuthenticated = true,
  onBackToCatalog,
  onSwitchGame,
}: ArcadeGameTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const current = MINIGAME_BY_SLUG[activeGame];
  const visibleCatalog = getVisibleMiniGameCatalog(isAuthenticated);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (evt: MouseEvent) => {
      if (
        menuWrapRef.current &&
        !menuWrapRef.current.contains(evt.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const badgeCls =
    current.accentTone === 'sky'
      ? 'bg-sky-600/90 text-white'
      : current.accentTone === 'rose'
        ? 'bg-rose-600/90 text-white'
        : current.accentTone === 'orange'
          ? 'bg-orange-600/90 text-white'
          : current.accentTone === 'amber'
            ? 'bg-amber-500 text-slate-950'
            : current.accentTone === 'violet'
              ? 'bg-violet-600/90 text-white'
              : 'bg-emerald-600/90 text-white';

  return (
    <nav
      aria-label="Điều hướng trò chơi Mini Game"
      className="relative z-30 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 shadow-sm sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-xs font-extrabold text-[var(--ink-primary)] transition hover:border-amber-500/60 hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Danh sách game</span>
        </button>

        <span
          aria-hidden="true"
          className="hidden h-6 w-px bg-[var(--border-subtle)] sm:inline-block"
        />

        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={current.heroBanner}
            alt={current.titleVi}
            width={44}
            height={30}
            className="hidden h-8 w-11 shrink-0 rounded-lg border border-white/15 object-cover shadow-sm sm:block"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-sm font-black text-[var(--ink-primary)] sm:text-base">
                {current.titleVi}
              </h1>
              <span
                className={cn(
                  'hidden shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black md:inline-flex',
                  badgeCls,
                )}
              >
                {current.liveBadgeVi}
              </span>
            </div>
            <p className="hidden truncate text-[11px] text-[var(--ink-secondary)] sm:block">
              {current.subtitleVi}
            </p>
          </div>
        </div>
      </div>

      {/* Compact Quick-Switch Dropdown */}
      <div ref={menuWrapRef} className="relative shrink-0">
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-xs font-extrabold text-[var(--ink-primary)] transition hover:border-amber-500/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <Gamepad2
            className="h-4 w-4 shrink-0 text-amber-500"
            aria-hidden="true"
          />
          <span>Đổi game</span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 transition-transform duration-150',
              menuOpen && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </button>

        {menuOpen ? (
          <div
            role="menu"
            aria-label="Chuyển nhanh trò chơi khác"
            className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-2xl"
          >
            <div className="space-y-1">
              {visibleCatalog.map((entry) => {
                const isCurrent = entry.slug === activeGame;
                return (
                  <button
                    key={entry.slug}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      if (!isCurrent) onSwitchGame(entry.slug);
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition',
                      isCurrent
                        ? 'bg-amber-500/15 text-[var(--ink-primary)]'
                        : 'hover:bg-[var(--surface-elevated)]',
                    )}
                  >
                    <img
                      src={entry.heroBanner}
                      alt={entry.titleVi}
                      width={44}
                      height={28}
                      className="h-8 w-11 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-black text-[var(--ink-primary)]">
                        {entry.titleVi}
                      </p>
                      <p className="truncate text-[10px] text-[var(--ink-secondary)]">
                        {entry.liveBadgeVi} · {entry.playerRangeVi}
                      </p>
                    </div>
                    {isCurrent ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-amber-500"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="mt-1.5 border-t border-[var(--border-subtle)] pt-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onBackToCatalog();
                }}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] px-3 text-xs font-extrabold text-[var(--ink-primary)] transition hover:bg-amber-500/15"
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xem tất cả {visibleCatalog.length} game</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
