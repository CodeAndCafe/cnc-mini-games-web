'use client';

import {
  BookOpen,
  Cloud,
  Gamepad2,
  Play,
  Sparkles,
  Sprout,
  Trophy,
  Users,
} from 'lucide-react';
import React, { useCallback, useState } from 'react';

import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import type { MiniGameHubTab } from '@/lib/minigame/registry';
import { useHubOpenRooms } from '@/lib/minigame/shared/roomLifecycle';
import {
  deleteSkyGardenRoom,
  listSkyGardenRooms,
} from '@/lib/minigame/skygarden/api';
import {
  PET_BY_ID,
  PLANT_BY_ID,
  POT_BY_ID,
  PRODUCT_BY_ID,
  PROP_SPRITES,
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_LIST,
} from '@/lib/minigame/skygarden/catalog';
import type {
  SkyGardenAIDifficulty,
  SkyGardenMode,
  SkyGardenRoomSnapshot,
  SpriteCell,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenHubOnlineSection } from '@/components/minigame/skygarden/SkyGardenHubOnlineSection';
import { SkyGardenLeaderboardPanel } from '@/components/minigame/skygarden/SkyGardenLeaderboardPanel';
import { SkyGardenRulesSection } from '@/components/minigame/skygarden/SkyGardenRulesSection';
import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';
import { SkyGardenFourStepGuide } from '@/components/minigame/skygarden/SkyGardenVisualGuide';

export interface SkyGardenSoloLaunchRequest {
  mode: SkyGardenMode;
  playerCount: number;
  difficulty: SkyGardenAIDifficulty;
}

export interface SkyGardenOnlineCreateRequest {
  name?: string;
  mode: SkyGardenMode;
  maxPlayers: number;
  isPrivate: boolean;
  password?: string;
  botFill?: boolean;
}

export interface SkyGardenHubViewProps {
  activeTab: MiniGameHubTab;
  onTabChange: (tab: MiniGameHubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  initialOpenRooms?: SkyGardenRoomSnapshot[];
  initialModeTab?: 'solo' | 'online';
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  onLaunchSolo: (req: SkyGardenSoloLaunchRequest) => void;
  onCreateOnlineRoom: (req: SkyGardenOnlineCreateRequest) => void;
  onJoinOnlineRoom: (code: string, password?: string) => void;
  onQuickJoinOnline?: () => void;
}

const SOLO_PLAYER_COUNTS = [2, 3, 4] as const;
const DIFFICULTIES: ReadonlyArray<{ id: SkyGardenAIDifficulty; label: string }> = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Khó' },
];

const SHOWCASE_TREASURES: ReadonlyArray<{
  id: string;
  labelVi: string;
  subVi: string;
  sprite: SpriteCell;
}> = [
  {
    id: 'eternal_world_tree',
    labelVi: 'Mầm Cây Thế Giới',
    subVi: '12 Giống lai thần thoại',
    sprite: PLANT_BY_ID.eternal_world_tree.sprite,
  },
  {
    id: 'galaxy_throne',
    labelVi: 'Chậu Ngai Ngân Hà',
    subVi: '16 Chậu phép +10',
    sprite: POT_BY_ID.galaxy_throne.sprite,
  },
  {
    id: 'star_phoenix',
    labelVi: 'Phượng Hoàng Tinh Tú',
    subVi: '8 Linh thú sống động',
    sprite: PET_BY_ID.star_phoenix.sprite,
  },
  {
    id: 'airship',
    labelVi: 'Khinh Khí Cầu',
    subVi: 'Rương lớn & Thương Nhân',
    sprite: PROP_SPRITES.airship,
  },
  {
    id: 'galaxy_crown_mantle',
    labelVi: 'Áo Choàng Ngân Hà',
    subVi: '24 Đặc sản 8 xưởng máy',
    sprite: PRODUCT_BY_ID.galaxy_crown_mantle.sprite,
  },
];

