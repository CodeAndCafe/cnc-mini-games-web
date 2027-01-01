'use client';

import React, { useMemo } from 'react';

import {
  getExpectedKittensDeckSize,
  isKittensPartyPack,
  KITTENS_AVATAR_LIST,
  KITTENS_AVATARS,
  KITTENS_MODE_LIST,
  KITTENS_MODES,
  KITTENS_PLAYER_COUNT_OPTIONS,
  KITTENS_TABLE_THEME_LIST,
  KITTENS_TABLE_THEMES,
  type KittensAvatarId,
  type KittensDifficulty,
  type KittensMode,
  type KittensPlayerCount,
  type KittensRoomSnapshot,
  type KittensTableTheme,
  type UpdateKittensRoomConfigRequest,
} from '@/lib/minigame/kittens';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface KittensWaitingLobbyProps {
  room: KittensRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig: (patch: UpdateKittensRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const DIFF_OPTIONS: readonly { id: KittensDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

export function KittensWaitingLobby({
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
}: KittensWaitingLobbyProps) {
  const isHost = Boolean(
    room.isHost === true ||
      (myActorId && myActorId === room.hostActorId) ||
      room.players.some((p) => p.id === myActorId && p.isHost),
  );
  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === myActorId) ?? null,
    [myActorId, room.players],
  );

  const modeSpec = KITTENS_MODES[room.mode] ?? KITTENS_MODES.classic;
  const themeSpec =
    KITTENS_TABLE_THEMES[room.tableTheme] ?? KITTENS_TABLE_THEMES.cat_cafe;
  const isParty = isKittensPartyPack(room.maxPlayers);
  const deckSize = getExpectedKittensDeckSize(room.mode, room.maxPlayers);

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((p) => {
        const av = KITTENS_AVATARS[p.avatarId] ?? KITTENS_AVATARS.bomber;
        return {
          id: p.id,
          displayName: p.displayName,
          isHost: p.isHost,
          isBot: p.isAi,
          isMe: Boolean(myActorId && p.id === myActorId),
          playerType: p.playerType,
          ready: p.ready,
          connected: p.connected,
          subtitle: av.nameVi,
          avatarSlot: (
            <img
              src={av.imageUrl}
              alt={av.nameVi}
              width={40}
              height={40}
              className="h-10 w-10 rounded-xl border border-white/20 bg-slate-900/75 object-cover"
            />
          ),
        };
      }),
    [myActorId, room.players],
  );

  const readOnlyConfigItems = [
    { label: 'Chế độ', value: modeSpec.nameVi },
    { label: 'Bàn đấu', value: themeSpec.nameVi },
    {
      label: 'Quy mô',
      value: isParty
        ? `${room.maxPlayers} người · Party Pack x2 (${deckSize} lá)`
        : `${room.maxPlayers} người (${deckSize} lá)`,
    },
    { label: 'Độ khó Bot', value: formatBotDifficultyVi(room.aiDifficulty) },
    { label: 'Thời gian lượt', value: `${room.turnTimeoutSec} giây` },
  ];

  const rosterFooterSlot = isParty ? (
    <div className="rounded-xl border border-orange-500/35 bg-orange-500/10 px-3 py-2 text-xs font-extrabold text-orange-800 dark:text-orange-200">
      Party Pack x2 ({deckSize} lá) đang kích hoạt cho phòng {room.maxPlayers}{' '}
      người chơi!
    </div>
  ) : undefined;

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-orange-700 dark:text-orange-300">
        Cấu Hình Phòng Mèo Nổ HD (Chủ Phòng)
      </p>

      <div className="flex flex-wrap gap-1.5">
        {KITTENS_MODE_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ mode: m.id as KittensMode })}
            className={cn(
              'min-h-[38px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.mode === m.id
                ? 'border-orange-500 bg-orange-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
          >
            {m.nameVi}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
          Số ghế (2-10 người):
        </span>
        <div className="flex flex-wrap gap-1.5">
          {KITTENS_PLAYER_COUNT_OPTIONS.map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={updatingConfig || cnt < room.players.length}
              onClick={() =>
                onUpdateConfig({ maxPlayers: cnt as KittensPlayerCount })
              }
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-xs font-bold transition disabled:opacity-40',
                room.maxPlayers === cnt
                  ? 'border-orange-500 bg-orange-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
              )}
            >
              {cnt === 10 ? '10 ghế (Party x2)' : `${cnt}P`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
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

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-[var(--ink-secondary)]">Lượt:</span>
          {([15, 20, 30] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              disabled={updatingConfig}
              onClick={() => onUpdateConfig({ turnTimeoutSec: sec })}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 font-bold transition disabled:opacity-50',
                room.turnTimeoutSec === sec
                  ? 'border-orange-500 bg-orange-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
              )}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {KITTENS_TABLE_THEME_LIST.map((th) => (
          <button
            key={th.id}
            type="button"
            disabled={updatingConfig}
            onClick={() =>
              onUpdateConfig({ tableTheme: th.id as KittensTableTheme })
            }
            className={cn(
              'min-h-[36px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.tableTheme === th.id
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
            )}
          >
            {th.nameVi}
          </button>
        ))}
      </div>
    </div>
  );

  const playerLoadoutSlot = (
    <div className="space-y-2">
      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
        Chọn Mèo Đại Diện Của Bạn
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {KITTENS_AVATAR_LIST.map((av) => {
          const active = myPlayer?.avatarId === av.id;
          return (
            <button
              key={av.id}
              type="button"
              disabled={updatingConfig}
              aria-pressed={active}
              onClick={() =>
                onUpdateConfig({ avatarId: av.id as KittensAvatarId })
              }
              className={cn(
                'flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition disabled:opacity-50',
                active
                  ? 'border-orange-500 bg-orange-500/15 ring-1 ring-orange-500/40'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-orange-500/45',
              )}
            >
              <img
                src={av.imageUrl}
                alt={av.nameVi}
                width={36}
                height={36}
                className="h-9 w-9 rounded-lg object-cover"
              />
              <span className="truncate text-[11px] font-bold text-[var(--ink-primary)]">
                {av.nameVi}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <WaitingRoomShell
      game="kittens"
      accent="orange"
      badgeText={`PHÒNG CHỜ MÈO NỔ HD · ${modeSpec.nameVi}`}
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      backdropUrl={themeSpec.feltUrl}
      headerSubtitle={`Bàn: ${themeSpec.nameVi} · Bộ bài ${deckSize} lá · ${room.turnTimeoutSec}s/lượt`}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
      rosterFooterSlot={rosterFooterSlot}
      hostConfigSlot={hostConfigSlot}
      readOnlyConfigItems={readOnlyConfigItems}
      playerLoadoutSlot={playerLoadoutSlot}
      onUpdateRoomMeta={isHost ? (patch) => onUpdateConfig(patch) : undefined}
      updatingConfig={updatingConfig}
      onToggleReady={onToggleReady}
      togglingReady={togglingReady}
      onKickPlayer={onKickPlayer}
      kickingActorId={kickingActorId}
      onStartMatch={onStartMatch}
      starting={starting}
      startLabel="Bắt Đầu Trận Đấu"
      startingLabel="Đang xào bài..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Trận Đấu..."
    />
  );
}
