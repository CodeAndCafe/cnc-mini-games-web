'use client';

import { RefreshCw, Users } from 'lucide-react';
import React from 'react';

import type { LudoRoomSnapshot } from '@/lib/minigame/ludo/types';
import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';

import { RoomListActions } from '@/components/minigame/RoomListActions';

export interface LudoHubOnlineSectionProps {
  joinCode: string;
  onJoinCodeChange: (value: string) => void;
  maxPlayers: 2 | 3 | 4;
  onMaxPlayersChange: (n: 2 | 3 | 4) => void;
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  busyAction: string | null;
  viewerIdentityId?: string | null;
  openRooms: LudoRoomSnapshot[];
  loadingRooms: boolean;
  roomsOffline: boolean;
  deletingRoomId: string | null;
  roomActionError: string | null;
  copiedRoomCode: string | null;
  onCopyRoomCode: (code: string) => void;
  onFetchOpenRooms: () => void;
  onDeleteRoom: (roomId: string) => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
}

export function LudoHubOnlineSection({
  joinCode,
  onJoinCodeChange,
  maxPlayers,
  onMaxPlayersChange,
  isPrivate,
  onPrivateChange,
  busyAction,
  viewerIdentityId,
  openRooms,
  loadingRooms,
  roomsOffline,
  deletingRoomId,
  roomActionError,
  copiedRoomCode,
  onCopyRoomCode,
  onFetchOpenRooms,
  onDeleteRoom,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
}: LudoHubOnlineSectionProps) {
  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm lg:col-span-5">
        <h2 className="text-base font-black text-[var(--ink-primary)]">
          Tạo Hoặc Vào Phòng Cờ Cá Ngựa Online (2-4 Người)
        </h2>
        <div className="flex gap-2">
          <input
            type="text"
            maxLength={10}
            value={joinCode}
            onChange={(e) => onJoinCodeChange(e.target.value.toUpperCase())}
            placeholder="Nhập mã phòng (VD: LD8821)"
            aria-label="Mã phòng Cờ Cá Ngựa Online"
            className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-sm font-bold uppercase"
          />
          <button
            type="button"
            disabled={!joinCode.trim() || busyAction !== null}
            onClick={() => onJoinOnlineRoom(joinCode.trim())}
            className="min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-black text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Vào Phòng
          </button>
        </div>

        <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-[var(--ink-secondary)]">
              Số ghế:
            </span>
            {([2, 3, 4] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onMaxPlayersChange(n)}
                className={`min-h-[36px] rounded-lg px-3 font-bold ${
                  maxPlayers === n
                    ? 'bg-violet-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                }`}
              >
                {n} người
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPrivateChange(false)}
              className={`min-h-[36px] rounded-lg px-3 font-bold ${
                !isPrivate
                  ? 'bg-emerald-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
              }`}
            >
              Công khai
            </button>
            <button
              type="button"
              onClick={() => onPrivateChange(true)}
              className={`min-h-[36px] rounded-lg px-3 font-bold ${
                isPrivate
                  ? 'bg-emerald-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
              }`}
            >
              Riêng tư
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={onCreateOnlineRoom}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 px-5 text-sm font-black text-white shadow-md transition hover:bg-violet-500 disabled:opacity-50"
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>
            {busyAction === 'ludo_create'
              ? 'Đang tạo phòng...'
              : 'Tạo Phòng Cờ Cá Ngựa Online'}
          </span>
        </button>
      </div>

      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm lg:col-span-7">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-black text-[var(--ink-primary)]">
            Phòng Chờ Cờ Cá Ngựa Đang Mở
          </h3>
          <button
            type="button"
            disabled={loadingRooms}
            onClick={onFetchOpenRooms}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </button>
        </div>

        {roomActionError ? (
          <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {roomActionError}
          </p>
        ) : null}

        {openRooms.length === 0 ? (
          <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 text-center text-xs text-[var(--ink-secondary)]">
            {roomsOffline
              ? 'Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể đấu ngay với Bot AI 60fps ngoại tuyến!'
              : 'Chưa có phòng Cờ Cá Ngựa công khai nào. Tạo phòng mới để mời bạn bè ngay!'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {openRooms.map((rm) => {
              const isFull = rm.players.length >= rm.maxPlayers;
              const isHost = isViewerRoomHost(rm, viewerIdentityId);
              return (
                <div
                  key={rm.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3"
                >
                  <div>
                    <p className="text-sm font-black text-[var(--ink-primary)]">
                      Phòng #{rm.roomCode}
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      {rm.players.length}/{rm.maxPlayers} người ·{' '}
                      {rm.mode === 'classic_vn'
                        ? 'Cổ Điển 2 Xúc Xắc'
                        : 'Siêu Tốc Arcade'}
                    </p>
                  </div>
                  <RoomListActions
                    roomCode={rm.roomCode}
                    copied={copiedRoomCode === rm.roomCode}
                    isFull={isFull}
                    isHost={isHost}
                    busy={busyAction !== null}
                    deleting={deletingRoomId === rm.id}
                    joinLabel="Tham Gia"
                    joinButtonClassName="bg-violet-600 text-white hover:bg-violet-500"
                    onCopyCode={() => onCopyRoomCode(rm.roomCode)}
                    onJoin={() => onJoinOnlineRoom(rm.roomCode)}
                    onDelete={() => onDeleteRoom(rm.id)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
