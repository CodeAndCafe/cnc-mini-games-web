'use client';

import {
  ArrowLeftRight,
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  MapPin,
  Play,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  GUNNY_BOSS_LIST,
  GUNNY_BOSSES,
} from '@/lib/minigame/gunny/bossCatalog';
import {
  GUNNY_PVE_MODE_LIST,
  GUNNY_PVE_MODES,
} from '@/lib/minigame/gunny/bossModes';
import { GUNNY_MAP_LIST, GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type {
  AvatarId,
  BossId,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyRoomPlayerSummary,
  GunnyRoomSnapshot,
  GunnyTeam,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_TEAM_COLORS } from '@/lib/minigame/gunny/types';
import {
  GUNNY_AVATAR_LIST,
  GUNNY_AVATARS,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
} from '@/lib/minigame/gunny/weapons';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';
import { cn } from '@/lib/utils';
import { useManagedTimeouts } from '@/hooks/useManagedTimeouts';

export interface GunnyWaitingLobbyProps {
  room: GunnyRoomSnapshot;
  myActorId: string | null;
  starting: boolean;
  updatingLoadout: boolean;
  deletingRoom?: boolean;
  onUpdateLoadout: (patch: {
    weaponId?: WeaponId;
    avatarId?: AvatarId;
    mapId?: MapId;
    bossId?: BossId;
    pvpFormat?: GunnyPvpFormat;
    pveMode?: GunnyPveMode;
    bossRushCount?: 3 | 5;
    team?: GunnyTeam;
  }) => void;
  onStartMatch: (options?: { fillBots?: boolean }) => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

function getGunnyDifficultyLabel(diff?: string): string {
  if (diff === 'easy') return 'Tập Sự';
  if (diff === 'hard') return 'Cao Thủ';
  return 'Xạ Thủ';
}

function PlayerSlotCard({
  player,
  isMe,
}: {
  player: GunnyRoomPlayerSummary;
  isMe: boolean;
}) {
  const weapon = GUNNY_WEAPONS[player.weaponId] ?? GUNNY_WEAPONS.luudan;
  const avatar = GUNNY_AVATARS[player.avatarId] ?? GUNNY_AVATARS.knight;
  const seatColor = GUNNY_TEAM_COLORS[player.team] ?? '#38bdf8';

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-2xl border p-3 transition',
        isMe
          ? 'border-sky-500/60 bg-sky-500/10 ring-1 ring-sky-500/30'
          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
      )}
      style={{ borderLeftWidth: 4, borderLeftColor: seatColor }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative h-12 w-12 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-gradient-to-br from-sky-500/15 to-amber-500/15 p-1">
          <img
            src={avatar.spriteUrl}
            alt={avatar.nameVi}
            width={40}
            height={40}
            className="h-full w-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-extrabold text-[var(--ink-primary)]">
              {player.displayName}
              {isMe ? ' (Bạn)' : ''}
            </p>
            {player.isHost ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-200">
                <Crown className="h-3 w-3" aria-hidden="true" />
                Chủ phòng
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1 font-bold text-[var(--ink-primary)]">
              <img
                src={weapon.spriteUrl}
                alt={weapon.nameVi}
                width={16}
                height={16}
                className="h-4 w-4 object-contain"
              />
              {weapon.nameVi}
            </span>
            <span>·</span>
            {player.playerType === 'user' ? (
              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Thành viên
              </span>
            ) : player.isBot ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <Bot className="h-3 w-3" aria-hidden="true" />
                Bot ({getGunnyDifficultyLabel(player.botDifficulty)})
              </span>
            ) : (
              <span>Khách</span>
            )}
          </div>
        </div>
      </div>

      <span className="shrink-0 rounded-full bg-emerald-600/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
        Sẵn sàng
      </span>
    </div>
  );
}

