'use client';

import { Link } from '@tanstack/react-router';
import {
  Award,
  Box,
  Check,
  Edit3,
  ExternalLink,
  Gamepad2,
  Layers,
  LayoutGrid,
  LogIn,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import React, { useState } from 'react';

import type {
  AvatarId,
  BossId,
  GunnyBotDifficulty,
  GunnyMode,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyRoomSnapshot,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { TOKEN_SPECS } from '@/lib/minigame/monopoly/boardData';
import type { GuestProfile, TokenId } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameHubTab,
  type MiniGameSlug,
  getVisibleMiniGameCatalog,
  MINIGAME_CATALOG,
} from '@/lib/minigame/registry';
import { getRuntimeSsoAccountUrl } from '@/lib/runtime-config';
import { cn } from '@/lib/utils';

import { TokenAvatar } from '@/components/minigame/monopoly/board/TokenAvatar';
import type { MonopolyCameraMode } from '@/components/minigame/monopoly/MonopolyGameShell';

export const CAMERA_MODE_STORAGE_KEY = 'cnc_monopoly_camera_mode';

export const MONOPOLY_BOT_NAMES = [
  'Tỷ Phú Bến Thành',
  'Đại Gia Hoàn Kiếm',
  'Chủ Tịch Đà Nẵng',
] as const;

export interface GunnyLocalLaunchState {
  mode: Extract<GunnyMode, 'solo_pvp' | 'boss_raid'>;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  mapId: MapId;
  bossId?: BossId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize: 1 | 2 | 3 | 4;
  maxPlayers?: 1 | 2 | 3 | 4;
  allyBotCount?: 0 | 1 | 2 | 3;
  botDifficulty: GunnyBotDifficulty;
}

export function isValidCameraMode(
  value: string | null,
): value is MonopolyCameraMode {
  return value === '3d' || value === '2.5d' || value === '2d';
}

export function syncMiniGameUrlSearch(
  game: MiniGameSlug | null,
  tab: MiniGameHubTab = 'lobby',
  mode: 'push' | 'replace' = 'replace',
) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (game === null) {
      url.searchParams.delete('game');
      url.searchParams.delete('tab');
      url.searchParams.delete('room');
    } else {
      url.searchParams.set('game', game);
      if (tab === 'lobby') url.searchParams.delete('tab');
      else url.searchParams.set('tab', tab);
      url.searchParams.delete('room');
    }
    const target = `${url.pathname}${url.search}`;
    if (mode === 'push') {
      window.history.pushState({}, '', target);
    } else {
      window.history.replaceState({}, '', target);
    }
  } catch {
    // Ignore history API errors in restricted environments
  }
}

export function buildOfflineMonopolyPlayers(params: {
  isAuthenticated: boolean;
  username?: string;
  userId?: string | null;
  guestProfile: GuestProfile | null;
  tokenId: TokenId;
  botCount: number;
  botDifficulty: 'easy' | 'medium' | 'hard';
}) {
  const displayName = params.isAuthenticated
    ? params.username || 'Thành viên'
    : params.guestProfile?.displayName || 'Khách Tỷ Phú';
  const remaining = TOKEN_SPECS.map((t) => t.id).filter(
    (id) => id !== params.tokenId,
  );
  return [
    {
      id: 'local-human',
      playerType: params.isAuthenticated
        ? ('user' as const)
        : ('guest' as const),
      playerId: params.isAuthenticated
        ? params.userId
        : (params.guestProfile?.id ?? null),
      displayName,
      username: params.isAuthenticated ? params.username : null,
      tokenId: params.tokenId,
    },
    ...Array.from({ length: params.botCount }).map((_, idx) => ({
      id: `bot-${idx + 1}`,
      playerType: 'bot' as const,
      displayName: MONOPOLY_BOT_NAMES[idx % MONOPOLY_BOT_NAMES.length],
      tokenId: remaining[idx % remaining.length],
      botDifficulty: params.botDifficulty,
    })),
  ];
}

export function resolveGunnyMyActor(
  room: GunnyRoomSnapshot | null,
  viewerIdentityId: string | null,
) {
  if (!room) return { actorId: null, player: null };
  const actorId =
    room.myActorId ??
    room.players.find((p) => p.playerId && p.playerId === viewerIdentityId)
      ?.id ??
    room.hostActorId;
  const player = room.players.find((p) => p.id === actorId) ?? null;
  return { actorId, player };
}

