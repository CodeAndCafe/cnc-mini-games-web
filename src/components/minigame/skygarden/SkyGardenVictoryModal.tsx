'use client';

import { Crown, RotateCcw, Sparkles, Swords, Trophy, X } from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import {
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_CONFIGS,
} from '@/lib/minigame/skygarden/catalog';
import type { SkyGardenRoomGameState } from '@/lib/minigame/skygarden/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import { ResultVerificationBadge } from '@/components/minigame/ResultVerificationBadge';

export interface SkyGardenVictoryModalProps {
  open: boolean;
  state: SkyGardenRoomGameState;
  myActorId: string;
  isOffline: boolean;
  verifiedEnvelope: GameResultEnvelope | null;
  replaying: boolean;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export function SkyGardenVictoryModal({
  open,
  state,
  myActorId,
  isOffline,
  verifiedEnvelope,
  replaying,
  onRematch,
  onBackToLobby,
}: SkyGardenVictoryModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    open,
    containerRef: dialogRef,
    onClose: onBackToLobby,
  });

  if (!open || typeof document === 'undefined') return null;

  const modeCfg = SKYGARDEN_MODE_CONFIGS[state.mode];
  const isDraw = Boolean(state.isDraw);
  const isWin =
    !isDraw &&
    (state.mode === 'coop_beanstalk'
      ? Boolean(state.coopCleared)
      : state.winnerId === myActorId);
  const winnerRow = state.finalStandings[0] ?? null;

  const title = isDraw
    ? 'HÒA TRẬN!'
    : state.mode === 'coop_beanstalk'
      ? state.coopCleared
        ? 'CÂY ĐẬU CHẠM ĐỈNH TINH VÂN!'
        : 'CÂY ĐẬU CHƯA ĐẠT MỤC TIÊU!'
      : isWin
        ? 'VUA VƯỜN MÂY THỊNH VƯỢNG!'
        : 'LỄ HỘI VƯỜN MÂY KẾT THÚC!';

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/85 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="skygarden-victory-title"
        tabIndex={-1}
        className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-emerald-400/55 bg-[var(--surface-card)] shadow-2xl"
      >
        <div className="relative bg-gradient-to-br from-emerald-950 via-teal-950 to-sky-950 p-5 text-white">
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Đóng bảng tổng kết Vườn Mây"
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-3.5">
            <img
              src={SKYGARDEN_ASSETS.trophy}
              alt="Cúp Vườn Mây"
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 rounded-2xl border border-emerald-400/50 bg-black/35 object-contain p-1.5 shadow-lg"
            />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-200">
                <Trophy className="h-3 w-3" aria-hidden="true" />
                {modeCfg.nameVi}
              </span>
              <h2
                id="skygarden-victory-title"
                className="mt-1 text-xl font-black tracking-tight sm:text-2xl"
              >
                {title}
              </h2>
              {winnerRow && !isDraw ? (
                <p className="text-xs font-semibold text-emerald-200">
                  Hạng #1: {winnerRow.displayName} (
                  {winnerRow.prosperityScore.toLocaleString('vi-VN')} Thịnh Vượng)
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {verifiedEnvelope ? (
            <ResultVerificationBadge envelope={verifiedEnvelope} />
          ) : null}

          <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-0.5">
            {state.finalStandings.map((row) => {
              const isMe = row.playerId === myActorId;
              return (
                <div
                  key={row.playerId}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                    isMe
                      ? 'border-emerald-500/55 bg-emerald-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-black text-emerald-600 dark:text-emerald-400">
                      #{row.placement}
                    </span>
                    <div>
                      <p className="font-black text-[var(--ink-primary)]">
                        {row.displayName} {isMe ? '(Bạn)' : ''}
                        {row.placement === 1 && !isDraw ? (
                          <Crown
                            className="ml-1 inline h-3.5 w-3.5 text-yellow-500"
                            aria-hidden="true"
                          />
                        ) : null}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        Thu hoạch {row.totalHarvests} · Lai {row.hybridsBred} · Tàu{' '}
                        {row.airshipsLaunched} · Lv.{row.level}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end font-mono font-black text-[var(--ink-primary)]">
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {row.prosperityScore.toLocaleString('vi-VN')} TV
                    </span>
                    {row.eloDelta !== 0 ? (
                      <span
                        className={`text-[10px] ${
                          row.eloDelta > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        ELO {row.eloDelta > 0 ? `+${row.eloDelta}` : row.eloDelta}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-bold text-[var(--ink-primary)]"
            >
              <span>Về Sảnh Vườn Mây</span>
            </button>
            <button
              type="button"
              disabled={replaying}
              onClick={onRematch}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-xs font-black text-white shadow-md transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {isOffline ? (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Swords className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {replaying ? 'Đang tạo ván mới...' : 'Chơi Lại Ngay'}
              </span>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
