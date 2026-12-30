import type {
  ActionPayload,
  GuestProfile,
  RoomSnapshot,
} from '@/lib/minigame/monopoly/types';

type AnyRecord = Record<string, unknown>;

function asRec(val: unknown): AnyRecord | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as AnyRecord)
    : null;
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

const ROOM_STATUS_ORDER: Record<RoomSnapshot['status'], number> = {
  waiting: 0,
  playing: 1,
  finished: 2,
};

/**
 * Enforces strict monotonic progression across SSE, HTTP action, step-ai,
 * and REST resync snapshots so slow responses never rewind state and
 * duplicate equal-version frames avoid wasted React re-renders.
 */
export function mergeMonotonicRoomSnapshot(
  prev: RoomSnapshot | null,
  next: RoomSnapshot,
): RoomSnapshot {
  if (!prev || prev.id !== next.id) return next;
  const prevRank = ROOM_STATUS_ORDER[prev.status];
  const nextRank = ROOM_STATUS_ORDER[next.status];
  if (nextRank < prevRank) return prev;
  if (nextRank > prevRank) {
    return next.myActorId ? next : { ...next, myActorId: prev.myActorId };
  }
  const prevVer = prev.version;
  const nextVer = next.version;
  const prevGameVer = prev.gameState?.version ?? 0;
  const nextGameVer = next.gameState?.version ?? 0;
  if (nextVer < prevVer || nextGameVer < prevGameVer) return prev;
  if (nextVer === prevVer && nextGameVer === prevGameVer) {
    const gainedVerified = !prev.verifiedResult && Boolean(next.verifiedResult);
    const gainedActor = !prev.myActorId && Boolean(next.myActorId);
    if (!gainedVerified && !gainedActor) return prev;
  }
  return next.myActorId ? next : { ...next, myActorId: prev.myActorId };
}

/**
 * Serializes a frontend ActionPayload into the exact JSON format accepted by the Go backend.
 */
export function serializeActionForBackend(
  action: ActionPayload,
): Record<string, unknown> {
  switch (action.type) {
    case 'pay_jail_bail':
      return { type: 'pay_bail' };
    case 'use_jail_card':
      return { type: 'use_goojf' };
    case 'roll_jail_doubles':
      return { type: 'roll_dice' };
    case 'build_house':
      return { type: 'build_house', tileId: action.tileIndex };
    case 'upgrade_property':
      return {
        type: 'upgrade_property',
        ...(action.tileIndex !== undefined
          ? { tileId: action.tileIndex }
          : {}),
      };
    case 'skip_upgrade':
      return { type: 'skip_upgrade' };
    case 'sell_house':
      return {
        type: 'sell_house',
        tileId: action.tileIndex,
        ...(action.targetLevel !== undefined
          ? { targetLevel: action.targetLevel }
          : {}),
      };
    case 'mortgage_property':
      return { type: 'mortgage', tileId: action.tileIndex };
    case 'unmortgage_property':
      return { type: 'unmortgage', tileId: action.tileIndex };
    case 'resolve_mortgage_transfer':
      return {
        type: 'resolve_mortgage_transfer',
        transferId: action.transferId,
        choice: action.choice,
      };
    case 'propose_trade':
      return {
        type: 'propose_trade',
        toPlayerId: action.toPlayerId,
        offerCash: action.offerCash,
        requestCash: action.requestCash,
        offerTileIds: action.offerTiles,
        requestTileIds: action.requestTiles,
        offerGoojf: action.offerGoojf,
        requestGoojf: action.requestGoojf,
      };
    case 'confirm_jail_use_goojf':
      return { type: 'confirm_jail_use_goojf' };
    case 'confirm_jail_enter':
      return { type: 'confirm_jail_enter' };
    case 'choose_income_tax':
      return {
        type: 'choose_income_tax',
        taxChoice: action.taxChoice === 'percent' ? 'percent' : 'fixed',
      };
    case 'roll_utility_dice':
      return { type: 'roll_utility_dice' };
    case 'acknowledge_card':
      return { type: 'acknowledge_card' };
    default:
      return { ...action };
  }
}

export function normalizeGuestProfilePayload(
  raw: unknown,
): { profile: GuestProfile; guestToken: string } | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const body = asRec(outer.data) ?? outer;
  const p = asRec(body.profile) ?? asRec(body.guest) ?? body;
  const id = asStr(p.id);
  if (!id) return null;

  const guestToken = asStr(body.guestToken ?? p.guestToken, '');
  const statsRec = asRec(p.stats ?? body.stats);
  const profile: GuestProfile = {
    id,
    displayName: asStr(p.displayName, 'Khách Tỷ Phú'),
    avatarSeed: asStr(p.avatarSeed, id.slice(0, 8)),
    guestToken: guestToken || undefined,
    claimedByUserId:
      typeof p.claimedByUserId === 'string' ? p.claimedByUserId : null,
    stats: statsRec
      ? {
          elo: asNum(statsRec.elo, 1200),
          bestScore: asNum(statsRec.bestScore, 0),
          gamesPlayed: asNum(statsRec.gamesPlayed, 0),
          wins: asNum(statsRec.wins, 0),
          rank: typeof statsRec.rank === 'number' ? statsRec.rank : null,
        }
      : undefined,
    createdAt: asStr(p.createdAt, new Date().toISOString()),
    updatedAt: asStr(p.updatedAt, new Date().toISOString()),
  };
  return { profile, guestToken };
}
