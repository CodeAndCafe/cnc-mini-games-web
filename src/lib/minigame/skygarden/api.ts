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
import {
  normalizeNeighborSummary,
  normalizeSkyGardenHistory,
  normalizeSkyGardenLeaderboard,
  normalizeSkyGardenRoomSnapshot,
  normalizeSkyGardenState,
} from '@/lib/minigame/skygarden/leaderboardAdapter';
import type {
  CreateSkyGardenRoomRequest,
  GardenActionPayload,
  GardenActionResult,
  NeighborInteractPayload,
  NeighborInteractResult,
  NeighborSummary,
  SkyGardenLeaderboardEntry,
  SkyGardenMatchHistoryItem,
  SkyGardenMode,
  SkyGardenRoomSnapshot,
  SkyGardenSoloSubmitPayload,
  SkyGardenSoloSubmitResponse,
  SkyGardenState,
  UpdateSkyGardenRoomConfigRequest,
} from '@/lib/minigame/skygarden/types';
import { normalizeVerifiedResult } from '@/lib/minigame/verifier/types';

const SKYGARDEN_API_PREFIX = '/api/minigames/skygarden';

export function getSkyGardenRoomLeavePath(roomId: string): string {
  return `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/leave`;
}

// Persistent Garden & Social API
export async function fetchPersistentGarden(
  options?: ArcadeApiCallOptions,
): Promise<{
  garden: SkyGardenState | null;
  hotDealItems?: string[];
  serverNowSec?: number;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/garden`, { options });
  if (!res.ok) {
    return { garden: null, offline: res.offline, error: res.error };
  }
  const rec =
    res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  return {
    garden: normalizeSkyGardenState(res.data),
    hotDealItems: Array.isArray(rec?.hotDealItems)
      ? rec.hotDealItems.filter((x): x is string => typeof x === 'string')
      : undefined,
    serverNowSec:
      typeof rec?.serverNowSec === 'number' ? rec.serverNowSec : undefined,
    offline: false,
  };
}

export async function postPersistentGardenAction(
  payload: GardenActionPayload,
  options?: ArcadeApiCallOptions,
): Promise<{
  garden: SkyGardenState | null;
  result: GardenActionResult | null;
  hotDealItems?: string[];
  serverNowSec?: number;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/garden/action`, {
    method: 'POST',
    body: payload,
    options,
    timeoutMs: 6000,
  });
  if (!res.ok) {
    return { garden: null, result: null, offline: res.offline, status: res.status, error: res.error };
  }
  const rec =
    res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  const result =
    rec?.result && typeof rec.result === 'object'
      ? (rec.result as GardenActionResult)
      : null;
  return {
    garden: normalizeSkyGardenState(rec?.garden ?? res.data),
    result,
    hotDealItems: Array.isArray(rec?.hotDealItems)
      ? rec.hotDealItems.filter((x): x is string => typeof x === 'string')
      : undefined,
    serverNowSec:
      typeof rec?.serverNowSec === 'number' ? rec.serverNowSec : undefined,
    offline: false,
    status: res.status,
  };
}

export async function fetchSkyGardenNeighbors(
  options?: ArcadeApiCallOptions,
): Promise<{ neighbors: NeighborSummary[]; offline: boolean }> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/neighbors`, { options });
  if (!res.ok) return { neighbors: [], offline: res.offline };
  const rec =
    res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  const rawList = Array.isArray(res.data)
    ? res.data
    : Array.isArray(rec?.neighbors)
      ? rec.neighbors
      : [];
  return {
    neighbors: rawList
      .map((item) => normalizeNeighborSummary(item))
      .filter((n): n is NeighborSummary => n !== null),
    offline: false,
  };
}

export async function fetchNeighborGarden(
  targetId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ garden: SkyGardenState | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/neighbors/${encodeURIComponent(targetId)}`,
    { options },
  );
  if (!res.ok) return { garden: null, offline: res.offline, error: res.error };
  return { garden: normalizeSkyGardenState(res.data), offline: false };
}

