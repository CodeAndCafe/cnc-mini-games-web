'use client';

import {
  Check,
  Copy,
  Crown,
  Dices,
  LogOut,
  Play,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  LUDO_COLOR_PALETTES,
  LUDO_MODE_LIST,
  LUDO_THEME_LIST,
} from '@/lib/minigame/ludo/themes';
import type {
  LudoRoomSnapshot,
  UpdateLudoRoomConfigRequest,
} from '@/lib/minigame/ludo/types';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';

export interface LudoWaitingLobbyProps {
  room: LudoRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  onUpdateConfig: (patch: UpdateLudoRoomConfigRequest) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

export function LudoWaitingLobby({
  room,
  myActorId,
  starting,
  updatingConfig,
  deletingRoom = false,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: LudoWaitingLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const isHost = Boolean(
    myActorId && (room.hostActorId === myActorId || room.isHost),
  );

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleCopyShareLink = () => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://mini-games.codeandcafe.com';
    const url = buildMiniGameShareUrl(origin, 'ludo', room.roomCode);
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1600);
  };

  return (
    <section className="space-y-5 rounded-3xl border border-violet-500/35 bg-[var(--surface-card)] p-5 shadow-lg sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/20 text-violet-600 dark:text-violet-300">
            <Dices className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
              Phòng Chờ Cờ Cá Ngựa HD
            </p>
            <h2 className="font-mono text-xl font-black text-[var(--ink-primary)]">
              #{room.roomCode}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold"
          >
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedCode ? 'Đã sao chép mã' : 'Sao chép mã'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/10 px-3 text-xs font-bold text-violet-700 dark:text-violet-200"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copiedLink ? 'Đã sao chép link!' : 'Mời bạn bè'}</span>
          </button>
        </div>
      </div>

      {/* Seat Roster */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink-primary)]">
            <Users className="h-4 w-4 text-violet-500" aria-hidden="true" />
            Người chơi ({room.players.length}/{room.maxPlayers})
          </span>
          <span className="text-[var(--ink-secondary)]">
            Ghế trống sẽ được Bot AI tự động điền khi bắt đầu
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {Array.from({ length: room.maxPlayers }).map((_, slotIdx) => {
            const p = room.players[slotIdx];
            if (!p) {
              return (
                <div
                  key={`empty-${slotIdx}`}
                  className="flex min-h-[64px] items-center justify-between rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)]/50 px-4 py-3 text-xs text-[var(--ink-secondary)]"
                >
                  <span>Ghế #{slotIdx + 1} - Trống (Bot AI sẽ điền)</span>
                </div>
              );
            }
            const pal = LUDO_COLOR_PALETTES[p.color];
            return (
              <div
                key={p.id}
                className="flex min-h-[64px] items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-4 rounded-full border border-white/60 shadow-sm"
                    style={{ backgroundColor: pal.primary }}
                  />
                  <div>
                    <p className="text-sm font-black text-[var(--ink-primary)]">
                      {p.displayName} {p.id === myActorId ? '(Bạn)' : ''}
                    </p>
                    <p className="text-[11px] text-[var(--ink-secondary)]">
                      {pal.nameVi} · {p.isHost ? 'Chủ phòng' : 'Thành viên'}
                    </p>
                  </div>
                </div>
                {p.isHost ? (
                  <Crown className="h-4 w-4 text-amber-500" aria-hidden="true" />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Host Configuration */}
      {isHost ? (
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            Cấu hình phòng (Chủ phòng)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {LUDO_MODE_LIST.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={updatingConfig}
                onClick={() => onUpdateConfig({ mode: m.id })}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                  room.mode === m.id
                    ? 'border-violet-500 bg-violet-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                }`}
              >
                {m.nameVi}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LUDO_THEME_LIST.map((th) => (
              <button
                key={th.id}
                type="button"
                disabled={updatingConfig}
                onClick={() => onUpdateConfig({ boardTheme: th.id })}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                  room.boardTheme === th.id
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                }`}
              >
                {th.nameVi}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-bold text-[var(--ink-primary)] hover:border-rose-500/50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Rời Phòng</span>
          </button>

          {isHost && onDeleteRoom ? (
            <button
              type="button"
              disabled={deletingRoom || starting}
              onClick={onDeleteRoom}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 text-xs font-extrabold text-rose-700 hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{deletingRoom ? 'Đang xóa...' : 'Xóa Phòng'}</span>
            </button>
          ) : null}
        </div>

        {isHost ? (
          <button
            type="button"
            disabled={starting || deletingRoom}
            onClick={onStartMatch}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-violet-600 px-6 text-sm font-black text-white shadow-md transition hover:bg-violet-500 disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {starting ? 'Đang mở bàn cờ...' : 'Bắt Đầu Ván Cờ Cá Ngựa'}
            </span>
          </button>
        ) : (
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">
            Đang chờ chủ phòng nhấn Bắt Đầu Ván Cờ Cá Ngựa...
          </span>
        )}
      </div>
    </section>
  );
}
