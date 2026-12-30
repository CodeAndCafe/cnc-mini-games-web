'use client';

import { Lock, Sparkles, Unlock, X } from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import {
  type BomberEggProgress,
  BOMBER_EASTER_EGGS,
  isStage11Unlocked,
} from '@/lib/minigame/bomber/easterEggs';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

export interface BomberEasterEggCodexProps {
  open: boolean;
  progress: BomberEggProgress;
  onClose: () => void;
}

export function BomberEasterEggCodex({
  open,
  progress,
  onClose,
}: BomberEasterEggCodexProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({ open, containerRef: dialogRef, onClose });

  if (!open || typeof document === 'undefined') return null;

  const unlockedSet = new Set(progress.unlocked);
  const stage11Ready = isStage11Unlocked(progress);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bomber-codex-title"
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-amber-500/40 bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-emerald-500/15 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="bomber-codex-title" className="text-lg font-black">
                Sổ Tay Bí Mật ({progress.unlocked.length}/
                {BOMBER_EASTER_EGGS.length})
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Khám phá 12 Easter Egg ẩn khắp các màn chơi & sảnh Đặt Boom HD
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Sổ Tay Bí Mật"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-5 py-2.5 text-xs">
          <span className="font-bold text-emerald-700 dark:text-emerald-300">
            Mảnh Bug 404 đã thu thập: {progress.bugShards}/3
          </span>
          <span className="font-semibold text-[var(--ink-secondary)]">
            {stage11Ready
              ? 'Màn Bí Mật #11 (Phòng Server 404) ĐÃ MỞ KHÓA!'
              : 'Mở Màn #11: tìm đủ 3 Mảnh Bug 404, mở >= 4 Easter Egg hoặc tìm mật mã bí mật ở Sảnh!'}
          </span>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          {BOMBER_EASTER_EGGS.map((egg) => {
            const unlocked = unlockedSet.has(egg.id);
            return (
              <article
                key={egg.id}
                className={`rounded-2xl border p-3.5 transition ${
                  unlocked
                    ? 'border-amber-500/45 bg-amber-500/10'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                    {unlocked ? (
                      <Unlock
                        className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <Lock
                        className="h-3.5 w-3.5 text-[var(--ink-muted)]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{egg.code}</span>
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-black text-white"
                    style={{
                      backgroundColor: unlocked ? egg.accentHex : '#64748b',
                    }}
                  >
                    {unlocked ? `${egg.badgeText} · +${egg.bonusPoints}` : '???'}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-black text-[var(--ink-primary)]">
                  {unlocked ? egg.titleVi : 'Bí Mật Chưa Khám Phá'}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {unlocked ? egg.storyVi : `Gợi ý: ${egg.hintVi}`}
                </p>
                {unlocked ? (
                  <p className="mt-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    Hiệu ứng: {egg.effectVi}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
