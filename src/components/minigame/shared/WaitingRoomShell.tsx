'use client';

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Crown,
  Globe,
  Link2,
  Lock,
  LogOut,
  Play,
  Settings2,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import {
  type MiniGameSlug,
  buildMiniGameShareUrl,
} from '@/lib/minigame/registry';
import {
  formatPlayerRoleLabel,
  formatRoomDisplayName,
  LOBBY_LABELS,
} from '@/lib/minigame/shared/roomFormatting';
import { useCopyFeedback } from '@/lib/minigame/shared/useCopyFeedback';
import { cn } from '@/lib/utils';

import type { LobbyAccent } from '@/components/minigame/shared/OnlineLobbyPanel';

const WAITING_ACCENTS: Record<
  LobbyAccent,
  {
    border: string;
    badge: string;
    codeText: string;
    primaryBtn: string;
    meRing: string;
  }
> = {
  emerald: {
    border: 'border-emerald-500/40',
    badge: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
    codeText: 'text-emerald-700 dark:text-emerald-300',
    primaryBtn: 'bg-emerald-600 text-white hover:bg-emerald-500',
    meRing: 'border-emerald-500/55 bg-emerald-500/10',
  },
  sky: {
    border: 'border-sky-500/40',
    badge: 'bg-sky-500/15 text-sky-800 dark:text-sky-200',
    codeText: 'text-sky-700 dark:text-sky-300',
    primaryBtn: 'bg-sky-600 text-white hover:bg-sky-500',
    meRing: 'border-sky-500/55 bg-sky-500/10',
  },
  orange: {
    border: 'border-orange-500/40',
    badge: 'bg-orange-500/15 text-orange-800 dark:text-orange-200',
    codeText: 'text-orange-700 dark:text-orange-300',
    primaryBtn: 'bg-orange-600 text-white hover:bg-orange-500',
    meRing: 'border-orange-500/55 bg-orange-500/10',
  },
  rose: {
    border: 'border-rose-500/40',
    badge: 'bg-rose-500/15 text-rose-800 dark:text-rose-200',
    codeText: 'text-rose-700 dark:text-rose-300',
    primaryBtn: 'bg-rose-600 text-white hover:bg-rose-500',
    meRing: 'border-rose-500/55 bg-rose-500/10',
  },
  violet: {
    border: 'border-violet-500/40',
    badge: 'bg-violet-500/15 text-violet-800 dark:text-violet-200',
    codeText: 'text-violet-700 dark:text-violet-300',
    primaryBtn: 'bg-violet-600 text-white hover:bg-violet-500',
    meRing: 'border-violet-500/55 bg-violet-500/10',
  },
};

export interface WaitingRoomSeatItem {
  id: string;
  displayName: string;
  isHost: boolean;
  isBot: boolean;
  isMe: boolean;
  playerType?: string;
  ready: boolean;
  connected?: boolean;
  subtitle?: string;
  avatarSlot?: React.ReactNode;
  extraBadgeSlot?: React.ReactNode;
}

export interface WaitingRoomMetaPatch {
  name?: string;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
}

export interface WaitingRoomShellProps {
  game: MiniGameSlug;
  accent: LobbyAccent;
  badgeText: string;
  roomCode: string;
  roomName?: string;
  isPrivate?: boolean;
  hasPassword?: boolean;
  backdropUrl?: string;
  headerSubtitle?: string;
  errorMessage?: string | null;
  onDismissError?: () => void;
  isHost: boolean;
  maxPlayers: number;
  seats: WaitingRoomSeatItem[];
  customRosterSlot?: React.ReactNode;
  emptySeatLabel?: (seatNumber: number) => string;
  rosterSubtitle?: string;
  rosterFooterSlot?: React.ReactNode;
  hostConfigSlot?: React.ReactNode;
  readOnlyConfigItems?: Array<{ label: string; value: string }>;
  playerLoadoutSlot?: React.ReactNode;
  onUpdateRoomMeta?: (patch: WaitingRoomMetaPatch) => void;
  updatingConfig?: boolean;
  onToggleReady?: (nextReady: boolean) => void;
  togglingReady?: boolean;
  onKickPlayer?: (actorId: string) => void;
  kickingActorId?: string | null;
  onStartMatch: () => void;
  starting: boolean;
  startLabel: string;
  startingLabel?: string;
  startDisabled?: boolean;
  hostStartExtraSlot?: React.ReactNode;
  onLeaveRoom: () => void;
  onDeleteRoom?: () => void;
  deletingRoom?: boolean;
  waitingForHostLabel?: string;
}