export function ArcadeMemberGateCard({
  activeGame,
  roomCode,
  onBackToCatalog,
}: {
  activeGame: MiniGameSlug;
  roomCode?: string | null;
  onBackToCatalog: () => void;
}) {
  const loginHref = `/login?redirect=${encodeURIComponent(
    buildLoginReturnPath(activeGame, roomCode),
  )}`;
  return (
    <section
      aria-label="Yêu cầu đăng nhập thành viên"
      className="mx-auto max-w-xl rounded-3xl border border-amber-500/35 bg-[var(--surface-card)] p-6 text-center shadow-sm sm:p-8"
    >
      <p className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
        Khu vực dành riêng cho thành viên
      </p>
      <h1 className="mt-2 text-2xl font-black text-[var(--ink-primary)]">
        Vui lòng đăng nhập để truy cập trò chơi này
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
        Trò chơi bạn chọn nằm trong danh mục mở rộng dành riêng cho thành viên
        Code &amp; Cafe. Đăng nhập để tiếp tục vào phòng chơi và đồng bộ thành
        tích.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <a
          href={loginHref}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-amber-500 px-5 text-sm font-black text-slate-950 shadow-sm transition hover:bg-amber-400"
        >
          Đăng nhập ngay
        </a>
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-sm font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50"
        >
          Quay lại danh sách game
        </button>
      </div>
    </section>
  );
}

