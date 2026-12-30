'use client';

import {
  BookOpen,
  Crown,
  Gamepad2,
  Lock,
  Play,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  deleteBoardRoom,
  listBoardRooms,
} from '@/lib/minigame/board/boardApi';
import { BOARD_GAME_META } from '@/lib/minigame/board/boardThemes';
import type {
  BoardAIDifficulty,
  BoardGameSlug,
  BoardRoomSnapshotDTO,
} from '@/lib/minigame/board/boardTypes';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import type { MiniGameHubTab } from '@/lib/minigame/registry';
import { useHubOpenRooms } from '@/lib/minigame/shared/roomLifecycle';

import { BoardGameLeaderboardPanel } from '@/components/minigame/board/BoardGameLeaderboardPanel';
import type {
  BoardOnlineCreateRequest,
  BoardSoloLaunchRequest,
} from '@/components/minigame/board/useBoardGameSession';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';

export interface BoardGameHubViewProps {
  game: BoardGameSlug;
  activeTab: MiniGameHubTab;
  onTabChange: (tab: MiniGameHubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  selectedTheme: string;
  onSelectTheme: (themeId: string) => void;
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  onLaunchSolo: (req: BoardSoloLaunchRequest) => void;
  onCreateOnlineRoom: (req: BoardOnlineCreateRequest) => void;
  onJoinOnlineRoom: (code: string, password?: string) => void;
  onQuickJoinOnline: () => void;
}

const DIFFICULTIES: ReadonlyArray<{ id: BoardAIDifficulty; label: string }> = [
  { id: 'easy', label: 'Dễ' },
  { id: 'medium', label: 'Vừa' },
  { id: 'hard', label: 'Đại Sư' },
];

const DOMINO_TARGETS = [1, 50, 100] as const;
const DOMINO_PLAYERS = [2, 3, 4] as const;

export function BoardGameHubView({
  game,
  activeTab,
  onTabChange,
  authToken,
  viewerIdentityId,
  selectedTheme,
  onSelectTheme,
  busyAction,
  leaderboardRefreshKey,
  lobbyRefreshTrigger,
  onLaunchSolo,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoinOnline,
}: BoardGameHubViewProps) {
  const meta = BOARD_GAME_META[game];
  const [playTab, setPlayTab] = useState<'solo' | 'online'>('solo');
  const [selectedMode, setSelectedMode] = useState(meta.defaultMode);
  const [difficulty, setDifficulty] = useState<BoardAIDifficulty>('medium');
  const [dominoPlayers, setDominoPlayers] = useState<number>(2);
  const [targetScore, setTargetScore] = useState<1 | 50 | 100>(100);
  const [roomName, setRoomName] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinPass, setJoinPass] = useState('');

  useEffect(() => {
    setSelectedMode(BOARD_GAME_META[game].defaultMode);
  }, [game]);

  const listRoomsCb = useCallback(
    () => listBoardRooms(game, { authToken }),
    [authToken, game],
  );
  const deleteRoomCb = useCallback(
    (roomId: string) => deleteBoardRoom(game, roomId, { authToken }),
    [authToken, game],
  );

  const {
    openRooms,
    loadingRooms,
    roomsOffline,
    deletingRoomId,
    roomActionError,
    fetchOpenRooms,
    handleDeleteRoom,
  } = useHubOpenRooms<BoardRoomSnapshotDTO>({
    enabled: activeTab === 'lobby' && playTab === 'online',
    refreshTrigger: lobbyRefreshTrigger,
    listRooms: listRoomsCb,
    deleteRoom: deleteRoomCb,
    fallbackDeleteError: 'Không thể xóa phòng lúc này.',
  });

