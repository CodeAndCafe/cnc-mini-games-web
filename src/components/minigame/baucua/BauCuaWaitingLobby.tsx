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
  BAU_CUA_MODE_CONFIGS,
  BAU_CUA_MODE_LIST,
} from '@/lib/minigame/baucua/rules';
import type {
  BauCuaRoomSnapshot,
  UpdateBauCuaRoomConfigRequest,
} from '@/lib/minigame/baucua/types';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';

export interface BauCuaWaitingLobbyProps {
  room: BauCuaRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  onUpdateConfig: (patch: UpdateBauCuaRoomConfigRequest) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const SEAT_OPTIONS = [2, 3, 4, 5, 6, 7, 8] as const;

export function BauCuaWaitingLobby({
  room,
  myActorId,
  starting,
  updatingConfig,
  deletingRoom = false,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: BauCuaWaitingLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const isHost = Boolean(
    myActorId && (room.hostActorId === myActorId || room.isHost),
  );
  const modeCfg = BAU_CUA_MODE_CONFIGS[room.mode];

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
    const url = buildMiniGameShareUrl(origin, 'baucua', room.roomCode);
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1600);
  };

  return (
    <section className="space-y-5 rounded-3xl border border-rose-500/35 bg-[var(--surface-card)] p-5 shadow-lg sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-300">
            <Dices className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
              Phòng Chờ Bầu Cua Tôm Cá 3D · {modeCfg.nameVi}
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
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 text-xs font-bold text-rose-700 dark:text-rose-200"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copiedLink ? 'Đã sao chép link!' : 'Mời bạn bè'}</span>
          </button>
        </div>
      </div>

      {/* Seat Roster (2-8 Players) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink-primary)]">
            <Users className="h-4 w-4 text-rose-500" aria-hidden="true" />
            Người chơi ({room.players.length}/{room.maxPlayers})
          </span>
          <span className="text-[var(--ink-secondary)]">
            Ghế trống sẽ được Bot AI Tết tự động điền khi bắt đầu
          </span>
        </div>

        <div
          className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
            room.maxPlayers > 4 ? 'lg:grid-cols-4' : ''
          }`}
        >
          {Array.from({ length: room.maxPlayers }).map((_, slotIdx) => {
            const p = room.players[slotIdx];
            if (!p) {
              return (
                <div
                  key={`empty-${slotIdx}`}
                  className="flex min-h-[60px] items-center justify-between rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)]/50 px-3.5 py-2.5 text-xs text-[var(--ink-secondary)]"
                >
                  <span>Ghế #{slotIdx + 1} - Trống (Bot AI)</span>
                </div>
              );
            }
            return (
              <div
                key={p.id}
                className="flex min-h-[60px] items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-black text-[var(--ink-primary)]">
                    {p.displayName} {p.id === myActorId ? '(Bạn)' : ''}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Ghế #{slotIdx + 1} · {p.isHost ? 'Chủ phòng' : 'Thành viên'}
                  </p>
                </div>
                {p.isHost ? (
                  <Crown className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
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
            Cấu hình sòng Bầu Cua (Chủ phòng)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {BAU_CUA_MODE_LIST.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={updatingConfig}
                onClick={() => onUpdateConfig({ mode: m.id })}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                  room.mode === m.id
                    ? 'border-rose-500 bg-rose-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                }`}
              >
                {m.nameVi}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[var(--ink-secondary)]">
              Số ghế (2-8):
            </span>
            {SEAT_OPTIONS.map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={updatingConfig || cnt < room.players.length}
                onClick={() => onUpdateConfig({ maxPlayers: cnt })}
                className={`min-h-[36px] rounded-xl border px-2.5 text-xs font-bold transition disabled:opacity-40 ${
                  room.maxPlayers === cnt
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                }`}
              >
                {cnt}P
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
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-rose-600 px-6 text-sm font-black text-white shadow-md transition hover:bg-rose-500 disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {starting ? 'Đang khai sòng...' : 'Bắt Đầu Bầu Cua 3D'}
            </span>
          </button>
        ) : (
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">
            Đang chờ chủ phòng nhấn Bắt Đầu Bầu Cua 3D...
          </span>
        )}
      </div>
    </section>
  );
}
