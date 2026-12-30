'use client';

import {
  Bot,
  Gauge,
  Handshake,
  LogOut,
  RefreshCw,
  Volume2,
  VolumeX,
  WifiOff,
  XCircle,
} from 'lucide-react';
import React, { memo } from 'react';

import {
  getTileSpec,
  hasMonopoly,
  playMonopolySfx,
} from '@/lib/minigame/monopoly';
import type { MonopolySfxName } from '@/lib/minigame/monopoly/soundFx';
import type {
  GameEvent,
  GameEventType,
  GamePhase,
  GameSpeed,
  MonopolyGameState,
  PlayerState,
  RoomPlayerSummary,
  RoomSnapshot,
  TradeOffer,
} from '@/lib/minigame/monopoly/types';
import type { UpdateMonopolyRoomConfigRequest } from '@/lib/minigame/shared/lobbyApi';
import { cn } from '@/lib/utils';

import { getModeLabelVi } from '@/components/minigame/monopoly/monopolyUiHelpers';
import { MonopolyWaitingLobby } from '@/components/minigame/monopoly/MonopolyWaitingLobby';
import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';

const SPEED_OPTIONS: ReadonlyArray<{ id: GameSpeed; label: string }> = [
  { id: 'relaxed', label: 'Chậm' },
  { id: 'normal', label: 'Vừa' },
  { id: 'fast', label: 'Nhanh' },
];

export function isTradeBlockedPhase(phase: GamePhase): boolean {
  return (
    phase === 'trade_pending' ||
    phase === 'debt_resolution' ||
    phase === 'mortgage_transfer' ||
    phase === 'upgrade_decision' ||
    phase === 'game_over'
  );
}

export function resolveMonopolyLocalPlayerId(params: {
  roster: readonly (PlayerState | RoomPlayerSummary)[];
  myActorId?: string | null;
  viewerIdentityId?: string | null;
  localPlayerFallbackId?: string | null;
  isSoloOrOffline: boolean;
}): string | null {
  const {
    roster,
    myActorId,
    viewerIdentityId,
    localPlayerFallbackId,
    isSoloOrOffline,
  } = params;
  if (myActorId) {
    const matched = roster.find(
      (p) => p.id === myActorId || p.playerId === myActorId,
    );
    return matched?.id ?? myActorId;
  }
  if (viewerIdentityId) {
    const byIdentity = roster.find(
      (p) => p.playerId === viewerIdentityId || p.id === viewerIdentityId,
    );
    if (byIdentity) return byIdentity.id;
  }
  if (localPlayerFallbackId) {
    const byFallback = roster.find(
      (p) =>
        p.id === localPlayerFallbackId || p.playerId === localPlayerFallbackId,
    );
    if (byFallback) return byFallback.id;
  }
  if (isSoloOrOffline) {
    return roster.find((p) => p.playerType !== 'bot')?.id ?? null;
  }
  return null;
}

export interface MonopolyArenaBannersProps {
  isOfflineMode: boolean;
  isBotTakeover: boolean;
  streamDegraded: boolean;
  syncingRoom: boolean;
  incomingTrade: TradeOffer | null;
  incomingTradeProposerName?: string;
  submitting: boolean;
  actionError: string | null;
  onResync: () => void;
  onRejectTrade: (tradeId: string) => void;
  onOpenTrade: () => void;
}

