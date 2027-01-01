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
import {
  normalizeUnoHistoryPayload,
  normalizeUnoLeaderboardPayload,
  normalizeUnoMatchState,
  normalizeUnoRoomSnapshot,
  normalizeUnoRoomSummary,
} from '@/lib/minigame/uno/backendAdapter';
import type {
  CreateUnoRoomRequest,
  UnoActionPayload,
  UnoAvatarId,
  UnoHistoryItem,
  UnoLeaderboardFilter,
  UnoLeaderboardModeFilter,
  UnoLeaderboardResponse,
  UnoLeaderboardSort,
  UnoRoomSnapshot,
  UnoRoomSummary,
  UpdateUnoRoomConfigRequest,
} from '@/lib/minigame/uno/types';

export {
  normalizeUnoHistoryPayload,
  normalizeUnoLeaderboardPayload,
  normalizeUnoMatchState,
  normalizeUnoRoomSnapshot,
  normalizeUnoRoomSummary,
};

const UNO_API_BASE = '/api/minigames/uno';

export type UnoApiCallOptions = ArcadeApiCallOptions;

export async function listUnoRooms(
  options?: UnoApiCallOptions,
): Promise<{ rooms: UnoRoomSummary[]; offline: boolean }> {
  const res = await arcadeFetch(`${UNO_API_BASE}/rooms`, {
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
    .map((item) => normalizeUnoRoomSummary(item))
    .filter((r): r is UnoRoomSummary => Boolean(r));
  return { rooms, offline: false };
}

export async function createUnoRoom(
  req: CreateUnoRoomRequest,
  options?: UnoApiCallOptions,
): Promise<{ room: UnoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${UNO_API_BASE}/rooms`, {
    method: 'POST',
    body: req,
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeUnoRoomSnapshot(res.data), offline: false };
}

export async function getUnoRoom(
  roomIdOrCode: string,
  options?: UnoApiCallOptions,
): Promise<{
  room: UnoRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}`,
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
    room: normalizeUnoRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinUnoRoom(
  roomIdOrCode: string,
  payload?: { avatarId?: UnoAvatarId; password?: string },
  options?: UnoApiCallOptions,
): Promise<{
  room: UnoRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}/join`,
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
    room: normalizeUnoRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateUnoRoomConfig(
  roomId: string,
  payload: UpdateUnoRoomConfigRequest,
  options?: UnoApiCallOptions,
): Promise<{ room: UnoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: payload, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeUnoRoomSnapshot(res.data), offline: false };
}

export async function startUnoRoom(
  roomId: string,
  options?: UnoApiCallOptions,
): Promise<{ room: UnoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeUnoRoomSnapshot(res.data), offline: false };
}

export async function rematchUnoRoom(
  roomId: string,
  options?: UnoApiCallOptions,
): Promise<RematchApiResult<UnoRoomSnapshot>> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/rematch`,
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
  const parsed = extractRematchResponse(res.data, normalizeUnoRoomSnapshot);
  return { ...parsed, offline: false };
}

export async function sendUnoAction(
  roomId: string,
  action: UnoActionPayload,
  options?: UnoApiCallOptions,
): Promise<{ room: UnoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: action, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeUnoRoomSnapshot(res.data), offline: false };
}

export async function stepUnoAi(
  roomId: string,
  options?: UnoApiCallOptions,
): Promise<{
  room: UnoRoomSnapshot | null;
  acted: boolean;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/step-ai`,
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
    room: normalizeUnoRoomSnapshot(res.data),
    acted,
    offline: false,
  };
}

export function getUnoRoomLeavePath(roomId: string): string {
  return `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function leaveUnoRoom(
  roomId: string,
  options?: UnoApiCallOptions,
): Promise<{ ok: boolean; room: UnoRoomSnapshot | null; offline: boolean }> {
  const res = await arcadeFetch(getUnoRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return {
    ok: res.ok,
    room: res.ok ? normalizeUnoRoomSnapshot(res.data) : null,
    offline: res.offline,
  };
}

export async function deleteUnoRoom(
  roomId: string,
  options?: UnoApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function fetchUnoLeaderboard(
  params?: {
    mode?: UnoLeaderboardModeFilter;
    filter?: UnoLeaderboardFilter;
    sort?: UnoLeaderboardSort;
    search?: string;
    limit?: number;
    offset?: number;
  } & UnoApiCallOptions,
): Promise<{ data: UnoLeaderboardResponse; offline: boolean }> {
  const mode: UnoLeaderboardModeFilter = params?.mode ?? 'all';
  const filter: UnoLeaderboardFilter = params?.filter ?? 'all';
  const limit = params?.limit ?? 20;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (mode !== 'all') qs.set('mode', mode);
  if (filter !== 'all') qs.set('filter', filter);
  if (params?.sort) qs.set('sort', params.sort);
  if (params?.search?.trim()) qs.set('search', params.search.trim());

  const res = await arcadeFetch(
    `${UNO_API_BASE}/leaderboard?${qs.toString()}`,
    {
      method: 'GET',
      options: params,
    },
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
    data: normalizeUnoLeaderboardPayload(res.data, {
      mode,
      filter,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function fetchUnoHistory(
  params?: { limit?: number } & UnoApiCallOptions,
): Promise<{ items: UnoHistoryItem[]; offline: boolean }> {
  const qs = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  const res = await arcadeFetch(`${UNO_API_BASE}/history?${qs.toString()}`, {
    method: 'GET',
    options: params,
  });
  if (!res.ok) return { items: [], offline: res.offline };
  return {
    items: normalizeUnoHistoryPayload(res.data),
    offline: false,
  };
}

export type UnoRoomStreamHandlers = ArcadeRoomStreamHandlers<UnoRoomSnapshot>;

export function subscribeUnoRoomStream(
  roomId: string,
  handlers: UnoRoomStreamHandlers,
): () => void {
  return subscribeArcadeSse({
    streamPath: `${UNO_API_BASE}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeUnoRoomSnapshot,
    refetchRoom: () =>
      getUnoRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'UNO stream',
  });
}