export function GunnyWaitingLobby({
  room,
  myActorId,
  starting,
  updatingLoadout,
  deletingRoom = false,
  onUpdateLoadout,
  onStartMatch,
  onLeaveRoom,
  onDeleteRoom,
}: GunnyWaitingLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const myPlayer = room.players.find((p) => p.id === myActorId) ?? null;
  const isHost = Boolean(myActorId && room.hostActorId === myActorId);
  const mapSpec = GUNNY_MAPS[room.mapId] ?? GUNNY_MAPS.bridge;
  const bossSpec = room.bossId ? GUNNY_BOSSES[room.bossId] : null;
  const isBossRaid = room.mode === 'boss_raid';
  const isFfa =
    !isBossRaid && (room.pvpFormat === 'ffa' || room.maxPlayers === 3);
  const pveModeSpec = room.pveMode
    ? GUNNY_PVE_MODES[room.pveMode]
    : GUNNY_PVE_MODES.campaign;

  const team1Players = room.players.filter((p) => p.team === 1);
  const team2Players = room.players.filter((p) => p.team === 2);
  const teamCap = isBossRaid
    ? room.maxPlayers
    : Math.max(1, Math.floor(room.maxPlayers / 2));

  const hasOpenSeats = room.players.length < room.maxPlayers;
  const canStartNow =
    isHost &&
    !starting &&
    (isBossRaid
      ? room.players.length >= 1
      : isFfa
        ? room.players.length >= 2
        : team1Players.length >= 1 && team2Players.length >= 1);
  const canStartWithBots = isHost && !starting && hasOpenSeats;

  const scheduleTimeout = useManagedTimeouts();

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopiedCode(true);
      scheduleTimeout('copyCode', () => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard denial
    }
  };

  const handleCopyInviteLink = async () => {
    if (typeof window === 'undefined') return;
    const url = buildMiniGameShareUrl(
      window.location.origin,
      'gunny',
      room.roomCode,
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      scheduleTimeout('copyLink', () => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard denial
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Arena Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-sky-500/40 bg-slate-950 text-white shadow-xl">
        <div className="absolute inset-0">
          <img
            src={mapSpec.backdropUrl}
            alt={mapSpec.nameVi}
            width={1280}
            height={720}
            className="h-full w-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/55 to-slate-950/25" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/50 bg-sky-500/25 px-3 py-1 text-xs font-extrabold text-sky-100">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                PHÒNG CHỜ GUNNY II
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-100">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {mapSpec.nameVi}
              </span>
              {isBossRaid ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/55 bg-rose-500/25 px-3 py-1 text-xs font-extrabold text-rose-100">
                  <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                  {pveModeSpec.shortLabel}
                  {bossSpec ? ` · ${bossSpec.nameVi}` : ''}
                </span>
              ) : isFfa ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/55 bg-emerald-500/25 px-3 py-1 text-xs font-extrabold text-emerald-100">
                  Hỗn Chiến FFA ({room.maxPlayers}P)
                </span>
              ) : null}
            </div>

            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isBossRaid
                ? `Phó Bản ${bossSpec?.nameVi ?? 'Boss Co-op'} (${room.players.length}/${room.maxPlayers})`
                : isFfa
                  ? `Hỗn Chiến FFA (${room.players.length}/${room.maxPlayers})`
                  : `Đấu Trường PvP (${room.players.length}/${room.maxPlayers})`}
            </h2>
            <p className="max-w-xl text-xs text-slate-100/90 sm:text-sm">
              {mapSpec.descVi}
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-amber-400/50 bg-slate-950/75 p-4 text-center backdrop-blur-md sm:min-w-[240px]">
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              Mã Phòng Gunny
            </span>
            <p className="font-mono text-3xl font-black tracking-[0.2em] text-white">
              {room.roomCode}
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedCode ? 'Đã chép' : 'Chép Mã'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-xs font-bold text-white transition hover:bg-white/25"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedLink ? 'Đã chép' : 'Link Mời'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Team / FFA Slots Grid */}
      {isFfa ? (
        <section className="space-y-3 rounded-2xl border-2 border-emerald-500/35 bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
              <Swords className="h-4 w-4" aria-hidden="true" />
              Đấu Trường Hỗn Chiến FFA ({room.players.length}/{room.maxPlayers} Xạ Thủ)
            </h3>
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Mỗi xạ thủ 1 phe riêng, sống sót cuối cùng chiến thắng!
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {room.players.map((player) => (
              <PlayerSlotCard
                key={player.id}
                player={player}
                isMe={player.id === myActorId}
              />
            ))}
            {Array.from({
              length: Math.max(0, room.maxPlayers - room.players.length),
            }).map((_, idx) => (
              <div
                key={`ffa-empty-${idx}`}
                className="bg-[var(--surface-elevated)]/50 flex min-h-[74px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] p-3 text-xs text-[var(--ink-muted)]"
              >
                <Sparkles
                  className="h-4 w-4 text-emerald-500/70"
                  aria-hidden="true"
                />
                <span>Ô trống (chờ bạn bè hoặc bù Bot AI khi bắt đầu)</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Team 1 (Blue or Boss Raiders 1-4P) */}
          <div className="space-y-3 rounded-2xl border-2 border-sky-500/35 bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-sky-700 dark:text-sky-300">
                <Swords className="h-4 w-4" aria-hidden="true" />
                {isBossRaid ? 'Đội Săn Boss Co-op' : 'Đội Xanh (Team 1)'} (
                {team1Players.length}/{teamCap})
              </h3>
              {!isBossRaid && myPlayer && myPlayer.team !== 1 ? (
                <button
                  type="button"
                  disabled={updatingLoadout || team1Players.length >= teamCap}
                  onClick={() => onUpdateLoadout({ team: 1 })}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-500/45 bg-sky-500/10 px-3 text-xs font-extrabold text-sky-700 transition hover:bg-sky-500/20 disabled:opacity-45 dark:text-sky-300"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  Sang Đội Xanh
                </button>
              ) : null}
            </div>

            <div className="space-y-2.5">
              {team1Players.map((player) => (
                <PlayerSlotCard
                  key={player.id}
                  player={player}
                  isMe={player.id === myActorId}
                />
              ))}
              {Array.from({
                length: Math.max(0, teamCap - team1Players.length),
              }).map((_, idx) => (
                <div
                  key={`t1-empty-${idx}`}
                  className="bg-[var(--surface-elevated)]/50 flex min-h-[74px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] p-3 text-xs text-[var(--ink-muted)]"
                >
                  <Sparkles
                    className="h-4 w-4 text-sky-500/70"
                    aria-hidden="true"
                  />
                  <span>Đang chờ Xạ Thủ tham gia (hoặc bù Bot AI)...</span>
                </div>
              ))}
            </div>
          </div>

          {/* Team 2 (Red Team OR Boss Encounter Card) */}
          {isBossRaid && bossSpec ? (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-rose-500/40 bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
              <div className="flex items-start gap-4">
                <img
                  src={bossSpec.spriteUrl}
                  alt={bossSpec.nameVi}
                  width={96}
                  height={96}
                  className="h-24 w-24 shrink-0 rounded-2xl border border-rose-500/35 bg-gradient-to-br from-rose-500/15 to-amber-500/15 object-contain p-1.5"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                      <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                      {bossSpec.titleVi}
                    </span>
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-extrabold text-sky-700 dark:text-sky-300">
                      {pveModeSpec.shortLabel}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-[var(--ink-primary)]">
                    {bossSpec.nameVi}
                  </h3>
                  <p className="font-mono text-xs font-extrabold text-amber-700 dark:text-amber-300">
                    HP gốc: {bossSpec.maxHp.toLocaleString('vi-VN')} · Quái:{' '}
                    {bossSpec.minionNameVi}
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs text-[var(--ink-secondary)]">
                {bossSpec.mechanicsSummaryVi.map((line, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border-2 border-rose-500/35 bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-rose-700 dark:text-rose-300">
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  Đội Đỏ (Team 2) ({team2Players.length}/{teamCap})
                </h3>
                {myPlayer && myPlayer.team !== 2 ? (
                  <button
                    type="button"
                    disabled={updatingLoadout || team2Players.length >= teamCap}
                    onClick={() => onUpdateLoadout({ team: 2 })}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3 text-xs font-extrabold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Sang Đội Đỏ
                  </button>
                ) : null}
              </div>

              <div className="space-y-2.5">
                {team2Players.map((player) => (
                  <PlayerSlotCard
                    key={player.id}
                    player={player}
                    isMe={player.id === myActorId}
                  />
                ))}
                {Array.from({
                  length: Math.max(0, teamCap - team2Players.length),
                }).map((_, idx) => (
                  <div
                    key={`t2-empty-${idx}`}
                    className="bg-[var(--surface-elevated)]/50 flex min-h-[74px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] p-3 text-xs text-[var(--ink-muted)]"
                  >
                    <Sparkles
                      className="h-4 w-4 text-rose-500/70"
                      aria-hidden="true"
                    />
                    <span>Đang chờ đối thủ nhập mã phòng...</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Live Loadout Switcher + Host Room Controls */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black uppercase tracking-wider text-[var(--ink-primary)]">
            Đổi Vũ Khí & Nhân Vật Ngay Tại Phòng Chờ
          </h3>

          {isHost && isBossRaid ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={room.bossId ?? 'mathias'}
                disabled={updatingLoadout}
                onChange={(e) => {
                  const nextBoss = e.target.value as BossId;
                  onUpdateLoadout({
                    bossId: nextBoss,
                    mapId: GUNNY_BOSSES[nextBoss].mapId,
                  });
                }}
                aria-label="Chọn Boss Gunny"
                className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {GUNNY_BOSS_LIST.map((b) => (
                  <option key={b.id} value={b.id}>
                    Ải {b.stageNumber}: {b.nameVi}
                  </option>
                ))}
              </select>
              <select
                value={room.pveMode ?? 'campaign'}
                disabled={updatingLoadout}
                onChange={(e) =>
                  onUpdateLoadout({ pveMode: e.target.value as GunnyPveMode })
                }
                aria-label="Chọn chế độ Boss PvE"
                className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {GUNNY_PVE_MODE_LIST.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameVi}
                  </option>
                ))}
              </select>
            </div>
          ) : isHost && !isBossRaid ? (
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink-secondary)]">
              <span>Đấu trường:</span>
              <select
                value={room.mapId}
                disabled={updatingLoadout}
                onChange={(e) =>
                  onUpdateLoadout({ mapId: e.target.value as MapId })
                }
                aria-label="Chọn bản đồ Gunny"
                className="min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)]"
              >
                {GUNNY_MAP_LIST.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameVi} ({m.difficultyLabel})
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {GUNNY_WEAPON_LIST.map((wpn) => {
            const active = myPlayer?.weaponId === wpn.id;
            return (
              <button
                key={wpn.id}
                type="button"
                disabled={updatingLoadout}
                aria-pressed={active}
                onClick={() => onUpdateLoadout({ weaponId: wpn.id })}
                className={cn(
                  'flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center transition',
                  active
                    ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/35'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-sky-500/50',
                )}
              >
                <img
                  src={wpn.spriteUrl}
                  alt={wpn.nameVi}
                  width={36}
                  height={36}
                  className="h-9 w-9 object-contain"
                />
                <span className="text-[11px] font-extrabold text-[var(--ink-primary)]">
                  {wpn.nameVi}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GUNNY_AVATAR_LIST.map((av) => {
            const active = myPlayer?.avatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                disabled={updatingLoadout}
                aria-pressed={active}
                onClick={() => onUpdateLoadout({ avatarId: av.id })}
                className={cn(
                  'flex min-h-[56px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition',
                  active
                    ? 'border-sky-500 bg-sky-500/15 ring-2 ring-sky-500/35'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-sky-500/45',
                )}
              >
                <img
                  src={av.spriteUrl}
                  alt={av.nameVi}
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 object-contain"
                />
                <span className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                  {av.nameVi}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Rời Phòng
            </button>
            {isHost && onDeleteRoom ? (
              <button
                type="button"
                disabled={deletingRoom || starting}
                onClick={onDeleteRoom}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-600/50 bg-rose-600 px-4 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-45"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {deletingRoom ? 'Đang xóa...' : 'Xóa Phòng'}
              </button>
            ) : null}
          </div>

          {isHost ? (
            <div className="flex flex-wrap items-center gap-2">
              {canStartWithBots ? (
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => onStartMatch({ fillBots: true })}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-600/15 px-4 text-xs font-extrabold text-emerald-700 transition hover:bg-emerald-600/25 disabled:opacity-45 dark:text-emerald-300"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  Bù Bot AI & Bắt Đầu ({room.maxPlayers}P)
                </button>
              ) : null}
              <button
                type="button"
                disabled={!canStartNow}
                onClick={() => onStartMatch()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-6 text-sm font-extrabold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {starting
                  ? 'Đang khởi tạo chiến trường...'
                  : 'Bắt Đầu Bắn Ngay'}
              </button>
            </div>
          ) : (
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Đang chờ chủ phòng nhấn Bắt Đầu Bắn Ngay...
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