  return (
    <div className="space-y-5">
      {/* Luxury 2027 Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-[#c8a45e]/45 bg-gradient-to-br from-slate-950 via-stone-950 to-slate-900 p-5 text-white shadow-xl sm:p-7">
        <img
          src={meta.heroBanner}
          alt={meta.nameVi}
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4b47c]/55 bg-[#c8a45e]/20 px-3 py-1 text-xs font-black text-[#f3e3c2]">
              <Crown className="h-3.5 w-3.5 text-[#d4b47c]" aria-hidden="true" />
              <span>{meta.atelierTagVi}</span>
            </span>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {meta.nameVi} · {meta.subtitleVi}
            </h1>
            <p className="text-sm leading-relaxed text-slate-200/95">
              {meta.taglineVi}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'lobby', label: 'Sảnh Đấu', icon: Gamepad2 },
                { id: 'leaderboard', label: 'Bảng Vàng ELO', icon: Trophy },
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
                      ? 'bg-[#c8a45e] text-slate-950 shadow-lg'
                      : 'border border-white/25 bg-white/10 text-white hover:bg-white/20'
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
        <BoardGameLeaderboardPanel
          game={game}
          authToken={authToken}
          refreshKey={leaderboardRefreshKey}
          onPlayQuick={() => onTabChange('lobby')}
        />
      ) : activeTab === 'rules' ? (
        <RulesEncyclopedia game={game} />
      ) : (
        <div className="space-y-5">
          {/* Mode Switcher: Solo AI vs Online PvP */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPlayTab('solo')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                playTab === 'solo'
                  ? 'bg-[#8c6a32] text-white shadow-md dark:bg-[#c8a45e] dark:text-slate-950'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Crown className="h-4 w-4" aria-hidden="true" />
              <span>Đấu Solo vs Bot AI (Ngoại tuyến sẵn sàng)</span>
            </button>
            <button
              type="button"
              onClick={() => setPlayTab('online')}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-xs font-black transition ${
                playTab === 'online'
                  ? 'bg-[#8c6a32] text-white shadow-md dark:bg-[#c8a45e] dark:text-slate-950'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
              }`}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>
                Phòng Online Bạn Bè ({game === 'domino' ? '2-4P' : '1v1 PvP'})
              </span>
            </button>
          </div>

          {/* 1. Mode / Time Control / Board Size Selector */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#8c6a32] dark:text-[#d4b47c]">
              1. Chọn Thể Thức & Luật Thi Đấu
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {meta.modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                    selectedMode === m.id
                      ? 'border-[#8c6a32] bg-[#c8a45e]/15 ring-2 ring-[#c8a45e]/35 dark:border-[#d4b47c]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[#c8a45e]/60'
                  }`}
                >
                  <div>
                    <span className="inline-block rounded-md bg-[#c8a45e]/20 px-2 py-0.5 font-mono text-[10px] font-black text-[#745524] dark:text-[#f3e3c2]">
                      {m.badgeVi}
                    </span>
                    <p className="mt-1.5 text-sm font-black text-[var(--ink-primary)]">
                      {m.labelVi}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                      {m.descVi}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 2. Atelier 2027 3-Skin Material Picker */}
          <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#8c6a32] dark:text-[#d4b47c]">
              2. Chất Liệu Bàn Cờ Atelier 2027
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {meta.skins.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectTheme(s.id)}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                    selectedTheme === s.id
                      ? 'border-[#8c6a32] bg-[#c8a45e]/15 ring-2 ring-[#c8a45e]/35 dark:border-[#d4b47c]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-[#c8a45e]/60'
                  }`}
                >
                  <span
                    className="grid h-12 w-12 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-xl border-2 shadow-sm"
                    style={{ borderColor: s.swatchAccent }}
                  >
                    <span style={{ background: s.swatchPrimary }} />
                    <span style={{ background: s.swatchSecondary }} />
                    <span style={{ background: s.swatchSecondary }} />
                    <span style={{ background: s.swatchPrimary }} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-[var(--ink-primary)]">
                      {s.nameVi}
                    </p>
                    <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                      {s.subtitleVi}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 3. Launch Bar (Solo vs Online) */}
          {playTab === 'solo' ? (
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[var(--ink-secondary)]">
                    Độ khó Bot:
                  </span>
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDifficulty(d.id)}
                      className={`min-h-[38px] rounded-xl px-3 font-black ${
                        difficulty === d.id
                          ? 'bg-[#8c6a32] text-white dark:bg-[#c8a45e] dark:text-slate-950'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                {game === 'domino' ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[var(--ink-secondary)]">
                        Số người:
                      </span>
                      {DOMINO_PLAYERS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDominoPlayers(n)}
                          className={`min-h-[38px] rounded-xl px-3 font-black ${
                            dominoPlayers === n
                              ? 'bg-emerald-600 text-white'
                              : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                          }`}
                        >
                          {n}P
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[var(--ink-secondary)]">
                        Mục tiêu:
                      </span>
                      {DOMINO_TARGETS.map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => setTargetScore(sc)}
                          className={`min-h-[38px] rounded-xl px-3 font-black ${
                            targetScore === sc
                              ? 'bg-emerald-600 text-white'
                              : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                          }`}
                        >
                          {sc === 1 ? '1 Ván' : `${sc}đ`}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  onLaunchSolo({
                    game,
                    mode: selectedMode,
                    boardTheme: selectedTheme,
                    aiDifficulty: difficulty,
                    maxPlayers: game === 'domino' ? dominoPlayers : 2,
                    targetScore,
                    dominoMode: selectedMode === 'block' ? 'block' : 'draw',
                  })
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#8c6a32] px-6 text-sm font-black text-white shadow-md transition hover:bg-[#745524] dark:bg-[#c8a45e] dark:text-slate-950 dark:hover:bg-[#d4b47c] disabled:opacity-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Khai Cuộc Ngay</span>
              </button>
            </section>
          ) : (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Create Online Room */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                  <h3 className="text-sm font-black text-[var(--ink-primary)]">
                    Tạo Phòng {meta.nameVi} Mới
                  </h3>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder={`Phòng ${meta.nameVi} của bạn...`}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-xs text-[var(--ink-primary)]"
                  />
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                      <input
                        type="checkbox"
                        checked={isPrivate}
                        onChange={(e) => setIsPrivate(e.target.checked)}
                      />
                      Phòng riêng tư
                    </label>
                    {isPrivate ? (
                      <input
                        type="password"
                        value={roomPassword}
                        onChange={(e) => setRoomPassword(e.target.value)}
                        placeholder="Mật khẩu phòng"
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        onCreateOnlineRoom({
                          game,
                          roomName: roomName.trim() || undefined,
                          mode: selectedMode,
                          boardTheme: selectedTheme,
                          aiDifficulty: difficulty,
                          maxPlayers: game === 'domino' ? dominoPlayers : 2,
                          targetScore,
                          dominoMode: selectedMode === 'block' ? 'block' : 'draw',
                          isPrivate,
                          password: roomPassword.trim() || undefined,
                        })
                      }
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#8c6a32] px-4 text-xs font-black text-white dark:bg-[#c8a45e] dark:text-slate-950 disabled:opacity-50"
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>Tạo Phòng Online</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={onQuickJoinOnline}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#c8a45e]/50 bg-[var(--surface-card)] px-4 text-xs font-black text-[var(--ink-primary)]"
                    >
                      <Zap className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
                      <span>Ghép Nhanh</span>
                    </button>
                  </div>
                </div>

                {/* Join by Code */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
                  <h3 className="text-sm font-black text-[var(--ink-primary)]">
                    Vào Phòng Bằng Mã 6 Ký Tự
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="VD: AB12CD"
                      maxLength={8}
                      className="min-w-[140px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 font-mono text-xs font-bold uppercase text-[var(--ink-primary)]"
                    />
                    <input
                      type="password"
                      value={joinPass}
                      onChange={(e) => setJoinPass(e.target.value)}
                      placeholder="Mật khẩu (nếu có)"
                      className="min-w-[130px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5 text-xs text-[var(--ink-primary)]"
                    />
                    <button
                      type="button"
                      disabled={!joinCode.trim() || busyAction !== null}
                      onClick={() =>
                        onJoinOnlineRoom(
                          joinCode.trim(),
                          joinPass.trim() || undefined,
                        )
                      }
                      className="min-h-[42px] rounded-xl bg-emerald-600 px-4 text-xs font-black text-white disabled:opacity-45"
                    >
                      Vào Phòng
                    </button>
                  </div>
                </div>
              </div>

              {/* Public Waiting Rooms */}
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
                    Phòng Công Khai Đang Chờ ({openRooms.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => void fetchOpenRooms()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-primary)]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    Làm mới
                  </button>
                </div>
                {roomActionError ? (
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {roomActionError}
                  </p>
                ) : null}
                {roomsOffline ? (
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Máy chủ Online đang ngoại tuyến. Hãy chọn tab Solo vs Bot AI để chơi ngay!
                  </p>
                ) : openRooms.length === 0 ? (
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Chưa có phòng công khai nào. Hãy bấm Tạo Phòng Online để mời bạn bè!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {openRooms.map((rm) => {
                      const canDelete =
                        Boolean(viewerIdentityId) &&
                        rm.hostActorId === viewerIdentityId;
                      return (
                        <div
                          key={rm.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-black text-[var(--ink-primary)]">
                              {rm.roomName}{' '}
                              <span className="font-mono text-[#8c6a32] dark:text-[#d4b47c]">
                                #{rm.roomCode}
                              </span>
                            </p>
                            <p className="text-[11px] text-[var(--ink-secondary)]">
                              {rm.players.length}/{rm.maxPlayers} người · {rm.mode}
                              {rm.hasPassword ? ' · Có mật khẩu' : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {canDelete ? (
                              <button
                                type="button"
                                disabled={deletingRoomId === rm.id}
                                onClick={() => void handleDeleteRoom(rm.id)}
                                aria-label="Xóa phòng"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => onJoinOnlineRoom(rm.roomCode)}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 font-black text-white"
                            >
                              {rm.hasPassword ? (
                                <Lock className="h-3 w-3" aria-hidden="true" />
                              ) : null}
                              Vào
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
