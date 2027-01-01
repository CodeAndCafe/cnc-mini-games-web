'use client';

import React, { useMemo } from 'react';

import { LUDO_MODE_LIST, LUDO_THEME_LIST } from '@/lib/minigame/ludo/themes';
import type {
  LudoBoardThemeId,
  LudoDifficulty,
  LudoMode,
  LudoRoomSnapshot,
} from '@/lib/minigame/ludo/types';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';

import {
  OnlineLobbyPanel,
  type OnlineLobbyRoomItem,
} from '@/components/minigame/shared/OnlineLobbyPanel';

export interface LudoHubOnlineSectionProps {
  roomName: string;
  onRoomNameChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  mode: LudoMode;
  onModeChange: (mode: LudoMode) => void;
  boardTheme: LudoBoardThemeId;
  onBoardThemeChange: (theme: LudoBoardThemeId) => void;
  difficulty: LudoDifficulty;
  onDifficultyChange: (d: LudoDifficulty) => void;
  maxPlayers: 2 | 3 | 4;
  onMaxPlayersChange: (n: 2 | 3 | 4) => void;
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  busyAction: string | null;
  viewerIdentityId?: string | null;
  openRooms: LudoRoomSnapshot[];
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

const DIFF_OPTIONS: readonly { id: LudoDifficulty; label: string }[] = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

export function LudoHubOnlineSection({
  roomName,
  onRoomNameChange,
  password,
  onPasswordChange,
  mode,
  onModeChange,
  boardTheme,
  onBoardThemeChange,
  difficulty,
  onDifficultyChange,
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
}: LudoHubOnlineSectionProps) {
  const roomItems: OnlineLobbyRoomItem[] = useMemo(
    () =>
      openRooms.map((rm) => {
        const modeName =
          rm.mode === 'classic_vn' ? 'Cổ Điển 2 Xúc Xắc' : 'Siêu Tốc Arcade';
        const themeSpec = LUDO_THEME_LIST.find((t) => t.id === rm.boardTheme);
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
          metaText: `${modeName}${themeSpec ? ` · ${themeSpec.nameVi}` : ''} · ${formatBotDifficultyVi(rm.aiDifficulty)}${host ? ` · Chủ: ${host.displayName}` : ''}`,
        };
      }),
    [openRooms, viewerIdentityId],
  );

  const createOptionsSlot = (
    <div className="space-y-2.5 text-xs">
      <div className="space-y-1">
        <span className="font-bold text-[var(--ink-secondary)]">Chế độ:</span>
        <div className="grid grid-cols-2 gap-1.5">
          {LUDO_MODE_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={cn(
                'min-h-[36px] rounded-xl border px-2.5 text-[11px] font-bold transition',
                mode === m.id
                  ? 'border-violet-500 bg-violet-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]',
              )}
            >
              {m.nameVi}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1">
        <span className="font-bold text-[var(--ink-secondary)]">
          Chủ đề bàn cờ:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {LUDO_THEME_LIST.map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => onBoardThemeChange(th.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition',
                boardTheme === th.id
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]',
              )}
            >
              {th.nameVi}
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
                  ? 'border-violet-500 bg-violet-600 text-white'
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
              onClick={() => onDifficultyChange(d.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 font-bold',
                difficulty === d.id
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
      game="ludo"
      accent="violet"
      title="Phòng Cờ Cá Ngựa Online (2-4 Người)"
      subtitle="Đua ngựa ngược chiều kim đồng hồ chuẩn Việt Nam cùng bạn bè và Bot AI"
      codePlaceholder="Nhập mã phòng (VD: LD8821)"
      roomNamePlaceholder="Tên phòng Cờ Cá Ngựa (tùy chọn)"
      createButtonLabel="Tạo Phòng Cờ Cá Ngựa Online"
      createBusyKey="ludo_create"
      quickJoinBusyKey="ludo_quick_join"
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
      roomsTitle="Phòng Chờ Cờ Cá Ngựa Đang Mở"
      emptyMessage="Chưa có phòng Cờ Cá Ngựa công khai nào. Tạo phòng mới để mời bạn bè ngay!"
      offlineMessage="Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể đấu ngay với Bot AI 60fps ngoại tuyến!"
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
