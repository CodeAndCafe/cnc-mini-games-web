'use client';

import React, { useMemo } from 'react';

import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import {
  UNO_AVATAR_LIST,
  UNO_AVATARS,
  UNO_MODE_LIST,
  UNO_MODES,
  UNO_PARTY_TOGGLE_KEYS,
  UNO_TABLE_THEME_LIST,
  UNO_TABLE_THEMES,
} from '@/lib/minigame/uno/decks';
import type {
  UnoAvatarId,
  UnoDifficulty,
  UnoHouseRuleToggleKey,
  UnoMode,
  UnoRoomSnapshot,
  UnoTableTheme,
  UpdateUnoRoomConfigRequest,
} from '@/lib/minigame/uno/types';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface UnoWaitingLobbyProps {
  room: UnoRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig: (patch: UpdateUnoRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const HOUSE_RULE_LABELS: Record<UnoHouseRuleToggleKey, string> = {
  stackDraw2: 'Cộng dồn +2',
  stackDraw4: 'Cộng dồn +4',
  sevenZeroSwap: 'Luật 7-0 Đổi Bài',
  jumpIn: 'Cướp Lượt Jump-In',
  drawUntilPlayable: 'Rút đến khi đánh được',
  wild4Challenge: 'Thách Thức Wild +4',
  forcePlay: 'Bắt buộc đánh',
};

const DIFF_OPTIONS: readonly { id: UnoDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

export function UnoWaitingLobby({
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
}: UnoWaitingLobbyProps) {
  const isHost = Boolean(
    room.isHost === true ||
      (myActorId && myActorId === room.hostActorId) ||
      room.players.some((p) => p.id === myActorId && p.isHost),
  );
  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === myActorId) ?? null,
    [myActorId, room.players],
  );

  const modeSpec = UNO_MODES[room.mode] ?? UNO_MODES.classic;
  const themeSpec = UNO_TABLE_THEMES[room.tableTheme] ?? UNO_TABLE_THEMES.emerald;

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((p) => {
        const av = UNO_AVATARS[p.avatarId] ?? UNO_AVATARS.fox;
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
    { label: 'Số ghế', value: `${room.maxPlayers} người` },
    { label: 'Độ khó Bot', value: formatBotDifficultyVi(room.aiDifficulty) },
    {
      label: 'Điểm đích',
      value:
        room.rules.targetScore > 0
          ? `${room.rules.targetScore} điểm`
          : '1 ván nhanh',
    },
  ];

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
        Cấu Hình Phòng UNO Studio-HD (Chủ Phòng)
      </p>

      <div className="flex flex-wrap gap-1.5">
        {UNO_MODE_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ mode: m.id as UnoMode })}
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
                  ? 'border-rose-500 bg-rose-600 text-white'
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

      <div className="flex flex-wrap gap-1.5">
        {UNO_TABLE_THEME_LIST.map((th) => (
          <button
            key={th.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ tableTheme: th.id as UnoTableTheme })}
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

      {room.mode === 'party' ? (
        <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
          {UNO_PARTY_TOGGLE_KEYS.map((key) => {
            const active = Boolean(room.rules[key]);
            return (
              <button
                key={key}
                type="button"
                disabled={updatingConfig}
                aria-pressed={active}
                onClick={() =>
                  onUpdateConfig({
                    rules: { ...room.rules, [key]: !active },
                  })
                }
                className={cn(
                  'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition disabled:opacity-50',
                  active
                    ? 'border-rose-500/60 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                )}
              >
                {active ? '✓ ' : ''}
                {HOUSE_RULE_LABELS[key]}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  const playerLoadoutSlot = (
    <div className="space-y-2">
      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
        Chọn Linh Vật Chibi Của Bạn
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {UNO_AVATAR_LIST.map((av) => {
          const active = myPlayer?.avatarId === av.id;
          return (
            <button
              key={av.id}
              type="button"
              disabled={updatingConfig}
              aria-pressed={active}
              onClick={() => onUpdateConfig({ avatarId: av.id as UnoAvatarId })}
              className={cn(
                'flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition disabled:opacity-50',
                active
                  ? 'border-rose-500 bg-rose-500/15 ring-1 ring-rose-500/40'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-rose-500/45',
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
      game="uno"
      accent="rose"
      badgeText={`PHÒNG CHỜ UNO STUDIO-HD · ${modeSpec.nameVi}`}
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      backdropUrl={themeSpec.feltUrl}
      headerSubtitle={`Mặt bàn: ${themeSpec.nameVi} · ${formatBotDifficultyVi(room.aiDifficulty)}`}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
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
      startLabel="Chia Bài Bắt Đầu"
      startingLabel="Đang chia bài..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Chia Bài Bắt Đầu..."
    />
  );
}
