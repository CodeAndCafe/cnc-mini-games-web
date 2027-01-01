import {
  normalizeGuestProfilePayload,
  normalizeLeaderboardPayload,
  normalizeMatchHistoryPayload,
  normalizeRoomSnapshot,
  serializeActionForBackend,
} from '@/lib/minigame/monopoly/backendAdapter';
import {
  clearStoredGuestProfile,
  clearStoredGuestToken,
  createLocalFallbackGuestProfile,
  setStoredGuestProfile,
  setStoredGuestToken,
} from '@/lib/minigame/monopoly/guestSession';
import type {
  ActionPayload,
  CreateRoomRequest,
  GuestProfile,
  LeaderboardFilter,
  LeaderboardResponse,
  LeaderboardRuleFilter,
  LeaderboardSort,
  MatchHistoryItem,
  MonopolyLeaderboardMode,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import {
  type ArcadeApiCallOptions,
  arcadeFetch,
  type ArcadeRoomStreamHandlers,
  deleteArcadeRoom,
  type DeleteArcadeRoomResult,
  extractRematchResponse,
  type RematchApiResult,
  resolveGuestToken,
  subscribeArcadeSse,
} from '@/lib/minigame/shared/transport';

const API_BASE_PATH = '/api/minigames';

export type ApiCallOptions = ArcadeApiCallOptions;

export async function initOrFetchGuestSession(
  params?: { displayName?: string } & ApiCallOptions,
): Promise<{ profile: GuestProfile; guestToken: string; offline: boolean }> {
  const existingToken = resolveGuestToken(params?.guestToken);
  if (existingToken) {
    const getRes = await arcadeFetch(`${API_BASE_PATH}/guest-session`, {
      method: 'GET',
      options: params,
    });
    if (getRes.ok) {
      const normalized = normalizeGuestProfilePayload(getRes.data);
      if (normalized) {
        const token = normalized.guestToken || existingToken;
        const merged = { ...normalized.profile, guestToken: token };
        setStoredGuestToken(token);
        setStoredGuestProfile(merged);
        return { profile: merged, guestToken: token, offline: false };
      }
    }
    if (getRes.offline) {
      const fallback = createLocalFallbackGuestProfile(params?.displayName);
      return { profile: fallback, guestToken: existingToken, offline: true };
    }
    clearStoredGuestToken();
    clearStoredGuestProfile();
  }

  const postRes = await arcadeFetch(`${API_BASE_PATH}/guest-session`, {
    method: 'POST',
    body: params?.displayName ? { displayName: params.displayName } : {},
    options: params,
  });
  if (postRes.ok) {
    const normalized = normalizeGuestProfilePayload(postRes.data);
    if (normalized) {
      const token = normalized.guestToken || existingToken;
      if (token) setStoredGuestToken(token);
      const merged = { ...normalized.profile, guestToken: token || undefined };
      setStoredGuestProfile(merged);
      return { profile: merged, guestToken: token, offline: false };
    }
  }

  const fallback = createLocalFallbackGuestProfile(params?.displayName);
  return { profile: fallback, guestToken: existingToken, offline: true };
}

export async function updateGuestProfile(
  displayName: string,
  options?: ApiCallOptions,
): Promise<{ profile: GuestProfile; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${API_BASE_PATH}/guest-session`, {
    method: 'PATCH',
    body: { displayName },
    options,
  });
  if (res.ok) {
    const normalized = normalizeGuestProfilePayload(res.data);
    if (normalized) {
      const token =
        normalized.guestToken || resolveGuestToken(options?.guestToken);
      const merged = { ...normalized.profile, guestToken: token || undefined };
      setStoredGuestProfile(merged);
      return { profile: merged, offline: false };
    }
  }
  const fallback = createLocalFallbackGuestProfile(displayName);
  return { profile: fallback, offline: res.offline, error: res.error };
}

export async function claimGuestSession(
  options?: ApiCallOptions,
): Promise<{ claimed: boolean; mergedGames?: number; error?: string }> {
  const guestToken = resolveGuestToken(options?.guestToken);
  if (!guestToken) {
    return { claimed: false, error: 'No guest session token to claim' };
  }
  const res = await arcadeFetch(`${API_BASE_PATH}/guest-session/claim`, {
    method: 'POST',
    body: { guestToken },
    options,
  });
  if (res.ok) {
    clearStoredGuestToken();
    clearStoredGuestProfile();
    const rec =
      res.data && typeof res.data === 'object'
        ? (res.data as Record<string, unknown>)
        : {};
    const mergedGames =
      typeof rec.mergedGames === 'number' ? rec.mergedGames : undefined;
    return { claimed: true, mergedGames };
  }
  return { claimed: false, error: res.error };
}

export async function listMonopolyRooms(
  options?: ApiCallOptions,
): Promise<{ rooms: RoomSnapshot[]; offline: boolean }> {
  const res = await arcadeFetch(`${API_BASE_PATH}/monopoly/rooms`, {
    method: 'GET',
    options,
  });
  if (!res.ok) {
    return { rooms: [], offline: res.offline };
  }
  const payload = res.data;
  const list = Array.isArray(payload)
    ? payload
    : payload &&
        typeof payload === 'object' &&
        'rooms' in payload &&
        Array.isArray((payload as { rooms?: unknown }).rooms)
      ? (payload as { rooms: unknown[] }).rooms
      : payload &&
          typeof payload === 'object' &&
          'data' in payload &&
          Array.isArray((payload as { data?: unknown }).data)
        ? (payload as { data: unknown[] }).data
        : [];

  const rooms = list
    .map((item) => normalizeRoomSnapshot(item))
    .filter((r): r is RoomSnapshot => Boolean(r));
  return { rooms, offline: false };
}

export async function createMonopolyRoom(
  req: CreateRoomRequest,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${API_BASE_PATH}/monopoly/rooms`, {
    method: 'POST',
    body: {
      name: req.name,
      mode: req.mode === 'online_pvp' ? 'online' : req.mode,
      maxPlayers: req.maxPlayers,
      botCount: req.botCount,
      botDifficulty: req.botDifficulty ?? 'medium',
      tokenId: req.tokenId ?? 'nonla',
      rules: req.rules,
      ...(req.isPrivate !== undefined ? { isPrivate: req.isPrivate } : {}),
      ...(req.password ? { password: req.password } : {}),
    },
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return {
    room: normalizeRoomSnapshot(res.data),
    offline: false,
  };
}

export async function getMonopolyRoom(
  roomIdOrCode: string,
  options?: ApiCallOptions,
): Promise<{
  room: RoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomIdOrCode)}`,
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
    room: normalizeRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinMonopolyRoom(
  roomIdOrCode: string,
  payload?: { tokenId?: TokenId; password?: string },
  options?: ApiCallOptions,
): Promise<{
  room: RoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomIdOrCode)}/join`,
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
    room: normalizeRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function startMonopolyRoom(
  roomId: string,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function rematchMonopolyRoom(
  roomId: string,
  options?: ApiCallOptions,
): Promise<RematchApiResult<RoomSnapshot>> {
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/rematch`,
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
  const parsed = extractRematchResponse(res.data, normalizeRoomSnapshot);
  return { ...parsed, offline: false };
}

export async function submitMonopolyAction(
  roomId: string,
  action: ActionPayload,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/action`,
    {
      method: 'POST',
      body: serializeActionForBackend(action),
      options,
    },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export async function stepMonopolyAi(
  roomId: string,
  options?: ApiCallOptions,
): Promise<{ room: RoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/step-ai`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeRoomSnapshot(res.data), offline: false };
}

export function getMonopolyRoomLeavePath(roomId: string): string {
  return `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function leaveMonopolyRoom(
  roomId: string,
  options?: ApiCallOptions,
): Promise<{ ok: boolean; offline: boolean }> {
  const res = await arcadeFetch(getMonopolyRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return { ok: res.ok, offline: res.offline };
}

export async function deleteMonopolyRoom(
  roomId: string,
  options?: ApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function fetchMonopolyLeaderboard(
  params?: {
    filter?: LeaderboardFilter;
    ruleMode?: LeaderboardRuleFilter;
    mode?: MonopolyLeaderboardMode;
    sort?: LeaderboardSort;
    search?: string;
    limit?: number;
    offset?: number;
  } & ApiCallOptions,
): Promise<{ data: LeaderboardResponse; offline: boolean }> {
  const filter: LeaderboardFilter = params?.filter ?? 'all';
  const ruleMode: LeaderboardRuleFilter = params?.ruleMode ?? 'official';
  const mode: MonopolyLeaderboardMode = params?.mode ?? 'all';
  const sort: LeaderboardSort = params?.sort ?? 'elo';
  const limit = params?.limit ?? 25;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    filter,
    ruleMode,
    sort,
    limit: String(limit),
    offset: String(offset),
  });
  if (mode !== 'all') qs.set('mode', mode);
  if (params?.search?.trim()) qs.set('search', params.search.trim());

  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/leaderboard?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) {
    return {
      data: {
        entries: [],
        total: 0,
        limit,
        offset,
        filter,
        ruleMode,
        sort,
        myEntry: null,
      },
      offline: res.offline,
    };
  }
  return {
    data: normalizeLeaderboardPayload(res.data, {
      filter,
      ruleMode,
      sort,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function fetchMonopolyHistory(
  params?: { limit?: number; offset?: number } & ApiCallOptions,
): Promise<{ items: MatchHistoryItem[]; offline: boolean }> {
  const qs = new URLSearchParams({
    limit: String(params?.limit ?? 15),
    offset: String(params?.offset ?? 0),
  });
  const res = await arcadeFetch(
    `${API_BASE_PATH}/monopoly/history?${qs.toString()}`,
    { method: 'GET', options: params },
  );
  if (!res.ok) {
    return { items: [], offline: res.offline };
  }
  return {
    items: normalizeMatchHistoryPayload(res.data),
    offline: false,
  };
}

export type MonopolyStreamHandlers = ArcadeRoomStreamHandlers<RoomSnapshot>;

export function subscribeMonopolyRoomStream(
  roomId: string,
  handlers: MonopolyStreamHandlers,
): () => void {
  return subscribeArcadeSse({
    streamPath: `${API_BASE_PATH}/monopoly/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeRoomSnapshot,
    refetchRoom: () =>
      getMonopolyRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'Monopoly stream',
  });
}