export const MonopolyArenaBanners = memo(function MonopolyArenaBanners({
  isOfflineMode,
  isBotTakeover,
  streamDegraded,
  syncingRoom,
  incomingTrade,
  incomingTradeProposerName,
  submitting,
  actionError,
  onResync,
  onRejectTrade,
  onOpenTrade,
}: MonopolyArenaBannersProps) {
  return (
    <>
      {!isOfflineMode && isBotTakeover ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-900 dark:text-amber-100"
        >
          <span className="inline-flex items-center gap-2">
            <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
            Bot đang tạm đánh thay lượt của bạn do mất kết nối tạm thời.
          </span>
          <button
            type="button"
            disabled={syncingRoom}
            onClick={onResync}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {syncingRoom ? 'Đang khôi phục...' : 'Tiếp quản lại'}
          </button>
        </div>
      ) : null}

      {!isOfflineMode && streamDegraded ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            Kết nối thời gian thực đang chậm. Trạng thái sẽ tự đồng bộ khi ổn
            định.
          </span>
          <button
            type="button"
            disabled={syncingRoom}
            onClick={onResync}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-500/50 bg-[var(--surface-card)] px-2.5 text-xs font-bold text-[var(--ink-primary)] transition hover:border-amber-500 disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {syncingRoom ? 'Đang đồng bộ...' : 'Đồng bộ lại'}
          </button>
        </div>
      ) : null}

      {incomingTrade ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/50 bg-sky-500/15 px-3.5 py-2.5 text-xs font-bold text-sky-900 dark:text-sky-100"
        >
          <span className="inline-flex items-center gap-2">
            <Handshake
              className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300"
              aria-hidden="true"
            />
            <span>
              <strong>{incomingTradeProposerName ?? 'Đối thủ'}</strong> đã gửi
              cho bạn một đề nghị giao dịch.
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onRejectTrade(incomingTrade.id)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-200"
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Từ Chối
            </button>
            <button
              type="button"
              onClick={onOpenTrade}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-sky-600 px-3 text-xs font-extrabold text-white transition hover:bg-sky-500"
            >
              <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
              Xem Giao Dịch
            </button>
          </div>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200"
        >
          {actionError}
        </div>
      ) : null}
    </>
  );
});

export interface MonopolyArenaHeaderProps {
  gameState: MonopolyGameState;
  isOfflineMode: boolean;
  gameSpeed: GameSpeed;
  muted: boolean;
  onGameSpeedChange: (speed: GameSpeed) => void;
  onToggleMute: () => void;
  onLeave: () => void;
}

