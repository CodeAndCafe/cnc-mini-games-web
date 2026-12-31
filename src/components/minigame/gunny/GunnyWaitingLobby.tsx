'use client';

import {
  Bot,
  CheckCircle2,
  Circle,
  Crown,
  Shield,
  Skull,
  UserMinus,
  Users,
} from 'lucide-react';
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
  GunnyRoomPlayerSummary,
  GunnyRoomSnapshot,
  GunnyTeam,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import {
  GUNNY_AVATAR_LIST,
  GUNNY_AVATARS,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
} from '@/lib/minigame/gunny/weapons';
import type { UpdateGunnyRoomConfigRequest } from '@/lib/minigame/shared/lobbyApi';
import {
  formatBotDifficultyVi,
  formatPlayerRoleLabel,
  LOBBY_LABELS,
} from '@/lib/minigame/shared/roomFormatting';
import { cn } from '@/lib/utils';

import {
  type WaitingRoomSeatItem,
  WaitingRoomShell,
} from '@/components/minigame/shared/WaitingRoomShell';

export interface GunnyWaitingLobbyProps {
  room: GunnyRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingLoadout: boolean;
  deletingRoom?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onUpdateLoadout: (patch: UpdateGunnyRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartMatch: (options?: { fillBots?: boolean }) => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

const DIFF_OPTIONS: readonly { id: GunnyBotDifficulty; label: string }[] = [
  { id: 'easy', label: 'Tập Sự' },
  { id: 'medium', label: 'Xạ Thủ' },
  { id: 'hard', label: 'Cao Thủ' },
];

export function GunnyWaitingLobby({
  room,
  myActorId,
  starting,
  updatingLoadout,
  deletingRoom = false,
  togglingReady = false,
  kickingActorId = null,
  errorMessage,
  onDismissError,
  onUpdateLoadout,
  onToggleReady,
  onKickPlayer,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: GunnyWaitingLobbyProps) {
  const [fillBotsOnStart, setFillBotsOnStart] = useState(true);

  const isHost = Boolean(
    room.isHost === true ||
      (myActorId && myActorId === room.hostActorId) ||
      room.players.some((p) => p.id === myActorId && p.isHost),
  );
  const myPlayer = useMemo(
    () => room.players.find((p) => p.id === myActorId) ?? null,
    [myActorId, room.players],
  );

  const isBossRaid = room.mode === 'boss_raid';
  const isFfa = !isBossRaid && room.pvpFormat === 'ffa';
  const isTeamsPvp = !isBossRaid && !isFfa;
  const mapSpec = GUNNY_MAPS[room.mapId] ?? GUNNY_MAPS.bridge;
  const bossSpec = room.bossId ? GUNNY_BOSSES[room.bossId] : null;
  const pveModeSpec = room.pveMode
    ? GUNNY_PVE_MODES[room.pveMode]
    : GUNNY_PVE_MODES.campaign;

  const team1 = useMemo(
    () => room.players.filter((p) => p.team === 1),
    [room.players],
  );
  const team2 = useMemo(
    () => room.players.filter((p) => p.team === 2),
    [room.players],
  );

  const seats: WaitingRoomSeatItem[] = useMemo(
    () =>
      room.players.map((p) => {
        const wpn = GUNNY_WEAPONS[p.weaponId] ?? GUNNY_WEAPONS.luudan;
        const av = GUNNY_AVATARS[p.avatarId] ?? GUNNY_AVATARS.knight;
        return {
          id: p.id,
          displayName: p.displayName,
          isHost: p.isHost,
          isBot: p.isBot,
          isMe: Boolean(myActorId && p.id === myActorId),
          playerType: p.playerType,
          ready: p.ready,
          connected: p.connected,
          subtitle: `${wpn.nameVi} · ${av.nameVi}`,
          avatarSlot: (
            <img
              src={av.spriteUrl}
              alt={av.nameVi}
              width={40}
              height={40}
              className="h-10 w-10 rounded-xl border border-white/20 bg-slate-900/75 object-contain p-0.5"
            />
          ),
        };
      }),
    [myActorId, room.players],
  );

  const renderTeamCard = (p: GunnyRoomPlayerSummary) => {
    const wpn = GUNNY_WEAPONS[p.weaponId] ?? GUNNY_WEAPONS.luudan;
    const av = GUNNY_AVATARS[p.avatarId] ?? GUNNY_AVATARS.knight;
    const isMe = Boolean(myActorId && p.id === myActorId);
    const ready = p.isHost || p.isBot || p.ready;
    const canKick = isHost && !p.isHost && !p.isBot && Boolean(onKickPlayer);
    return (
      <div
        key={p.id}
        className={cn(
          'flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5',
          isMe
            ? 'border-sky-500/60 bg-sky-500/10'
            : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={av.spriteUrl}
            alt={av.nameVi}
            width={38}
            height={38}
            className="h-9 w-9 shrink-0 rounded-xl border border-white/20 bg-slate-900/75 object-contain p-0.5"
          />
          <div className="min-w-0">
            <p className="flex items-center gap-1 truncate text-xs font-black text-[var(--ink-primary)] sm:text-sm">
              {p.isHost ? (
                <Crown
                  className="h-3.5 w-3.5 shrink-0 text-orange-500"
                  aria-hidden="true"
                />
              ) : null}
              <span className="truncate">{p.displayName}</span>
              {isMe ? (
                <span className="text-[11px] font-extrabold text-sky-600 dark:text-sky-300">
                  (Bạn)
                </span>
              ) : null}
            </p>
            <p className="truncate text-[11px] text-[var(--ink-secondary)]">
              {wpn.nameVi} · {formatPlayerRoleLabel(p)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold',
              ready
                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                : 'bg-slate-500/15 text-[var(--ink-secondary)]',
            )}
          >
            {ready ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{ready ? LOBBY_LABELS.ready : LOBBY_LABELS.notReady}</span>
          </span>
          {canKick ? (
            <button
              type="button"
              disabled={kickingActorId === p.id || starting}
              onClick={() => onKickPlayer?.(p.id)}
              aria-label={`Mời ${p.displayName} rời phòng`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 text-[10px] font-extrabold text-rose-700 hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
            >
              <UserMinus className="h-3 w-3" aria-hidden="true" />
              <span>{LOBBY_LABELS.kick}</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  const perTeamMax = Math.max(1, Math.ceil(room.maxPlayers / 2));

  const customRosterSlot = isTeamsPvp ? (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {(
        [
          {
            team: 1 as GunnyTeam,
            label: 'Đội Xanh (Team 1)',
            members: team1,
            borderCls: 'border-sky-500/40 bg-sky-500/10',
            titleCls: 'text-sky-700 dark:text-sky-300',
          },
          {
            team: 2 as GunnyTeam,
            label: 'Đội Đỏ (Team 2)',
            members: team2,
            borderCls: 'border-rose-500/40 bg-rose-500/10',
            titleCls: 'text-rose-700 dark:text-rose-300',
          },
        ] as const
      ).map((group) => (
        <div
          key={group.team}
          className={cn('space-y-2 rounded-2xl border p-3', group.borderCls)}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 text-xs font-black',
                group.titleCls,
              )}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{group.label}</span>
            </span>
            {myPlayer && myPlayer.team !== group.team ? (
              <button
                type="button"
                disabled={updatingLoadout || group.members.length >= perTeamMax}
                onClick={() => onUpdateLoadout({ team: group.team })}
                className="min-h-[30px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 text-[11px] font-bold text-[var(--ink-primary)] disabled:opacity-45"
              >
                Chuyển đội
              </button>
            ) : null}
          </div>
          {group.members.map(renderTeamCard)}
          {Array.from({
            length: Math.max(0, perTeamMax - group.members.length),
          }).map((_, i) => (
            <div
              key={`empty-${group.team}-${i}`}
              className="flex min-h-[54px] items-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-card)]/60 px-3 text-xs text-[var(--ink-muted)]"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ghế trống (tự bù Bot AI nếu bật)</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  ) : undefined;

  const badgeText = isBossRaid
    ? `PHÓ BẢN BOSS CO-OP · ${pveModeSpec.nameVi}`
    : isFfa
      ? `HỖN CHIẾN FFA ${room.maxPlayers}P`
      : `PHÒNG CHỜ GUNNY II PvP`;

  const headerSubtitle = isBossRaid && bossSpec
    ? `Đại Boss: ${bossSpec.nameVi} · Đấu trường: ${mapSpec.nameVi}`
    : `Đấu trường: ${mapSpec.nameVi} · ${formatBotDifficultyVi(room.botDifficulty)}`;

  const readOnlyConfigItems = [
    {
      label: 'Thể thức',
      value: isBossRaid
        ? `Co-op Boss (${pveModeSpec.nameVi})`
        : isFfa
          ? `Hỗn Chiến FFA (${room.maxPlayers}P)`
          : `Đấu Đội (${room.maxPlayers}P)`,
    },
    ...(isBossRaid && bossSpec
      ? [{ label: 'Đại Boss', value: bossSpec.nameVi }]
      : []),
    { label: 'Đấu trường', value: mapSpec.nameVi },
    { label: 'Độ khó Bot', value: formatBotDifficultyVi(room.botDifficulty) },
  ];

  const hostConfigSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
        Cấu Hình Trận Đấu Gunny II (Chủ Phòng)
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {!isBossRaid ? (
          <>
            {(
              [
                { id: 'teams' as GunnyPvpFormat, label: 'Đấu Đội 1v1 / 2v2' },
                { id: 'ffa' as GunnyPvpFormat, label: 'Hỗn Chiến FFA' },
              ] as const
            ).map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                disabled={updatingLoadout}
                onClick={() => onUpdateLoadout({ pvpFormat: fmt.id })}
                className={cn(
                  'min-h-[36px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
                  (room.pvpFormat ?? 'teams') === fmt.id
                    ? 'border-sky-500 bg-sky-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
                )}
              >
                {fmt.label}
              </button>
            ))}
          </>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Ghế:
          </span>
          {([2, 3, 4] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={updatingLoadout || cnt < room.players.length}
              onClick={() => onUpdateLoadout({ maxPlayers: cnt })}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-xs font-bold transition disabled:opacity-40',
                room.maxPlayers === cnt
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
              )}
            >
              {cnt}P
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
            Bot AI:
          </span>
          {DIFF_OPTIONS.map((d) => (
            <button
              key={d.id}
              type="button"
              disabled={updatingLoadout}
              onClick={() => onUpdateLoadout({ botDifficulty: d.id })}
              className={cn(
                'min-h-[34px] rounded-lg border px-2.5 text-xs font-bold transition disabled:opacity-50',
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

      {isBossRaid ? (
        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
          <div className="flex flex-wrap gap-1.5">
            {GUNNY_BOSS_LIST.map((b) => (
              <button
                key={b.id}
                type="button"
                disabled={updatingLoadout}
                onClick={() =>
                  onUpdateLoadout({
                    bossId: b.id as BossId,
                    mapId: b.mapId as MapId,
                  })
                }
                className={cn(
                  'inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition disabled:opacity-50',
                  room.bossId === b.id
                    ? 'border-rose-500 bg-rose-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
                )}
              >
                <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{b.nameVi}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GUNNY_PVE_MODE_LIST.map((pm) => (
              <button
                key={pm.id}
                type="button"
                disabled={updatingLoadout}
                onClick={() =>
                  onUpdateLoadout({ pveMode: pm.id as GunnyPveMode })
                }
                className={cn(
                  'min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold transition disabled:opacity-50',
                  (room.pveMode ?? 'campaign') === pm.id
                    ? 'border-orange-500 bg-orange-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)]',
                )}
              >
                {pm.nameVi}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {GUNNY_MAP_LIST.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={updatingLoadout}
              onClick={() => onUpdateLoadout({ mapId: m.id as MapId })}
              className={cn(
                'min-h-[36px] rounded-xl border px-3 text-xs font-bold transition disabled:opacity-50',
                room.mapId === m.id
                  ? 'border-sky-500 bg-sky-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]',
              )}
            >
              {m.nameVi}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const playerLoadoutSlot = (
    <div className="space-y-3">
      <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
        Trang Bị Vũ Khí & Nhân Vật Của Bạn
      </p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {GUNNY_WEAPON_LIST.map((w) => {
          const active = myPlayer?.weaponId === w.id;
          return (
            <button
              key={w.id}
              type="button"
              disabled={updatingLoadout}
              aria-pressed={active}
              onClick={() => onUpdateLoadout({ weaponId: w.id as WeaponId })}
              className={cn(
                'inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-1 text-left text-xs font-bold transition disabled:opacity-50',
                active
                  ? 'border-sky-500 bg-sky-500/15 ring-1 ring-sky-500/40'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-sky-500/45',
              )}
            >
              <img
                src={w.spriteUrl}
                alt={w.nameVi}
                width={26}
                height={26}
                className="h-6 w-6 shrink-0 object-contain"
              />
              <span className="truncate">{w.nameVi}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {GUNNY_AVATAR_LIST.map((av) => {
          const active = myPlayer?.avatarId === av.id;
          return (
            <button
              key={av.id}
              type="button"
              disabled={updatingLoadout}
              aria-pressed={active}
              onClick={() => onUpdateLoadout({ avatarId: av.id as AvatarId })}
              className={cn(
                'inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-2.5 py-1 text-xs font-bold transition disabled:opacity-50',
                active
                  ? 'border-sky-500 bg-sky-500/15 ring-1 ring-sky-500/40'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-sky-500/45',
              )}
            >
              <img
                src={av.spriteUrl}
                alt={av.nameVi}
                width={24}
                height={24}
                className="h-6 w-6 rounded-md bg-slate-900/75 object-contain p-0.5"
              />
              <span>{av.nameVi}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const hostStartExtraSlot =
    room.players.length < room.maxPlayers ? (
      <button
        type="button"
        aria-pressed={fillBotsOnStart}
        onClick={() => setFillBotsOnStart((v) => !v)}
        className={cn(
          'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition',
          fillBotsOnStart
            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
        )}
      >
        <Bot className="h-4 w-4" aria-hidden="true" />
        <span>Bù Bot AI: {fillBotsOnStart ? 'Bật' : 'Tắt'}</span>
      </button>
    ) : undefined;

  return (
    <WaitingRoomShell
      game="gunny"
      accent="sky"
      badgeText={badgeText}
      roomCode={room.roomCode}
      roomName={room.name}
      isPrivate={room.isPrivate}
      hasPassword={room.hasPassword}
      backdropUrl={mapSpec.backdropUrl}
      headerSubtitle={headerSubtitle}
      errorMessage={errorMessage}
      onDismissError={onDismissError}
      isHost={isHost}
      maxPlayers={room.maxPlayers}
      seats={seats}
      customRosterSlot={customRosterSlot}
      rosterSubtitle={
        isBossRaid
          ? 'Tổ đội 1-4 xạ thủ cùng săn Đại Boss (có thể bù Bot AI)'
          : 'Ghế trống sẽ tự bù Bot AI nếu bật Bù Bot AI'
      }
      hostConfigSlot={hostConfigSlot}
      readOnlyConfigItems={readOnlyConfigItems}
      playerLoadoutSlot={playerLoadoutSlot}
      onUpdateRoomMeta={isHost ? (patch) => onUpdateLoadout(patch) : undefined}
      updatingConfig={updatingLoadout}
      onToggleReady={onToggleReady}
      togglingReady={togglingReady}
      onKickPlayer={onKickPlayer}
      kickingActorId={kickingActorId}
      hostStartExtraSlot={hostStartExtraSlot}
      onStartMatch={() => onStartMatch({ fillBots: fillBotsOnStart })}
      starting={starting}
      startLabel="Bắt Đầu Bắn Ngay"
      startingLabel="Đang vào chiến trường..."
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
      deletingRoom={deletingRoom}
      waitingForHostLabel="Đang chờ chủ phòng nhấn Bắt Đầu Bắn Ngay..."
    />
  );
}
