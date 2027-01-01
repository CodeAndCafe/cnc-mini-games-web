import {
  normalizeBomberHistory,
  normalizeBomberLeaderboard,
  normalizeBomberRoomSnapshot,
} from '@/lib/minigame/bomber/backendAdapter';
import type {
  BomberActionPayload,
  BomberCharacterId,
  BomberDifficulty,
  BomberLeaderboardEntry,
  BomberMatchHistoryItem,
  BomberRoomSnapshot,
  BomberRunCompletePayload,
  BomberRunCompleteResponse,
  BomberRunStartResponse,
  CreateBomberRoomRequest,
  UpdateBomberRoomConfigRequest,
} from '@/lib/minigame/bomber/types';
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
import { normalizeVerifiedResult } from '@/lib/minigame/verifier/types';

const BOMBER_API_PREFIX = '/api/minigames/bomber';

export function getBomberRoomLeavePath(roomId: string): string {
  return `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/leave`;
}

export async function listBomberRooms(
  options?: ArcadeApiCallOptions,
): Promise<{ rooms: BomberRoomSnapshot[]; offline: boolean }> {
  const res = await arcadeFetch(`${BOMBER_API_PREFIX}/rooms`, { options });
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
    .map((item) => normalizeBomberRoomSnapshot(item))
    .filter((r): r is BomberRoomSnapshot => r !== null);
  return { rooms, offline: false };
}

export async function createBomberRoom(
  req: CreateBomberRoomRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BomberRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${BOMBER_API_PREFIX}/rooms`, {
    method: 'POST',
    body: req,
    options,
  });
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeBomberRoomSnapshot(res.data), offline: false };
}

export async function getBomberRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BomberRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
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
    room: normalizeBomberRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function joinBomberRoom(
  codeOrId: string,
  body: { characterId: BomberCharacterId; password?: string },
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BomberRoomSnapshot | null;
  offline: boolean;
  status?: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(codeOrId)}/join`,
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
    room: normalizeBomberRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateBomberRoomConfig(
  roomId: string,
  patch: UpdateBomberRoomConfigRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BomberRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: patch, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeBomberRoomSnapshot(res.data), offline: false };
}

export async function startBomberRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
  fillWithBots = true,
): Promise<{ room: BomberRoomSnapshot | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: { fillWithBots }, options },
  );
  if (!res.ok) {
    return { room: null, offline: res.offline, error: res.error };
  }
  return { room: normalizeBomberRoomSnapshot(res.data), offline: false };
}

export async function submitBomberAction(
  roomId: string,
  action: BomberActionPayload,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: BomberRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: action, options, timeoutMs: 4000 },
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
    room: normalizeBomberRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function leaveBomberRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ ok: boolean; offline: boolean }> {
  const res = await arcadeFetch(getBomberRoomLeavePath(roomId), {
    method: 'POST',
    body: {},
    options,
  });
  return { ok: res.ok, offline: res.offline };
}

export async function deleteBomberRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  return deleteArcadeRoom(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}`,
    options,
  );
}

export async function rematchBomberRoom(
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<RematchApiResult<BomberRoomSnapshot>> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/rematch`,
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
    normalizeBomberRoomSnapshot,
  );
  return { ...extracted, offline: false };
}

export function subscribeBomberRoomStream(
  roomId: string,
  handlers: ArcadeRoomStreamHandlers<BomberRoomSnapshot>,
): () => void {
  return subscribeArcadeSse<BomberRoomSnapshot>({
    streamPath: `${BOMBER_API_PREFIX}/rooms/${encodeURIComponent(roomId)}/stream`,
    handlers,
    normalizeRoom: normalizeBomberRoomSnapshot,
    refetchRoom: () =>
      getBomberRoom(roomId, {
        authToken: handlers.authToken,
        guestToken: handlers.guestToken,
      }),
    errorLabel: 'Bomber SSE',
  });
}

export async function startBomberRun(
  req: {
    mode: 'campaign' | 'survival';
    stage: number;
    characterId: BomberCharacterId;
    difficulty: BomberDifficulty;
  },
  options?: ArcadeApiCallOptions,
): Promise<{ run: BomberRunStartResponse | null; offline: boolean }> {
  const res = await arcadeFetch(`${BOMBER_API_PREFIX}/runs`, {
    method: 'POST',
    body: req,
    options,
    timeoutMs: 5000,
  });
  if (!res.ok || !res.data || typeof res.data !== 'object') {
    return { run: null, offline: res.offline };
  }
  const rec = res.data as Record<string, unknown>;
  const runId = typeof rec.runId === 'string' ? rec.runId : '';
  if (!runId) return { run: null, offline: false };
  return {
    run: {
      runId,
      seed: typeof rec.seed === 'number' ? rec.seed : 1337,
      mode: rec.mode === 'survival' ? 'survival' : 'campaign',
      stage: typeof rec.stage === 'number' ? rec.stage : req.stage,
      startedAt:
        typeof rec.startedAt === 'string'
          ? rec.startedAt
          : new Date().toISOString(),
      expiresAt:
        typeof rec.expiresAt === 'string'
          ? rec.expiresAt
          : new Date().toISOString(),
    },
    offline: false,
  };
}

export async function completeBomberRun(
  runId: string,
  payload: BomberRunCompletePayload,
  options?: ArcadeApiCallOptions,
): Promise<{ result: BomberRunCompleteResponse | null; offline: boolean }> {
  const res = await arcadeFetch(
    `${BOMBER_API_PREFIX}/runs/${encodeURIComponent(runId)}/complete`,
    {
      method: 'POST',
      body: payload,
      options,
      timeoutMs: 7000,
    },
  );
  if (!res.ok || !res.data || typeof res.data !== 'object') {
    return { result: null, offline: res.offline };
  }
  const rec = res.data as Record<string, unknown>;
  return {
    result: {
      matchId: typeof rec.matchId === 'string' ? rec.matchId : runId,
      score: typeof rec.score === 'number' ? rec.score : 0,
      eloDelta: typeof rec.eloDelta === 'number' ? rec.eloDelta : 0,
      verifiedResult: normalizeVerifiedResult(rec.verifiedResult),
    },
    offline: false,
  };
}

export async function fetchBomberLeaderboard(
  params?: {
    filter?: 'all' | 'registered' | 'member' | 'guest';
    mode?: 'all' | 'campaign' | 'ai_battle' | 'online_pvp' | 'survival';
    sort?:
      | 'elo'
      | 'wins'
      | 'campaign'
      | 'survival'
      | 'kills'
      | 'boss_kills'
      | 'easter_eggs'
      | 'best_score'
      | 'best_streak';
    search?: string;
    limit?: number;
    offset?: number;
  },
  options?: ArcadeApiCallOptions,
): Promise<{
  entries: BomberLeaderboardEntry[];
  total: number;
  myEntry: BomberLeaderboardEntry | null;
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
    `${BOMBER_API_PREFIX}/leaderboard${query ? `?${query}` : ''}`,
    { options },
  );
  if (!res.ok) {
    return { entries: [], total: 0, myEntry: null, offline: res.offline };
  }
  return { ...normalizeBomberLeaderboard(res.data), offline: false };
}

export async function fetchBomberHistory(
  options?: ArcadeApiCallOptions,
): Promise<{ items: BomberMatchHistoryItem[]; offline: boolean }> {
  const res = await arcadeFetch(`${BOMBER_API_PREFIX}/history`, { options });
  if (!res.ok) {
    return { items: [], offline: res.offline };
  }
  return { items: normalizeBomberHistory(res.data), offline: false };
}
