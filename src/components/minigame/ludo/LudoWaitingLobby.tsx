'use client';

import React, { useMemo } from 'react';

import {
  LUDO_COLOR_PALETTES,
  LUDO_MODE_LIST,
  LUDO_THEME_LIST,
} from '@/lib/minigame/ludo/themes';
import type {
  LudoDifficulty,
  LudoRoomSnapshot,
  UpdateLudoRoomConfigRequest,
} from '@/lib/minigame/ludo/types';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface LudoWaitingLobbyProps {
  room: LudoRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig: (patch: UpdateLudoRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const DIFF_OPTIONS: readonly { id: LudoDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

export function LudoWaitingLobby({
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
}: LudoWaitingLobbyProps) {
  const isHost = Boolean(
    typeof room.isHost === 'boolean'
      ? room.isHost
      : myActorId && myActorId === room.hostActorId,
  );

  const modeSpec =
    LUDO_MODE_LIST.find((m) => m.id === room.mode) ?? LUDO_MODE_LIST[0];
  const themeSpec =
    LUDO_THEME_LIST.find((th) => th.id === room.boardTheme) ??
    LUDO_THEME_LIST[0];

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((seat) => {
        const pal = LUDO_COLOR_PALETTES[seat.color];
        return {
          id: seat.id,
          displayName: seat.displayName,
          isHost: seat.isHost,
          isBot: seat.isBot,
          isMe: Boolean(myActorId && seat.id === myActorId),
          playerType: seat.playerType,
          ready: seat.ready,
          connected: seat.connected,
          subtitle: `Đội ${pal.nameVi}`,
          avatarSlot: (
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-sm font-black text-white shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${pal.light}, ${pal.primary})`,
              }}
            >
              {pal.shortVi}
            </span>
          ),
        };
      }),
    [myActorId, room.players],
  );

  const readOnlyConfigItems = [
    { label: 'Chế độ', value: modeSpec.nameVi },
    { label: 'Chủ đề bàn', value: themeSpec.nameVi },
    { label: 'Số ghế', value: `${room.maxPlayers} người` },
    { label: 'Độ khó Bot', value: formatBotDifficultyVi(room.aiDifficulty) },
  ];

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
        Cấu Hình Phòng Cờ Cá Ngựa HD (Chủ Phòng)
      </p>

      <div className="flex flex-wrap gap-1.5">
        {LUDO_MODE_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ mode: m.id })}
            className={cn(
              'min-h-[38px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.mode === m.id
                ? 'border-violet-500 bg-violet-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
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
            className={cn(
              'min-h-[36px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.boardTheme === th.id
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
          >
            {th.nameVi}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[var(--ink-secondary)]">Ghế:</span>
          {([2, 3, 4] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={updatingConfig || cnt < room.players.length}
              onClick={() => onUpdateConfig({ maxPlayers: cnt })}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 font-bold transition disabled:opacity-40',
                room.maxPlayers === cnt
                  ? 'border-violet-500 bg-violet-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
              )}
            >
              {cnt}P
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[var(--ink-secondary)]">Bot AI:</span>
          {DIFF_OPTIONS.map((d) => (
            <button
              key={d.id}
              type="button"
              disabled={updatingConfig}
              onClick={() => onUpdateConfig({ aiDifficulty: d.id })}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 font-bold transition disabled:opacity-50',
                room.aiDifficulty === d.id
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
              )}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <WaitingRoomShell
      game="ludo"
      accent="violet"
      badgeText="PHÒNG CHỜ CỜ CÁ NGỰA HD"
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      headerSubtitle={`${modeSpec.nameVi} · ${themeSpec.nameVi} · ${formatBotDifficultyVi(room.aiDifficulty)}`}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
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
      startLabel="Bắt Đầu Ván Cờ Cá Ngựa"
      startingLabel="Đang vào bàn cờ..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Ván Cờ Cá Ngựa..."
    />
  );
}
