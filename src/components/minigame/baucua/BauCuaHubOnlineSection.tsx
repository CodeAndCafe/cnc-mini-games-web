'use client';

import { Bot } from 'lucide-react';
import React, { useMemo } from 'react';

import {
  BAU_CUA_MODE_CONFIGS,
  BAU_CUA_MODE_LIST,
} from '@/lib/minigame/baucua/rules';
import type {
  BauCuaMode,
  BauCuaRoomSnapshot,
} from '@/lib/minigame/baucua/types';
import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';

import {
  type OnlineLobbyRoomItem,
  OnlineLobbyPanel,
} from '@/components/minigame/shared/OnlineLobbyPanel';

export interface BauCuaHubOnlineSectionProps {
  roomName: string;
  onRoomNameChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  mode: BauCuaMode;
  onModeChange: (mode: BauCuaMode) => void;
  maxPlayers: number;
  onMaxPlayersChange: (n: number) => void;
  botFill: boolean;
  onBotFillChange: (value: boolean) => void;
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  busyAction: string | null;
  viewerIdentityId?: string | null;
  openRooms: BauCuaRoomSnapshot[];
  loadingRooms: boolean;
  roomsOffline: boolean;
  deletingRoomId: string | null;
  roomActionError: string | null;
  onFetchOpenRooms: () => void;
  onDeleteRoom: (roomId: string) => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string, password?: string) => void;
  onQuickJoin?: () => void;
}

const SEAT_OPTIONS = [2, 3, 4, 5, 6, 7, 8] as const;

export function BauCuaHubOnlineSection({
  roomName,
  onRoomNameChange,
  password,
  onPasswordChange,
  mode,
  onModeChange,
  maxPlayers,
  onMaxPlayersChange,
  botFill,
  onBotFillChange,
  isPrivate,
  onPrivateChange,
  busyAction,
  viewerIdentityId,
  openRooms,
  loadingRooms,
  roomsOffline,
  deletingRoomId,
  roomActionError,
  onFetchOpenRooms,
  onDeleteRoom,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoin,
}: BauCuaHubOnlineSectionProps) {
  const roomItems: OnlineLobbyRoomItem[] = useMemo(
    () =>
      openRooms.map((rm) => {
        const modeCfg = BAU_CUA_MODE_CONFIGS[rm.mode];
        const host = rm.players.find((p) => p.isHost);
        return {
          id: rm.id,
          roomCode: rm.roomCode,
          name: rm.name,
          playerCount: rm.players.length,
          maxPlayers: rm.maxPlayers,
          hasPassword: rm.hasPassword,
          isPrivate: rm.isPrivate,
          isHost: isViewerRoomHost(rm, viewerIdentityId),
          metaText: `${modeCfg.nameVi}${host ? ` · Chủ: ${host.displayName}` : ''}`,
        };
      }),
    [openRooms, viewerIdentityId],
  );

  const createOptionsSlot = (
    <div className="space-y-2.5 text-xs">
      <div className="space-y-1">
        <span className="font-bold text-[var(--ink-secondary)]">Chế độ:</span>
        <div className="flex flex-wrap gap-1.5">
          {BAU_CUA_MODE_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition',
                mode === m.id
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]',
              )}
            >
              {m.nameVi}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-[var(--ink-secondary)]">Số ghế:</span>
        {SEAT_OPTIONS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onMaxPlayersChange(n)}
            className={cn(
              'min-h-[34px] rounded-lg border px-2.5 font-bold',
              maxPlayers === n
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
            )}
          >
            {n}P
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-pressed={botFill}
        onClick={() => onBotFillChange(!botFill)}
        className={cn(
          'inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition',
          botFill
            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
        )}
      >
        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Tự bù Bot AI Tết vào ghế trống: {botFill ? 'Bật' : 'Tắt'}</span>
      </button>
    </div>
  );

  return (
    <OnlineLobbyPanel
      game="baucua"
      accent="rose"
      title="Phòng Bầu Cua Online (2-8 Người)"
      subtitle="Lắc bát gốm 3D, nặn bát trực tiếp, săn Nổ Hũ Lì Xì cùng bạn bè"
      codePlaceholder="Nhập mã phòng (VD: BC8888)"
      roomNamePlaceholder="Tên sòng Bầu Cua (tùy chọn)"
      createButtonLabel="Tạo Phòng Bầu Cua Online"
      createBusyKey="baucua_create"
      quickJoinBusyKey="baucua_quick_join"
      busyAction={busyAction}
      roomName={roomName}
      onRoomNameChange={onRoomNameChange}
      isPrivate={isPrivate}
      onPrivateChange={onPrivateChange}
      password={password}
      onPasswordChange={onPasswordChange}
      createOptionsSlot={createOptionsSlot}
      onCreateRoom={onCreateOnlineRoom}
      onJoinRoom={onJoinOnlineRoom}
      onQuickJoin={onQuickJoin}
      roomsTitle="Sòng Bầu Cua Công Khai Đang Mở"
      emptyMessage="Chưa có phòng Bầu Cua công khai nào. Tạo phòng mới để rủ bạn bè khai xuân ngay!"
      offlineMessage="Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể lắc bát Solo vs Bot AI ngay!"
      rooms={roomItems}
      loadingRooms={loadingRooms}
      roomsOffline={roomsOffline}
      deletingRoomId={deletingRoomId}
      roomActionError={roomActionError}
      onRefreshRooms={onFetchOpenRooms}
      onDeleteRoom={onDeleteRoom}
    />
  );
}
