'use client';

import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  Trash2,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  BOMBER_CHARACTER_LIST,
  BOMBER_CHARACTERS,
} from '@/lib/minigame/bomber/characters';
import { BOMBER_MAP_LIST } from '@/lib/minigame/bomber/maps';
import type {
  BomberRoomSnapshot,
  UpdateBomberRoomConfigRequest,
} from '@/lib/minigame/bomber/types';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';

export interface BomberWaitingLobbyProps {
  room: BomberRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  onUpdateConfig: (patch: UpdateBomberRoomConfigRequest) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

export function BomberWaitingLobby({
  room,
  myActorId,
  starting,
  updatingConfig,
  deletingRoom = false,
  onUpdateConfig,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: BomberWaitingLobbyProps) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const isHost =
    typeof room.isHost === 'boolean'
      ? room.isHost
      : Boolean(myActorId && myActorId === room.hostActorId);

  const handleCopy = (kind: 'code' | 'link') => {
    if (typeof window === 'undefined') return;
    const text =
      kind === 'code'
        ? room.roomCode
        : buildMiniGameShareUrl(window.location.origin, 'bomber', room.roomCode);
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(kind);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <section className="mx-auto max-w-4xl space-y-5 rounded-3xl border border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-xl sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
            PHÒNG CHỜ ĐẶT BOOM ĐẠI CHIẾN HD
          </span>
          <h2 className="mt-1.5 text-2xl font-black text-[var(--ink-primary)]">
            Mã Phòng: <span className="font-mono text-amber-600 dark:text-amber-300">{room.roomCode}</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy('code')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold"
          >
            {copied === 'code' ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied === 'code' ? 'Đã chép' : 'Chép Mã'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleCopy('link')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold"
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copied === 'link' ? 'Đã chép link' : 'Link Mời'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: room.maxPlayers }).map((_, idx) => {
          const seat = room.players[idx];
          return (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5"
            >
              {seat ? (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 shadow-sm"
                      style={{
                        backgroundColor:
                          BOMBER_CHARACTERS[seat.characterId]?.bodyHex ??
                          '#1e293b',
                      }}
                    >
                      <img
                        src={
                          BOMBER_CHARACTERS[seat.characterId]?.spriteUrl ??
                          BOMBER_CHARACTERS.classic.spriteUrl
                        }
                        alt={
                          BOMBER_CHARACTERS[seat.characterId]?.nameVi ??
                          seat.characterId
                        }
                        width={44}
                        height={44}
                        className="h-full w-full object-contain p-0.5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-black text-[var(--ink-primary)]">
                        {seat.isHost ? (
                          <Crown
                            className="h-4 w-4 shrink-0 text-amber-500"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>{seat.displayName}</span>
                        {seat.id === myActorId ? (
                          <span className="text-xs text-amber-600 dark:text-amber-300">
                            (Bạn)
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        {BOMBER_CHARACTERS[seat.characterId]?.nameVi ??
                          seat.characterId}{' '}
                        ·{' '}
                        {seat.isBot
                          ? 'Bot AI'
                          : seat.playerType === 'user'
                            ? 'Thành viên'
                            : 'Khách'}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    Sẵn sàng
                  </span>
                </>
              ) : (
                <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>Ghế trống (tự điền Bot AI khi chủ phòng bắt đầu)</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
        <p className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          Chọn Bản Đồ & Nhân Vật
        </p>

        {isHost ? (
          <div className="flex flex-wrap gap-1.5">
            {BOMBER_MAP_LIST.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={updatingConfig}
                onClick={() => onUpdateConfig({ mapId: m.id })}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-bold transition ${
                  room.mapId === m.id
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                }`}
              >
                {m.nameVi}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {BOMBER_CHARACTER_LIST.slice(0, 4).map((ch) => (
            <button
              key={ch.id}
              type="button"
              disabled={updatingConfig}
              onClick={() => onUpdateConfig({ characterId: ch.id })}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs font-bold text-[var(--ink-primary)] hover:border-amber-500/55"
            >
              <img
                src={ch.spriteUrl}
                alt={ch.nameVi}
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg bg-slate-900/80 object-contain p-0.5"
              />
              <span>{ch.nameVi}</span>
            </button>
          ))}
        </div>
      </div>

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
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-black text-slate-950 shadow-md transition hover:bg-amber-400 disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{starting ? 'Đang vào đấu trường...' : 'Bắt Đầu Đặt Boom'}</span>
          </button>
        ) : (
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">
            Đang chờ chủ phòng nhấn Bắt Đầu Đặt Boom...
          </span>
        )}
      </div>
    </section>
  );
}
