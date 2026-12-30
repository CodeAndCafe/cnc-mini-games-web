'use client';

import { Crown, RotateCcw, Swords, Trophy, X } from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import type { LudoHudSnapshot } from '@/lib/minigame/ludo/matchController';
import { LUDO_COLOR_PALETTES } from '@/lib/minigame/ludo/themes';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import { ResultVerificationBadge } from '@/components/minigame/ResultVerificationBadge';

export interface LudoVictoryModalProps {
  open: boolean;
  hud: LudoHudSnapshot;
  verifiedEnvelope: GameResultEnvelope | null;
  replaying: boolean;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export function LudoVictoryModal({
  open,
  hud,
  verifiedEnvelope,
  replaying,
  onRematch,
  onBackToLobby,
}: LudoVictoryModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({
    open,
    containerRef: dialogRef,
    onClose: onBackToLobby,
  });

  if (!open || typeof document === 'undefined') return null;

  const isWin = !hud.isDraw && hud.winnerId === hud.myActorId;
  const winnerPlayer = hud.players.find((p) => p.id === hud.winnerId) ?? null;

  const title = hud.isDraw
    ? 'HÒA TRẬN!'
    : isWin
      ? 'VÔ ĐỊCH CỜ CÁ NGỰA!'
      : 'TRẬN ĐẤU KẾT THÚC!';

  const sortedPlayers = [...hud.players].sort((a, b) => {
    const aw = !hud.isDraw && a.id === hud.winnerId ? 1 : 0;
    const bw = !hud.isDraw && b.id === hud.winnerId ? 1 : 0;
    if (bw !== aw) return bw - aw;
    if (b.horsesFinished !== a.horsesFinished) {
      return b.horsesFinished - a.horsesFinished;
    }
    if (b.captures !== a.captures) return b.captures - a.captures;
    return b.score - a.score;
  });

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ludo-victory-title"
        tabIndex={-1}
        className="w-full max-w-lg overflow-hidden rounded-3xl border-2 border-violet-400/50 bg-[var(--surface-card)] shadow-2xl"
      >
        <div className="relative bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-950 p-5 text-white">
          <button
            type="button"
            onClick={onBackToLobby}
            aria-label="Đóng bảng kết quả"
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-3.5">
            <img
              src="/minigames/ludo/trophy.webp"
              alt="Cúp Vô Địch Cờ Cá Ngựa HD"
              width={64}
              height={64}
              className="h-16 w-16 shrink-0 rounded-2xl border border-amber-400/45 bg-slate-900 object-cover shadow-lg"
            />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200">
                <Trophy className="h-3 w-3" aria-hidden="true" />
                {hud.mode === 'classic_vn'
                  ? 'Cổ Điển 2 Xúc Xắc'
                  : 'Siêu Tốc Arcade'}
              </span>
              <h2
                id="ludo-victory-title"
                className="mt-1 text-xl font-black tracking-tight sm:text-2xl"
              >
                {title}
              </h2>
              {winnerPlayer && !hud.isDraw ? (
                <p className="text-xs font-semibold text-violet-200">
                  Nhà vô địch: {winnerPlayer.displayName} ({winnerPlayer.captures}{' '}
                  lần đá ngựa · {hud.turnNumber} lượt)
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {verifiedEnvelope ? (
            <ResultVerificationBadge envelope={verifiedEnvelope} />
          ) : null}

          <div className="space-y-2">
            {sortedPlayers.map((p, idx) => {
              const pal = LUDO_COLOR_PALETTES[p.color];
              const isMe = p.id === hud.myActorId;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
                    isMe
                      ? 'border-violet-500/50 bg-violet-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-black text-amber-500">
                      #{idx + 1}
                    </span>
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/60"
                      style={{ backgroundColor: pal.primary }}
                    />
                    <div>
                      <p className="font-black text-[var(--ink-primary)]">
                        {p.displayName} {isMe ? '(Bạn)' : ''}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {p.horsesFinished}/4 vương miện · {p.captures} đá ngựa ·{' '}
                        {p.doubleRolls} lần Đôi
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 font-mono font-black text-[var(--ink-primary)]">
                    <Crown
                      className="h-3.5 w-3.5 text-amber-500"
                      aria-hidden="true"
                    />
                    <span>{p.score.toLocaleString('vi-VN')}</span>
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
              <span>Về Sảnh Cờ Cá Ngựa</span>
            </button>
            <button
              type="button"
              disabled={replaying}
              onClick={onRematch}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-600 px-5 text-xs font-black text-white shadow-md transition hover:bg-violet-500 disabled:opacity-50"
            >
              {hud.isOffline ? (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Swords className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{replaying ? 'Đang tạo ván mới...' : 'Đấu Lại Ngay'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
