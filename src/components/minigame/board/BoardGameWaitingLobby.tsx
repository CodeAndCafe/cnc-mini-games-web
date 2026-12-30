'use client';

import {
  Bot,
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import { BOARD_GAME_META, getBoardSkin } from '@/lib/minigame/board/boardThemes';
import type { BoardRoomSnapshotDTO } from '@/lib/minigame/board/boardTypes';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';

export interface BoardGameWaitingLobbyProps {
  room: BoardRoomSnapshotDTO;
  myActorId: string | null;
  starting: boolean;
  deletingRoom: boolean;
  togglingReady: boolean;
  kickingActorId: string | null;
  errorMessage: string | null;
  onDismissError: () => void;
  onToggleReady: (ready: boolean) => void;
  onKickPlayer: (actorId: string) => void;
  onStartMatch: (fillWithBots?: boolean) => void;
  onLeaveRoom: () => void;
  onDeleteRoom: () => void;
}

export function BoardGameWaitingLobby({
  room,
  myActorId,
  starting,
  deletingRoom,
  togglingReady,
  kickingActorId,
  errorMessage,
  onDismissError,
  onToggleReady,
  onKickPlayer,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: BoardGameWaitingLobbyProps) {
  const [copied, setCopied] = useState(false);
  const meta = BOARD_GAME_META[room.game];
  const skin = getBoardSkin(room.game, room.boardTheme);
  const isHost = Boolean(myActorId && room.hostActorId === myActorId);
  const me = room.players.find((p) => p.actorId === myActorId);
  const canStart = room.players.length >= 2;

  const handleCopyInvite = () => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    const url = buildMiniGameShareUrl(
      window.location.origin,
      room.game,
      room.roomCode,
    );
    void navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <div className="relative overflow-hidden rounded-3xl border border-[#c8a45e]/45 bg-gradient-to-br from-slate-950 via-stone-950 to-slate-900 p-5 text-white shadow-xl sm:p-6">
        <img
          src={meta.heroBanner}
          alt={meta.nameVi}
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4b47c]/50 bg-[#c8a45e]/20 px-3 py-1 text-[11px] font-black text-[#f3e3c2]">
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              PHÒNG CHỜ {meta.nameVi.toUpperCase()}
            </span>
            <h2 className="text-xl font-black sm:text-2xl">{room.roomName}</h2>
            <p className="text-xs text-slate-300">
              Chế độ: <strong>{room.mode}</strong> · Chất liệu:{' '}
              <strong>{skin.nameVi}</strong> · {room.players.length}/
              {room.maxPlayers} kỳ thủ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-2xl border border-[#d4b47c]/45 bg-slate-950/75 px-4 py-2 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Mã Phòng
              </p>
              <p className="font-mono text-lg font-black tracking-widest text-[#f3e3c2]">
                {room.roomCode}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#c8a45e] px-4 text-xs font-black text-slate-950"
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copied ? 'Đã sao chép!' : 'Mời bạn bè'}</span>
            </button>
          </div>
        </div>
      </div>

      {errorMessage ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300">
          <span>{errorMessage}</span>
          <button type="button" onClick={onDismissError} className="underline">
            Đóng
          </button>
        </div>
      ) : null}

      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
          <Users className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
          Danh Sách Kỳ Thủ ({room.players.length}/{room.maxPlayers})
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {room.players.map((p) => (
            <div
              key={p.actorId}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-black text-[var(--ink-primary)]">
                  {p.displayName}{' '}
                  {p.isHost ? (
                    <span className="ml-1 rounded bg-[#c8a45e]/20 px-1.5 py-0.5 text-[10px] text-[#745524] dark:text-[#f3e3c2]">
                      Chủ phòng
                    </span>
                  ) : null}
                </p>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  Ghế #{p.seatIndex + 1} · {p.seatSide} ·{' '}
                  {p.isReady ? 'Đã sẵn sàng' : 'Đang chuẩn bị'}
                </p>
              </div>
              {isHost && !p.isHost ? (
                <button
                  type="button"
                  disabled={kickingActorId === p.actorId}
                  onClick={() => onKickPlayer(p.actorId)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400"
                >
                  <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                  Mời ra
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-black text-[var(--ink-primary)]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Rời phòng
            </button>
            {isHost ? (
              <button
                type="button"
                disabled={deletingRoom}
                onClick={onDeleteRoom}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-xs font-black text-rose-700 dark:text-rose-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Xóa phòng
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {!isHost && me ? (
              <button
                type="button"
                disabled={togglingReady}
                onClick={() => onToggleReady(!me.isReady)}
                className={`min-h-[44px] rounded-xl px-5 text-xs font-black ${
                  me.isReady
                    ? 'border border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                {me.isReady ? 'Hủy Sẵn Sàng' : 'Sẵn Sàng'}
              </button>
            ) : null}

            {isHost ? (
              <>
                {room.players.length < room.maxPlayers ? (
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => onStartMatch(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#c8a45e]/60 bg-[var(--surface-elevated)] px-4 text-xs font-black text-[var(--ink-primary)]"
                  >
                    <Bot className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
                    Bắt Đầu + Bot AI
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={starting || !canStart}
                  onClick={() => onStartMatch(false)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#8c6a32] px-5 text-xs font-black text-white shadow-md dark:bg-[#c8a45e] dark:text-slate-950 disabled:opacity-45"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {starting ? 'Đang mở bàn...' : 'Bắt Đầu Trận Đấu'}
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
