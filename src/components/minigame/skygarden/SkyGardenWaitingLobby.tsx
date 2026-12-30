'use client';

import { Cloud } from 'lucide-react';
import React, { useMemo } from 'react';

import {
  SKYGARDEN_MODE_CONFIGS,
  SKYGARDEN_MODE_LIST,
} from '@/lib/minigame/skygarden/catalog';
import type {
  SkyGardenRoomSnapshot,
  UpdateSkyGardenRoomConfigRequest,
} from '@/lib/minigame/skygarden/types';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface SkyGardenWaitingLobbyProps {
  room: SkyGardenRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig: (patch: UpdateSkyGardenRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const SEAT_OPTIONS = [2, 3, 4] as const;

export function SkyGardenWaitingLobby({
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
}: SkyGardenWaitingLobbyProps) {
  const isHost = Boolean(
    room.isHost === true || (myActorId && room.hostActorId === myActorId),
  );
  const modeCfg = SKYGARDEN_MODE_CONFIGS[room.mode];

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
        subtitle: `Tầng mây #${idx + 1}`,
        avatarSlot: (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-200">
            <Cloud className="h-4 w-4" aria-hidden="true" />
          </span>
        ),
      })),
    [myActorId, room.players],
  );

  const readOnlyConfigItems = [
    { label: 'Chế độ', value: modeCfg.nameVi },
    { label: 'Số người', value: `${room.maxPlayers} người` },
    { label: 'Tốc độ', value: `${modeCfg.timeScale}x` },
    {
      label: 'Bù Bot AI',
      value: room.botFill === false ? 'Tắt' : 'Tự động điền ghế trống',
    },
  ];

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
        Cấu Hình Phòng Vườn Mây (Chủ Phòng)
      </p>
      <div className="flex flex-wrap gap-1.5">
        {SKYGARDEN_MODE_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ mode: m.id })}
            className={cn(
              'min-h-[38px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.mode === m.id
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
          >
            {m.nameVi}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-[var(--ink-secondary)]">
          Số người (2-4):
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
                ? 'border-emerald-500 bg-emerald-600 text-white'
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
      game="skygarden"
      accent="emerald"
      badgeText={`PHÒNG CHỜ VƯỜN MÂY · ${modeCfg.nameVi}`}
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      headerSubtitle={`Tốc độ ${modeCfg.timeScale}x · ${room.matchDurationSec ?? 180}s thi đấu`}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
      rosterSubtitle="Ghế trống sẽ được Bot Mây AI tự động điền khi bắt đầu"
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
      startLabel="Bắt Đầu Vườn Mây"
      startingLabel="Đang mở tầng mây..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Vườn Mây..."
    />
  );
}
