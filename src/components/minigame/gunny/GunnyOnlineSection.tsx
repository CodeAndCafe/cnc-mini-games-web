'use client';

import React, { useMemo, useState } from 'react';

import { GUNNY_BOSS_LIST, GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import { GUNNY_PVE_MODE_LIST, GUNNY_PVE_MODES } from '@/lib/minigame/gunny/bossModes';
import { GUNNY_MAP_LIST, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type {
  AvatarId,
  BossId,
  GunnyBotDifficulty,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyRoomSnapshot,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { formatBotDifficultyVi } from '@/lib/minigame/shared/roomFormatting';
import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';

import {
  OnlineLobbyPanel,
  type OnlineLobbyRoomItem,
} from '@/components/minigame/shared/OnlineLobbyPanel';

export type GunnyOnlinePresetId =
  | 'pvp_1v1'
  | 'pvp_2v2'
  | 'pvp_ffa_3'
  | 'pvp_ffa_4'
  | 'boss_coop_4';

export interface GunnyOnlineCreateConfig {
  name?: string;
  mode: 'online_pvp' | 'boss_raid';
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  mapId: MapId;
  bossId?: BossId;
  maxPlayers: 1 | 2 | 3 | 4;
  isPrivate: boolean;
  password?: string;
  botDifficulty: GunnyBotDifficulty;
  weaponId: WeaponId;
  avatarId: AvatarId;
}

export interface GunnyOnlineSectionProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  selectedWeapon: WeaponId;
  selectedAvatar: AvatarId;
  openRooms: GunnyRoomSnapshot[];
  loadingRooms: boolean;
  roomsOffline: boolean;
  deletingRoomId: string | null;
  roomActionError: string | null;
  effectiveViewerId: string | null;
  busyAction: string | null;
  onRefreshRooms: () => void;
  onDeleteRoom: (roomId: string) => void;
  onCreateOnlineRoom: (config: GunnyOnlineCreateConfig) => void;
  onJoinOnlineRoom: (
    code: string,
    weaponId: WeaponId,
    avatarId: AvatarId,
    password?: string,
  ) => void;
  onQuickJoin?: () => void;
}

const PRESETS: ReadonlyArray<{
  id: GunnyOnlinePresetId;
  label: string;
  mode: 'online_pvp' | 'boss_raid';
  pvpFormat: GunnyPvpFormat;
  maxPlayers: 2 | 3 | 4;
}> = [
  { id: 'pvp_1v1', label: 'PvP 1v1', mode: 'online_pvp', pvpFormat: 'teams', maxPlayers: 2 },
  { id: 'pvp_2v2', label: 'PvP 2v2', mode: 'online_pvp', pvpFormat: 'teams', maxPlayers: 4 },
  { id: 'pvp_ffa_3', label: 'FFA 3P', mode: 'online_pvp', pvpFormat: 'ffa', maxPlayers: 3 },
  { id: 'pvp_ffa_4', label: 'FFA 4P', mode: 'online_pvp', pvpFormat: 'ffa', maxPlayers: 4 },
  { id: 'boss_coop_4', label: 'Co-op Boss 4P', mode: 'boss_raid', pvpFormat: 'teams', maxPlayers: 4 },
];

const DIFF_OPTIONS: readonly { id: GunnyBotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Tập Sự' },
  { id: 'medium', label: 'Xạ Thủ' },
  { id: 'hard', label: 'Cao Thủ' },
];

export function GunnyOnlineSection({
  sectionRef,
  selectedWeapon,
  selectedAvatar,
  openRooms,
  loadingRooms,
  roomsOffline,
  deletingRoomId,
  roomActionError,
  effectiveViewerId,
  busyAction,
  onRefreshRooms,
  onDeleteRoom,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoin,
}: GunnyOnlineSectionProps) {
  const [presetId, setPresetId] = useState<GunnyOnlinePresetId>('pvp_2v2');
  const [onlineMap, setOnlineMap] = useState<MapId>('bridge');
  const [onlineBoss, setOnlineBoss] = useState<BossId>('mathias');
  const [onlinePveMode, setOnlinePveMode] = useState<GunnyPveMode>('campaign');
  const [onlineDifficulty, setOnlineDifficulty] =
    useState<GunnyBotDifficulty>('medium');
  const [roomName, setRoomName] = useState('');
  const [password, setPassword] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[1];
  const isBoss = preset.mode === 'boss_raid';

  const roomItems: OnlineLobbyRoomItem[] = useMemo(
    () =>
      openRooms.map((rm) => {
        const mapName = GUNNY_MAPS[rm.mapId]?.nameVi ?? rm.mapId;
        const host = rm.players.find((p) => p.isHost);
        const modeLabel =
          rm.mode === 'boss_raid'
            ? `Boss ${rm.bossId ? (GUNNY_BOSSES[rm.bossId]?.nameVi ?? rm.bossId) : ''} (${GUNNY_PVE_MODES[rm.pveMode ?? 'campaign'].nameVi})`
            : rm.pvpFormat === 'ffa'
              ? 'Hỗn Chiến FFA'
              : `Đấu Đội ${rm.maxPlayers}P`;
        return {
          id: rm.id,
          roomCode: rm.roomCode,
          name: rm.name,
          playerCount: rm.players.length,
          maxPlayers: rm.maxPlayers,
          hasPassword: rm.hasPassword,
          isPrivate: rm.isPrivate,
          isHost: isViewerRoomHost(rm, effectiveViewerId),
          metaText: `${modeLabel} · ${mapName} · ${formatBotDifficultyVi(rm.botDifficulty)}${host ? ` · Chủ: ${host.displayName}` : ''}`,
        };
      }),
    [effectiveViewerId, openRooms],
  );

  const createOptionsSlot = (
    <div className="space-y-2.5 text-xs">
      <div className="space-y-1">
        <span className="font-bold text-[var(--ink-secondary)]">Thể thức:</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPresetId(p.id)}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition',
                presetId === p.id
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {isBoss ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {GUNNY_BOSS_LIST.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setOnlineBoss(b.id);
                  setOnlineMap(b.mapId);
                }}
                className={cn(
                  'min-h-[32px] rounded-lg border px-2.5 text-[11px] font-bold',
                  onlineBoss === b.id
                    ? 'border-rose-500 bg-rose-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                )}
              >
                {b.nameVi}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GUNNY_PVE_MODE_LIST.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => setOnlinePveMode(pm.id)}
                className={cn(
                  'min-h-[32px] rounded-lg border px-2.5 text-[11px] font-bold',
                  onlinePveMode === pm.id
                    ? 'border-orange-500 bg-orange-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                )}
              >
                {pm.nameVi}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <span className="font-bold text-[var(--ink-secondary)]">
            Đấu trường:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {GUNNY_MAP_LIST.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setOnlineMap(m.id)}
                className={cn(
                  'min-h-[32px] rounded-lg border px-2.5 text-[11px] font-bold',
                  onlineMap === m.id
                    ? 'border-sky-500 bg-sky-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                )}
              >
                {m.nameVi}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-[var(--ink-secondary)]">Bot AI:</span>
        {DIFF_OPTIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setOnlineDifficulty(d.id)}
            className={cn(
              'min-h-[34px] rounded-lg border px-2.5 font-bold',
              onlineDifficulty === d.id
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
            )}
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <OnlineLobbyPanel
      game="gunny"
      accent="sky"
      sectionRef={sectionRef}
      title="Phòng Online PvP & Co-op Boss (2-4P)"
      subtitle="Bắn tọa độ 1v1 / 2v2 / Hỗn Chiến FFA 4P hoặc lập tổ đội săn Boss"
      codePlaceholder="Nhập mã phòng (VD: GN7788)"
      roomNamePlaceholder="Tên phòng Gunny (tùy chọn)"
      createButtonLabel="Tạo Phòng Gunny Online"
      createBusyKey="gunny_create"
      quickJoinBusyKey="gunny_quick_join"
      busyAction={busyAction}
      roomName={roomName}
      onRoomNameChange={setRoomName}
      isPrivate={isPrivate}
      onPrivateChange={setIsPrivate}
      password={password}
      onPasswordChange={setPassword}
      createOptionsSlot={createOptionsSlot}
      onCreateRoom={() =>
        onCreateOnlineRoom({
          name: roomName.trim() || undefined,
          mode: preset.mode,
          pvpFormat: preset.pvpFormat,
          pveMode: isBoss ? onlinePveMode : undefined,
          bossRushCount:
            isBoss && onlinePveMode === 'boss_rush' ? 3 : undefined,
          mapId: isBoss ? GUNNY_BOSSES[onlineBoss].mapId : onlineMap,
          bossId: isBoss ? onlineBoss : undefined,
          maxPlayers: preset.maxPlayers,
          isPrivate,
          password: password.trim() || undefined,
          botDifficulty: onlineDifficulty,
          weaponId: selectedWeapon,
          avatarId: selectedAvatar,
        })
      }
      onJoinRoom={(code, pwd) =>
        onJoinOnlineRoom(code, selectedWeapon, selectedAvatar, pwd)
      }
      onQuickJoin={onQuickJoin}
      roomsTitle="Phòng Chờ Gunny Đang Mở"
      emptyMessage="Chưa có phòng Gunny công khai nào. Tạo phòng mới hoặc tổ đội Co-op Boss ngay!"
      offlineMessage="Máy chủ phòng Online Gunny tạm ngoại tuyến. Bạn vẫn có thể bắn Solo vs AI hoặc Phó Bản Boss ngay!"
      rooms={roomItems}
      loadingRooms={loadingRooms}
      roomsOffline={roomsOffline}
      deletingRoomId={deletingRoomId}
      roomActionError={roomActionError}
      onRefreshRooms={onRefreshRooms}
      onDeleteRoom={onDeleteRoom}
    />
  );
}