export async function postNeighborInteract(
  targetId: string,
  payload: NeighborInteractPayload,
  options?: ArcadeApiCallOptions,
): Promise<{
  visitorGarden: SkyGardenState | null;
  targetGarden: SkyGardenState | null;
  result: NeighborInteractResult | null;
  offline: boolean;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/neighbors/${encodeURIComponent(targetId)}/interact`,
    { method: 'POST', body: payload, options, timeoutMs: 6000 },
  );
  if (!res.ok) {
    return {
      visitorGarden: null,
      targetGarden: null,
      result: null,
      offline: res.offline,
      error: res.error,
    };
  }
  const rec =
    res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  return {
    visitorGarden: normalizeSkyGardenState(rec?.visitorGarden ?? rec?.garden),
    targetGarden: normalizeSkyGardenState(rec?.targetGarden ?? rec?.neighborGarden),
    result:
      rec?.result && typeof rec.result === 'object'
        ? (rec.result as NeighborInteractResult)
        : null,
    offline: false,
  };
}

// Unified Arcade Room API
export async function listSkyGardenRooms(
  options?: ArcadeApiCallOptions,
): Promise<{ rooms: SkyGardenRoomSnapshot[]; offline: boolean }> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/rooms`, { options });
  if (!res.ok) return { rooms: [], offline: res.offline };
  const rec =
    res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  const rawList = Array.isArray(res.data)
    ? res.data
    : Array.isArray(rec?.rooms)
      ? rec.rooms
      : [];
  return {
    rooms: rawList
      .map((item) => normalizeSkyGardenRoomSnapshot(item))
      .filter((r): r is SkyGardenRoomSnapshot => r !== null),
    offline: false,
  };
}

export async function createSkyGardenRoom(
  req: CreateSkyGardenRoomRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: SkyGardenRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/rooms`, {
    method: 'POST',
    body: {
      ...req,
      botFill: req.botFill ?? true,
      ...(req.botDifficulty ? { aiDifficulty: req.botDifficulty } : {}),
    },
    options,
  });
  if (!res.ok) return { room: null, offline: res.offline, error: res.error };
  return { room: normalizeSkyGardenRoomSnapshot(res.data), offline: false };
}

export async function getSkyGardenRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: SkyGardenRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
    { options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, status: res.status, error: res.error };
  }
  return { room: normalizeSkyGardenRoomSnapshot(res.data), offline: false, status: res.status };
}

export async function joinSkyGardenRoom(
  codeOrId: string,
  options?: ArcadeApiCallOptions & { password?: string },
): Promise<{
  room: SkyGardenRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const body = options?.password ? { password: options.password } : {};
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(codeOrId)}/join`,
    { method: 'POST', body, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, status: res.status, error: res.error };
  }
  return { room: normalizeSkyGardenRoomSnapshot(res.data), offline: false, status: res.status };
}

export async function updateSkyGardenRoomConfig(
  roomId: string,
  patch: UpdateSkyGardenRoomConfigRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: SkyGardenRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/config`,
    {
      method: 'POST',
      body: {
        ...patch,
        ...(patch.botDifficulty ? { aiDifficulty: patch.botDifficulty } : {}),
      },
      options,
    },
  );
  if (!res.ok) return { room: null, offline: res.offline, error: res.error };
  return { room: normalizeSkyGardenRoomSnapshot(res.data), offline: false };
}

export async function startSkyGardenRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
  botFill = true,
): Promise<{ room: SkyGardenRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/start`,
    {
      method: 'POST',
      body: { fillBots: botFill, botFill, fillWithBots: botFill },
      options,
    },
  );
  if (!res.ok) return { room: null, offline: res.offline, error: res.error };
  return { room: normalizeSkyGardenRoomSnapshot(res.data), offline: false };
}

