import {
  normalizeKittensHistoryPayload,
  normalizeKittensLeaderboardPayload,
  normalizeKittensMatchState,
  normalizeKittensRoomSnapshot,
  normalizeKittensRoomSummary,
} from '@/lib/minigame/kittens/backendAdapter';
import type {
  CreateKittensRoomRequest,
  KittensActionPayload,
  KittensAvatarId,
  KittensHistoryItem,
  KittensLeaderboardFilter,
  KittensLeaderboardModeFilter,
  KittensLeaderboardResponse,
  KittensRoomSnapshot,
  KittensRoomSummary,
  UpdateKittensRoomConfigRequest,
} from '@/lib/minigame/kittens/types';
import {
  type ArcadeApiCallOptions,
  arcadeFetch,
  type ArcadeRoomStreamHandlers,
  deleteArcadeRoom,
  type DeleteArcadeRoomResult,
  extractRematchResponse,
  type RematchApiResult,
  subscribeArcadeSse,
} from '@/lib/minigame/shared/transport';

export {
  normalizeKittensHistoryPayload,
  normalizeKittensLeaderboardPayload,
  normalizeKittensMatchState,
  normalizeKittensRoomSnapshot,
  normalizeKittensRoomSummary,
};

const KITTENS_API_BASE = '/api/minigames/kittens';

export type KittensApiCallOptions = ArcadeApiCallOptions;

export async function listKittensRooms(
  options?: KittensApiCallOptions,
): Promise<{ rooms: KittensRoomSummary[]; offline: boolean }> {
  const res = await arcadeFetch(`${KITTENS_API_BASE}/rooms`, {
    method: 'GET',
    options,
  });
  if (!res.ok) return { rooms: [], offline: res.offline };
  const payload = res.data;
  const list = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === 'object' &&
        'rooms' in payload &&
        Array.isArray((payload as { rooms?: unknown }).rooms)
      ? (payload as { rooms: unknown[] }).rooms
      : [];
  const rooms = list
    .map((item) => normalizeKittensRoomSummary(item))
    .filter((r): r is KittensRoomSummary => Boolean(r));
  return { rooms, offline: false };
}

export async function createKittensRoom(
  req: CreateKittensRoomRequest,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(`${KITTENS_API_BASE}/rooms`, {
    method: 'POST',
    body: req,
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function getKittensRoom(
  roomIdOrCode: string,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}`,
    { method: 'GET', options },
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
    room: normalizeKittensRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinKittensRoom(
  roomIdOrCode: string,
  payload?: { avatarId?: KittensAvatarId; password?: string },
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}/join`,
    { method: 'POST', body: payload ?? {}, options },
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
    room: normalizeKittensRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateKittensRoomConfig(
  roomId: string,
  payload: UpdateKittensRoomConfigRequest,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: payload, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function startKittensRoom(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function rematchKittensRoom(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<RematchApiResult<KittensRoomSnapshot>> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/rematch`,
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
  const parsed = extractRematchResponse(res.data, normalizeKittensRoomSnapshot);
  return { ...parsed, offline: false };
}

export async function sendKittensAction(
  roomId: string,
  action: KittensActionPayload,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: action, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeKittensRoomSnapshot(res.data), offline: false };
}

export async function stepKittensAi(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<{
  room: KittensRoomSnapshot | null;
  acted: boolean;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/step-ai`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, acted: false, offline: res.offline, error: res.error };
  }
  const acted =
    res.data && typeof res.data === 'object' && 'acted' in res.data
      ? Boolean((res.data as { acted?: unknown }).acted)
      : true;
  return {
    room: normalizeKittensRoomSnapshot(res.data),
    acted,
    offline: false,
  };
}

export function getKittensRoomLeavePath(roomId: string): string {
  return `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function leaveKittensRoom(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<{
  ok: boolean;
  room: KittensRoomSnapshot | null;
  offline: boolean;
}> {
  const res = await arcadeFetch(getKittensRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return {
    ok: res.ok,
    room: res.ok ? normalizeKittensRoomSnapshot(res.data) : null,
    offline: res.offline,
  };
}

export async function deleteKittensRoom(
  roomId: string,
  options?: KittensApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function fetchKittensLeaderboard(
  params?: {
    mode?: KittensLeaderboardModeFilter;
    filter?: KittensLeaderboardFilter;
    sort?: string;
    search?: string;
    limit?: number;
    offset?: number;
  } & KittensApiCallOptions,
): Promise<{ data: KittensLeaderboardResponse; offline: boolean }> {
  const mode: KittensLeaderboardModeFilter = params?.mode ?? 'all';
  const filter: KittensLeaderboardFilter = params?.filter ?? 'all';
  const limit = params?.limit ?? 20;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (mode !== 'all') qs.set('mode', mode);
  if (filter !== 'all') qs.set('filter', filter);
  if (params?.sort?.trim()) qs.set('sort', params.sort.trim());
  if (params?.search?.trim()) qs.set('search', params.search.trim());

  const res = await arcadeFetch(
    `${KITTENS_API_BASE}/leaderboard?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) {
    return {
      data: {
        entries: [],
        myEntry: null,
        total: 0,
        mode,
        filter,
        limit,
        offset,
      },
      offline: res.offline,
    };
  }
  return {
    data: normalizeKittensLeaderboardPayload(res.data, {
      mode,
      filter,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function fetchKittensHistory(
  params?: { limit?: number } & KittensApiCallOptions,
): Promise<{ items: KittensHistoryItem[]; offline: boolean }> {
  const qs = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  const res = await arcadeFetch(`${KITTENS_API_BASE}/history?${qs.toString()}`, {
    method: 'GET',
    options: params,
  });
  if (!res.ok) return { items: [], offline: res.offline };
  return {
    items: normalizeKittensHistoryPayload(res.data),
    offline: false,
  };
}

export type KittensRoomStreamHandlers =
  ArcadeRoomStreamHandlers<KittensRoomSnapshot>;

export function subscribeKittensRoomStream(
  roomId: string,
  handlers: KittensRoomStreamHandlers,
): () => void {
  return subscribeArcadeSse({
    streamPath: `${KITTENS_API_BASE}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeKittensRoomSnapshot,
    refetchRoom: () =>
      getKittensRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'Exploding Kittens stream',
  });
}
