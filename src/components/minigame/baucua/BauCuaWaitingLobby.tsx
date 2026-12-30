'use client';

import { Dices } from 'lucide-react';
import React, { useMemo } from 'react';

import {
  BAU_CUA_MODE_CONFIGS,
  BAU_CUA_MODE_LIST,
} from '@/lib/minigame/baucua/rules';
import type {
  BauCuaRoomSnapshot,
  UpdateBauCuaRoomConfigRequest,
} from '@/lib/minigame/baucua/types';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface BauCuaWaitingLobbyProps {
  room: BauCuaRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig: (patch: UpdateBauCuaRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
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
  togglingReady = false,
  kickingActorId = null,
  errorMessage,
  onDismissError,
  onUpdateConfig,
  onToggleReady,
  onKickPlayer,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: BauCuaWaitingLobbyProps) {
  const isHost = Boolean(
    room.isHost === true || (myActorId && room.hostActorId === myActorId),
  );
  const modeCfg = BAU_CUA_MODE_CONFIGS[room.mode];

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((p, idx) => ({
        id: p.id,
        displayName: p.displayName,
        isHost: p.isHost,
        isBot: p.isBot,
        isMe: Boolean(myActorId && p.id === myActorId),
        playerType: p.playerType,
        ready: p.ready,
        connected: p.connected,
        subtitle: `Ghế #${idx + 1}`,
        avatarSlot: (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-700 dark:text-rose-200">
            <Dices className="h-4 w-4" aria-hidden="true" />
          </span>
        ),
      })),
    [myActorId, room.players],
  );

  const readOnlyConfigItems = [
    { label: 'Chế độ', value: modeCfg.nameVi },
    { label: 'Số ghế', value: `${room.maxPlayers} người` },
    {
      label: 'Vốn khởi đầu',
      value: `${modeCfg.startingCoins.toLocaleString('vi-VN')} Xu`,
    },
    {
      label: 'Bù Bot AI',
      value: room.botFill === false ? 'Tắt' : 'Tự động điền ghế trống',
    },
  ];

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
        Cấu Hình Sòng Bầu Cua 3D (Chủ Phòng)
      </p>

      <div className="flex flex-wrap gap-1.5">
        {BAU_CUA_MODE_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ mode: m.id })}
            className={cn(
              'min-h-[38px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.mode === m.id
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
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
            className={cn(
              'min-h-[34px] rounded-xl border px-2.5 text-xs font-bold transition disabled:opacity-40',
              room.maxPlayers === cnt
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
          >
            {cnt}P
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <WaitingRoomShell
      game="baucua"
      accent="rose"
      badgeText={`PHÒNG CHỜ BẦU CUA TÔM CÁ 3D · ${modeCfg.nameVi}`}
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      headerSubtitle={`Vốn ${modeCfg.startingCoins.toLocaleString('vi-VN')} Xu · Cược tối đa ${modeCfg.maxBetPerRound} Xu/vòng`}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
      rosterSubtitle="Ghế trống sẽ được Bot AI Tết tự động điền khi bắt đầu"
      hostConfigSlot={hostConfigSlot}
      readOnlyConfigItems={readOnlyConfigItems}
      onUpdateRoomMeta={isHost ? (patch) => onUpdateConfig(patch) : undefined}
      updatingConfig={updatingConfig}
      onToggleReady={onToggleReady}
      togglingReady={togglingReady}
      onKickPlayer={onKickPlayer}
      kickingActorId={kickingActorId}
      onStartMatch={onStartMatch}
      starting={starting}
      startLabel="Bắt Đầu Bầu Cua 3D"
      startingLabel="Đang khai sòng..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Bầu Cua 3D..."
    />
  );
}
