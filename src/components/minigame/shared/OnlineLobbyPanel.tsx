'use client';

import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';

import {
  buildMiniGameShareUrl,
  type MiniGameSlug,
} from '@/lib/minigame/registry';
import {
  formatRoomDisplayName,
  formatSeatStatusBadge,
  isRoomCodeValid,
  LOBBY_LABELS,
  ROOM_CODE_MAX_LENGTH,
  sanitizeRoomCode,
} from '@/lib/minigame/shared/roomFormatting';
import { useCopyFeedback } from '@/lib/minigame/shared/useCopyFeedback';
import { cn } from '@/lib/utils';

export type LobbyAccent = 'emerald' | 'sky' | 'orange' | 'rose' | 'violet';

const ACCENT_STYLES: Record<
  LobbyAccent,
  {
    border: string;
    iconBg: string;
    primaryBtn: string;
    secondaryBtn: string;
    activePill: string;
    badge: string;
  }
> = {
  emerald: {
    border: 'border-emerald-500/35',
    iconBg: 'bg-emerald-600 text-white',
    primaryBtn: 'bg-emerald-600 text-white hover:bg-emerald-500',
    secondaryBtn:
      'border-emerald-500/45 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-200',
    activePill: 'border-emerald-500 bg-emerald-600 text-white',
    badge:
      'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35',
  },
  sky: {
    border: 'border-sky-500/35',
    iconBg: 'bg-sky-600 text-white',
    primaryBtn: 'bg-sky-600 text-white hover:bg-sky-500',
    secondaryBtn:
      'border-sky-500/45 bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-200',
    activePill: 'border-sky-500 bg-sky-600 text-white',
    badge: 'bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-500/35',
  },
  orange: {
    border: 'border-orange-500/35',
    iconBg: 'bg-orange-600 text-white',
    primaryBtn: 'bg-orange-600 text-white hover:bg-orange-500',
    secondaryBtn:
      'border-orange-500/45 bg-orange-500/10 text-orange-800 hover:bg-orange-500/20 dark:text-orange-200',
    activePill: 'border-orange-500 bg-orange-600 text-white',
    badge:
      'bg-orange-500/15 text-orange-800 dark:text-orange-200 border-orange-500/35',
  },
  rose: {
    border: 'border-rose-500/35',
    iconBg: 'bg-rose-600 text-white',
    primaryBtn: 'bg-rose-600 text-white hover:bg-rose-500',
    secondaryBtn:
      'border-rose-500/45 bg-rose-500/10 text-rose-800 hover:bg-rose-500/20 dark:text-rose-200',
    activePill: 'border-rose-500 bg-rose-600 text-white',
    badge: 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/35',
  },
  violet: {
    border: 'border-violet-500/35',
    iconBg: 'bg-violet-600 text-white',
    primaryBtn: 'bg-violet-600 text-white hover:bg-violet-500',
    secondaryBtn:
      'border-violet-500/45 bg-violet-500/10 text-violet-800 hover:bg-violet-500/20 dark:text-violet-200',
    activePill: 'border-violet-500 bg-violet-600 text-white',
    badge:
      'bg-violet-500/15 text-violet-800 dark:text-violet-200 border-violet-500/35',
  },
};

export interface OnlineLobbyRoomItem {
  id: string;
  roomCode: string;
  name?: string;
  playerCount: number;
  maxPlayers: number;
  hasPassword?: boolean;
  isPrivate?: boolean;
  isHost: boolean;
  metaText: string;
  badges?: string[];
}

export interface OnlineLobbyPanelProps {
  game: MiniGameSlug;
  accent: LobbyAccent;
  sectionRef?: React.RefObject<HTMLElement | null>;
  title: string;
  subtitle?: string;
  codePlaceholder?: string;
  roomNamePlaceholder?: string;
  createButtonLabel: string;
  createBusyLabel?: string;
  createBusyKey?: string;
  quickJoinBusyKey?: string;
  busyAction: string | null;
  roomName: string;
  onRoomNameChange: (value: string) => void;
  isPrivate: boolean;
  onPrivateChange: (value: boolean) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  createOptionsSlot?: React.ReactNode;
  onCreateRoom: () => void;
  onJoinRoom: (code: string, password?: string) => void;
  onQuickJoin?: () => void;
  roomsTitle: string;
  emptyMessage: string;
  offlineMessage: string;
  rooms: OnlineLobbyRoomItem[];
  loadingRooms: boolean;
  roomsOffline: boolean;
  deletingRoomId: string | null;
  roomActionError: string | null;
  onRefreshRooms: () => void;
  onDeleteRoom: (roomId: string) => void;
  layout?: 'split' | 'stacked';
}

