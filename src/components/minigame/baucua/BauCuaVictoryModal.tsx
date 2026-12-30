'use client';

import { Coins, Crown, RotateCcw, Sparkles, Swords, Trophy, X } from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import {
  BAU_CUA_ASSETS,
  BAU_CUA_MODE_CONFIGS,
} from '@/lib/minigame/baucua/rules';
import type { BauCuaGameState } from '@/lib/minigame/baucua/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import { ResultVerificationBadge } from '@/components/minigame/ResultVerificationBadge';

export interface BauCuaVictoryModalProps {
  open: boolean;
  state: BauCuaGameState;
  myActorId: string;
  isOffline: boolean;
  verifiedEnvelope: GameResultEnvelope | null;
  replaying: boolean;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export function BauCuaVictoryModal({
  open,
  state,
  myActorId,
  isOffline,
  verifiedEnvelope,
  replaying,
  onRematch,
  onBackToLobby,
}: BauCuaVictoryModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    open,
    containerRef: dialogRef,
    onClose: onBackToLobby,
  });

  if (!open || typeof document === 'undefined') return null;

  const modeCfg = BAU_CUA_MODE_CONFIGS[state.mode];
  const isWin = !state.isDraw && state.winnerId === myActorId;
  const winnerRow = state.standings[0] ?? null;

  const title = state.isDraw
    ? 'HÒA TRẬN!'
    : isWin
      ? 'ĐẠI GIA BẦU CUA XUÂN!'
      : 'TRẬN BẦU CUA KẾT THÚC!';

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="baucua-victory-title"
        tabIndex={-1}
        className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-amber-400/55 bg-[var(--surface-card)] shadow-2xl"
      >
        <div className="relative bg-gradient-to-br from-rose-950 via-red-950 to-amber-950 p-5 text-white">
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Đóng bảng tổng kết Bầu Cua"
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-3.5">
            <img
              src={BAU_CUA_ASSETS.jackpotPouch}
              alt="Hũ Lộc Bầu Cua 3D"
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 rounded-2xl border border-amber-400/50 bg-black/35 object-contain p-1.5 shadow-lg"
            />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
                <Trophy className="h-3 w-3" aria-hidden="true" />
                {modeCfg.nameVi} · {state.totalRounds} Ván
              </span>
              <h2
                id="baucua-victory-title"
                className="mt-1 text-xl font-black tracking-tight sm:text-2xl"
              >
                {title}
              </h2>
              {winnerRow && !state.isDraw ? (
                <p className="text-xs font-semibold text-amber-200">
                  Quán quân: {winnerRow.displayName} (
                  {winnerRow.finalCoins.toLocaleString('vi-VN')} Xu)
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
            {state.standings.map((row) => {
              const isMe = row.playerId === myActorId;
              return (
                <div
                  key={row.playerId}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                    isMe
                      ? 'border-rose-500/55 bg-rose-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-black text-amber-500">
                      #{row.rank}
                    </span>
                    <div>
                      <p className="font-black text-[var(--ink-primary)]">
                        {row.displayName} {isMe ? '(Bạn)' : ''}
                        {row.rank === 1 && !state.isDraw ? (
                          <Crown
                            className="ml-1 inline h-3.5 w-3.5 text-amber-500"
                            aria-hidden="true"
                          />
                        ) : null}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        Lãi{' '}
                        <span
                          className={
                            row.netProfit >= 0
                              ? 'font-bold text-emerald-600 dark:text-emerald-400'
                              : 'font-bold text-rose-600 dark:text-rose-400'
                          }
                        >
                          {row.netProfit >= 0
                            ? `+${row.netProfit.toLocaleString('vi-VN')}`
                            : row.netProfit.toLocaleString('vi-VN')}
                        </span>{' '}
                        · {row.roundsWon} ván thắng
                        {row.tripleHits > 0
                          ? ` · ${row.tripleHits} Tam Bảo`
                          : ''}
                        {row.jackpotsWon > 0
                          ? ` · ${row.jackpotsWon} Nổ Hũ`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end font-mono font-black text-[var(--ink-primary)]">
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
                      <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                      {row.finalCoins.toLocaleString('vi-VN')}
                    </span>
                    {typeof row.eloDelta === 'number' && row.eloDelta !== 0 ? (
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
              <span>Về Sảnh Bầu Cua</span>
            </button>
            <button
              type="button"
              disabled={replaying}
              onClick={onRematch}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-black text-white shadow-md transition hover:bg-rose-500 disabled:opacity-50"
            >
              {isOffline ? (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Swords className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {replaying ? 'Đang tạo bàn mới...' : 'Chơi Lại Ngay'}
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
