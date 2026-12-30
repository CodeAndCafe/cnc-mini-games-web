'use client';

import React, { useMemo } from 'react';

import {
  DEFAULT_GAME_RULES,
  TOKEN_BY_ID,
  TOKEN_SPECS,
} from '@/lib/minigame/monopoly/boardData';
import {
  matchesRulePreset,
  VN_RULE_PRESETS,
  VN_RULE_TOGGLE_SPECS,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  BotDifficulty,
  GameRulesConfig,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import type { UpdateMonopolyRoomConfigRequest } from '@/lib/minigame/shared/lobbyApi';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { cn } from '@/lib/utils';

import { getModeLabelVi } from '@/components/minigame/monopoly/monopolyUiHelpers';
import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface MonopolyWaitingLobbyProps {
  room: RoomSnapshot;
  localPlayerId: string | null;
  starting: boolean;
  deletingRoom?: boolean;
  updatingConfig?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateConfig?: (patch: UpdateMonopolyRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const SEAT_OPTIONS: readonly (2 | 3 | 4)[] = [2, 3, 4];
const DIFF_OPTIONS: readonly { id: BotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Bot Dễ' },
  { id: 'medium', label: 'Bot Vừa' },
  { id: 'hard', label: 'Bot Khó' },
];
const TURN_LIMIT_OPTIONS: readonly { value: 0 | 35 | 60 | 100; label: string }[] = [
  { value: 0, label: 'Không giới hạn' },
  { value: 35, label: '35 lượt' },
  { value: 60, label: '60 lượt' },
  { value: 100, label: '100 lượt' },
];

export function MonopolyWaitingLobby({
  room,
  localPlayerId,
  starting,
  deletingRoom = false,
  updatingConfig = false,
  togglingReady = false,
  kickingActorId = null,
  errorMessage,
  onDismissError,
  onUpdateConfig,
  onToggleReady,
  onKickPlayer,
  onStartGame,
  onLeaveRoom,
  onDeleteRoom,
}: MonopolyWaitingLobbyProps) {
  const isHost = Boolean(
    room.isHost === true ||
      (localPlayerId && room.hostPlayerId === localPlayerId) ||
      room.players.some((p) => p.id === localPlayerId && p.isHost),
  );

  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === localPlayerId) ?? null,
    [localPlayerId, room.players],
  );

  const currentRules: GameRulesConfig = useMemo(
    () => ({ ...DEFAULT_GAME_RULES, ...room.rules }),
    [room.rules],
  );

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((p) => {
        const token = TOKEN_BY_ID[p.tokenId] ?? TOKEN_SPECS[0];
        return {
          id: p.id,
          displayName: p.displayName,
          isHost: p.isHost,
          isBot: p.playerType === 'bot',
          isMe: Boolean(localPlayerId && p.id === localPlayerId),
          playerType: p.playerType,
          ready: p.ready,
          connected: p.connected,
          subtitle: token.nameVi,
          avatarSlot: (
            <span
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border-2 bg-[var(--surface-card)] shadow-sm"
              style={{ borderColor: token.accentColor }}
            >
              <img
                src={token.imagePath}
                alt={token.nameVi}
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
            </span>
          ),
        };
      }),
    [localPlayerId, room.players],
  );

  const canStart =
    room.mode === 'online_mixed'
      ? room.players.length >= 1
      : room.players.length >= 2;

  const activePresetLabel =
    VN_RULE_PRESETS.find((preset) => matchesRulePreset(currentRules, preset))
      ?.labelVi ?? (room.ruleMode === 'official' ? 'Luật Chuẩn' : 'Luật Tùy Chỉnh');

  const readOnlyConfigItems = [
    {
      label: 'Chế độ',
      value: getModeLabelVi(room.mode, room.botDifficulty),
    },
    { label: 'Số ghế', value: `${room.maxPlayers} người` },
    { label: 'Bộ luật', value: activePresetLabel },
    {
      label: 'Nâng cấp nhà',
      value: currentRules.visitUpgrade
        ? 'Lên +1 cấp khi quay lại ô'
        : 'Chuẩn đủ bộ màu',
    },
    {
      label: 'Giới hạn lượt',
      value:
        currentRules.turnLimit > 0
          ? `${currentRules.turnLimit} lượt`
          : 'Không giới hạn',
    },
    { label: 'Độ khó Bot', value: formatBotDifficultyVi(room.botDifficulty) },
  ];

  const handleRuleToggle = (key: keyof GameRulesConfig) => {
    if (!onUpdateConfig) return;
    const prevVal = Boolean(currentRules[key]);
    onUpdateConfig({ rules: { ...currentRules, [key]: !prevVal } });
  };

  const hostConfigSlot = onUpdateConfig ? (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
        Cấu Hình Phòng Ai Là Tỷ Phú? (Chủ Phòng)
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Chế độ thi đấu
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'online_mixed', label: 'Bạn bè + Bot AI' },
                { id: 'online_pvp', label: 'Thuần PvP' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={updatingConfig}
                onClick={() => onUpdateConfig({ mode: opt.id })}
                className={cn(
                  'min-h-[38px] rounded-xl border px-2.5 text-xs font-bold transition disabled:opacity-50',
                  room.mode === opt.id
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Số ghế tối đa
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SEAT_OPTIONS.map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={updatingConfig || cnt < room.players.length}
                onClick={() => onUpdateConfig({ maxPlayers: cnt })}
                className={cn(
                  'min-h-[38px] flex-1 rounded-xl border px-3 text-xs font-bold transition disabled:opacity-40',
                  room.maxPlayers === cnt
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
                )}
              >
                {cnt} người
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Độ khó Bot AI
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {DIFF_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={updatingConfig}
                onClick={() => onUpdateConfig({ botDifficulty: opt.id })}
                className={cn(
                  'min-h-[36px] rounded-xl border px-2 text-xs font-bold transition disabled:opacity-50',
                  room.botDifficulty === opt.id
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Giới hạn lượt
          </span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {TURN_LIMIT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={updatingConfig}
                onClick={() =>
                  onUpdateConfig({
                    rules: { ...currentRules, turnLimit: opt.value },
                  })
                }
                className={cn(
                  'min-h-[36px] rounded-xl border px-2 text-[11px] font-bold transition disabled:opacity-50',
                  currentRules.turnLimit === opt.value
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Rule Presets & House Toggles */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
        <div className="flex flex-wrap gap-1.5">
          {VN_RULE_PRESETS.map((preset) => {
            const active = matchesRulePreset(currentRules, preset);
            return (
              <button
                key={preset.id}
                type="button"
                disabled={updatingConfig}
                onClick={() =>
                  onUpdateConfig({
                    rules: { ...currentRules, ...preset.rules },
                  })
                }
                className={cn(
                  'min-h-[36px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
                  active
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
                )}
              >
                {preset.labelVi}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {VN_RULE_TOGGLE_SPECS.map((spec) => {
            const active = Boolean(currentRules[spec.key]);
            return (
              <button
                key={spec.key}
                type="button"
                disabled={updatingConfig}
                aria-pressed={active}
                onClick={() => handleRuleToggle(spec.key)}
                className={cn(
                  'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition disabled:opacity-50',
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                )}
              >
                {active ? '✓ ' : ''}
                {spec.titleVi}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  ) : undefined;

  const playerLoadoutSlot = onUpdateConfig ? (
    <div className="space-y-2">
      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
        Chọn Linh Vật Của Bạn
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {TOKEN_SPECS.map((tok) => {
          const active = myPlayer?.tokenId === tok.id;
          return (
            <button
              key={tok.id}
              type="button"
              disabled={updatingConfig}
              aria-pressed={active}
              onClick={() =>
                onUpdateConfig({ tokenId: tok.id as TokenId })
              }
              className={cn(
                'flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition disabled:opacity-50',
                active
                  ? 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-emerald-500/45',
              )}
            >
              <img
                src={tok.imagePath}
                alt={tok.nameVi}
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <span className="truncate text-[11px] font-bold text-[var(--ink-primary)]">
                {tok.nameVi}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  ) : undefined;

  return (
    <WaitingRoomShell
      game="monopoly"
      accent="emerald"
      badgeText="PHÒNG CHỜ AI LÀ TỶ PHÚ?"
      roomCode={room.code}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      headerSubtitle={`${getModeLabelVi(room.mode, room.botDifficulty)} · ${activePresetLabel}`}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
      rosterSubtitle={
        room.mode === 'online_mixed'
          ? 'Ghế trống sẽ tự bù Bot AI khi chủ phòng bắt đầu'
          : 'Cần tối thiểu 2 người chơi thật để bắt đầu PvP'
      }
      emptySeatLabel={(num) =>
        room.mode === 'online_mixed'
          ? `Ghế #${num} - Trống (Tự bù Bot AI)`
          : `Ghế #${num} - Đang chờ người chơi...`
      }
      hostConfigSlot={hostConfigSlot}
      readOnlyConfigItems={readOnlyConfigItems}
      playerLoadoutSlot={playerLoadoutSlot}
      onUpdateRoomMeta={
        isHost && onUpdateConfig
          ? (patch) => onUpdateConfig(patch)
          : undefined
      }
      updatingConfig={updatingConfig}
      onToggleReady={onToggleReady}
      togglingReady={togglingReady}
      onKickPlayer={onKickPlayer}
      kickingActorId={kickingActorId}
      onStartMatch={onStartGame}
      starting={starting}
      startLabel="Bắt Đầu Ván Đấu"
      startingLabel="Đang khởi tạo bàn cờ..."
      startDisabled={!canStart}
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Ván Đấu..."
    />
  );
}
