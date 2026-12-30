'use client';

import { Bot } from 'lucide-react';
import React, { useMemo } from 'react';

import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';
import {
  SKYGARDEN_MODE_CONFIGS,
  SKYGARDEN_MODE_LIST,
} from '@/lib/minigame/skygarden/catalog';
import type {
  SkyGardenMode,
  SkyGardenRoomSnapshot,
} from '@/lib/minigame/skygarden/types';
import { cn } from '@/lib/utils';

import {
  type OnlineLobbyRoomItem,
  OnlineLobbyPanel,
} from '@/components/minigame/shared/OnlineLobbyPanel';

export interface SkyGardenHubOnlineSectionProps {
  roomName: string;
  onRoomNameChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  mode: SkyGardenMode;
  onModeChange: (mode: SkyGardenMode) => void;
  maxPlayers: number;
  onMaxPlayersChange: (n: number) => void;
  botFill: boolean;
  onBotFillChange: (value: boolean) => void;
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  busyAction: string | null;
  viewerIdentityId?: string | null;
  openRooms: SkyGardenRoomSnapshot[];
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

const SEAT_OPTIONS = [2, 3, 4] as const;

export function SkyGardenHubOnlineSection({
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
}: SkyGardenHubOnlineSectionProps) {
  const roomItems: OnlineLobbyRoomItem[] = useMemo(
    () =>
      openRooms.map((rm) => {
        const modeCfg = SKYGARDEN_MODE_CONFIGS[rm.mode];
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
          {SKYGARDEN_MODE_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition',
                mode === m.id
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]',
              )}
            >
              {m.nameVi}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-[var(--ink-secondary)]">Số người:</span>
        {SEAT_OPTIONS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onMaxPlayersChange(n)}
            className={cn(
              'min-h-[34px] rounded-lg border px-2.5 font-bold',
              maxPlayers === n
                ? 'border-emerald-500 bg-emerald-600 text-white'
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
        <span>Tự bù Bot Mây AI vào ghế trống: {botFill ? 'Bật' : 'Tắt'}</span>
      </button>
    </div>
  );

  return (
    <OnlineLobbyPanel
      game="skygarden"
      accent="emerald"
      title="Phòng Vườn Mây Online (2-4 Người)"
      subtitle="Đua Lễ Hội Thu Hoạch 12x hoặc cùng đồng đội leo Cây Đậu Hợp Tác 12x"
      codePlaceholder="Nhập mã phòng (VD: SG2026)"
      roomNamePlaceholder="Tên phòng Vườn Mây (tùy chọn)"
      createButtonLabel="Tạo Phòng Vườn Mây Online"
      createBusyKey="skygarden_create"
      quickJoinBusyKey="skygarden_quick_join"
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
      roomsTitle="Phòng Vườn Mây Công Khai Đang Mở"
      emptyMessage="Chưa có phòng Vườn Mây công khai nào. Tạo phòng mới để rủ bạn bè cùng trồng cây!"
      offlineMessage="Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể chăm Vườn Mây Bất Tận hoặc đấu Solo 12x ngay!"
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
