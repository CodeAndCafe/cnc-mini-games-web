'use client';

import { Lock } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import {
  BOMBER_CHARACTER_LIST,
  BOMBER_CHARACTERS,
} from '@/lib/minigame/bomber/characters';
import {
  isStage11Unlocked,
  readBomberEggProgress,
} from '@/lib/minigame/bomber/easterEggs';
import { BOMBER_MAP_LIST, BOMBER_MAPS } from '@/lib/minigame/bomber/maps';
import type {
  BomberDifficulty,
  BomberRoomSnapshot,
  UpdateBomberRoomConfigRequest,
} from '@/lib/minigame/bomber/types';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface BomberWaitingLobbyProps {
  room: BomberRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingConfig: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig: (patch: UpdateBomberRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const DIFF_OPTIONS: readonly { id: BomberDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

export function BomberWaitingLobby({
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
}: BomberWaitingLobbyProps) {
  const [eggProgress, setEggProgress] = useState(() => readBomberEggProgress());

  useEffect(() => {
    setEggProgress(readBomberEggProgress());
  }, []);

  const goldenUnlocked = eggProgress.unlocked.includes('konami_gold');
  const glitchUnlocked = isStage11Unlocked(eggProgress);

  const isHost = Boolean(
    typeof room.isHost === 'boolean'
      ? room.isHost
      : myActorId && myActorId === room.hostActorId,
  );
  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === myActorId) ?? null,
    [myActorId, room.players],
  );
  const mapSpec = BOMBER_MAPS[room.mapId] ?? BOMBER_MAPS.cafe_plaza;

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((seat) => {
        const ch =
          BOMBER_CHARACTERS[seat.characterId] ?? BOMBER_CHARACTERS.classic;
        return {
          id: seat.id,
          displayName: seat.displayName,
          isHost: seat.isHost,
          isBot: seat.isBot,
          isMe: Boolean(myActorId && seat.id === myActorId),
          playerType: seat.playerType,
          ready: seat.ready,
          connected: seat.connected,
          subtitle: ch.nameVi,
          avatarSlot: (
            <span
              className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/20 shadow-sm"
              style={{ backgroundColor: ch.bodyHex }}
            >
              <img
                src={ch.spriteUrl}
                alt={ch.nameVi}
                width={40}
                height={40}
                className="h-full w-full object-contain p-0.5"
              />
            </span>
          ),
        };
      }),
    [myActorId, room.players],
  );

  const readOnlyConfigItems = [
    { label: 'Bản đồ', value: mapSpec.nameVi },
    { label: 'Số ghế', value: `${room.maxPlayers} người` },
    { label: 'Độ khó Bot', value: formatBotDifficultyVi(room.botDifficulty) },
  ];

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-orange-700 dark:text-orange-300">
        Cấu Hình Đấu Trường Đặt Boom (Chủ Phòng)
      </p>

      <div className="flex flex-wrap gap-1.5">
        {BOMBER_MAP_LIST.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={updatingConfig}
            onClick={() => onUpdateConfig({ mapId: m.id })}
            className={cn(
              'min-h-[38px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
              room.mapId === m.id
                ? 'border-orange-500 bg-orange-600 text-white'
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
                  ? 'border-orange-500 bg-orange-600 text-white'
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
                room.botDifficulty === d.id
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

  const playerLoadoutSlot = (
    <div className="space-y-2">
      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
        Chọn Chiến Binh Đặt Boom Của Bạn
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {BOMBER_CHARACTER_LIST.map((ch) => {
          const locked =
            (ch.id === 'golden' && !goldenUnlocked) ||
            (ch.id === 'glitch' && !glitchUnlocked);
          const active = myPlayer?.characterId === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              disabled={updatingConfig || locked}
              aria-pressed={active}
              title={locked ? ch.unlockRequirementVi : ch.perkVi}
              onClick={() => onUpdateConfig({ characterId: ch.id })}
              className={cn(
                'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition',
                active
                  ? 'border-orange-500 bg-orange-500/15 ring-1 ring-orange-500/40 text-[var(--ink-primary)]'
                  : locked
                    ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--surface-card)] opacity-55 text-[var(--ink-muted)]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-orange-500/50',
              )}
            >
              <span
                className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg"
                style={{ backgroundColor: ch.bodyHex }}
              >
                <img
                  src={ch.spriteUrl}
                  alt={ch.nameVi}
                  width={32}
                  height={32}
                  className={cn(
                    'h-full w-full object-contain p-0.5',
                    locked ? 'brightness-0 opacity-45' : '',
                  )}
                />
                {locked ? (
                  <Lock
                    className="absolute h-3.5 w-3.5 text-white"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
              <span className="truncate">{ch.nameVi}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <WaitingRoomShell
      game="bomber"
      accent="orange"
      badgeText="PHÒNG CHỜ ĐẶT BOOM ĐẠI CHIẾN HD"
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      backdropUrl={mapSpec.backdropUrl}
      headerSubtitle={`Bản đồ: ${mapSpec.nameVi} · ${formatBotDifficultyVi(room.botDifficulty)}`}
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
      startLabel="Bắt Đầu Đặt Boom"
      startingLabel="Đang vào đấu trường..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Đặt Boom..."
    />
  );
}