export async function submitSkyGardenRoomAction(
  roomId: string,
  action: GardenActionPayload,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: SkyGardenRoomSnapshot | null;
  result: GardenActionResult | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: action, options, timeoutMs: 5000 },
  );
  if (!res.ok) {
    return { room: null, result: null, offline: res.offline, status: res.status, error: res.error };
  }
  const rec =
    res.data && typeof res.data === 'object' ? (res.data as Record<string, unknown>) : null;
  const result =
    rec?.result && typeof rec.result === 'object' ? (rec.result as GardenActionResult) : null;
  return { room: normalizeSkyGardenRoomSnapshot(res.data), result, offline: false, status: res.status };
}

export async function leaveSkyGardenRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ ok: boolean; offline: boolean }> {
  const res = await arcadeFetch(getSkyGardenRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return { ok: res.ok, offline: res.offline };
}

export async function deleteSkyGardenRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function rematchSkyGardenRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<RematchApiResult<SkyGardenRoomSnapshot>> {
  const res = await arcadeFetch(
    `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/rematch`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) {
    return { rematchRoomId: null, room: null, offline: res.offline, error: res.error };
  }
  return {
    ...extractRematchResponse(res.data, normalizeSkyGardenRoomSnapshot),
    offline: false,
  };
}

export function subscribeSkyGardenRoomStream(
  roomId: string,
  handlers: ArcadeRoomStreamHandlers<SkyGardenRoomSnapshot>,
): () => void {
  return subscribeArcadeSse<SkyGardenRoomSnapshot>({
    streamPath: `${SKYGARDEN_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeSkyGardenRoomSnapshot,
    refetchRoom: () =>
      getSkyGardenRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'SkyGarden SSE',
  });
}

export async function submitSkyGardenSoloMatch(
  payload: SkyGardenSoloSubmitPayload,
  options?: ArcadeApiCallOptions,
): Promise<{ result: SkyGardenSoloSubmitResponse | null; offline: boolean }> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/solo`, {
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
      eloBefore: typeof rec.eloBefore === 'number' ? rec.eloBefore : undefined,
      eloAfter: typeof rec.eloAfter === 'number' ? rec.eloAfter : undefined,
      eloDelta: typeof rec.eloDelta === 'number' ? rec.eloDelta : 0,
      verifiedResult: normalizeVerifiedResult(rec.verifiedResult),
    },
    offline: false,
  };
}

export type SkyGardenLeaderboardSort =
  | 'elo'
  | 'wins'
  | 'best_prosperity'
  | 'total_harvests'
  | 'hybrids_bred'
  | 'airships_launched';

export async function fetchSkyGardenLeaderboard(
  params?: {
    filter?: 'all' | 'registered' | 'member' | 'guest';
    mode?: 'all' | SkyGardenMode;
    sort?: SkyGardenLeaderboardSort;
    search?: string;
    limit?: number;
    offset?: number;
  },
  options?: ArcadeApiCallOptions,
): Promise<{
  entries: SkyGardenLeaderboardEntry[];
  total: number;
  myEntry: SkyGardenLeaderboardEntry | null;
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
    `${SKYGARDEN_API_PREFIX}/leaderboard${query ? `?${query}` : ''}`,
    { options },
  );
  if (!res.ok) {
    return { entries: [], total: 0, myEntry: null, offline: res.offline };
  }
  return { ...normalizeSkyGardenLeaderboard(res.data), offline: false };
}

export async function fetchSkyGardenHistory(
  options?: ArcadeApiCallOptions,
): Promise<{ items: SkyGardenMatchHistoryItem[]; offline: boolean }> {
  const res = await arcadeFetch(`${SKYGARDEN_API_PREFIX}/history`, { options });
  if (!res.ok) return { items: [], offline: res.offline };
  return { items: normalizeSkyGardenHistory(res.data), offline: false };
}