export function WaitingRoomShell({
  game,
  accent,
  badgeText,
  roomCode,
  roomName,
  isPrivate = false,
  hasPassword = false,
  backdropUrl,
  headerSubtitle,
  errorMessage,
  onDismissError,
  isHost,
  maxPlayers,
  seats,
  customRosterSlot,
  emptySeatLabel,
  rosterSubtitle = 'Ghế trống sẽ tự điền Bot AI khi chủ phòng bắt đầu',
  rosterFooterSlot,
  hostConfigSlot,
  readOnlyConfigItems,
  playerLoadoutSlot,
  onUpdateRoomMeta,
  updatingConfig = false,
  onToggleReady,
  togglingReady = false,
  onKickPlayer,
  kickingActorId = null,
  onStartMatch,
  starting,
  startLabel,
  startingLabel = 'Đang bắt đầu...',
  startDisabled = false,
  hostStartExtraSlot,
  onLeaveRoom,
  onDeleteRoom,
  deletingRoom = false,
  waitingForHostLabel = 'Đang chờ chủ phòng nhấn Bắt Đầu...',
}: WaitingRoomShellProps) {
  const styles = WAITING_ACCENTS[accent];
  const { copiedKey, copyText } = useCopyFeedback();

  const [showMetaEditor, setShowMetaEditor] = useState(false);
  const [draftName, setDraftName] = useState(roomName ?? '');
  const [draftPrivate, setDraftPrivate] = useState(isPrivate);
  const [draftPassword, setDraftPassword] = useState('');

  useEffect(() => {
    setDraftName(roomName ?? '');
  }, [roomName]);

  useEffect(() => {
    setDraftPrivate(isPrivate);
  }, [isPrivate]);

  const humanSeats = seats.filter((s) => !s.isBot);
  const readyHumans = humanSeats.filter((s) => s.isHost || s.ready).length;
  const mySeat = seats.find((s) => s.isMe) ?? null;
  const myReady = mySeat ? mySeat.isHost || mySeat.ready : false;

  const displayName = formatRoomDisplayName(roomName, roomCode);

  const handleCopyLink = () => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://mini-games.codeandcafe.com';
    const url = buildMiniGameShareUrl(origin, game, roomCode);
    void copyText('link', url);
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateRoomMeta) return;
    const patch: WaitingRoomMetaPatch = {
      name: draftName.trim(),
      isPrivate: draftPrivate,
    };
    if (draftPassword.trim()) {
      patch.password = draftPassword.trim();
    }
    onUpdateRoomMeta(patch);
    setDraftPassword('');
    setShowMetaEditor(false);
  };

  return (
    <section
      aria-label={`Phòng chờ ${displayName}`}
      className={cn(
        'arcade-waiting-shell scroll-mt-20 mx-auto max-w-4xl space-y-4 rounded-3xl border-2 bg-[var(--surface-card)] p-4 shadow-xl sm:space-y-5 sm:p-6',
        styles.border,
      )}
    >
      {/* Inline Error Alert Banner */}
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/45 bg-rose-500/12 px-4 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </span>
          {onDismissError ? (
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Đóng thông báo lỗi"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-500/20 dark:text-rose-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
        {backdropUrl ? (
          <>
            <img
              src={backdropUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--surface-elevated)] via-[var(--surface-elevated)]/90 to-[var(--surface-elevated)]/70" />
          </>
        ) : null}

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider',
                  styles.badge,
                )}
              >
                {badgeText}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                {isPrivate ? (
                  <Lock className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Globe className="h-3 w-3" aria-hidden="true" />
                )}
                <span>
                  {isPrivate
                    ? LOBBY_LABELS.privateRoom
                    : LOBBY_LABELS.publicRoom}
                </span>
              </span>
              {hasPassword ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-800 dark:text-orange-200">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>{LOBBY_LABELS.passwordLocked}</span>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="truncate text-xl font-black text-[var(--ink-primary)] sm:text-2xl">
                {displayName}
              </h2>
              <span
                className={cn(
                  'font-mono rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-sm font-black tracking-widest',
                  styles.codeText,
                )}
              >
                #{roomCode}
              </span>
            </div>

            {headerSubtitle ? (
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                {headerSubtitle}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText('code', roomCode)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-extrabold text-[var(--ink-primary)] transition hover:border-emerald-500/50"
            >
              {copiedKey === 'code' ? (
                <Check
                  className="h-3.5 w-3.5 text-emerald-500"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedKey === 'code'
                  ? LOBBY_LABELS.copiedCode
                  : LOBBY_LABELS.copyCode}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className={cn(
                'inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition',
                styles.primaryBtn,
              )}
            >
              {copiedKey === 'link' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedKey === 'link'
                  ? LOBBY_LABELS.copiedLink
                  : LOBBY_LABELS.copyLink}
              </span>
            </button>

            {isHost && onUpdateRoomMeta ? (
              <button
                type="button"
                aria-expanded={showMetaEditor}
                onClick={() => setShowMetaEditor((v) => !v)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-emerald-500/50"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sửa phòng</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Host Room Meta Quick Editor */}
        {isHost && onUpdateRoomMeta && showMetaEditor ? (
          <form
            onSubmit={handleSaveMeta}
            className="relative z-10 mt-3 grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-3 sm:grid-cols-12"
          >
            <input
              type="text"
              maxLength={40}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Tên phòng mới..."
              aria-label="Đổi tên phòng"
              className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] sm:col-span-4"
            />
            <input
              type="password"
              maxLength={16}
              value={draftPassword}
              onChange={(e) => setDraftPassword(e.target.value)}
              placeholder={
                hasPassword ? 'Đổi mật khẩu mới...' : 'Đặt mật khẩu phòng...'
              }
              aria-label="Đặt mật khẩu phòng"
              className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] sm:col-span-3"
            />
            <div className="flex items-center gap-1.5 sm:col-span-3">
              <button
                type="button"
                onClick={() => setDraftPrivate(false)}
                className={cn(
                  'min-h-[40px] flex-1 rounded-xl border px-2 text-xs font-bold',
                  !draftPrivate
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                )}
              >
                Công khai
              </button>
              <button
                type="button"
                onClick={() => setDraftPrivate(true)}
                className={cn(
                  'min-h-[40px] flex-1 rounded-xl border px-2 text-xs font-bold',
                  draftPrivate
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]',
                )}
              >
                Riêng tư
              </button>
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              <button
                type="submit"
                disabled={updatingConfig}
                className={cn(
                  'min-h-[40px] flex-1 rounded-xl px-3 text-xs font-black disabled:opacity-50',
                  styles.primaryBtn,
                )}
              >
                Lưu
              </button>
              {hasPassword ? (
                <button
                  type="button"
                  disabled={updatingConfig}
                  onClick={() => {
                    onUpdateRoomMeta({ clearPassword: true });
                    setShowMetaEditor(false);
                  }}
                  title="Gỡ mật khẩu phòng"
                  className="min-h-[40px] rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 text-[11px] font-bold text-rose-700 dark:text-rose-300"
                >
                  Gỡ MK
                </button>
              ) : null}
            </div>
          </form>
        ) : null}
      </div>

      {/* Seat Roster */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ink-primary)]">
            <Users className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <span>
              Người chơi ({seats.length}/{maxPlayers})
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
              {readyHumans}/{Math.max(1, humanSeats.length)} sẵn sàng
            </span>
          </span>
          <span className="text-[var(--ink-secondary)]">{rosterSubtitle}</span>
        </div>

        {customRosterSlot ? (
          customRosterSlot
        ) : (
          <div
            className={cn(
              'grid grid-cols-1 gap-2.5 sm:grid-cols-2',
              maxPlayers > 4 ? 'lg:grid-cols-4' : '',
            )}
          >
            {Array.from({ length: maxPlayers }).map((_, idx) => {
              const seat = seats[idx];
              if (!seat) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="flex min-h-[64px] items-center gap-2 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)]/55 px-3.5 py-2.5 text-xs text-[var(--ink-muted)]"
                  >
                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {emptySeatLabel
                        ? emptySeatLabel(idx + 1)
                        : `Ghế #${idx + 1} - Trống (Bot AI)`}
                    </span>
                  </div>
                );
              }

              const roleLabel = formatPlayerRoleLabel(seat);
              const isSeatReady = seat.isHost || seat.isBot || seat.ready;
              const canKick =
                isHost && !seat.isHost && !seat.isBot && Boolean(onKickPlayer);

              return (
                <div
                  key={seat.id}
                  className={cn(
                    'flex min-h-[64px] items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 transition',
                    seat.isMe
                      ? styles.meRing
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {seat.avatarSlot ? (
                      <div className="shrink-0">{seat.avatarSlot}</div>
                    ) : null}
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate text-sm font-black text-[var(--ink-primary)]">
                        {seat.isHost ? (
                          <Crown
                            className="h-3.5 w-3.5 shrink-0 text-orange-500"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className="truncate">{seat.displayName}</span>
                        {seat.isMe ? (
                          <span className="shrink-0 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            (Bạn)
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                        {seat.subtitle
                          ? `${seat.subtitle} · ${roleLabel}`
                          : roleLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {seat.extraBadgeSlot}
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                        isSeatReady
                          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                          : 'bg-slate-500/15 text-[var(--ink-secondary)]',
                      )}
                    >
                      {isSeatReady ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Circle className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>
                        {isSeatReady
                          ? LOBBY_LABELS.ready
                          : LOBBY_LABELS.notReady}
                      </span>
                    </span>

                    {canKick ? (
                      <button
                        type="button"
                        disabled={kickingActorId === seat.id || starting}
                        onClick={() => onKickPlayer?.(seat.id)}
                        aria-label={`Mời ${seat.displayName} rời phòng`}
                        title={LOBBY_LABELS.kick}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 text-[10px] font-extrabold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
                      >
                        <UserMinus className="h-3 w-3" aria-hidden="true" />
                        <span>{LOBBY_LABELS.kick}</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {rosterFooterSlot}
      </div>

      {/* Host Live Config OR Non-Host Read-Only Summary */}
      {isHost && hostConfigSlot ? (
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
          {hostConfigSlot}
        </div>
      ) : !isHost && readOnlyConfigItems && readOnlyConfigItems.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            Cấu Hình Phòng Hiện Tại
          </p>
          <div className="flex flex-wrap gap-2">
            {readOnlyConfigItems.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-[var(--ink-secondary)]">
                  {item.label}:
                </span>
                <span className="font-extrabold text-[var(--ink-primary)]">
                  {item.value}
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* Seated Player Loadout / Avatar / Token Slot */}
      {playerLoadoutSlot ? (
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4">
          {playerLoadoutSlot}
        </div>
      ) : null}

      {/* Footer Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-xs font-bold text-[var(--ink-primary)] transition hover:border-rose-500/50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{LOBBY_LABELS.leaveRoom}</span>
          </button>

          {isHost && onDeleteRoom ? (
            <button
              type="button"
              disabled={deletingRoom || starting}
              onClick={onDeleteRoom}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 text-xs font-extrabold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {deletingRoom ? 'Đang xóa...' : LOBBY_LABELS.deleteRoom}
              </span>
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isHost ? (
            <>
              {hostStartExtraSlot}
              <button
                type="button"
                disabled={starting || deletingRoom || startDisabled}
                onClick={onStartMatch}
                className={cn(
                  'inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 text-sm font-black shadow-md transition disabled:opacity-50',
                  styles.primaryBtn,
                )}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{starting ? startingLabel : startLabel}</span>
              </button>
            </>
          ) : (
            <>
              {onToggleReady ? (
                <button
                  type="button"
                  disabled={togglingReady}
                  aria-pressed={myReady}
                  onClick={() => onToggleReady(!myReady)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-black transition disabled:opacity-50',
                    myReady
                      ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-200'
                      : styles.primaryBtn,
                  )}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {togglingReady
                      ? 'Đang cập nhật...'
                      : myReady
                        ? 'Hủy Sẵn Sàng'
                        : LOBBY_LABELS.ready}
                  </span>
                </button>
              ) : null}
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                {waitingForHostLabel}
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
