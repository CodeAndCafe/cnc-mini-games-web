'use client';

import {
  BookOpen,
  Box,
  Dices,
  Gamepad2,
  Grid2x2,
  Layers,
  Palette,
  Play,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import React, { useCallback, useState } from 'react';

import { deleteLudoRoom, listLudoRooms } from '@/lib/minigame/ludo/api';
import {
  LUDO_COLOR_PALETTES,
  LUDO_MODE_LIST,
  LUDO_THEME_LIST,
} from '@/lib/minigame/ludo/themes';
import {
  isValidLudoCameraMode,
  LUDO_CAMERA_STORAGE_KEY,
  LUDO_COLOR_ORDER,
  type LudoBoardThemeId,
  type LudoCameraMode,
  type LudoColor,
  type LudoDifficulty,
  type LudoMode,
  type LudoRoomSnapshot,
} from '@/lib/minigame/ludo/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import type { MiniGameHubTab } from '@/lib/minigame/registry';
import { useHubOpenRooms } from '@/lib/minigame/shared/roomLifecycle';

import { LudoHubOnlineSection } from '@/components/minigame/ludo/LudoHubOnlineSection';
import { LudoLeaderboardPanel } from '@/components/minigame/ludo/LudoLeaderboardPanel';
import { LudoRulesSection } from '@/components/minigame/ludo/LudoRulesSection';

export interface LudoSoloLaunchRequest {
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  playerCount: 2 | 3 | 4;
  difficulty: LudoDifficulty;
  playerColor: LudoColor;
}

export interface LudoOnlineCreateRequest {
  name?: string;
  mode: LudoMode;
  boardTheme: LudoBoardThemeId;
  maxPlayers: 2 | 3 | 4;
  aiDifficulty: LudoDifficulty;
  isPrivate: boolean;
  password?: string;
}

export interface LudoHubViewProps {
  activeTab: MiniGameHubTab;
  onTabChange: (tab: MiniGameHubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  initialOpenRooms?: LudoRoomSnapshot[];
  initialModeTab?: 'solo' | 'online';
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  selectedTheme: LudoBoardThemeId;
  onSelectTheme: (theme: LudoBoardThemeId) => void;
  selectedCameraMode?: LudoCameraMode;
  onSelectCameraMode?: (mode: LudoCameraMode) => void;
  onLaunchSolo: (req: LudoSoloLaunchRequest) => void;
  onCreateOnlineRoom: (req: LudoOnlineCreateRequest) => void;
  onJoinOnlineRoom: (code: string, password?: string) => void;
  onQuickJoinOnline?: () => void;
}

export function LudoHubView({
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
  selectedTheme,
  onSelectTheme,
  selectedCameraMode,
  onSelectCameraMode,
  onLaunchSolo,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoinOnline,
}: LudoHubViewProps) {
  const [modeTab, setModeTab] = useState<'solo' | 'online'>(initialModeTab);
  const [selectedMode, setSelectedMode] = useState<LudoMode>('classic_vn');
  const [onlineMode, setOnlineMode] = useState<LudoMode>('classic_vn');
  const [onlineTheme, setOnlineTheme] =
    useState<LudoBoardThemeId>(selectedTheme);
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(4);
  const [difficulty, setDifficulty] = useState<LudoDifficulty>('medium');
  const [onlineDifficulty, setOnlineDifficulty] =
    useState<LudoDifficulty>('medium');
  const [playerColor, setPlayerColor] = useState<LudoColor>('red');
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [isPrivate, setIsPrivate] = useState(false);
  const [onlineRoomName, setOnlineRoomName] = useState('');
  const [onlinePassword, setOnlinePassword] = useState('');
  const [localCameraMode, setLocalCameraMode] = useState<LudoCameraMode>(() => {
    if (selectedCameraMode) return selectedCameraMode;
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(LUDO_CAMERA_STORAGE_KEY);
        if (isValidLudoCameraMode(stored)) return stored;
      } catch {
        // Ignore storage errors
      }
    }
    return '3d';
  });

  const activeCameraMode = selectedCameraMode ?? localCameraMode;
  const handlePickCameraMode = (mode: LudoCameraMode) => {
    setLocalCameraMode(mode);
    onSelectCameraMode?.(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LUDO_CAMERA_STORAGE_KEY, mode);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const listRoomsCb = useCallback(
    () => listLudoRooms({ authToken }),
    [authToken],
  );
  const deleteRoomCb = useCallback(
    (roomId: string) => deleteLudoRoom(roomId, { authToken }),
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
  } = useHubOpenRooms<LudoRoomSnapshot>({
    enabled: activeTab === 'lobby' && modeTab === 'online',
    initialRooms: initialOpenRooms,
    refreshTrigger: lobbyRefreshTrigger,
    listRooms: listRoomsCb,
    deleteRoom: deleteRoomCb,
    fallbackDeleteError: 'Không thể xóa phòng Cờ Cá Ngựa lúc này.',
  });

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/35 bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-950 p-5 text-white shadow-xl sm:p-7">
        <img
          src="/minigames/ludo/hero-banner.webp"
          alt="Cờ Cá Ngựa HD"
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-luminosity"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/50 bg-violet-500/25 px-3 py-1 text-xs font-black text-violet-100">
                <Dices className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>LUDO 3D · 2.5D · 2D STUDIO</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chuẩn Ngược Chiều Kim Đồng Hồ VN</span>
              </span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Cờ Cá Ngựa HD
            </h1>
            <p className="text-sm leading-relaxed text-violet-100/90">
              Bàn cờ chuẩn Việt Nam chạy ngược chiều kim đồng hồ, quân ngựa điêu
              khắc 3D bóng sơn mài, cản ngựa & đá chính xác bằng 1 viên xúc xắc,
              dừng đúng cửa chuồng và leo từng bậc khóa trọn 4 vương miện
              6-5-4-3!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'lobby', label: 'Sảnh Cờ Cá Ngựa', icon: Gamepad2 },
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
                      ? 'bg-amber-400 text-slate-950 shadow-lg'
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
        <LudoLeaderboardPanel
          isAuthenticated={isAuthenticated}
          authToken={authToken}
          username={username}
          guestProfile={guestProfile}
          refreshKey={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : activeTab === 'rules' ? (
        <LudoRulesSection />
      ) : (
        <div className="space-y-5">
          {/* Mode Switcher: Solo vs AI | Online Rooms */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModeTab('solo')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                modeTab === 'solo'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Dices className="h-4 w-4" aria-hidden="true" />
              <span>Đấu Nhanh Solo vs Bot AI</span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('online')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                modeTab === 'online'
                  ? 'bg-violet-600 text-white shadow-md'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Phòng Online Bạn Bè (2-4 Người)</span>
            </button>
          </div>

          {/* Shared Mode & 4 Board Theme Customizer */}
          <section className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <h2 className="text-sm font-black uppercase tracking-wider text-violet-700 dark:text-violet-300">
                1. Chọn Chế Độ Chơi
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {LUDO_MODE_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      selectedMode === m.id
                        ? 'border-violet-500 bg-violet-500/15 ring-2 ring-violet-500/30'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-violet-500/50'
                    }`}
                  >
                    <span className="rounded-md bg-violet-500/20 px-2 py-0.5 text-[10px] font-black text-violet-700 dark:text-violet-200">
                      {m.badgeVi}
                    </span>
                    <p className="mt-1.5 text-xs font-black text-[var(--ink-primary)]">
                      {m.nameVi}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                      {m.descVi}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <h2 className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <Palette className="h-4 w-4" aria-hidden="true" />
                <span>2. Chọn Chủ Đề Bàn Cờ (4 Theme HD)</span>
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {LUDO_THEME_LIST.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onSelectTheme(th.id)}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                      selectedTheme === th.id
                        ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50'
                    }`}
                  >
                    <span
                      className="mt-0.5 h-7 w-7 shrink-0 rounded-xl border-2 border-white/60 shadow-sm"
                      style={{ backgroundColor: th.swatchHex }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-black text-[var(--ink-primary)]">
                        {th.nameVi}
                      </p>
                      <p className="line-clamp-2 text-[11px] text-[var(--ink-secondary)]">
                        {th.subtitleVi}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3 lg:col-span-12">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  <Box className="h-4 w-4" aria-hidden="true" />
                  <span>3. Chế Độ Đồ Họa Bàn Cờ (3D / 2.5D / 2D)</span>
                </h2>
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  Có thể đổi mượt mà ngay trong trận đấu
                </span>
              </div>
              <div
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                role="group"
                aria-label="Chọn chế độ đồ họa bàn cờ Cờ Cá Ngựa"
              >
                {(
                  [
                    {
                      id: '3d',
                      label: '3D Thực Tế',
                      badge: 'Mặc định · WebGL2',
                      desc: 'Bàn gỗ sơn mài 3D xoay góc nhìn tự do, bậc chuồng nổi 1-6 và tượng ngựa điêu khắc.',
                      icon: Box,
                    },
                    {
                      id: '2.5d',
                      label: '2.5D Nghiêng',
                      badge: 'Góc nhìn bàn cờ',
                      desc: 'Mặt bàn nghiêng có độ dày viền gỗ, tượng ngựa đứng thẳng nổi khối cực nét.',
                      icon: Layers,
                    },
                    {
                      id: '2d',
                      label: '2D Vuông Góc',
                      badge: 'Siêu rõ toàn bàn',
                      desc: 'Góc nhìn thẳng từ trên xuống chuẩn bàn cờ Việt Nam, quân ngựa điêu khắc HD.',
                      icon: Grid2x2,
                    },
                  ] as const
                ).map((cam) => {
                  const Icon = cam.icon;
                  const active = activeCameraMode === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handlePickCameraMode(cam.id)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-emerald-500/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black text-[var(--ink-primary)]">
                          <Icon className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                          {cam.label}
                        </span>
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                          {cam.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                        {cam.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {modeTab === 'solo' ? (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[var(--ink-secondary)]">
                      Số người chơi:
                    </span>
                    {([2, 3, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setPlayerCount(cnt)}
                        className={`min-h-[38px] rounded-xl px-3 font-bold ${
                          playerCount === cnt
                            ? 'bg-violet-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        {cnt}P
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[var(--ink-secondary)]">
                      Độ khó AI:
                    </span>
                    {(['easy', 'medium', 'hard'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={`min-h-[38px] rounded-xl px-3 font-bold ${
                          difficulty === d
                            ? 'bg-emerald-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        {d === 'easy' ? 'Dễ' : d === 'medium' ? 'Vừa' : 'Khó'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[var(--ink-secondary)]">
                      Màu chuồng:
                    </span>
                    {LUDO_COLOR_ORDER.map((col) => {
                      const pal = LUDO_COLOR_PALETTES[col];
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setPlayerColor(col)}
                          aria-label={`Chọn màu ${pal.nameVi}`}
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 font-bold ${
                            playerColor === col
                              ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: pal.primary }}
                          />
                          <span>{pal.shortVi}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    onLaunchSolo({
                      mode: selectedMode,
                      boardTheme: selectedTheme,
                      playerCount,
                      difficulty,
                      playerColor,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-violet-600 px-6 text-sm font-black text-white shadow-md transition hover:bg-violet-500"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Vào Bàn Cờ Ngay</span>
                </button>
              </div>
            </section>
          ) : (
            <LudoHubOnlineSection
              roomName={onlineRoomName}
              onRoomNameChange={setOnlineRoomName}
              password={onlinePassword}
              onPasswordChange={setOnlinePassword}
              mode={onlineMode}
              onModeChange={setOnlineMode}
              boardTheme={onlineTheme}
              onBoardThemeChange={setOnlineTheme}
              difficulty={onlineDifficulty}
              onDifficultyChange={setOnlineDifficulty}
              maxPlayers={maxPlayers}
              onMaxPlayersChange={setMaxPlayers}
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
                  boardTheme: onlineTheme,
                  maxPlayers,
                  aiDifficulty: onlineDifficulty,
                  isPrivate,
                  password: onlinePassword.trim() || undefined,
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