export function OnlineLobbyPanel({
  game,
  accent,
  sectionRef,
  title,
  subtitle,
  codePlaceholder = 'Nhập mã phòng (VD: AB1234)',
  roomNamePlaceholder = 'Tên phòng (không bắt buộc)',
  createButtonLabel,
  createBusyLabel = 'Đang tạo phòng...',
  createBusyKey,
  quickJoinBusyKey,
  busyAction,
  roomName,
  onRoomNameChange,
  isPrivate,
  onPrivateChange,
  password,
  onPasswordChange,
  createOptionsSlot,
  onCreateRoom,
  onJoinRoom,
  onQuickJoin,
  roomsTitle,
  emptyMessage,
  offlineMessage,
  rooms,
  loadingRooms,
  roomsOffline,
  deletingRoomId,
  roomActionError,
  onRefreshRooms,
  onDeleteRoom,
  layout = 'split',
}: OnlineLobbyPanelProps) {
  const styles = ACCENT_STYLES[accent];
  const { copiedKey, copyText } = useCopyFeedback();

  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [showJoinPassword, setShowJoinPassword] = useState(false);
  const [joinValidationError, setJoinValidationError] = useState<string | null>(
    null,
  );
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [roomFilter, setRoomFilter] = useState<'all' | 'open'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [passwordPromptRoomId, setPasswordPromptRoomId] = useState<
    string | null
  >(null);
  const [promptPassword, setPromptPassword] = useState('');
  const [promptError, setPromptError] = useState<string | null>(null);

  const createNameInputRef = useRef<HTMLInputElement>(null);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((rm) => {
      if (roomFilter === 'open' && rm.playerCount >= rm.maxPlayers) {
        return false;
      }
      if (!q) return true;
      const displayName = formatRoomDisplayName(rm.name, rm.roomCode);
      return (
        rm.roomCode.toLowerCase().includes(q) ||
        displayName.toLowerCase().includes(q) ||
        rm.metaText.toLowerCase().includes(q)
      );
    });
  }, [roomFilter, rooms, searchQuery]);

  const openCount = useMemo(
    () => rooms.filter((rm) => rm.playerCount < rm.maxPlayers).length,
    [rooms],
  );

  const handleJoinCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeRoomCode(joinCode);
    if (!isRoomCodeValid(clean)) {
      setJoinValidationError('Mã phòng cần từ 4 đến 8 ký tự chữ/số.');
      return;
    }
    setJoinValidationError(null);
    onJoinRoom(clean, joinPassword.trim() || undefined);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom();
  };

  const handleCopyInviteLink = (roomCode: string) => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://mini-games.codeandcafe.com';
    const url = buildMiniGameShareUrl(origin, game, roomCode);
    void copyText(`link:${roomCode}`, url);
  };

  const handlePromptJoinSubmit = (e: React.FormEvent, roomCode: string) => {
    e.preventDefault();
    if (!promptPassword.trim()) {
      setPromptError('Vui lòng nhập mật khẩu phòng.');
      return;
    }
    setPromptError(null);
    onJoinRoom(roomCode, promptPassword.trim());
  };

  const isCreating =
    createBusyKey !== undefined && busyAction === createBusyKey;
  const isQuickJoining =
    quickJoinBusyKey !== undefined && busyAction === quickJoinBusyKey;

  return (
    <section
      ref={sectionRef}
      aria-label={title}
      className={cn(
        'arcade-online-lobby scroll-mt-20 grid grid-cols-1 gap-5',
        layout === 'split' ? 'lg:grid-cols-12' : '',
      )}
    >
      {/* Left Column: Quick Join, Join by Code & Self-Contained Create Room */}
      <div
        className={cn(
          'space-y-4 rounded-3xl border-2 bg-[var(--surface-card)] p-4 shadow-md sm:p-5',
          styles.border,
          layout === 'split' ? 'lg:col-span-5' : '',
        )}
      >
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm',
              styles.iconBg,
            )}
          >
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight text-[var(--ink-primary)] sm:text-xl">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        {/* 1-Click Quick Join & Join by Code */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5">
          {onQuickJoin ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={onQuickJoin}
              className={cn(
                'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-black shadow-sm transition disabled:opacity-50',
                styles.primaryBtn,
              )}
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span>
                {isQuickJoining
                  ? 'Đang tìm phòng phù hợp...'
                  : `${LOBBY_LABELS.quickJoin} Phòng Công Khai`}
              </span>
            </button>
          ) : null}

          <form onSubmit={handleJoinCodeSubmit} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={ROOM_CODE_MAX_LENGTH}
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(sanitizeRoomCode(e.target.value));
                  if (joinValidationError) setJoinValidationError(null);
                }}
                placeholder={codePlaceholder}
                aria-label="Nhập mã phòng"
                className="font-mono min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm font-black uppercase tracking-wider text-[var(--ink-primary)] outline-none placeholder:font-sans placeholder:text-xs placeholder:font-semibold placeholder:normal-case placeholder:tracking-normal focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={busyAction !== null || !joinCode.trim()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-emerald-600 px-4 text-xs font-black text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {LOBBY_LABELS.join}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowJoinPassword((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                <span>
                  {showJoinPassword
                    ? 'Ẩn ô mật khẩu phòng'
                    : 'Phòng có mật khẩu?'}
                </span>
              </button>
              {joinValidationError ? (
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-300">
                  {joinValidationError}
                </span>
              ) : null}
            </div>

            {showJoinPassword ? (
              <input
                type="password"
                maxLength={16}
                value={joinPassword}
                onChange={(e) => setJoinPassword(e.target.value)}
                placeholder="Nhập mật khẩu phòng (nếu có)"
                aria-label="Mật khẩu phòng khi tham gia"
                className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] outline-none focus:border-emerald-500"
              />
            ) : null}
          </form>
        </div>

        {/* Self-Contained Create Room Form */}
        <form
          onSubmit={handleCreateSubmit}
          className="space-y-3 border-t border-[var(--border-subtle)] pt-3.5"
        >
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
            Tạo Phòng Mới
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              ref={createNameInputRef}
              type="text"
              maxLength={40}
              value={roomName}
              onChange={(e) => onRoomNameChange(e.target.value)}
              placeholder={roomNamePlaceholder}
              aria-label="Tên phòng"
              className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-semibold text-[var(--ink-primary)] outline-none focus:border-emerald-500"
            />

            <div className="relative flex items-center">
              <input
                type={showCreatePassword ? 'text' : 'password'}
                maxLength={16}
                value={password}
                onChange={(e) => onPasswordChange(e.target.value)}
                placeholder="Mật khẩu (tùy chọn)"
                aria-label="Mật khẩu phòng"
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-3 pr-9 text-xs font-semibold text-[var(--ink-primary)] outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => setShowCreatePassword((v) => !v)}
                aria-label={
                  showCreatePassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                }
                className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                {showCreatePassword ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              aria-pressed={!isPrivate}
              onClick={() => onPrivateChange(false)}
              className={cn(
                'inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 font-bold transition',
                !isPrivate
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
              )}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{LOBBY_LABELS.publicRoom}</span>
            </button>
            <button
              type="button"
              aria-pressed={isPrivate}
              onClick={() => onPrivateChange(true)}
              className={cn(
                'inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 font-bold transition',
                isPrivate
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]',
              )}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{LOBBY_LABELS.privateRoom}</span>
            </button>
          </div>

          {createOptionsSlot ? (
            <div className="space-y-2.5">{createOptionsSlot}</div>
          ) : null}

          <button
            type="submit"
            disabled={busyAction !== null}
            className={cn(
              'inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black shadow-md transition disabled:opacity-50',
              styles.primaryBtn,
            )}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isCreating ? createBusyLabel : createButtonLabel}</span>
          </button>
        </form>
      </div>

      {/* Right Column: Live Public Rooms Browser */}
      <div
        className={cn(
          'flex flex-col space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-md sm:p-5',
          layout === 'split' ? 'lg:col-span-7' : '',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-black text-[var(--ink-primary)] sm:text-base">
              {roomsTitle}
            </h3>
            <span
              className={cn(
                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold',
                styles.badge,
              )}
            >
              {openCount} phòng chờ
            </span>
          </div>
          <button
            type="button"
            disabled={loadingRooms}
            onClick={onRefreshRooms}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-emerald-500/45 disabled:opacity-50"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', loadingRooms ? 'animate-spin' : '')}
              aria-hidden="true"
            />
            <span>{LOBBY_LABELS.refresh}</span>
          </button>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setRoomFilter('all')}
              className={cn(
                'min-h-[34px] rounded-lg px-3 font-bold transition',
                roomFilter === 'all'
                  ? styles.activePill
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
              )}
            >
              Tất cả ({rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setRoomFilter('open')}
              className={cn(
                'min-h-[34px] rounded-lg px-3 font-bold transition',
                roomFilter === 'open'
                  ? styles.activePill
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
              )}
            >
              Còn chỗ ({openCount})
            </button>
          </div>

          <div className="relative min-w-[170px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã hoặc tên phòng..."
              aria-label="Tìm phòng công khai"
              className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-8 pr-3 text-xs font-semibold text-[var(--ink-primary)] outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {roomActionError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300"
          >
            {roomActionError}
          </div>
        ) : null}

        {filteredRooms.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-6 text-center">
            <p className="max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
              {roomsOffline
                ? offlineMessage
                : searchQuery.trim() || roomFilter === 'open'
                  ? 'Không tìm thấy phòng phù hợp với bộ lọc hiện tại.'
                  : emptyMessage}
            </p>
            {!roomsOffline ? (
              <button
                type="button"
                onClick={() => createNameInputRef.current?.focus()}
                className={cn(
                  'inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold transition',
                  styles.secondaryBtn,
                )}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tạo Phòng Ngay</span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
            {filteredRooms.map((rm) => {
              const statusBadge = formatSeatStatusBadge(
                rm.playerCount,
                rm.maxPlayers,
              );
              const isFull = statusBadge.tone === 'full';
              const isDeleting = deletingRoomId === rm.id;
              const isPromptOpen = passwordPromptRoomId === rm.id;
              const displayName = formatRoomDisplayName(rm.name, rm.roomCode);

              return (
                <div
                  key={rm.id}
                  className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 transition hover:border-emerald-500/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-black text-[var(--ink-primary)]">
                          {displayName}
                        </p>
                        <span className="font-mono rounded-md bg-[var(--surface-card)] px-1.5 py-0.5 text-[11px] font-black text-[var(--ink-primary)]">
                          #{rm.roomCode}
                        </span>
                        {rm.hasPassword ? (
                          <span
                            title={LOBBY_LABELS.passwordLocked}
                            className="inline-flex items-center gap-0.5 rounded-md border border-orange-500/40 bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-orange-800 dark:text-orange-200"
                          >
                            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>Khóa</span>
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                            statusBadge.tone === 'full'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : statusBadge.tone === 'almost'
                                ? 'bg-orange-500/15 text-orange-800 dark:text-orange-200'
                                : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
                          )}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-xs text-[var(--ink-secondary)]">
                        {rm.playerCount}/{rm.maxPlayers} người · {rm.metaText}
                      </p>

                      {rm.badges && rm.badges.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {rm.badges.map((b) => (
                            <span
                              key={b}
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyInviteLink(rm.roomCode)}
                        aria-label={`Sao chép link mời phòng ${rm.roomCode}`}
                        title={LOBBY_LABELS.copyLink}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
                      >
                        {copiedKey === `link:${rm.roomCode}` ? (
                          <Check
                            className="h-4 w-4 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Link2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void copyText(`code:${rm.roomCode}`, rm.roomCode)
                        }
                        aria-label={`Sao chép mã phòng ${rm.roomCode}`}
                        title={LOBBY_LABELS.copyCode}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
                      >
                        {copiedKey === `code:${rm.roomCode}` ? (
                          <Check
                            className="h-4 w-4 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      {rm.isHost ? (
                        <button
                          type="button"
                          disabled={busyAction !== null || isDeleting}
                          onClick={() => onDeleteRoom(rm.id)}
                          aria-label={`Xóa phòng ${rm.roomCode}`}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-500/45 bg-rose-500/10 px-2.5 text-xs font-extrabold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isDeleting ? 'Đang xóa...' : 'Xóa'}</span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        disabled={busyAction !== null || isDeleting || isFull}
                        onClick={() => {
                          if (rm.hasPassword) {
                            setPasswordPromptRoomId(
                              isPromptOpen ? null : rm.id,
                            );
                            setPromptPassword('');
                            setPromptError(null);
                            return;
                          }
                          onJoinRoom(rm.roomCode);
                        }}
                        className={cn(
                          'inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3.5 text-xs font-black transition disabled:opacity-45',
                          styles.primaryBtn,
                        )}
                      >
                        {rm.hasPassword ? (
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : null}
                        <span>{isFull ? 'Đã đầy' : LOBBY_LABELS.join}</span>
                      </button>
                    </div>
                  </div>

                  {isPromptOpen ? (
                    <form
                      onSubmit={(e) => handlePromptJoinSubmit(e, rm.roomCode)}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-orange-500/35 bg-[var(--surface-card)] p-2.5"
                    >
                      <input
                        type="password"
                        maxLength={16}
                        value={promptPassword}
                        onChange={(e) => {
                          setPromptPassword(e.target.value);
                          if (promptError) setPromptError(null);
                        }}
                        placeholder="Nhập mật khẩu phòng..."
                        aria-label={`Mật khẩu phòng ${rm.roomCode}`}
                        className="min-h-[38px] min-w-[160px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 text-xs font-semibold text-[var(--ink-primary)] outline-none focus:border-emerald-500"
                      />
                      <button
                        type="submit"
                        disabled={busyAction !== null}
                        className={cn(
                          'min-h-[38px] rounded-lg px-3 text-xs font-black disabled:opacity-50',
                          styles.primaryBtn,
                        )}
                      >
                        Vào Phòng
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordPromptRoomId(null);
                          setPromptPassword('');
                          setPromptError(null);
                        }}
                        className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-bold text-[var(--ink-secondary)]"
                      >
                        Hủy
                      </button>
                      {promptError ? (
                        <p className="w-full text-[11px] font-bold text-rose-600 dark:text-rose-300">
                          {promptError}
                        </p>
                      ) : null}
                    </form>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
