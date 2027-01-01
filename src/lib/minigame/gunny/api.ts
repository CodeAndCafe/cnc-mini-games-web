import {
  normalizeGunnyHistoryPayload,
  normalizeGunnyLeaderboardPayload,
  normalizeGunnyRoomSnapshot,
  serializeGunnyAction,
} from '@/lib/minigame/gunny/backendAdapter';
import type {
  AvatarId,
  BossId,
  CreateGunnyRoomRequest,
  GunnyAction,
  GunnyLeaderboardFilter,
  GunnyLeaderboardModeFilter,
  GunnyLeaderboardResponse,
  GunnyLeaderboardSort,
  GunnyMatchHistoryItem,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyRoomSnapshot,
  GunnyTeam,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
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

const GUNNY_API_BASE = '/api/minigames/gunny';

export type GunnyApiCallOptions = ArcadeApiCallOptions;

export async function listGunnyRooms(
  options?: GunnyApiCallOptions,
): Promise<{ rooms: GunnyRoomSnapshot[]; offline: boolean }> {
  const res = await arcadeFetch(`${GUNNY_API_BASE}/rooms`, {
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
      : [];

  const rooms = list
    .map((item) => normalizeGunnyRoomSnapshot(item))
    .filter((r): r is GunnyRoomSnapshot => Boolean(r));
  return { rooms, offline: false };
}

export async function createGunnyRoom(
  req: CreateGunnyRoomRequest,
  options?: GunnyApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(`${GUNNY_API_BASE}/rooms`, {
    method: 'POST',
    body: {
      ...(req.name?.trim() ? { name: req.name.trim() } : {}),
      mode: req.mode,
      ...(req.pvpFormat ? { pvpFormat: req.pvpFormat } : {}),
      ...(req.pveMode ? { pveMode: req.pveMode } : {}),
      ...(req.bossRushCount ? { bossRushCount: req.bossRushCount } : {}),
      ...(req.allyBotCount !== undefined ? { allyBotCount: req.allyBotCount } : {}),
      ...(req.includeAllyBot !== undefined ? { includeAllyBot: req.includeAllyBot } : {}),
      mapId: req.mapId,
      ...(req.bossId ? { bossId: req.bossId } : {}),
      maxPlayers: req.maxPlayers,
      botDifficulty: req.botDifficulty ?? 'medium',
      weaponId: req.weaponId,
      avatarId: req.avatarId,
      ...(req.isPrivate !== undefined ? { isPrivate: req.isPrivate } : {}),
      ...(req.password ? { password: req.password } : {}),
    },
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return {
    room: normalizeGunnyRoomSnapshot(res.data),
    offline: false,
  };
}

export async function getGunnyRoom(
  roomIdOrCode: string,
  options?: GunnyApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}`,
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
    room: normalizeGunnyRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinGunnyRoom(
  roomIdOrCode: string,
  payload?: {
    weaponId?: WeaponId;
    avatarId?: AvatarId;
    team?: GunnyTeam;
    password?: string;
  },
  options?: GunnyApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomIdOrCode)}/join`,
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
    room: normalizeGunnyRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateGunnyLoadout(
  roomId: string,
  payload: {
    weaponId?: WeaponId;
    avatarId?: AvatarId;
    mapId?: MapId;
    bossId?: BossId;
    pvpFormat?: GunnyPvpFormat;
    pveMode?: GunnyPveMode;
    bossRushCount?: 3 | 5;
    team?: GunnyTeam;
  },
  options?: GunnyApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/loadout`,
    { method: 'POST', body: payload, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return {
    room: normalizeGunnyRoomSnapshot(res.data),
    offline: false,
  };
}

export async function startGunnyRoom(
  roomId: string,
  options?: GunnyApiCallOptions & { fillBots?: boolean },
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/start`,
    {
      method: 'POST',
      body: options?.fillBots ? { fillBots: true } : {},
      options,
    },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return {
    room: normalizeGunnyRoomSnapshot(res.data),
    offline: false,
  };
}

export async function rematchGunnyRoom(
  roomId: string,
  options?: GunnyApiCallOptions,
): Promise<RematchApiResult<GunnyRoomSnapshot>> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/rematch`,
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
  const parsed = extractRematchResponse(res.data, normalizeGunnyRoomSnapshot);
  return { ...parsed, offline: false };
}

export async function submitGunnyAction(
  roomId: string,
  action: GunnyAction,
  options?: GunnyApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  error?: string;
  status?: number;
}> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: serializeGunnyAction(action), options },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      error: res.error,
      status: res.status,
    };
  }
  return {
    room: normalizeGunnyRoomSnapshot(res.data),
    offline: false,
  };
}

export async function stepGunnyAI(
  roomId: string,
  options?: GunnyApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  acted: boolean;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/step-ai`,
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
    room: normalizeGunnyRoomSnapshot(res.data),
    acted,
    offline: false,
  };
}

export function getGunnyRoomLeavePath(roomId: string): string {
  return `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function leaveGunnyRoom(
  roomId: string,
  options?: GunnyApiCallOptions,
): Promise<{
  ok: boolean;
  room: GunnyRoomSnapshot | null;
  offline: boolean;
}> {
  const res = await arcadeFetch(getGunnyRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return {
    ok: res.ok,
    room: res.ok ? normalizeGunnyRoomSnapshot(res.data) : null,
    offline: res.offline,
  };
}

export async function deleteGunnyRoom(
  roomId: string,
  options?: GunnyApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function getGunnyLeaderboard(
  params?: {
    filter?: GunnyLeaderboardFilter;
    mode?: GunnyLeaderboardModeFilter;
    sort?: GunnyLeaderboardSort;
    search?: string;
    limit?: number;
    offset?: number;
  } & GunnyApiCallOptions,
): Promise<{ data: GunnyLeaderboardResponse; offline: boolean }> {
  const filter: GunnyLeaderboardFilter = params?.filter ?? 'all';
  const mode: GunnyLeaderboardModeFilter = params?.mode ?? 'all';
  const sort: GunnyLeaderboardSort = params?.sort ?? 'elo';
  const limit = params?.limit ?? 20;
  const offset = params?.offset ?? 0;

  const qs = new URLSearchParams({
    filter,
    sort,
    limit: String(limit),
    offset: String(offset),
  });
  if (mode !== 'all') qs.set('mode', mode);
  if (params?.search?.trim()) qs.set('search', params.search.trim());

  const res = await arcadeFetch(
    `${GUNNY_API_BASE}/leaderboard?${qs.toString()}`,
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
        filter,
        sort,
        limit,
        offset,
      },
      offline: res.offline,
    };
  }
  return {
    data: normalizeGunnyLeaderboardPayload(res.data, {
      filter,
      sort,
      limit,
      offset,
    }),
    offline: false,
  };
}

export async function getGunnyHistory(
  params?: { limit?: number } & GunnyApiCallOptions,
): Promise<{ matches: GunnyMatchHistoryItem[]; offline: boolean }> {
  const qs = new URLSearchParams({
    limit: String(params?.limit ?? 20),
  });
  const res = await arcadeFetch(`${GUNNY_API_BASE}/history?${qs.toString()}`, {
    method: 'GET',
    options: params,
  });
  if (!res.ok) {
    return { matches: [], offline: res.offline };
  }
  return {
    matches: normalizeGunnyHistoryPayload(res.data),
    offline: false,
  };
}

export type GunnyRoomStreamHandlers =
  ArcadeRoomStreamHandlers<GunnyRoomSnapshot>;

export function openGunnyRoomStream(
  roomId: string,
  handlers: GunnyRoomStreamHandlers,
): () => void {
  return subscribeArcadeSse({
    streamPath: `${GUNNY_API_BASE}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeGunnyRoomSnapshot,
    refetchRoom: () =>
      getGunnyRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'Gunny stream',
  });
}
