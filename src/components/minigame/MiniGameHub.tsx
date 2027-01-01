'use client';

import {
  Award,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import React, { useCallback, useMemo, useState } from 'react';

import {
  deleteMonopolyRoom,
  listMonopolyRooms,
} from '@/lib/minigame/monopoly/api';
import { DEFAULT_GAME_RULES } from '@/lib/minigame/monopoly/boardData';
import {
  getRuleMode,
  matchesRulePreset,
  VN_RULE_PRESETS,
  VN_RULE_TOGGLE_SPECS,
} from '@/lib/minigame/monopoly/rulesHelpers';
import type {
  BotDifficulty,
  GameMode,
  GameRulesConfig,
  GuestProfile,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import {
  isViewerRoomHost,
  useHubOpenRooms,
} from '@/lib/minigame/shared/roomLifecycle';
import { cn } from '@/lib/utils';

import { MonopolyTokenSelector } from '@/components/minigame/ArcadeHeaderBar';
import { LeaderboardPanel } from '@/components/minigame/LeaderboardPanel';
import {
  getDifficultyLabelVi,
  getModeLabelVi,
} from '@/components/minigame/monopoly/monopolyUiHelpers';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';
import {
  OnlineLobbyPanel,
  type OnlineLobbyRoomItem,
} from '@/components/minigame/shared/OnlineLobbyPanel';

export type HubTab = 'lobby' | 'leaderboard' | 'rules';

export interface SoloBotLaunchConfig {
  botCount: 1 | 2 | 3;
  botDifficulty: BotDifficulty;
  tokenId: TokenId;
  rules: GameRulesConfig;
}

export interface OnlineRoomCreateConfig {
  name: string;
  mode: Extract<GameMode, 'online_pvp' | 'online_mixed'>;
  maxPlayers: 2 | 3 | 4;
  isPrivate: boolean;
  password?: string;
  botDifficulty: BotDifficulty;
  tokenId: TokenId;
  rules: GameRulesConfig;
}

export interface MiniGameHubProps {
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  initialOpenRooms?: RoomSnapshot[];
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  onStartSoloBot: (config: SoloBotLaunchConfig) => void;
  onCreateOnlineRoom: (config: OnlineRoomCreateConfig) => void;
  onJoinOnlineRoom: (
    code: string,
    tokenId: TokenId,
    password?: string,
  ) => void;
  onQuickJoinOnline?: (tokenId: TokenId) => void;
}

const MATCH_HIGHLIGHT_ITEMS = [
  {
    label: 'Vốn Khởi Đầu',
    value: '15.000K · Lương +2.000K',
    valueClass:
      'font-mono font-extrabold text-emerald-700 dark:text-emerald-300',
  },
  {
    label: 'Kho Ngân Hàng',
    value: '32 Nhà · 12 Khách Sạn',
    valueClass: 'font-extrabold text-[var(--ink-primary)]',
  },
  {
    label: 'Cơ Chế Chuẩn',
    value: 'Đấu Giá · Xây Đều · 10% Thế Chấp',
    valueClass: 'font-bold text-[var(--ink-primary)]',
  },
  {
    label: 'Xếp Hạng & AI',
    value: 'Đồng bộ ELO & Chơi ngoại tuyến',
    valueClass: 'font-bold text-amber-700 dark:text-amber-300',
  },
] as const;

const DIFFICULTY_OPTIONS = [
  { id: 'easy', label: 'Dễ', mult: 'Điểm x0.85' },
  { id: 'medium', label: 'Trung Bình', mult: 'Điểm x1.00' },
  { id: 'hard', label: 'Khó', mult: 'Điểm x1.15' },
] as const;

export function MiniGameHub({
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
  lobbyRefreshTrigger,
  onStartSoloBot,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoinOnline,
}: MiniGameHubProps) {
  // Solo AI state
  const [botCount, setBotCount] = useState<1 | 2 | 3>(3);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('medium');
  const [selectedToken, setSelectedToken] = useState<TokenId>('nonla');
  const [showHouseRules, setShowHouseRules] = useState(false);
  const [rules, setRules] = useState<GameRulesConfig>({
    ...DEFAULT_GAME_RULES,
  });

  // Self-contained Online room creation state
  const [roomName, setRoomName] = useState('');
  const [onlinePassword, setOnlinePassword] = useState('');
  const [onlineMode, setOnlineMode] = useState<'online_pvp' | 'online_mixed'>(
    'online_mixed',
  );
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [onlineBotDifficulty, setOnlineBotDifficulty] =
    useState<BotDifficulty>('medium');
  const [onlineRules, setOnlineRules] = useState<GameRulesConfig>({
    ...DEFAULT_GAME_RULES,
  });
  const [isPrivateRoom, setIsPrivateRoom] = useState(false);
  const effectiveViewerId = viewerIdentityId ?? guestProfile?.id ?? null;

  const ruleMode = getRuleMode(rules);
  const isOfficialRule = ruleMode === 'official';
  const activePreset = VN_RULE_PRESETS.find((preset) =>
    matchesRulePreset(rules, preset),
  );
  const activeOnlinePreset = VN_RULE_PRESETS.find((preset) =>
    matchesRulePreset(onlineRules, preset),
  );

  const applyRulePreset = (presetRules: GameRulesConfig) => {
    setRules({ ...DEFAULT_GAME_RULES, ...presetRules });
  };

  const {
    openRooms,
    loadingRooms,
    roomsOffline,
    deletingRoomId,
    roomActionError,
    fetchOpenRooms,
    handleDeleteRoom,
  } = useHubOpenRooms({
    enabled: activeTab === 'lobby',
    initialRooms: initialOpenRooms,
    refreshTrigger: lobbyRefreshTrigger,
    listRooms: useCallback(
      () => listMonopolyRooms({ authToken }),
      [authToken],
    ),
    deleteRoom: useCallback(
      (id: string) => deleteMonopolyRoom(id, { authToken }),
      [authToken],
    ),
  });

  const onlineRoomItems: OnlineLobbyRoomItem[] = useMemo(
    () =>
      openRooms.map((room) => ({
        id: room.id,
        roomCode: room.code,
        name: room.name,
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        hasPassword: room.hasPassword,
        isPrivate: room.isPrivate,
        isHost: isViewerRoomHost(room, effectiveViewerId),
        metaText: `${getModeLabelVi(room.mode, room.botDifficulty)} · Bot ${getDifficultyLabelVi(room.botDifficulty)}`,
        badges: [room.ruleMode === 'official' ? 'Luật Chuẩn' : 'Giao Hữu'],
      })),
    [effectiveViewerId, openRooms],
  );

  return (
    <div className="space-y-6">
      {/* Flagship Collector Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-amber-500/40 bg-emerald-950 text-white shadow-2xl">
        <div className="absolute inset-0">
          <img
            src="/minigames/monopoly/hero-banner.webp"
            alt="Ai Là Tỷ Phú? - Cờ Tỷ Phú Việt Nam"
            width={1400}
            height={480}
            className="h-full w-full object-cover opacity-85"
          />
          <div className="from-[#06241b]/88 via-[#06241b]/42 to-[#06241b]/18 absolute inset-0 bg-gradient-to-r" />
        </div>

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                CODE & CAFE COLLECTOR EDITION
              </span>
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-200">
                40 Ô Danh Thắng · Luật Chuẩn 100%
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
              Ai Là Tỷ Phú?{' '}
              <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                - Cờ Tỷ Phú Việt Nam
              </span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              Chinh phục 40 địa danh trải dài Bắc Trung Nam từ Chợ Nổi Cái Răng
              tới Landmark 81. Đấu trí cùng Bot AI thông minh hoặc lập phòng
              Online cùng bạn bè và leo Bảng Vàng ELO.
            </p>
          </div>

          {/* Quick Action & Stats Card */}
          <div className="flex w-full max-w-md flex-col gap-3 rounded-2xl border border-amber-400/40 bg-slate-950/85 p-4 lg:w-[340px]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                Cờ Tỷ Phú 3D / 2.5D
              </span>
              <span className="font-mono rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-bold text-emerald-200">
                ELO {guestProfile?.stats?.elo ?? 1200}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  onStartSoloBot({
                    botCount,
                    botDifficulty,
                    tokenId: selectedToken,
                    rules,
                  })
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Chơi Ngay AI
              </button>
              <button
                type="button"
                onClick={() => onTabChange('leaderboard')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                Bảng Vàng
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Sub-Tabs */}
      <nav
        aria-label="Khu vực Cờ Tỷ Phú"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1.5 shadow-sm sm:flex sm:flex-wrap sm:items-center sm:gap-2"
      >
        {(
          [
            { id: 'lobby', label: 'Sảnh Chơi', icon: Gamepad2 },
            { id: 'leaderboard', label: 'Bảng Xếp Hạng', icon: Award },
            { id: 'rules', label: 'Luật Chuẩn 40 Ô', icon: BookOpen },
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
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-primary)]',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Tab Content */}
      {activeTab === 'lobby' ? (
        <div className="space-y-6">
          <MonopolyTokenSelector
            selectedToken={selectedToken}
            onSelectToken={setSelectedToken}
          />

          {/* Solo vs Bot AI + Unified Online Lobby */}
          <div className="space-y-6">
            {/* Mode 1: Solo vs Bot AI */}
            <section className="flex flex-col justify-between rounded-3xl border-2 border-emerald-500/35 bg-[var(--surface-card)] p-5 shadow-md sm:p-6">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                      <Bot className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-[var(--ink-primary)]">
                        Chơi Ngay với Bot AI
                      </h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Vào bàn ngay lập tức (2-4 người), hỗ trợ đồng bộ Bảng
                        Xếp Hạng & chơi ngoại tuyến
                      </p>
                    </div>
                  </div>
                </div>

                {/* Bot Count Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Số Đối Thủ Bot AI
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setBotCount(cnt)}
                        className={cn(
                          'min-h-[48px] rounded-xl border px-3 text-center text-xs font-extrabold transition',
                          botCount === cnt
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-emerald-500/50',
                        )}
                      >
                        {cnt} Bot ({cnt + 1} người)
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bot Difficulty Selector */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Độ Khó Bot AI
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {DIFFICULTY_OPTIONS.map((diff) => (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => setBotDifficulty(diff.id)}
                        className={cn(
                          'flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 text-center transition',
                          botDifficulty === diff.id
                            ? 'border-amber-500 bg-amber-500/15 text-[var(--ink-primary)] ring-2 ring-amber-500/30'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)] hover:border-amber-500/40',
                        )}
                      >
                        <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                          {diff.label}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {diff.mult}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Expandable House Rules & VN Quick Presets Accordion */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5">
                  <button
                    type="button"
                    onClick={() => setShowHouseRules((prev) => !prev)}
                    aria-expanded={showHouseRules}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                        Bộ Luật Nhanh & Tùy Chọn Việt Nam
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
                          isOfficialRule
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/20 text-amber-800 dark:text-amber-200',
                        )}
                      >
                        {activePreset
                          ? activePreset.labelVi
                          : 'Tùy Chỉnh (Điểm x0.80)'}
                      </span>
                    </div>
                    {showHouseRules ? (
                      <ChevronUp
                        className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {/* Always-visible 1-click VN Rule Presets */}
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {VN_RULE_PRESETS.map((preset) => {
                      const active = activePreset?.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => applyRulePreset(preset.rules)}
                          className={cn(
                            'flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-2.5 py-1.5 text-left transition',
                            active
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-amber-500/50',
                          )}
                        >
                          <span className="text-[11px] font-extrabold leading-tight">
                            {preset.labelVi}
                          </span>
                          <span
                            className={cn(
                              'mt-0.5 text-[10px] font-semibold',
                              active
                                ? 'text-emerald-100'
                                : 'text-amber-700 dark:text-amber-300',
                            )}
                          >
                            {preset.badgeVi}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {showHouseRules ? (
                    <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      {VN_RULE_TOGGLE_SPECS.map((spec) => (
                        <label
                          key={spec.key}
                          className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl bg-[var(--surface-card)] px-3 py-2"
                        >
                          <div>
                            <p className="font-bold text-[var(--ink-primary)]">
                              {spec.titleVi}
                            </p>
                            <p className="text-[11px] text-[var(--ink-secondary)]">
                              {spec.descVi}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(rules[spec.key])}
                            onChange={(e) =>
                              setRules((prev) => ({
                                ...prev,
                                [spec.key]: e.target.checked,
                              }))
                            }
                            className="h-5 w-5 shrink-0 accent-emerald-600"
                          />
                        </label>
                      ))}

                      <div className="space-y-1.5 pt-1">
                        <p className="font-bold text-[var(--ink-primary)]">
                          Giới hạn lượt đấu
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([0, 35, 60, 100] as const).map((limit) => (
                            <button
                              key={limit}
                              type="button"
                              onClick={() =>
                                setRules((prev) => ({
                                  ...prev,
                                  turnLimit: limit,
                                }))
                              }
                              className={cn(
                                'min-h-[44px] rounded-lg border text-xs font-bold transition',
                                rules.turnLimit === limit
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                              )}
                            >
                              {limit === 0 ? 'Vô hạn' : `${limit} lượt`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Compact Match Rules Highlights Strip */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
                  {MATCH_HIGHLIGHT_ITEMS.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-[var(--surface-card)] px-3 py-2"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                        {item.label}
                      </p>
                      <p className={item.valueClass}>{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  onStartSoloBot({
                    botCount,
                    botDifficulty,
                    tokenId: selectedToken,
                    rules,
                  })
                }
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 px-6 text-base font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <Play className="h-5 w-5" aria-hidden="true" />
                {busyAction === 'solo'
                  ? 'Đang mở bàn cờ...'
                  : 'Bắt Đầu Đấu Với Bot AI'}
              </button>
            </section>

            {/* Mode 2: Unified Online Multiplayer Lobby */}
            <OnlineLobbyPanel
              game="monopoly"
              accent="emerald"
              title="Phòng Online (Bạn Bè & Khách)"
              subtitle="Tạo phòng mã 6 ký tự, mời bạn bè qua link hoặc tham gia phòng chờ công khai"
              codePlaceholder="VD: VN8824"
              roomNamePlaceholder="Tên phòng công khai (VD: Kèo Sài Gòn x2)..."
              createButtonLabel="Tạo Phòng Online & Lấy Mã"
              createBusyKey="create"
              quickJoinBusyKey="monopoly_quick_join"
              busyAction={busyAction}
              roomName={roomName}
              onRoomNameChange={setRoomName}
              isPrivate={isPrivateRoom}
              onPrivateChange={setIsPrivateRoom}
              password={onlinePassword}
              onPasswordChange={setOnlinePassword}
              createOptionsSlot={
                <div className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={onlineMode}
                      onChange={(e) =>
                        setOnlineMode(
                          e.target.value as 'online_pvp' | 'online_mixed',
                        )
                      }
                      aria-label="Chế độ phòng Online"
                      className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 text-xs font-bold text-[var(--ink-primary)]"
                    >
                      <option value="online_mixed">
                        Online + Bot AI (x1.25)
                      </option>
                      <option value="online_pvp">Đấu Online PvP (x1.25)</option>
                    </select>

                    <select
                      value={maxPlayers}
                      onChange={(e) =>
                        setMaxPlayers(Number(e.target.value) as 2 | 3 | 4)
                      }
                      aria-label="Số người chơi tối đa"
                      className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 text-xs font-bold text-[var(--ink-primary)]"
                    >
                      <option value={2}>Tối đa 2 người</option>
                      <option value={3}>Tối đa 3 người</option>
                      <option value={4}>Tối đa 4 người</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-[var(--ink-secondary)]">
                      Bot AI:
                    </span>
                    {DIFFICULTY_OPTIONS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setOnlineBotDifficulty(d.id)}
                        className={cn(
                          'min-h-[34px] rounded-lg border px-2.5 font-bold',
                          onlineBotDifficulty === d.id
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {VN_RULE_PRESETS.map((preset) => {
                      const active = activeOnlinePreset?.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setOnlineRules({
                              ...DEFAULT_GAME_RULES,
                              ...preset.rules,
                            })
                          }
                          className={cn(
                            'min-h-[38px] rounded-xl border px-2 py-1 text-center text-[11px] font-extrabold leading-tight transition',
                            active
                              ? 'border-emerald-500 bg-emerald-600 text-white'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
                          )}
                        >
                          {preset.labelVi}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {VN_RULE_TOGGLE_SPECS.map((spec) => {
                      const active = Boolean(onlineRules[spec.key]);
                      return (
                        <button
                          key={spec.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setOnlineRules((prev) => ({
                              ...prev,
                              [spec.key]: !prev[spec.key],
                            }))
                          }
                          className={cn(
                            'min-h-[32px] rounded-lg border px-2 text-[11px] font-bold transition',
                            active
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
                          )}
                        >
                          {active ? '✓ ' : ''}
                          {spec.titleVi}
                        </button>
                      );
                    })}
                  </div>
                </div>
              }
              onCreateRoom={() =>
                onCreateOnlineRoom({
                  name:
                    roomName.trim() ||
                    (isPrivateRoom
                      ? 'Phòng Riêng Tỷ Phú'
                      : 'Phòng Giao Hữu Việt Nam'),
                  mode: onlineMode,
                  maxPlayers,
                  isPrivate: isPrivateRoom,
                  password: onlinePassword.trim() || undefined,
                  botDifficulty: onlineBotDifficulty,
                  tokenId: selectedToken,
                  rules: onlineRules,
                })
              }
              onJoinRoom={(code, pwd) =>
                onJoinOnlineRoom(code, selectedToken, pwd)
              }
              onQuickJoin={
                onQuickJoinOnline
                  ? () => onQuickJoinOnline(selectedToken)
                  : undefined
              }
              roomsTitle="Phòng Chờ Công Khai Đang Mở"
              emptyMessage="Hiện chưa có phòng công khai nào đang chờ. Tạo phòng mới ở bên trái để mời bạn bè nhé!"
              offlineMessage="Máy chủ phòng Online tạm thời ngoại tuyến. Bạn có thể chơi chế độ Bot AI ngay!"
              rooms={onlineRoomItems}
              loadingRooms={loadingRooms}
              roomsOffline={roomsOffline}
              deletingRoomId={deletingRoomId}
              roomActionError={roomActionError}
              onRefreshRooms={() => void fetchOpenRooms()}
              onDeleteRoom={(id) => void handleDeleteRoom(id)}
            />
          </div>
        </div>
      ) : activeTab === 'leaderboard' ? (
        <LeaderboardPanel
          authToken={authToken}
          isAuthenticated={isAuthenticated}
          username={username}
          guestProfile={guestProfile}
          refreshTrigger={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : (
        <RulesEncyclopedia />
      )}
    </div>
  );
}
