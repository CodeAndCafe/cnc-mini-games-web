'use client';

import {
  Award,
  BookOpen,
  Bot,
  Crosshair,
  Gamepad2,
  Play,
  Skull,
  Sparkles,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { deleteGunnyRoom, listGunnyRooms } from '@/lib/minigame/gunny/api';
import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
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
import {
  GUNNY_AVATARS,
  GUNNY_WEAPONS,
  resolveGunnyAssetUrl,
} from '@/lib/minigame/gunny/weapons';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import { useHubRoomDelete } from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';
import { useManagedTimeouts } from '@/hooks/useManagedTimeouts';

import {
  type GunnyBossPartyPreset,
  GunnyArmorySection,
  GunnyBossRaidSection,
} from '@/components/minigame/gunny/GunnyArmorySection';
import { GunnyLeaderboardPanel } from '@/components/minigame/gunny/GunnyLeaderboardPanel';
import {
  type GunnyOnlineCreateConfig,
  GunnyOnlineSection,
} from '@/components/minigame/gunny/GunnyOnlineSection';
import type { HubTab } from '@/components/minigame/MiniGameHub';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';

export type { GunnyOnlineCreateConfig };

export type GunnySoloFormatPreset = '1v1' | '2v2' | 'ffa_3' | 'ffa_4';

export interface GunnySoloLaunchConfig {
  mapId: MapId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize: 1 | 2;
  maxPlayers: 2 | 3 | 4;
  pvpFormat: GunnyPvpFormat;
  botDifficulty: GunnyBotDifficulty;
}

export interface GunnyBossLaunchConfig {
  bossId: BossId;
  pveMode: GunnyPveMode;
  bossRushCount: 3 | 5;
  mapId: MapId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  partyMode: GunnyBossPartyPreset;
  botDifficulty: GunnyBotDifficulty;
}

export interface GunnyHubViewProps {
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  initialOpenRooms?: GunnyRoomSnapshot[];
  busyAction: string | null;
  leaderboardRefreshKey: number;
  selectedWeapon: WeaponId;
  selectedAvatar: AvatarId;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectAvatar: (id: AvatarId) => void;
  onLaunchSolo: (config: GunnySoloLaunchConfig) => void;
  onLaunchBoss: (config: GunnyBossLaunchConfig) => void;
  onCreateOnlineRoom: (config: GunnyOnlineCreateConfig) => void;
  onJoinOnlineRoom: (
    code: string,
    weaponId: WeaponId,
    avatarId: AvatarId,
  ) => void;
}

const SOLO_FORMATS: ReadonlyArray<{
  id: GunnySoloFormatPreset;
  label: string;
  maxPlayers: 2 | 3 | 4;
  pvpFormat: GunnyPvpFormat;
  teamSize: 1 | 2;
}> = [
  { id: '1v1', label: '1 vs 1 Đấu Đơn', maxPlayers: 2, pvpFormat: 'teams', teamSize: 1 },
  { id: '2v2', label: '2 vs 2 Đồng Đội', maxPlayers: 4, pvpFormat: 'teams', teamSize: 2 },
  { id: 'ffa_3', label: 'Hỗn Chiến 3P', maxPlayers: 3, pvpFormat: 'ffa', teamSize: 1 },
  { id: 'ffa_4', label: 'Hỗn Chiến 4P', maxPlayers: 4, pvpFormat: 'ffa', teamSize: 2 },
];

const DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: GunnyBotDifficulty;
  label: string;
  sub: string;
}> = [
  { id: 'easy', label: 'Tập Sự', sub: 'Gió 45%' },
  { id: 'medium', label: 'Xạ Thủ', sub: 'Gió 85%' },
  { id: 'hard', label: 'Cao Thủ', sub: 'Đào hố 100%' },
];

