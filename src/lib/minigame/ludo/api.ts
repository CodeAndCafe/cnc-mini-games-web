import {
  normalizeLudoHistory,
  normalizeLudoLeaderboard,
  normalizeLudoRoomSnapshot,
} from '@/lib/minigame/ludo/backendAdapter';
import type {
  CreateLudoRoomRequest,
  LudoActionPayload,
  LudoLeaderboardEntry,
  LudoMatchHistoryItem,
  LudoRoomSnapshot,
  UpdateLudoRoomConfigRequest,
} from '@/lib/minigame/ludo/types';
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

const LUDO_API_PREFIX = '/api/minigames/ludo';

export function getLudoRoomLeavePath(roomId: string): string {
  return `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function listLudoRooms(
  options?: ArcadeApiCallOptions,
): Promise<{ rooms: LudoRoomSnapshot[]; offline: boolean }> {
  const res = await arcadeFetch(`${LUDO_API_PREFIX}/rooms`, { options });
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
    .map((item) => normalizeLudoRoomSnapshot(item))
    .filter((r): r is LudoRoomSnapshot => r !== null);
  return { rooms, offline: false };
}

export async function createLudoRoom(
  req: CreateLudoRoomRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: LudoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${LUDO_API_PREFIX}/rooms`, {
    method: 'POST',
    body: req,
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeLudoRoomSnapshot(res.data), offline: false };
}

export async function getLudoRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: LudoRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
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
    room: normalizeLudoRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinLudoRoom(
  codeOrId: string,
  options?: ArcadeApiCallOptions & { password?: string },
): Promise<{
  room: LudoRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const body = options?.password ? { password: options.password } : {};
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(codeOrId)}/join`,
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
    room: normalizeLudoRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateLudoRoomConfig(
  roomId: string,
  patch: UpdateLudoRoomConfigRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: LudoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: patch, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeLudoRoomSnapshot(res.data), offline: false };
}

export async function startLudoRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
  fillWithBots = true,
): Promise<{ room: LudoRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: { fillWithBots }, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeLudoRoomSnapshot(res.data), offline: false };
}

export async function submitLudoAction(
  roomId: string,
  action: LudoActionPayload,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: LudoRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/action`,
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
    room: normalizeLudoRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function stepLudoAi(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ room: LudoRoomSnapshot | null; offline: boolean; status: number }> {
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/step-ai`,
    { method: 'POST', body: {}, options, timeoutMs: 4000 },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, status: res.status };
  }
  return {
    room: normalizeLudoRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function leaveLudoRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ ok: boolean; offline: boolean }> {
  const res = await arcadeFetch(getLudoRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return { ok: res.ok, offline: res.offline };
}

export async function deleteLudoRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function rematchLudoRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<RematchApiResult<LudoRoomSnapshot>> {
  const res = await arcadeFetch(
    `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/rematch`,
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
  const extracted = extractRematchResponse(res.data, normalizeLudoRoomSnapshot);
  return { ...extracted, offline: false };
}

export function subscribeLudoRoomStream(
  roomId: string,
  handlers: ArcadeRoomStreamHandlers<LudoRoomSnapshot>,
): () => void {
  return subscribeArcadeSse<LudoRoomSnapshot>({
    streamPath: `${LUDO_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeLudoRoomSnapshot,
    refetchRoom: () =>
      getLudoRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'Ludo SSE',
  });
}

export async function fetchLudoLeaderboard(
  params?: {
    filter?: 'all' | 'registered' | 'member' | 'guest';
    mode?: 'all' | 'classic_vn' | 'turbo_arcade';
    sort?: 'elo' | 'wins' | 'captures' | 'horses' | 'best_streak';
    search?: string;
    limit?: number;
    offset?: number;
  },
  options?: ArcadeApiCallOptions,
): Promise<{
  entries: LudoLeaderboardEntry[];
  total: number;
  myEntry: LudoLeaderboardEntry | null;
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
    `${LUDO_API_PREFIX}/leaderboard${query ? `?${query}` : ''}`,
    { options },
  );
  if (!res.ok) {
    return { entries: [], total: 0, myEntry: null, offline: res.offline };
  }
  return { ...normalizeLudoLeaderboard(res.data), offline: false };
}

export async function fetchLudoHistory(
  options?: ArcadeApiCallOptions,
): Promise<{ items: LudoMatchHistoryItem[]; offline: boolean }> {
  const res = await arcadeFetch(`${LUDO_API_PREFIX}/history`, { options });
  if (!res.ok) {
    return { items: [], offline: res.offline };
  }
  return { items: normalizeLudoHistory(res.data), offline: false };
}
