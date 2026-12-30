'use client';

import React, { useMemo } from 'react';

import { BOMBER_MAP_LIST, BOMBER_MAPS } from '@/lib/minigame/bomber/maps';
import type {
  BomberDifficulty,
  BomberMapId,
  BomberRoomSnapshot,
} from '@/lib/minigame/bomber/types';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';

import {
  type OnlineLobbyRoomItem,
  OnlineLobbyPanel,
} from '@/components/minigame/shared/OnlineLobbyPanel';

export interface BomberHubOnlineSectionProps {
  roomName: string;
  onRoomNameChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  selectedMap: BomberMapId;
  onSelectMap: (mapId: BomberMapId) => void;
  botDifficulty: BomberDifficulty;
  onBotDifficultyChange: (d: BomberDifficulty) => void;
  maxPlayers: 2 | 3 | 4;
  onMaxPlayersChange: (n: 2 | 3 | 4) => void;
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  busyAction: string | null;
  viewerIdentityId?: string | null;
  openRooms: BomberRoomSnapshot[];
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

const DIFF_OPTIONS: readonly { id: BomberDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

export function BomberHubOnlineSection({
  roomName,
  onRoomNameChange,
  password,
  onPasswordChange,
  selectedMap,
  onSelectMap,
  botDifficulty,
  onBotDifficultyChange,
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
  onFetchOpenRooms,
  onDeleteRoom,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoin,
}: BomberHubOnlineSectionProps) {
  const roomItems: OnlineLobbyRoomItem[] = useMemo(
    () =>
      openRooms.map((rm) => {
        const mapSpec = BOMBER_MAPS[rm.mapId] ?? BOMBER_MAPS.cafe_plaza;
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
          metaText: `${mapSpec.nameVi} · ${formatBotDifficultyVi(rm.botDifficulty)}${host ? ` · Chủ: ${host.displayName}` : ''}`,
        };
      }),
    [openRooms, viewerIdentityId],
  );

  const createOptionsSlot = (
    <div className="space-y-2.5 text-xs">
      <div className="space-y-1">
        <span className="font-bold text-[var(--ink-secondary)]">Bản đồ:</span>
        <div className="flex flex-wrap gap-1.5">
          {BOMBER_MAP_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMap(m.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition',
                selectedMap === m.id
                  ? 'border-orange-500 bg-orange-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]',
              )}
            >
              {m.nameVi}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[var(--ink-secondary)]">Ghế:</span>
          {([2, 3, 4] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onMaxPlayersChange(n)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 font-bold',
                maxPlayers === n
                  ? 'border-orange-500 bg-orange-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
              )}
            >
              {n}P
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[var(--ink-secondary)]">Bot AI:</span>
          {DIFF_OPTIONS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => onBotDifficultyChange(d.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 font-bold',
                botDifficulty === d.id
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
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
    <OnlineLobbyPanel
      game="bomber"
      accent="orange"
      title="Phòng Online Đặt Boom (2-4 Người)"
      subtitle="Đấu trường PvP thời gian thực, hỗ trợ bù Bot AI và mật khẩu phòng riêng"
      codePlaceholder="Nhập mã phòng (VD: BM4041)"
      roomNamePlaceholder="Tên phòng Đặt Boom (tùy chọn)"
      createButtonLabel="Tạo Phòng Đặt Boom Online"
      createBusyKey="bomber_create"
      quickJoinBusyKey="bomber_quick_join"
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
      roomsTitle="Phòng Chờ Đặt Boom Đang Mở"
      emptyMessage="Chưa có phòng Đặt Boom công khai nào. Tạo phòng mới để mời bạn bè ngay!"
      offlineMessage="Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể chiến ngay chế độ Chiến Dịch 10+1 màn hoặc Đấu Trường AI!"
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