export const MonopolyArenaHeader = memo(function MonopolyArenaHeader({
  gameState,
  isOfflineMode,
  gameSpeed,
  muted,
  onGameSpeedChange,
  onToggleMute,
  onLeave,
}: MonopolyArenaHeaderProps) {
  const hasVnClassicRules = Boolean(
    gameState.rules.incomeTaxChoice ||
      gameState.rules.noRentInJail ||
      gameState.rules.skipAuctionOnDecline,
  );
  const hasVnQuickWin = Boolean(gameState.rules.vietnamQuickWin);
  const hasVisitUpgrade = Boolean(gameState.rules.visitUpgrade);
  const vnClassicTitle = [
    gameState.rules.incomeTaxChoice ? 'Thuế 2.500K / 10%' : null,
    gameState.rules.noRentInJail ? 'Ở Tù không thu thuê' : null,
    gameState.rules.skipAuctionOnDecline ? 'Bỏ qua đấu giá' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <header className="mg-arena-header flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2 shadow-sm sm:gap-2 sm:px-4 sm:py-2.5">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/15 px-2 py-1 text-[11px] font-extrabold text-emerald-800 dark:text-emerald-200 sm:px-2.5 sm:text-xs">
          Vòng {gameState.roundNumber} · Lượt {gameState.turnNumber}
        </span>
        <span className="hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-secondary)] sm:inline-flex">
          {getModeLabelVi(gameState.mode, gameState.botDifficulty)}
        </span>
        <span
          className={cn(
            'hidden rounded-lg px-2.5 py-1 text-xs font-bold md:inline-flex',
            gameState.ruleMode === 'official'
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
              : 'bg-slate-500/15 text-[var(--ink-secondary)]',
          )}
        >
          {gameState.ruleMode === 'official' ? 'Luật Chuẩn' : 'Giao Hữu'}
        </span>
        {hasVnClassicRules ? (
          <span
            title={vnClassicTitle}
            className="hidden rounded-lg border border-orange-500/40 bg-orange-500/15 px-2 py-1 text-[11px] font-bold text-orange-800 dark:text-orange-200 lg:inline-flex"
          >
            Cổ Điển VN
          </span>
        ) : null}
        {hasVnQuickWin ? (
          <span
            title="Thắng nhanh: đủ 3 Bộ Màu hoặc đủ 4 Nhà Ga"
            className="hidden rounded-lg border border-violet-500/40 bg-violet-500/15 px-2 py-1 text-[11px] font-bold text-violet-800 dark:text-violet-200 lg:inline-flex"
          >
            Thắng Nhanh
          </span>
        ) : null}
        {hasVisitUpgrade ? (
          <span
            title="Nâng cấp khi quay lại ô: từ lần ghé thứ 2 được nâng +1 cấp nhà"
            className="hidden rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 lg:inline-flex"
          >
            Nâng +1 khi ghé
          </span>
        ) : null}
        {isOfflineMode ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-200 sm:px-2.5 sm:text-xs">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            Ngoại tuyến
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5">
        <div
          role="group"
          aria-label="Tốc độ trận đấu"
          className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5"
        >
          <span
            className="hidden items-center pl-2 pr-1 text-[11px] font-bold text-[var(--ink-secondary)] sm:inline-flex"
            aria-hidden="true"
          >
            <Gauge className="h-3.5 w-3.5 text-amber-600" />
          </span>
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={gameSpeed === opt.id}
              onClick={() => onGameSpeedChange(opt.id)}
              className={cn(
                'inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg px-2 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:min-h-[40px] sm:min-w-[44px] sm:px-2.5 sm:text-xs',
                gameSpeed === opt.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <ArenaFullscreenButton className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] transition hover:border-amber-500/50 sm:h-11 sm:w-11" />

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] transition hover:border-amber-500/50 sm:h-11 sm:w-11"
        >
          {muted ? (
            <VolumeX className="h-4 w-4 text-rose-500" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onLeave}
          aria-label="Rời Phòng"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-500/20 dark:text-rose-300 sm:min-h-[44px] sm:px-3"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Rời Phòng</span>
        </button>
      </div>
    </header>
  );
});

const SIMPLE_EVENT_SFX: Partial<Record<GameEventType, MonopolySfxName>> = {
  passed_go: 'go_jackpot',
  free_parking_won: 'go_jackpot',
  rent_paid: 'cash_register',
  debt_paid: 'cash_register',
  auction_started: 'auction_gavel',
  auction_won: 'auction_gavel',
  sent_to_jail: 'jail_clang',
  house_sold: 'build_thud',
  player_bankrupt: 'bankrupt_drop',
  vietnam_quick_win: 'vn_quick_win',
  game_over: 'victory_fanfare',
};

export function playMonopolyEventSfx(
  ev: GameEvent,
  state: MonopolyGameState,
): void {
  if (ev.type === 'property_bought') {
    const tile =
      typeof ev.tileIndex === 'number' ? getTileSpec(ev.tileIndex) : null;
    const mono =
      ev.actorId &&
      tile?.colorGroup &&
      hasMonopoly(state, ev.actorId, tile.colorGroup);
    playMonopolySfx(mono ? 'monopoly_fanfare' : 'cash_register');
  } else if (ev.type === 'house_built') {
    const isHotel =
      typeof ev.tileIndex === 'number' &&
      Boolean(state.properties[ev.tileIndex]?.hotel);
    playMonopolySfx(isHotel ? 'hotel_upgrade' : 'build_thud');
  } else {
    const cue = SIMPLE_EVENT_SFX[ev.type];
    if (cue) playMonopolySfx(cue);
  }
}

export interface MonopolyWaitingViewProps {
  room: RoomSnapshot;
  localPlayerId: string | null;
  starting: boolean;
  deletingRoom?: boolean;
  updatingConfig?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  actionError: string | null;
  onDismissError?: () => void;
  onUpdateConfig?: (patch: UpdateMonopolyRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
}

export const MonopolyWaitingView = memo(function MonopolyWaitingView({
  room,
  localPlayerId,
  starting,
  deletingRoom = false,
  updatingConfig = false,
  togglingReady = false,
  kickingActorId = null,
  actionError,
  onDismissError,
  onUpdateConfig,
  onToggleReady,
  onKickPlayer,
  onStartGame,
  onLeaveRoom,
  onDeleteRoom,
}: MonopolyWaitingViewProps) {
  return (
    <MonopolyWaitingLobby
      room={room}
      localPlayerId={localPlayerId}
      starting={starting}
      deletingRoom={deletingRoom}
      updatingConfig={updatingConfig}
      togglingReady={togglingReady}
      kickingActorId={kickingActorId}
      errorMessage={actionError}
      onDismissError={onDismissError}
      onUpdateConfig={onUpdateConfig}
      onToggleReady={onToggleReady}
      onKickPlayer={onKickPlayer}
      onStartGame={onStartGame}
      onLeaveRoom={onLeaveRoom}
      onDeleteRoom={onDeleteRoom}
    />
  );
});
