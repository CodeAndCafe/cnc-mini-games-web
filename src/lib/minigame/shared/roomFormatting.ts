export const LOBBY_LABELS = {
  copyCode: 'Chép Mã',
  copiedCode: 'Đã chép mã',
  copyLink: 'Link Mời',
  copiedLink: 'Đã chép link',
  join: 'Tham Gia',
  quickJoin: 'Vào Nhanh',
  host: 'Chủ phòng',
  member: 'Thành viên',
  guest: 'Khách',
  bot: 'Bot AI',
  ready: 'Sẵn sàng',
  notReady: 'Chưa sẵn sàng',
  kick: 'Mời ra',
  publicRoom: 'Công khai',
  privateRoom: 'Riêng tư',
  passwordLocked: 'Có mật khẩu',
  leaveRoom: 'Rời Phòng',
  deleteRoom: 'Xóa Phòng',
  refresh: 'Làm mới',
} as const;

export const ROOM_CODE_MIN_LENGTH = 4;
export const ROOM_CODE_MAX_LENGTH = 8;

/**
 * Strips whitespace/non-alphanumeric characters, uppercases, and clamps room
 * codes to 8 characters so every lobby join input behaves identically.
 */
export function sanitizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_MAX_LENGTH);
}

export function isRoomCodeValid(code: string): boolean {
  const clean = sanitizeRoomCode(code);
  return (
    clean.length >= ROOM_CODE_MIN_LENGTH && clean.length <= ROOM_CODE_MAX_LENGTH
  );
}

export interface RoomSeatStatusBadge {
  label: string;
  tone: 'open' | 'almost' | 'full';
}

export function formatSeatStatusBadge(
  playerCount: number,
  maxPlayers: number,
): RoomSeatStatusBadge {
  const safeMax = Math.max(1, maxPlayers);
  const safeCount = Math.max(0, playerCount);
  if (safeCount >= safeMax) {
    return { label: 'Đã đầy', tone: 'full' };
  }
  if (safeMax - safeCount === 1) {
    return { label: 'Gần đầy', tone: 'almost' };
  }
  return { label: 'Đang chờ', tone: 'open' };
}

export function formatPlayerRoleLabel(player: {
  isHost?: boolean;
  isBot?: boolean;
  isAi?: boolean;
  playerType?: string;
}): string {
  if (player.isBot || player.isAi || player.playerType === 'bot') {
    return LOBBY_LABELS.bot;
  }
  if (player.isHost) {
    return LOBBY_LABELS.host;
  }
  if (player.playerType === 'user') {
    return LOBBY_LABELS.member;
  }
  return LOBBY_LABELS.guest;
}

export function formatRoomDisplayName(
  name: string | undefined | null,
  roomCode: string,
): string {
  const clean = typeof name === 'string' ? name.trim() : '';
  return clean || `Phòng #${roomCode}`;
}

export function formatKickedNotice(reason?: string): string {
  const trimmed = typeof reason === 'string' ? reason.trim() : '';
  if (!trimmed || trimmed === 'kicked_by_host' || trimmed === 'kicked') {
    return 'Chủ phòng đã mời bạn rời phòng.';
  }
  return trimmed;
}

/**
 * Checks whether a `room_kicked` SSE payload targets the current viewer.
 * When `kickedActorId` is present, requires an explicit match against one of
 * the viewer's known IDs (`myActorId`, `viewerIdentityId`, `guestProfile.id`)
 * so the host or another bystander is never falsely ejected if a local ID is
 * temporarily null.
 */
export function isSelfRoomKicked(
  payload: { kickedActorId?: string | null },
  selfCandidateIds: ReadonlyArray<string | null | undefined>,
): boolean {
  const kicked =
    typeof payload.kickedActorId === 'string'
      ? payload.kickedActorId.trim()
      : '';
  if (!kicked) return true;
  for (const raw of selfCandidateIds) {
    if (typeof raw === 'string' && raw.trim() === kicked) {
      return true;
    }
  }
  return false;
}

export function isPasswordRequiredError(
  error?: string,
  status?: number,
): boolean {
  if (status === 403) return true;
  if (!error) return false;
  const lower = error.toLowerCase();
  return (
    lower.includes('mật khẩu') ||
    lower.includes('password') ||
    lower.includes('passcode')
  );
}

export function formatLobbyLiveSummary(
  counts?: { openRooms: number; playersOnline: number } | null,
): string | null {
  if (!counts) return null;
  const openRooms = Math.max(0, Math.floor(counts.openRooms || 0));
  const playersOnline = Math.max(0, Math.floor(counts.playersOnline || 0));
  if (openRooms > 0 && playersOnline > 0) {
    return `${openRooms} phòng chờ · ${playersOnline} online`;
  }
  if (openRooms > 0) {
    return `${openRooms} phòng chờ`;
  }
  if (playersOnline > 0) {
    return `${playersOnline} online`;
  }
  return null;
}

export function formatBotDifficultyVi(difficulty?: string): string {
  switch (difficulty) {
    case 'easy':
      return 'Bot Dễ';
    case 'hard':
      return 'Bot Khó';
    default:
      return 'Bot Vừa';
  }
}

/**
 * Determines whether a route-sync transition should close active game/waiting
 * sessions. Never closes a session when transitioning from Catalog Home
 * (`prevSelectedGame === null`) into a game so Quick-Rejoin cannot race with
 * TanStack Router committing `?game=<slug>&room=<CODE>` and immediately leave
 * the room it just joined.
 */
export function shouldCloseSessionsOnGameSync(
  prevSelectedGame: string | null,
  nextSelectedGame: string | null,
): boolean {
  return prevSelectedGame !== null && prevSelectedGame !== nextSelectedGame;
}