export function GunnyHubView({
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  initialOpenRooms,
  busyAction,
  leaderboardRefreshKey,
  selectedWeapon,
  selectedAvatar,
  onSelectWeapon,
  onSelectAvatar,
  onLaunchSolo,
  onLaunchBoss,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
}: GunnyHubViewProps) {
  const [soloFormat, setSoloFormat] = useState<GunnySoloFormatPreset>('1v1');
  const [botDifficulty, setBotDifficulty] =
    useState<GunnyBotDifficulty>('medium');
  const [selectedMap, setSelectedMap] = useState<MapId>('bridge');

  const [selectedBoss, setSelectedBoss] = useState<BossId>('mathias');
  const [selectedPveMode, setSelectedPveMode] =
    useState<GunnyPveMode>('campaign');
  const [bossRushCount, setBossRushCount] = useState<3 | 5>(3);
  const [bossPartyMode, setBossPartyMode] =
    useState<GunnyBossPartyPreset>('coop_2_bot');

  const [openRooms, setOpenRooms] = useState<GunnyRoomSnapshot[]>(
    initialOpenRooms ?? [],
  );
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsOffline, setRoomsOffline] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const effectiveViewerId = viewerIdentityId ?? guestProfile?.id ?? null;
  const onlineSectionRef = useRef<HTMLElement>(null);
  const bossSectionRef = useRef<HTMLElement>(null);

  const weaponSpec = GUNNY_WEAPONS[selectedWeapon] ?? GUNNY_WEAPONS.luudan;
  const avatarSpec = GUNNY_AVATARS[selectedAvatar] ?? GUNNY_AVATARS.knight;
  const bossSpec = GUNNY_BOSSES[selectedBoss] ?? GUNNY_BOSSES.ant_queen;
  const activeSoloSpec =
    SOLO_FORMATS.find((f) => f.id === soloFormat) ?? SOLO_FORMATS[0];

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const res = await listGunnyRooms({ authToken });
    setOpenRooms(res.rooms.filter((r) => r.status === 'waiting'));
    setRoomsOffline(res.offline);
    setLoadingRooms(false);
  }, [authToken]);

  useEffect(() => {
    if (activeTab !== 'lobby') return;
    void fetchOpenRooms();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void fetchOpenRooms();
      }
    }, 15_000);
    return () => clearInterval(timer);
  }, [activeTab, fetchOpenRooms]);

  const scheduleTimeout = useManagedTimeouts();

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      scheduleTimeout('copyCode', () => setCopiedCode(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const { deletingRoomId, roomActionError, handleDeleteRoom } =
    useHubRoomDelete({
      deleteRoom: useCallback(
        (id: string) => deleteGunnyRoom(id, { authToken }),
        [authToken],
      ),
      onRemoved: useCallback(
        (id: string) => {
          setOpenRooms((prev) => prev.filter((r) => r.id !== id));
          void fetchOpenRooms();
        },
        [fetchOpenRooms],
      ),
      fallbackError: 'Không thể xóa phòng Gunny lúc này.',
    });

  const launchSoloMatch = () => {
    onLaunchSolo({
      mapId: selectedMap,
      weaponId: selectedWeapon,
      avatarId: selectedAvatar,
      teamSize: activeSoloSpec.teamSize,
      maxPlayers: activeSoloSpec.maxPlayers,
      pvpFormat: activeSoloSpec.pvpFormat,
      botDifficulty,
    });
  };

  const jumpToSection = (ref: React.RefObject<HTMLElement>) => {
    if (activeTab !== 'lobby') {
      onTabChange('lobby');
      scheduleTimeout(
        'jumpSection',
        () => {
          ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
        60,
      );
      return;
    }
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      {/* Vibrant Hero Showcase */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-sky-500/45 bg-sky-950 text-white shadow-2xl">
        <div className="absolute inset-0">
          <img
            src={resolveGunnyAssetUrl('hero-banner.webp')}
            alt="Gunny II: Huyền Thoại Gà - Bắn Tọa Độ HD"
            width={1280}
            height={540}
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-sky-950/90 via-sky-950/55 to-sky-950/10" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-400/20 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-100 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                GUNNY II HD ARENA
              </span>
              <span className="rounded-full border border-sky-300/50 bg-sky-500/25 px-3 py-1 text-xs font-bold text-sky-100 backdrop-blur-sm">
                8 Vũ Khí · 5 Boss Raid · 5 Chế Độ PvE · 4P PvP/Co-op
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow sm:text-4xl lg:text-5xl">
              Gunny II:{' '}
              <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-300 bg-clip-text text-transparent">
                Huyền Thoại Gà
              </span>
            </h1>

            <p className="max-w-xl text-sm font-medium leading-relaxed text-sky-50/95 drop-shadow-sm sm:text-base">
              Canh gió chuẩn 0.1, bắn tọa độ 1v1 / 2v2 / Hỗn Chiến 4P, tung
              combo +2 / x3 / POW đào hố KO và tổ đội tối đa 4 xạ thủ chinh phục
              5 Đại Boss qua 5 Chế Độ PvE đỉnh cao!
            </p>
          </div>

          {/* Quick Launch CTA Deck */}
          <div className="flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-white/25 bg-slate-950/65 p-4 backdrop-blur-md lg:w-[350px]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Crosshair className="h-4 w-4" aria-hidden="true" />
                {weaponSpec.nameVi} · {avatarSpec.nameVi}
              </span>
              <span className="font-mono rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] font-bold text-sky-100">
                {weaponSpec.minAngle}°-{weaponSpec.maxAngle}°
              </span>
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={launchSoloMatch}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 px-4 text-sm font-black text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-50"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'gunny_solo'
                ? 'Đang vào chiến trường...'
                : `Đấu Nhanh (${activeSoloSpec.label})`}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => jumpToSection(bossSectionRef)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-300/45 bg-rose-500/25 px-3 text-xs font-extrabold text-white transition hover:bg-rose-500/35"
              >
                <Skull className="h-3.5 w-3.5" aria-hidden="true" />
                5 Boss PvE
              </button>
              <button
                type="button"
                onClick={() => jumpToSection(onlineSectionRef)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 text-xs font-extrabold text-white transition hover:bg-white/25"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Phòng 4P Online
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Gunny Sub-Tabs */}
      <nav
        aria-label="Khu vực Gunny II"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-2"
      >
        {(
          [
            { id: 'lobby', label: 'Sảnh Gunny II', icon: Gamepad2 },
            { id: 'leaderboard', label: 'Bảng Xếp Hạng', icon: Award },
            { id: 'rules', label: 'Cẩm Nang Gunny II', icon: BookOpen },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'inline-flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:min-h-[44px] sm:flex-row sm:gap-2 sm:px-4 sm:py-2 sm:text-sm',
                active
                  ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === 'lobby' ? (
        <div className="space-y-6">
          <GunnyArmorySection
            selectedWeapon={selectedWeapon}
            selectedAvatar={selectedAvatar}
            onSelectWeapon={onSelectWeapon}
            onSelectAvatar={onSelectAvatar}
          />

          <GunnyBossRaidSection
            sectionRef={bossSectionRef}
            selectedBoss={selectedBoss}
            pveMode={selectedPveMode}
            bossRushCount={bossRushCount}
            partyMode={bossPartyMode}
            busyAction={busyAction}
            onSelectBoss={setSelectedBoss}
            onSelectPveMode={setSelectedPveMode}
            onSelectBossRushCount={setBossRushCount}
            onSelectPartyMode={setBossPartyMode}
            onLaunch={() =>
              onLaunchBoss({
                bossId: bossSpec.id,
                pveMode: selectedPveMode,
                bossRushCount,
                mapId: bossSpec.mapId,
                weaponId: selectedWeapon,
                avatarId: selectedAvatar,
                partyMode: bossPartyMode,
                botDifficulty,
              })
            }
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Solo vs AI Panel (supports 1v1, 2v2, 3P FFA, 4P FFA) */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-sky-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6 lg:col-span-6">
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
                    <Bot className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                      Đấu Solo vs AI (2-4 Người)
                    </h2>
                    <p className="text-xs text-[var(--ink-secondary)]">
                      Hỗ trợ 1v1, 2v2 Đồng Đội AI và Hỗn Chiến FFA 3P / 4P trên
                      cả 5 đấu trường
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Thể Thức Đội Hình
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {SOLO_FORMATS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={soloFormat === opt.id}
                        onClick={() => setSoloFormat(opt.id)}
                        className={cn(
                          'min-h-[46px] rounded-xl border px-3 text-xs font-extrabold transition',
                          soloFormat === opt.id
                            ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-sky-500/50',
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Độ Khó Bot AI
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {DIFFICULTY_OPTIONS.map((diff) => (
                      <button
                        key={diff.id}
                        type="button"
                        aria-pressed={botDifficulty === diff.id}
                        onClick={() => setBotDifficulty(diff.id)}
                        className={cn(
                          'flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 text-center transition',
                          botDifficulty === diff.id
                            ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/40',
                        )}
                      >
                        <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {diff.label}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {diff.sub}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                      Chọn 1 Trong 5 Đấu Trường HD
                    </p>
                    <span className="text-xs font-extrabold text-sky-700 dark:text-sky-300">
                      {GUNNY_MAPS[selectedMap].nameVi}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {GUNNY_MAP_LIST.map((map) => {
                      const active = selectedMap === map.id;
                      const maxWind = (map.windMaxTenths / 10).toFixed(1);
                      return (
                        <button
                          key={map.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelectedMap(map.id)}
                          className={cn(
                            'group relative overflow-hidden rounded-2xl border-2 text-left transition',
                            active
                              ? 'border-sky-500 shadow-md ring-2 ring-sky-500/30'
                              : 'border-[var(--border-subtle)] hover:border-sky-500/45',
                          )}
                        >
                          <div className="relative aspect-[16/8] w-full overflow-hidden bg-slate-900">
                            <img
                              src={map.backdropUrl}
                              alt={map.nameVi}
                              width={640}
                              height={320}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                            <span className="absolute right-2 top-2 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 backdrop-blur-sm">
                              {map.difficultyLabel}
                            </span>
                            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-2">
                              <span className="truncate text-xs font-black text-white drop-shadow">
                                {map.nameVi}
                              </span>
                              <span className="font-mono inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-100 backdrop-blur-sm">
                                <Wind
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                                ±{maxWind}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={launchSoloMatch}
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 px-6 text-base font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Zap className="h-5 w-5" aria-hidden="true" />
                {busyAction === 'gunny_solo'
                  ? 'Đang vào chiến trường...'
                  : `Xuất Trận ${activeSoloSpec.label}`}
              </button>
            </section>

            <GunnyOnlineSection
              sectionRef={onlineSectionRef}
              selectedMap={selectedMap}
              selectedBoss={selectedBoss}
              selectedPveMode={selectedPveMode}
              bossRushCount={bossRushCount}
              selectedWeapon={selectedWeapon}
              selectedAvatar={selectedAvatar}
              botDifficulty={botDifficulty}
              openRooms={openRooms}
              loadingRooms={loadingRooms}
              roomsOffline={roomsOffline}
              copiedCode={copiedCode}
              deletingRoomId={deletingRoomId}
              roomActionError={roomActionError}
              effectiveViewerId={effectiveViewerId}
              busyAction={busyAction}
              onRefreshRooms={() => void fetchOpenRooms()}
              onCopyCode={(c) => void handleCopyCode(c)}
              onDeleteRoom={(id) => void handleDeleteRoom(id)}
              onCreateOnlineRoom={onCreateOnlineRoom}
              onJoinOnlineRoom={onJoinOnlineRoom}
            />
          </div>
        </div>
      ) : activeTab === 'leaderboard' ? (
        <GunnyLeaderboardPanel
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : (
        <RulesEncyclopedia game="gunny" />
      )}
    </div>
  );
}
