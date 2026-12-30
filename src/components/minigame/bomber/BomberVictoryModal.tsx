'use client';

import {
  ArrowRight,
  Award,
  Flame,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import type { BomberHudSnapshot } from '@/lib/minigame/bomber/matchController';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import { ResultVerificationBadge } from '@/components/minigame/ResultVerificationBadge';

export interface BomberVictoryModalProps {
  open: boolean;
  hud: BomberHudSnapshot;
  verifiedEnvelope: GameResultEnvelope | null;
  replaying: boolean;
  canAdvanceStage: boolean;
  onNextStage?: () => void;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export function BomberVictoryModal({
  open,
  hud,
  verifiedEnvelope,
  replaying,
  canAdvanceStage,
  onNextStage,
  onRematch,
  onBackToLobby,
}: BomberVictoryModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    open,
    containerRef: dialogRef,
    onClose: onBackToLobby,
  });

  if (!open || typeof document === 'undefined') return null;

  const isStageClear = hud.phase === 'stage_clear';
  const isDraw = hud.isDraw;
  const isWin =
    isStageClear || (!isDraw && Boolean(hud.winnerId && hud.winnerId === hud.myActorId));

  const title = isDraw
    ? 'HÒA TRẬN!'
    : isStageClear
      ? `HOÀN THÀNH MÀN ${hud.stageNumber}!`
      : isWin
        ? 'CHIẾN THẮNG RỰC RỠ!'
        : 'TRẬN ĐẤU KẾT THÚC';

  const me = hud.myPlayer;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bomber-victory-title"
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-amber-500/45 bg-[var(--surface-card)] p-6 text-center text-[var(--ink-primary)] shadow-2xl"
      >
        <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-lg">
          {isWin ? (
            <Trophy className="h-8 w-8" aria-hidden="true" />
          ) : isDraw ? (
            <Sparkles className="h-8 w-8" aria-hidden="true" />
          ) : (
            <Flame className="h-8 w-8" aria-hidden="true" />
          )}
        </div>

        <h2
          id="bomber-victory-title"
          className="mt-3 text-2xl font-black tracking-tight"
        >
          {title}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[var(--ink-secondary)]">
          {hud.stageNameVi}
        </p>

        {isStageClear ? (
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {[1, 2, 3].map((star) => (
              <Star
                key={star}
                className={`h-7 w-7 ${
                  star <= hud.starsEarned
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-500/40'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-left sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
            <p className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
              Điểm số
            </p>
            <p className="mt-0.5 text-base font-black text-amber-600 dark:text-amber-300">
              {(me?.score ?? 0).toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
            <p className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
              Hạ gục
            </p>
            <p className="mt-0.5 text-base font-black">
              {(me?.kills ?? 0) + (me?.monstersKilled ?? 0)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
            <p className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
              Chuỗi nổ max
            </p>
            <p className="mt-0.5 text-base font-black text-orange-600 dark:text-orange-300">
              x{Math.max(1, hud.maxChain)}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5">
            <p className="text-[10px] font-bold uppercase text-[var(--ink-muted)]">
              Easter Eggs
            </p>
            <p className="mt-0.5 text-base font-black text-emerald-600 dark:text-emerald-300">
              {hud.easterEggsTriggered.length}
            </p>
          </div>
        </div>

        {hud.serverEloDelta !== 0 ? (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Biến động ELO: {hud.serverEloDelta > 0 ? '+' : ''}
              {hud.serverEloDelta}
            </span>
          </div>
        ) : null}

        <div className="mt-4">
          <ResultVerificationBadge envelope={verifiedEnvelope} />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {canAdvanceStage && onNextStage ? (
            <button
              type="button"
              onClick={onNextStage}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-black text-white shadow-md transition hover:bg-emerald-500"
            >
              <span>Màn Tiếp Theo</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            disabled={replaying}
            onClick={onRematch}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-black text-slate-950 shadow-md transition hover:bg-amber-400 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{replaying ? 'Đang tạo ván mới...' : 'Chơi Lại / Tái Đấu'}</span>
          </button>

          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-sm font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50"
          >
            Về Sảnh Đặt Boom
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
