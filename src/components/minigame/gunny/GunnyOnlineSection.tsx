'use client';

import {
  Globe,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import { GUNNY_PVE_MODES } from '@/lib/minigame/gunny/bossModes';
import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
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
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';
import { isViewerRoomHost } from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';

import { RoomListActions } from '@/components/minigame/RoomListActions';

export type GunnyOnlinePresetId =
  | 'pvp_1v1'
  | 'pvp_2v2'
  | 'pvp_ffa_3'
  | 'pvp_ffa_4'
  | 'boss_coop_4';

export interface GunnyOnlineCreateConfig {
  mode: 'online_pvp' | 'boss_raid';
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  mapId: MapId;
  bossId?: BossId;
  maxPlayers: 1 | 2 | 3 | 4;
  isPrivate: boolean;
  botDifficulty: GunnyBotDifficulty;
  weaponId: WeaponId;
  avatarId: AvatarId;
}

export interface GunnyOnlineSectionProps {
  sectionRef: React.RefObject<HTMLElement>;
  selectedMap: MapId;
  selectedBoss: BossId;
  selectedPveMode: GunnyPveMode;
  bossRushCount: 3 | 5;
  selectedWeapon: WeaponId;
  selectedAvatar: AvatarId;
  botDifficulty: GunnyBotDifficulty;
  openRooms: GunnyRoomSnapshot[];
  loadingRooms: boolean;
  roomsOffline: boolean;
  copiedCode: string | null;
  deletingRoomId: string | null;
  roomActionError: string | null;
  effectiveViewerId: string | null;
  busyAction: string | null;
  onRefreshRooms: () => void;
  onCopyCode: (code: string) => void;
  onDeleteRoom: (roomId: string) => void;
  onCreateOnlineRoom: (config: GunnyOnlineCreateConfig) => void;
  onJoinOnlineRoom: (
    code: string,
    weaponId: WeaponId,
    avatarId: AvatarId,
  ) => void;
}

const ONLINE_PRESETS: ReadonlyArray<{
  id: GunnyOnlinePresetId;
  label: string;
  sub: string;
}> = [
  { id: 'pvp_1v1', label: 'PvP 1v1', sub: '2P · 2 Đội' },
  { id: 'pvp_2v2', label: 'PvP 2v2', sub: '4P · 2 Đội' },
  { id: 'pvp_ffa_3', label: 'FFA 3P', sub: '3P Hỗn Chiến' },
  { id: 'pvp_ffa_4', label: 'FFA 4P', sub: '4P Hỗn Chiến' },
  { id: 'boss_coop_4', label: 'Boss Co-op', sub: 'Tối đa 4P PvE' },
];

function formatRoomBadge(room: GunnyRoomSnapshot): string {
  if (room.mode === 'boss_raid') {
    const modeLabel = room.pveMode
      ? GUNNY_PVE_MODES[room.pveMode]?.shortLabel
      : 'Chiến Dịch';
    return `Boss ${room.maxPlayers}P · ${modeLabel}`;
  }
  if (room.pvpFormat === 'ffa' || room.maxPlayers === 3) {
    return `FFA ${room.maxPlayers}P`;
  }
  return room.maxPlayers >= 4 ? 'PvP 2v2' : 'PvP 1v1';
}

export function GunnyOnlineSection({
  sectionRef,
  selectedMap,
  selectedBoss,
  selectedPveMode,
  bossRushCount,
  selectedWeapon,
  selectedAvatar,
  botDifficulty,
  openRooms,
  loadingRooms,
  roomsOffline,
  copiedCode,
  deletingRoomId,
  roomActionError,
  effectiveViewerId,
  busyAction,
  onRefreshRooms,
  onCopyCode,
  onDeleteRoom,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
}: GunnyOnlineSectionProps) {
  const [onlinePreset, setOnlinePreset] =
    useState<GunnyOnlinePresetId>('pvp_2v2');
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);
  const [joinCode, setJoinCode] = useState('');

  const weaponSpec = GUNNY_WEAPONS[selectedWeapon] ?? GUNNY_WEAPONS.luudan;
  const bossSpec = GUNNY_BOSSES[selectedBoss] ?? GUNNY_BOSSES.ant_queen;

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    onJoinOnlineRoom(clean, selectedWeapon, selectedAvatar);
  };

  const handleCreateRoomClick = () => {
    if (onlinePreset === 'boss_coop_4') {
      onCreateOnlineRoom({
        mode: 'boss_raid',
        pvpFormat: 'teams',
        pveMode: selectedPveMode,
        bossRushCount:
          selectedPveMode === 'boss_rush' ? bossRushCount : undefined,
        mapId: bossSpec.mapId,
        bossId: bossSpec.id,
        maxPlayers: 4,
        isPrivate: isPrivateRoom,
        botDifficulty,
        weaponId: selectedWeapon,
        avatarId: selectedAvatar,
      });
      return;
    }
    const maxPlayers: 2 | 3 | 4 =
      onlinePreset === 'pvp_1v1'
        ? 2
        : onlinePreset === 'pvp_ffa_3'
          ? 3
          : 4;
    const pvpFormat: GunnyPvpFormat =
      onlinePreset === 'pvp_ffa_3' || onlinePreset === 'pvp_ffa_4'
        ? 'ffa'
        : 'teams';
    onCreateOnlineRoom({
      mode: 'online_pvp',
      pvpFormat,
      mapId: selectedMap,
      maxPlayers,
      isPrivate: isPrivateRoom,
      botDifficulty,
      weaponId: selectedWeapon,
      avatarId: selectedAvatar,
    });
  };

  return (
    <section
      ref={sectionRef}
      className="flex flex-col justify-between rounded-3xl border-2 border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-sm">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
              Phòng Online PvP & Co-op (Tối Đa 4P)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Tạo phòng 1v1, 2v2, Hỗn Chiến FFA 3-4P hoặc Săn Boss Co-op 4P kèm
              tùy chọn bù Bot AI khi bắt đầu
            </p>
          </div>
        </div>

        <form
          onSubmit={handleJoinSubmit}
          className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5"
        >
          <label
            htmlFor="gunny-join-code-input"
            className="block text-xs font-extrabold text-amber-900 dark:text-amber-200"
          >
            Vào Phòng Gunny Bằng Mã 6 Ký Tự
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="gunny-join-code-input"
              type="text"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="VD: GN4821"
              className="font-mono min-h-[44px] min-w-0 flex-1 rounded-xl border border-amber-500/45 bg-[var(--surface-card)] px-3.5 text-sm font-extrabold uppercase tracking-widest text-[var(--ink-primary)] placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!joinCode.trim() || busyAction !== null}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'gunny_join' ? 'Đang vào...' : 'Vào Phòng'}
            </button>
          </div>
        </form>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-primary)]">
              Tạo Phòng Gunny Online
            </p>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setIsPrivateRoom(false)}
                className={cn(
                  'inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition',
                  !isPrivateRoom
                    ? 'bg-sky-600 text-white'
                    : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                )}
              >
                <Globe className="h-3 w-3" aria-hidden="true" />
                Công khai
              </button>
              <button
                type="button"
                onClick={() => setIsPrivateRoom(true)}
                className={cn(
                  'inline-flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition',
                  isPrivateRoom
                    ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-950'
                    : 'bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                )}
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Riêng tư
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ONLINE_PRESETS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={onlinePreset === opt.id}
                onClick={() => setOnlinePreset(opt.id)}
                className={cn(
                  'flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition',
                  onlinePreset === opt.id
                    ? 'border-amber-500 bg-amber-500/20 text-[var(--ink-primary)] ring-1 ring-amber-500/40'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:border-amber-500/40',
                )}
              >
                <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                  {opt.label}
                </span>
                <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  {opt.id === 'boss_coop_4' ? bossSpec.nameVi : opt.sub}
                </span>
              </button>
            ))}
          </div>

          <p className="text-[11px] text-[var(--ink-secondary)]">
            Bản đồ:{' '}
            <strong className="text-[var(--ink-primary)]">
              {onlinePreset === 'boss_coop_4'
                ? GUNNY_MAPS[bossSpec.mapId].nameVi
                : GUNNY_MAPS[selectedMap].nameVi}
            </strong>{' '}
            · Vũ khí:{' '}
            <strong className="text-[var(--ink-primary)]">
              {weaponSpec.nameVi}
            </strong>
          </p>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleCreateRoomClick}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-45"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {busyAction === 'gunny_create'
              ? 'Đang tạo phòng...'
              : 'Tạo Phòng Gunny Online & Lấy Mã'}
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
              Phòng Chờ Gunny Đang Mở ({openRooms.length})
            </h3>
            <button
              type="button"
              onClick={onRefreshRooms}
              disabled={loadingRooms}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', loadingRooms && 'animate-spin')}
                aria-hidden="true"
              />
              Làm mới
            </button>
          </div>

          {roomActionError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
            >
              {roomActionError}
            </div>
          ) : null}

          {openRooms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-center text-xs text-[var(--ink-secondary)]">
              {roomsOffline
                ? 'Máy chủ phòng Online tạm thời ngoại tuyến. Bạn vẫn có thể chiến ngay chế độ Solo vs AI hoặc 5 Chế Độ Phó Bản Boss!'
                : 'Chưa có phòng Gunny công khai nào đang chờ. Tạo phòng mới ở trên để mời bạn bè nhé!'}
            </div>
          ) : (
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {openRooms.map((room) => {
                const roomMap = GUNNY_MAPS[room.mapId] ?? GUNNY_MAPS.bridge;
                const roomBoss = room.bossId ? GUNNY_BOSSES[room.bossId] : null;
                const isFull = room.players.length >= room.maxPlayers;
                return (
                  <div
                    key={room.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-black text-amber-700 dark:text-amber-300">
                          {room.roomCode}
                        </span>
                        <span className="truncate font-bold text-[var(--ink-primary)]">
                          {roomBoss ? `Boss: ${roomBoss.nameVi}` : roomMap.nameVi}
                        </span>
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                          {formatRoomBadge(room)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {room.players.length}/{room.maxPlayers} xạ thủ ·{' '}
                        {roomMap.nameVi}
                      </p>
                    </div>

                    <RoomListActions
                      roomCode={room.roomCode}
                      copied={copiedCode === room.roomCode}
                      isFull={isFull}
                      isHost={isViewerRoomHost(room, effectiveViewerId)}
                      busy={busyAction !== null}
                      deleting={deletingRoomId === room.id}
                      joinLabel="Tham Gia"
                      joinButtonClassName="bg-sky-600 hover:bg-sky-700"
                      onCopyCode={() => onCopyCode(room.roomCode)}
                      onJoin={() =>
                        onJoinOnlineRoom(
                          room.roomCode,
                          selectedWeapon,
                          selectedAvatar,
                        )
                      }
                      onDelete={() => onDeleteRoom(room.id)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
