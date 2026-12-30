'use client';

import {
  BookOpen,
  Dices,
  Gamepad2,
  Play,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import React, { useCallback, useState } from 'react';

import { deleteBauCuaRoom, listBauCuaRooms } from '@/lib/minigame/baucua/api';
import {
  BAU_CUA_ASSETS,
  BAU_CUA_FACE_LIST,
  BAU_CUA_MODE_LIST,
} from '@/lib/minigame/baucua/rules';
import type {
  BauCuaMode,
  BauCuaRoomSnapshot,
} from '@/lib/minigame/baucua/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import type { MiniGameHubTab } from '@/lib/minigame/registry';
import { useHubOpenRooms } from '@/lib/minigame/shared/roomLifecycle';

import { BauCuaHubOnlineSection } from '@/components/minigame/baucua/BauCuaHubOnlineSection';
import { BauCuaLeaderboardPanel } from '@/components/minigame/baucua/BauCuaLeaderboardPanel';
import { BauCuaRulesSection } from '@/components/minigame/baucua/BauCuaRulesSection';

export interface BauCuaSoloLaunchRequest {
  mode: BauCuaMode;
  playerCount: number;
}

export interface BauCuaOnlineCreateRequest {
  name?: string;
  mode: BauCuaMode;
  maxPlayers: number;
  isPrivate: boolean;
  password?: string;
  botFill?: boolean;
}

export interface BauCuaHubViewProps {
  activeTab: MiniGameHubTab;
  onTabChange: (tab: MiniGameHubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  initialOpenRooms?: BauCuaRoomSnapshot[];
  initialModeTab?: 'solo' | 'online';
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  onLaunchSolo: (req: BauCuaSoloLaunchRequest) => void;
  onCreateOnlineRoom: (req: BauCuaOnlineCreateRequest) => void;
  onJoinOnlineRoom: (code: string, password?: string) => void;
  onQuickJoinOnline?: () => void;
}

const SOLO_PLAYER_COUNTS = [2, 3, 4, 5, 6, 7, 8] as const;

export function BauCuaHubView({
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
}: BauCuaHubViewProps) {
  const [modeTab, setModeTab] = useState<'solo' | 'online'>(initialModeTab);
  const [selectedMode, setSelectedMode] =
    useState<BauCuaMode>('festival_chaos');
  const [onlineMode, setOnlineMode] = useState<BauCuaMode>('festival_chaos');
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [botFill, setBotFill] = useState(true);
  const [isPrivate, setIsPrivate] = useState(false);
  const [onlineRoomName, setOnlineRoomName] = useState('');
  const [onlinePassword, setOnlinePassword] = useState('');

  const listRoomsCb = useCallback(
    () => listBauCuaRooms({ authToken }),
    [authToken],
  );
  const deleteRoomCb = useCallback(
    (roomId: string) => deleteBauCuaRoom(roomId, { authToken }),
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
  } = useHubOpenRooms<BauCuaRoomSnapshot>({
    enabled: activeTab === 'lobby' && modeTab === 'online',
    initialRooms: initialOpenRooms,
    refreshTrigger: lobbyRefreshTrigger,
    listRooms: listRoomsCb,
    deleteRoom: deleteRoomCb,
    fallbackDeleteError: 'Không thể xóa phòng Bầu Cua lúc này.',
  });

  return (
    <div className="space-y-5">
      {/* Tet Festival Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-rose-500/40 bg-gradient-to-br from-rose-950 via-red-950 to-amber-950 p-5 text-white shadow-xl sm:p-7">
        <img
          src={BAU_CUA_ASSETS.poster}
          alt="Bầu Cua Tôm Cá 3D"
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/20 px-3 py-1 text-xs font-black text-amber-200">
                <Dices className="h-3.5 w-3.5 text-yellow-300" aria-hidden="true" />
                <span>BẦU CUA 3D · NẶN BÁT TRỰC TIẾP</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-500/25 px-3 py-1 text-xs font-black text-rose-100">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>2-8 Người · 3 Thẻ Phép & Nổ Hũ</span>
              </span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Bầu Cua Tôm Cá 3D
            </h1>
            <p className="text-sm leading-relaxed text-amber-100/90">
              Lắc bát gốm 3D sống động, tự tay kéo nặn bát hồi hộp soi 3 viên
              xúc xắc 6 mặt, dùng 3 Thẻ Phép Tết chiến thuật, săn Tam Bảo Nổ Hũ
              Lì Xì và luân phiên Làm Cái tranh tài 2-8 người!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'lobby', label: 'Sảnh Bầu Cua', icon: Gamepad2 },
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
        <BauCuaLeaderboardPanel
          isAuthenticated={isAuthenticated}
          authToken={authToken}
          username={username}
          guestProfile={guestProfile}
          refreshKey={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : activeTab === 'rules' ? (
        <BauCuaRulesSection />
      ) : (
        <div className="space-y-5">
          {/* Solo vs Online Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setModeTab('solo')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                modeTab === 'solo'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Dices className="h-4 w-4" aria-hidden="true" />
              <span>Chơi Ngay Solo vs Bot AI</span>
            </button>
            <button
              type="button"
              onClick={() => setModeTab('online')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                modeTab === 'online'
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Phòng Online Bạn Bè (2-8 Người)</span>
            </button>
          </div>

          {/* 3 Game Modes Selector + 6 Mascots Preview */}
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-rose-700 dark:text-rose-300">
                1. Chọn Chế Độ Bầu Cua 3D
              </h2>
              <div className="flex items-center gap-1.5">
                {BAU_CUA_FACE_LIST.map((face) => (
                  <img
                    key={face.id}
                    src={face.imageUrl}
                    alt={face.nameVi}
                    title={face.nameVi}
                    width={28}
                    height={28}
                    className="h-7 w-7 rounded-lg border border-amber-500/35 bg-amber-50/90 object-contain p-0.5"
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {BAU_CUA_MODE_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    selectedMode === m.id
                      ? 'border-rose-500 bg-rose-500/12 ring-2 ring-rose-500/30'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-rose-500/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-black text-rose-700 dark:text-rose-200">
                        {m.badgeVi}
                      </span>
                      <span className="font-mono text-[11px] font-black text-amber-600 dark:text-amber-300">
                        {m.startingCoins.toLocaleString('vi-VN')} Xu
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-black text-[var(--ink-primary)]">
                      {m.nameVi}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {m.descVi}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-[10px] font-bold text-[var(--ink-secondary)]">
                    <span>Cược tối đa {m.maxBetPerRound} Xu</span>
                    <span>·</span>
                    <span>ELO x{m.eloMult.toFixed(2)}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {modeTab === 'solo' ? (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-[var(--ink-secondary)]">
                    Số người trên sòng (2-8P):
                  </span>
                  {SOLO_PLAYER_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setPlayerCount(cnt)}
                      className={`min-h-[38px] rounded-xl px-3 font-bold ${
                        playerCount === cnt
                          ? 'bg-rose-600 text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                      }`}
                    >
                      {cnt}P
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    onLaunchSolo({
                      mode: selectedMode,
                      playerCount,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-rose-600 px-6 text-sm font-black text-white shadow-md transition hover:bg-rose-500 disabled:opacity-50"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Vào Sòng Bầu Cua Ngay</span>
                </button>
              </div>
            </section>
          ) : (
            <BauCuaHubOnlineSection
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