export function SkyGardenHubView({
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  initialOpenRooms,
  initialModeTab = 'solo',
  busyAction,
  leaderboardRefreshKey,
  lobbyRefreshTrigger,
  onLaunchSolo,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoinOnline,
}: SkyGardenHubViewProps) {
  const [modeTab, setModeTab] = useState<'solo' | 'online'>(initialModeTab);
  const [selectedMode, setSelectedMode] = useState<SkyGardenMode>('zen_garden');
  const [onlineMode, setOnlineMode] =
    useState<SkyGardenMode>('harvest_festival');
  const [playerCount, setPlayerCount] = useState<number>(3);
  const [difficulty, setDifficulty] = useState<SkyGardenAIDifficulty>('medium');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [botFill, setBotFill] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);
  const [onlineRoomName, setOnlineRoomName] = useState('');
  const [onlinePassword, setOnlinePassword] = useState('');

  const listRoomsCb = useCallback(
    () => listSkyGardenRooms({ authToken }),
    [authToken],
  );
  const deleteRoomCb = useCallback(
    (roomId: string) => deleteSkyGardenRoom(roomId, { authToken }),
    [authToken],
  );

  const {
    openRooms,
    loadingRooms,
    roomsOffline,
    deletingRoomId,
    roomActionError,
    fetchOpenRooms,
    handleDeleteRoom,
  } = useHubOpenRooms<SkyGardenRoomSnapshot>({
    enabled: activeTab === 'lobby' && modeTab === 'online',
    initialRooms: initialOpenRooms,
    refreshTrigger: lobbyRefreshTrigger,
    listRooms: listRoomsCb,
    deleteRoom: deleteRoomCb,
    fallbackDeleteError: 'Không thể xóa phòng Vườn Mây lúc này.',
  });

  return (
    <div className="space-y-5">
      {/* Sky Garden Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950 via-teal-950 to-sky-950 p-5 text-white shadow-xl sm:p-7">
        <img
          src={SKYGARDEN_ASSETS.poster}
          alt="Vườn Mây - Sky Garden"
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-100">
                <Cloud className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                <span>VƯỜN MÂY 2.0 · 10 TẦNG · 80 CHẬU</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-sky-500/25 px-3 py-1 text-xs font-black text-sky-100">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>36 Cây · 12 Giống Lai · 24 Đặc Sản · 18 Màn Hành Trình</span>
              </span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Vườn Mây (Sky Garden 2.0)
            </h1>
            <p className="text-sm leading-relaxed text-emerald-100/90">
              Trồng 36 loài hoa quả trên 10 tầng mây với 6 bầu trời động, vuốt
              thu hoạch liên hoàn, cường hóa 16 chậu phép +0..+10, đặt 8 trang
              trí đảo mây, chinh phục 18 màn Hành Trình, lai 12 giống bí mật và
              đua Lễ Hội Thu Hoạch 12x cùng bạn bè!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'lobby', label: 'Sảnh Vườn Mây', icon: Gamepad2 },
                { id: 'leaderboard', label: 'Bảng Xếp Hạng', icon: Trophy },
                { id: 'rules', label: 'Cẩm Nang Luật', icon: BookOpen },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 text-xs font-black transition ${
                    active
                      ? 'bg-emerald-400 text-slate-950 shadow-lg'
                      : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {activeTab === 'leaderboard' ? (
        <SkyGardenLeaderboardPanel
          isAuthenticated={isAuthenticated}
          authToken={authToken}
          username={username}
          guestProfile={guestProfile}
          refreshKey={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : activeTab === 'rules' ? (
        <SkyGardenRulesSection />
      ) : (
        <div className="space-y-5">
          {/* Solo / Zen vs Online Room Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModeTab('solo')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                modeTab === 'solo'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Sprout className="h-4 w-4" aria-hidden="true" />
              <span>Chăm Vườn & Solo 12x vs Bot AI</span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('online')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                modeTab === 'online'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Phòng Online Bạn Bè (2-4 Người)</span>
            </button>
          </div>

          {/* 3 Illustrated Game Mode Cards */}
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
            <h2 className="text-sm font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              1. Chọn Chế Độ Vườn Mây
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {SKYGARDEN_MODE_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                    selectedMode === m.id
                      ? 'border-emerald-500 bg-emerald-500/12 ring-2 ring-emerald-500/30'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-emerald-500/50'
                  }`}
                >
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-[var(--surface-card)] shadow-sm">
                    <SkyGardenSprite cell={m.sprite} size={56} alt={m.nameVi} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-200">
                        {m.badgeVi}
                      </span>
                      <span className="font-mono text-[11px] font-black text-sky-600 dark:text-sky-300">
                        {m.timeScale}x
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-black text-[var(--ink-primary)]">
                      {m.nameVi}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-[var(--ink-secondary)]">
                      {m.shortSummaryVi}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Visual Inspiration Showcase + 4-Step Guide */}
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
                Khám Phá Kho Báu & Cách Chơi Trong 4 Bước
              </h2>
              <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
                Toàn bộ hoa, chậu, linh thú & đặc sản đều có hình minh họa trực quan
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {SHOWCASE_TREASURES.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-center shadow-sm"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/25 bg-[var(--surface-card)] shadow-sm">
                    <SkyGardenSprite
                      cell={item.sprite}
                      size={56}
                      alt={item.labelVi}
                    />
                  </span>
                  <p className="mt-2 text-xs font-black text-[var(--ink-primary)]">
                    {item.labelVi}
                  </p>
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {item.subVi}
                  </p>
                </div>
              ))}
            </div>
            <SkyGardenFourStepGuide />
          </section>

          {modeTab === 'solo' ? (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                {selectedMode !== 'zen_garden' ? (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[var(--ink-secondary)]">
                        Số vườn (2-4P):
                      </span>
                      {SOLO_PLAYER_COUNTS.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setPlayerCount(cnt)}
                          className={`min-h-[38px] rounded-xl px-3 font-bold ${
                            playerCount === cnt
                              ? 'bg-emerald-600 text-white'
                              : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                          }`}
                        >
                          {cnt}P
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[var(--ink-secondary)]">
                        Độ khó Bot:
                      </span>
                      {DIFFICULTIES.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setDifficulty(d.id)}
                          className={`min-h-[38px] rounded-xl px-3 font-bold ${
                            difficulty === d.id
                              ? 'bg-sky-600 text-white'
                              : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Vườn Mây Bất Tận tự đồng bộ mây & lưu ngoại tuyến, cây vẫn
                    lớn ngay cả khi bạn đóng tab!
                  </p>
                )}

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    onLaunchSolo({
                      mode: selectedMode,
                      playerCount,
                      difficulty,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-emerald-600 px-6 text-sm font-black text-white shadow-md transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {selectedMode === 'zen_garden'
                      ? 'Mở Vườn Mây Của Tôi'
                      : 'Vào Đấu Trường 12x Ngay'}
                  </span>
                </button>
              </div>
            </section>
          ) : (
            <SkyGardenHubOnlineSection
              roomName={onlineRoomName}
              onRoomNameChange={setOnlineRoomName}
              password={onlinePassword}
              onPasswordChange={setOnlinePassword}
              mode={onlineMode}
              onModeChange={setOnlineMode}
              maxPlayers={maxPlayers}
              onMaxPlayersChange={setMaxPlayers}
              botFill={botFill}
              onBotFillChange={setBotFill}
              isPrivate={isPrivate}
              onPrivateChange={setIsPrivate}
              busyAction={busyAction}
              viewerIdentityId={viewerIdentityId}
              openRooms={openRooms}
              loadingRooms={loadingRooms}
              roomsOffline={roomsOffline}
              deletingRoomId={deletingRoomId}
              roomActionError={roomActionError}
              onFetchOpenRooms={() => void fetchOpenRooms()}
              onDeleteRoom={(id) => void handleDeleteRoom(id)}
              onCreateOnlineRoom={() =>
                onCreateOnlineRoom({
                  name: onlineRoomName.trim() || undefined,
                  mode: onlineMode,
                  maxPlayers,
                  isPrivate,
                  password: onlinePassword.trim() || undefined,
                  botFill,
                })
              }
              onJoinOnlineRoom={onJoinOnlineRoom}
              onQuickJoin={onQuickJoinOnline}
            />
          )}
        </div>
      )}
    </div>
  );
}