export function ArcadeNoticeBanners({
  claimNotice,
  errorMessage,
  onClearError,
}: {
  claimNotice: string | null;
  errorMessage: string | null;
  onClearError: () => void;
}) {
  return (
    <>
      {claimNotice ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/45 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{claimNotice}</span>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-800 dark:text-rose-200"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            aria-label="Đóng thông báo lỗi"
            onClick={onClearError}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-rose-500/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}

export function resolveGunnyTeamSize(
  room: GunnyRoomSnapshot | null,
  local: GunnyLocalLaunchState | null,
): 1 | 2 | 3 | 4 {
  if (!room) return local?.teamSize ?? 1;
  if (room.mode === 'boss_raid') {
    return Math.max(1, Math.min(4, room.maxPlayers)) as 1 | 2 | 3 | 4;
  }
  return room.maxPlayers >= 4 ? 2 : 1;
}

const CAMERA_LAUNCH_OPTIONS: ReadonlyArray<{
  mode: MonopolyCameraMode;
  label: string;
  badge?: string;
  icon: '3d' | '2.5d' | '2d';
}> = [
  { mode: '3d', label: '3D Thực Tế', badge: 'MỚI', icon: '3d' },
  { mode: '2.5d', label: '2.5D Nghiêng', icon: '2.5d' },
  { mode: '2d', label: '2D Vuông Góc', icon: '2d' },
];

export {
  BauCuaArenaSkeleton,
  BomberArenaSkeleton,
  GunnyArenaSkeleton,
  KittensArenaSkeleton,
  LudoArenaSkeleton,
  MonopolyArenaSkeleton,
  UnoArenaSkeleton,
} from '@/components/minigame/ArcadeArenaSkeletons';

export interface SharedIdentityBarProps {
  activeGame: MiniGameSlug | null;
  roomCode?: string | null;
  isAuthenticated: boolean;
  username?: string;
  guestProfile: GuestProfile | null;
  hasClaimableGuest: boolean;
  claimingGuest: boolean;
  onClaimGuest: () => void;
  onRenameGuest: (name: string) => Promise<void>;
}

export function buildLoginReturnPath(
  activeGame: MiniGameSlug | null,
  roomCode?: string | null,
): string {
  const params = new URLSearchParams();
  if (activeGame) params.set('game', activeGame);
  const cleanRoom = roomCode?.trim().toUpperCase();
  if (cleanRoom) params.set('room', cleanRoom);
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

export function SharedIdentityBar({
  activeGame,
  roomCode,
  isAuthenticated,
  username,
  guestProfile,
  hasClaimableGuest,
  claimingGuest,
  onClaimGuest,
  onRenameGuest,
}: SharedIdentityBarProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const ssoAccountUrl = getRuntimeSsoAccountUrl();
  const loginReturnPath = buildLoginReturnPath(activeGame, roomCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSaving(true);
    await onRenameGuest(trimmed);
    setSaving(false);
    setEditing(false);
  };

  return (
    <section
      aria-label="Hồ sơ người chơi Mini Game"
      className="flex min-h-[70px] flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      {isAuthenticated ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Thành viên
          </span>
          <span className="text-sm font-black text-[var(--ink-primary)]">
            {username || 'Thành viên Code & Cafe'}
          </span>
          <span className="text-xs text-[var(--ink-secondary)]">
            · Lưu ELO & Bảng Vàng vĩnh viễn trên cả {MINIGAME_CATALOG.length}{' '}
            mini-game (Tỷ Phú, Gunny II, UNO HD, Mèo Nổ HD, Đặt Boom HD, Cờ Cá
            Ngựa HD, Bầu Cua 3D, Vườn Mây, Cờ Vua, Cờ Tướng, Cờ Domino & Cờ Vây)
          </span>
          {ssoAccountUrl ? (
            <a
              href={ssoAccountUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 underline-offset-4 hover:underline dark:text-amber-300"
            >
              <span>Tài khoản SSO</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-3 py-1 text-xs font-extrabold text-amber-800 dark:text-amber-200">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Khách chơi ngay
            </span>
            {editing ? (
              <form
                onSubmit={(e) => void handleSubmit(e)}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  maxLength={32}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Nhập tên hiển thị..."
                  aria-label="Tên hiển thị Khách"
                  className="min-h-[44px] w-44 rounded-xl border border-amber-500/50 bg-[var(--surface-elevated)] px-3 text-sm font-semibold text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-amber-400 sm:w-56"
                />
                <button
                  type="submit"
                  disabled={saving}
                  aria-label="Lưu tên Khách"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white transition hover:bg-emerald-500"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  aria-label="Hủy đổi tên"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <>
                <span className="max-w-[200px] truncate text-sm font-black leading-5 text-[var(--ink-primary)] sm:max-w-[240px]">
                  {guestProfile?.displayName ?? 'Kỳ Thủ Khách'}
                </span>
                <span className="hidden text-xs leading-5 text-[var(--ink-secondary)] md:inline">
                  · Dùng chung mã Khách cho 5 trò chơi cờ truyền thống (Cờ Vua,
                  Cờ Tướng, Cờ Domino, Cờ Vây &amp; Cờ Cá Ngựa). Đăng nhập để mở
                  khóa thêm kho trò chơi thành viên
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!editing ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(guestProfile?.displayName ?? '');
                  setEditing(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-xs font-bold text-[var(--ink-primary)] transition hover:border-amber-500/50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Đổi tên
              </button>
            ) : null}
            <Link
              to="/login"
              search={{ redirect: loginReturnPath }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Đăng nhập lưu hạng
            </Link>
          </div>
        </div>
      )}

      {isAuthenticated && hasClaimableGuest ? (
        <button
          type="button"
          disabled={claimingGuest}
          onClick={onClaimGuest}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-50"
        >
          <Award className="h-4 w-4" aria-hidden="true" />
          {claimingGuest
            ? 'Đang gộp thành tích Khách...'
            : 'Gộp thành tích Khách (12 Mini-Games: Tỷ Phú, Gunny, UNO, Mèo Nổ, Đặt Boom, Cờ Cá Ngựa, Bầu Cua, Vườn Mây, Cờ Vua, Cờ Tướng, Cờ Domino & Cờ Vây)'}
        </button>
      ) : null}
    </section>
  );
}

export function ArcadeGameSwitcher({
  activeGame,
  isAuthenticated = true,
  onSwitchGame,
}: {
  activeGame: MiniGameSlug;
  isAuthenticated?: boolean;
  onSwitchGame: (slug: MiniGameSlug) => void;
}) {
  const visibleCatalog = getVisibleMiniGameCatalog(isAuthenticated);
  return (
    <section
      aria-label="Chọn trò chơi Mini Game"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {visibleCatalog.map((entry) => {
        const active = activeGame === entry.slug;
        const accentActiveCls =
          entry.accentTone === 'sky'
            ? 'border-sky-500 shadow-lg shadow-sky-500/15 ring-2 ring-sky-500/30'
            : entry.accentTone === 'rose'
              ? 'border-rose-500 shadow-lg shadow-rose-500/15 ring-2 ring-rose-500/30'
              : entry.accentTone === 'orange'
                ? 'border-orange-500 shadow-lg shadow-orange-500/15 ring-2 ring-orange-500/30'
                : entry.accentTone === 'amber'
                  ? 'border-amber-500 shadow-lg shadow-amber-500/15 ring-2 ring-amber-500/30'
                  : entry.accentTone === 'violet'
                    ? 'border-violet-500 shadow-lg shadow-violet-500/15 ring-2 ring-violet-500/30'
                    : 'border-emerald-500 shadow-lg shadow-emerald-500/15 ring-2 ring-emerald-500/30';
        const badgeCls =
          entry.accentTone === 'sky'
            ? 'bg-sky-600/90 text-white'
            : entry.accentTone === 'rose'
              ? 'bg-rose-600/90 text-white'
              : entry.accentTone === 'orange'
                ? 'bg-orange-600/90 text-white'
                : entry.accentTone === 'amber'
                  ? 'bg-amber-500/95 text-slate-950'
                  : entry.accentTone === 'violet'
                    ? 'bg-violet-600/95 text-white'
                    : 'bg-emerald-600/90 text-white';
        const pillCls =
          entry.accentTone === 'sky'
            ? 'bg-sky-600 text-white'
            : entry.accentTone === 'rose'
              ? 'bg-rose-600 text-white'
              : entry.accentTone === 'orange'
                ? 'bg-orange-600 text-white'
                : entry.accentTone === 'amber'
                  ? 'bg-amber-500 text-slate-950'
                  : entry.accentTone === 'violet'
                    ? 'bg-violet-600 text-white'
                    : 'bg-emerald-600 text-white';

        return (
          <button
            key={entry.slug}
            type="button"
            aria-pressed={active}
            onClick={() => onSwitchGame(entry.slug)}
            className={cn(
              'group relative flex min-h-[152px] overflow-hidden rounded-3xl border-2 bg-[var(--surface-card)] text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
              active
                ? accentActiveCls
                : 'border-[var(--border-subtle)] hover:border-amber-500/55',
            )}
          >
            <div className="relative w-[36%] shrink-0 self-stretch overflow-hidden bg-slate-900 sm:w-[38%]">
              <img
                src={entry.heroBanner}
                alt={entry.titleVi}
                width={480}
                height={260}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <span
                className={cn(
                  'absolute left-2 top-2 inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black shadow-sm',
                  badgeCls,
                )}
              >
                {entry.liveBadgeVi}
              </span>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    <Gamepad2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{entry.playerRangeVi}</span>
                  </span>
                  {active ? (
                    <span
                      className={cn(
                        'shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-black',
                        pillCls,
                      )}
                    >
                      Đang chọn
                    </span>
                  ) : null}
                </div>
                <h2 className="truncate text-base font-black text-[var(--ink-primary)]">
                  {entry.titleVi}
                </h2>
                <p className="line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {entry.taglineVi}
                </p>
              </div>

              <div className="flex flex-wrap gap-1">
                {entry.featureChipsVi.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </button>
        );
      })}
    </section>
  );
}

export function MonopolyCameraRibbon({
  preferredCameraMode,
  onSelectCameraMode,
}: {
  preferredCameraMode: MonopolyCameraMode;
  onSelectCameraMode: (mode: MonopolyCameraMode) => void;
}) {
  return (
    <div className="flex min-h-[56px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-[var(--surface-card)] px-3.5 py-2 shadow-sm sm:px-4">
      <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
        <Sparkles
          className="h-4 w-4 shrink-0 text-amber-500"
          aria-hidden="true"
        />
        <span>Góc nhìn bàn cờ khi vào trận:</span>
      </div>
      <div
        role="group"
        aria-label="Chọn góc nhìn bàn cờ mặc định"
        className="flex flex-wrap items-center gap-1.5"
      >
        {CAMERA_LAUNCH_OPTIONS.map((opt) => {
          const active = preferredCameraMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCameraMode(opt.mode)}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400',
                active
                  ? opt.mode === '3d'
                    ? 'border-amber-400 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-amber-500/50',
              )}
            >
              {opt.icon === '3d' ? (
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
              ) : opt.icon === '2.5d' ? (
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{opt.label}</span>
              {opt.badge ? (
                <span
                  className={cn(
                    'rounded px-1 py-px text-[9px] font-black tracking-wide',
                    active
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
                  )}
                >
                  {opt.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MonopolyTokenSelector({
  selectedToken,
  onSelectToken,
}: {
  selectedToken: TokenId;
  onSelectToken: (tokenId: TokenId) => void;
}) {
  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Chọn Linh Vật Sưu Tầm Của Bạn
          </h2>
          <p className="text-xs text-[var(--ink-secondary)]">
            Áp dụng ngay cho cả chế độ Bot AI và Phòng Online
          </p>
        </div>
        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          Đang chọn: {TOKEN_SPECS.find((t) => t.id === selectedToken)?.nameVi}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {TOKEN_SPECS.map((token) => {
          const active = selectedToken === token.id;
          return (
            <button
              key={token.id}
              type="button"
              onClick={() => onSelectToken(token.id)}
              className={cn(
                'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 text-center transition',
                active
                  ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/35'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-emerald-500/45',
              )}
            >
              <TokenAvatar
                tokenId={token.id}
                playerColor={token.accentColor}
                size={40}
                label={token.nameVi}
              />
              <span className="text-xs font-extrabold text-[var(--ink-primary)]">
                {token.nameVi}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
