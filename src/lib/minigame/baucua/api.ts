import {
  normalizeBauCuaHistory,
  normalizeBauCuaLeaderboard,
  normalizeBauCuaRoomSnapshot,
} from '@/lib/minigame/baucua/backendAdapter';
import type {
  BauCuaActionPayload,
  BauCuaLeaderboardEntry,
  BauCuaMatchHistoryItem,
  BauCuaMode,
  BauCuaRoomSnapshot,
  BauCuaSoloRecordPayload,
  BauCuaSoloRecordResponse,
  CreateBauCuaRoomRequest,
  UpdateBauCuaRoomConfigRequest,
} from '@/lib/minigame/baucua/types';
import {
  type ArcadeApiCallOptions,
  type ArcadeRoomStreamHandlers,
  type DeleteArcadeRoomResult,
  type RematchApiResult,
  arcadeFetch,
  deleteArcadeRoom,
  extractRematchResponse,
  subscribeArcadeSse,
} from '@/lib/minigame/shared/transport';
import { normalizeVerifiedResult } from '@/lib/minigame/verifier/types';

const BAUCUA_API_PREFIX = '/api/minigames/baucua';

export function getBauCuaRoomLeavePath(roomId: string): string {
  return `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function listBauCuaRooms(
  options?: ArcadeApiCallOptions,
): Promise<{ rooms: BauCuaRoomSnapshot[]; offline: boolean }> {
  const res = await arcadeFetch(`${BAUCUA_API_PREFIX}/rooms`, { options });
  if (!res.ok) {
    return { rooms: [], offline: res.offline };
  }
  const rec =
    res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  const rawList = Array.isArray(res.data)
    ? res.data
    : Array.isArray(rec?.rooms)
      ? rec.rooms
      : [];
  const rooms = rawList
    .map((item) => normalizeBauCuaRoomSnapshot(item))
    .filter((r): r is BauCuaRoomSnapshot => r !== null);
  return { rooms, offline: false };
}

export async function createBauCuaRoom(
  req: CreateBauCuaRoomRequest,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BauCuaRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(`${BAUCUA_API_PREFIX}/rooms`, {
    method: 'POST',
    body: {
      ...req,
      botFill: req.botFill ?? true,
    },
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeBauCuaRoomSnapshot(res.data), offline: false };
}

export async function getBauCuaRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BauCuaRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
    { options },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      status: res.status,
      error: res.error,
    };
  }
  return {
    room: normalizeBauCuaRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinBauCuaRoom(
  codeOrId: string,
  options?: ArcadeApiCallOptions & { password?: string },
): Promise<{
  room: BauCuaRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const body = options?.password ? { password: options.password } : {};
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(codeOrId)}/join`,
    { method: 'POST', body, options },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      status: res.status,
      error: res.error,
    };
  }
  return {
    room: normalizeBauCuaRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateBauCuaRoomConfig(
  roomId: string,
  patch: UpdateBauCuaRoomConfigRequest,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BauCuaRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: patch, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeBauCuaRoomSnapshot(res.data), offline: false };
}

export async function startBauCuaRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
  botFill = true,
): Promise<{
  room: BauCuaRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: { botFill, fillWithBots: botFill }, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeBauCuaRoomSnapshot(res.data), offline: false };
}

export async function submitBauCuaAction(
  roomId: string,
  action: BauCuaActionPayload,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BauCuaRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: action, options, timeoutMs: 5000 },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      status: res.status,
      error: res.error,
    };
  }
  return {
    room: normalizeBauCuaRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function leaveBauCuaRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ ok: boolean; offline: boolean }> {
  const res = await arcadeFetch(getBauCuaRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return { ok: res.ok, offline: res.offline };
}

export async function deleteBauCuaRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function rematchBauCuaRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<RematchApiResult<BauCuaRoomSnapshot>> {
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/rematch`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return {
      rematchRoomId: null,
      room: null,
      offline: res.offline,
      error: res.error,
    };
  }
  const extracted = extractRematchResponse(
    res.data,
    normalizeBauCuaRoomSnapshot,
  );
  return { ...extracted, offline: false };
}

export function subscribeBauCuaRoomStream(
  roomId: string,
  handlers: ArcadeRoomStreamHandlers<BauCuaRoomSnapshot>,
): () => void {
  return subscribeArcadeSse<BauCuaRoomSnapshot>({
    streamPath: `${BAUCUA_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeBauCuaRoomSnapshot,
    refetchRoom: () =>
      getBauCuaRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'BauCua SSE',
  });
}

export async function recordBauCuaSoloMatch(
  payload: BauCuaSoloRecordPayload,
  options?: ArcadeApiCallOptions,
): Promise<{ result: BauCuaSoloRecordResponse | null; offline: boolean }> {
  const res = await arcadeFetch(`${BAUCUA_API_PREFIX}/solo/record`, {
    method: 'POST',
    body: payload,
    options,
    timeoutMs: 7000,
  });
  if (!res.ok || !res.data || typeof res.data !== 'object') {
    return { result: null, offline: res.offline };
  }
  const rec = res.data as Record<string, unknown>;
  return {
    result: {
      matchId: typeof rec.matchId === 'string' ? rec.matchId : payload.matchId,
      eloDelta: typeof rec.eloDelta === 'number' ? rec.eloDelta : 0,
      verifiedResult: normalizeVerifiedResult(rec.verifiedResult),
    },
    offline: false,
  };
}

export type BauCuaLeaderboardSort =
  | 'elo'
  | 'wins'
  | 'best_coins'
  | 'total_profit'
  | 'triple_hits'
  | 'jackpots_won'
  | 'best_streak';

export async function fetchBauCuaLeaderboard(
  params?: {
    filter?: 'all' | 'registered' | 'member' | 'guest';
    mode?: 'all' | BauCuaMode;
    sort?: BauCuaLeaderboardSort;
    search?: string;
    limit?: number;
    offset?: number;
  },
  options?: ArcadeApiCallOptions,
): Promise<{
  entries: BauCuaLeaderboardEntry[];
  total: number;
  myEntry: BauCuaLeaderboardEntry | null;
  offline: boolean;
}> {
  const qs = new URLSearchParams();
  if (params?.filter && params.filter !== 'all') qs.set('filter', params.filter);
  if (params?.mode && params.mode !== 'all') qs.set('mode', params.mode);
  if (params?.sort) qs.set('sort', params.sort);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.offset) qs.set('offset', String(params.offset));
  const query = qs.toString();
  const res = await arcadeFetch(
    `${BAUCUA_API_PREFIX}/leaderboard${query ? `?${query}` : ''}`,
    { options },
  );
  if (!res.ok) {
    return { entries: [], total: 0, myEntry: null, offline: res.offline };
  }
  return { ...normalizeBauCuaLeaderboard(res.data), offline: false };
}

export async function fetchBauCuaHistory(
  options?: ArcadeApiCallOptions,
): Promise<{ items: BauCuaMatchHistoryItem[]; offline: boolean }> {
  const res = await arcadeFetch(`${BAUCUA_API_PREFIX}/history`, { options });
  if (!res.ok) {
    return { items: [], offline: res.offline };
  }
  return { items: normalizeBauCuaHistory(res.data), offline: false };
}
