import { normalizeGunnyRoomSnapshot } from '@/lib/minigame/gunny/backendAdapter';
import type {
  AvatarId,
  BossId,
  GunnyBotDifficulty,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyRoomSnapshot,
  GunnyTeam,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { normalizeRoomSnapshot } from '@/lib/minigame/monopoly/backendAdapter';
import type {
  BotDifficulty,
  GameMode,
  GameRulesConfig,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import {
  isValidMiniGameSlug,
  MINIGAME_CATALOG,
  type MiniGameSlug,
} from '@/lib/minigame/registry';
import {
  type ArcadeApiCallOptions,
  arcadeFetch,
  buildArcadeHeaders,
  createSseParser,
  type ParsedSseFrame,
  resolveApiBaseUrl,
} from '@/lib/minigame/shared/transport';

const API_BASE = '/api/minigames';

export interface ArcadeGameLobbyCounts {
  openRooms: number;
  activeRooms: number;
  playersOnline: number;
}

export interface ArcadeMyRoomItem {
  game: MiniGameSlug;
  roomId: string;
  roomCode: string;
  name: string;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  isHost: boolean;
  hasPassword: boolean;
}

export interface ArcadeLobbySummary {
  updatedAt: string;
  totalOpenRooms: number;
  totalOnlinePlayers: number;
  games: Record<MiniGameSlug, ArcadeGameLobbyCounts>;
  myRooms: ArcadeMyRoomItem[];
}

export interface QuickJoinRequestBody {
  mode?: string;
  maxPlayers?: number;
  tokenId?: string;
  weaponId?: string;
  avatarId?: string;
  characterId?: string;
  mapId?: string;
  boardTheme?: string;
  tableTheme?: string;
  createIfNone?: boolean;
}

export interface QuickJoinResult<TRoom> {
  room: TRoom | null;
  joined: boolean;
  created: boolean;
  offline: boolean;
  notFound?: boolean;
  status?: number;
  error?: string;
}

export interface UpdateMonopolyRoomConfigRequest {
  name?: string;
  mode?: GameMode;
  maxPlayers?: number;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
  botDifficulty?: BotDifficulty;
  rules?: Partial<GameRulesConfig>;
  tokenId?: TokenId;
  ready?: boolean;
}

export interface UpdateGunnyRoomConfigRequest {
  name?: string;
  isPrivate?: boolean;
  password?: string;
  clearPassword?: boolean;
  maxPlayers?: number;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  botDifficulty?: GunnyBotDifficulty;
  bossRushCount?: 3 | 5;
  mapId?: MapId;
  bossId?: BossId;
  weaponId?: WeaponId;
  avatarId?: AvatarId;
  team?: GunnyTeam;
  ready?: boolean;
}

function asRec(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return raw as Record<string, unknown>;
}

function asNonNegInt(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  return fallback;
}

export function createEmptyArcadeLobbySummary(): ArcadeLobbySummary {
  const games = {} as Record<MiniGameSlug, ArcadeGameLobbyCounts>;
  for (const entry of MINIGAME_CATALOG) {
    games[entry.slug] = {
      openRooms: 0,
      activeRooms: 0,
      playersOnline: 0,
    };
  }
  return {
    updatedAt: '',
    totalOpenRooms: 0,
    totalOnlinePlayers: 0,
    games,
    myRooms: [],
  };
}

export function normalizeArcadeLobbySummary(
  raw: unknown,
): ArcadeLobbySummary | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const r = asRec(outer.summary) ?? asRec(outer.data) ?? outer;
  if (!r) return null;

  const hasSummaryFields =
    asRec(r.games) !== null ||
    Array.isArray(r.myRooms) ||
    Array.isArray(r.my_rooms) ||
    typeof r.totalOpenRooms === 'number' ||
    typeof r.total_open_rooms === 'number';
  if (!hasSummaryFields) return null;

  const base = createEmptyArcadeLobbySummary();
  const gamesRec = asRec(r.games);
  let sumOpen = 0;
  let sumPlayers = 0;

  if (gamesRec) {
    for (const entry of MINIGAME_CATALOG) {
      const g = asRec(gamesRec[entry.slug]);
      if (!g) continue;
      const openRooms = asNonNegInt(g.openRooms ?? g.open_rooms, 0);
      const activeRooms = asNonNegInt(g.activeRooms ?? g.active_rooms, 0);
      const playersOnline = asNonNegInt(
        g.playersOnline ?? g.players_online,
        0,
      );
      base.games[entry.slug] = { openRooms, activeRooms, playersOnline };
      sumOpen += openRooms;
      sumPlayers += playersOnline;
    }
  }

  const rawMyRooms = Array.isArray(r.myRooms)
    ? r.myRooms
    : Array.isArray(r.my_rooms)
      ? r.my_rooms
      : [];
  const myRooms: ArcadeMyRoomItem[] = [];
  for (const item of rawMyRooms) {
    const rec = asRec(item);
    if (!rec) continue;
    const rawGame = String(rec.game ?? '')
      .trim()
      .toLowerCase();
    if (!isValidMiniGameSlug(rawGame)) continue;
    const roomId = String(rec.roomId ?? rec.room_id ?? rec.id ?? '').trim();
    const roomCode = String(
      rec.roomCode ?? rec.room_code ?? rec.code ?? '',
    )
      .trim()
      .toUpperCase();
    if (!roomId && !roomCode) continue;
    const statusRaw = String(rec.status ?? 'waiting').trim().toLowerCase();
    const status: ArcadeMyRoomItem['status'] =
      statusRaw === 'playing' || statusRaw === 'finished'
        ? statusRaw
        : 'waiting';
    myRooms.push({
      game: rawGame,
      roomId: roomId || roomCode,
      roomCode: roomCode || roomId.slice(0, 6).toUpperCase(),
      name: String(rec.name ?? '').trim(),
      status,
      playerCount: asNonNegInt(rec.playerCount ?? rec.player_count, 1),
      maxPlayers: Math.max(2, asNonNegInt(rec.maxPlayers ?? rec.max_players, 4)),
      isHost: Boolean(rec.isHost ?? rec.is_host),
      hasPassword: Boolean(rec.hasPassword ?? rec.has_password),
    });
  }

  return {
    updatedAt:
      typeof r.updatedAt === 'string'
        ? r.updatedAt
        : typeof r.updated_at === 'string'
          ? r.updated_at
          : new Date().toISOString(),
    totalOpenRooms: asNonNegInt(
      r.totalOpenRooms ?? r.total_open_rooms,
      sumOpen,
    ),
    totalOnlinePlayers: asNonNegInt(
      r.totalOnlinePlayers ?? r.total_online_players,
      sumPlayers,
    ),
    games: base.games,
    myRooms,
  };
}

export async function fetchArcadeLobbySummary(
  options?: ArcadeApiCallOptions,
): Promise<{
  summary: ArcadeLobbySummary;
  offline: boolean;
  unsupported: boolean;
}> {
  const res = await arcadeFetch(`${API_BASE}/lobby`, {
    method: 'GET',
    options,
    timeoutMs: 8000,
  });
  if (!res.ok) {
    return {
      summary: createEmptyArcadeLobbySummary(),
      offline: res.offline,
      unsupported: res.status === 404 || res.status === 405 || res.status === 501,
    };
  }
  const normalized = normalizeArcadeLobbySummary(res.data);
  return {
    summary: normalized ?? createEmptyArcadeLobbySummary(),
    offline: false,
    unsupported: false,
  };
}

export interface ArcadeLobbyStreamHandlers {
  onUpdate: (summary: ArcadeLobbySummary | null) => void;
  onUnsupported?: () => void;
  authToken?: string;
  guestToken?: string;
}

/**
 * Subscribes to `/api/minigames/lobby/stream` SSE for live hub counts,
 * `myRooms` updates, and open-room refresh triggers. Automatically pauses
 * when the browser tab is hidden and gracefully stops if an older backend
 * returns 404/405/501.
 */
export function subscribeArcadeLobbyStream(
  handlers: ArcadeLobbyStreamHandlers,
): () => void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return () => {};
  }

  let closed = false;
  let unsupported = false;
  let activeAbort: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const stopActive = () => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeAbort) {
      activeAbort.abort();
      activeAbort = null;
    }
  };

  const scheduleReconnect = () => {
    if (closed || unsupported || reconnectTimer !== null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const delayMs = Math.min(20_000, 1_500 * Math.pow(2, attempt));
    attempt = Math.min(attempt + 1, 5);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delayMs);
  };

  const handleFrame = (frame: ParsedSseFrame) => {
    if (closed) return;
    if (
      frame.event !== 'lobby_update' &&
      frame.event !== 'connected' &&
      frame.event !== 'snapshot' &&
      frame.event !== 'message'
    ) {
      return;
    }
    if (!frame.data) {
      handlers.onUpdate(null);
      return;
    }
    try {
      const parsed = JSON.parse(frame.data) as unknown;
      const normalized = normalizeArcadeLobbySummary(parsed);
      handlers.onUpdate(normalized);
    } catch {
      handlers.onUpdate(null);
    }
  };

  const connect = async () => {
    if (closed || unsupported) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const base = resolveApiBaseUrl();
    const url = `${base}${API_BASE}/lobby/stream`;
    const headers = buildArcadeHeaders(
      { authToken: handlers.authToken, guestToken: handlers.guestToken },
      { Accept: 'text/event-stream', 'Cache-Control': 'no-cache' },
    );

    const controller = new AbortController();
    activeAbort = controller;

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        credentials: 'include',
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        if (
          res.status === 404 ||
          res.status === 405 ||
          res.status === 501
        ) {
          unsupported = true;
          handlers.onUnsupported?.();
          return;
        }
        scheduleReconnect();
        return;
      }

      attempt = 0;
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      const parser = createSseParser(handleFrame);

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done || closed) break;
          if (value) {
            parser.push(decoder.decode(value, { stream: true }));
          }
        }
      } finally {
        reader.releaseLock();
      }

      scheduleReconnect();
    } catch {
      if (!closed && !unsupported) {
        scheduleReconnect();
      }
    } finally {
      if (activeAbort === controller) {
        activeAbort = null;
      }
    }
  };

  const onVisibilityChange = () => {
    if (closed || unsupported) return;
    if (typeof document !== 'undefined' && document.hidden) {
      stopActive();
      return;
    }
    attempt = 0;
    if (!activeAbort) {
      void connect();
    }
  };

  const hasDocListener =
    typeof document !== 'undefined' &&
    typeof document.addEventListener === 'function';
  if (hasDocListener) {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  void connect();

  return () => {
    closed = true;
    stopActive();
    if (hasDocListener) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

export interface QuickJoinFallbackCandidate {
  roomCode: string;
  status: string;
  isPrivate?: boolean;
  hasPassword?: boolean;
  playerCount: number;
  maxPlayers: number;
}

export async function quickJoinRoom<TRoom>(
  game: MiniGameSlug,
  body: QuickJoinRequestBody,
  normalizeRoom: (raw: unknown) => TRoom | null,
  options?: ArcadeApiCallOptions & {
    fallback?: {
      listOpenCandidates: () => Promise<{
        candidates: QuickJoinFallbackCandidate[];
        offline: boolean;
      }>;
      joinByCode: (
        roomCode: string,
      ) => Promise<{ room: TRoom | null; offline: boolean; error?: string }>;
    };
  },
): Promise<QuickJoinResult<TRoom>> {
  const res = await arcadeFetch(`${API_BASE}/${game}/rooms/quick-join`, {
    method: 'POST',
    body,
    options,
  });

  if (res.ok) {
    const rec = asRec(res.data);
    const room = normalizeRoom(rec?.room ?? res.data);
    if (room) {
      return {
        room,
        joined: Boolean(rec?.joined ?? true),
        created: Boolean(rec?.created ?? false),
        offline: false,
        status: res.status,
      };
    }
  }

  // Graceful fallback ONLY when running against an older backend lacking /quick-join
  const structuredNotFound =
    res.status === 404 &&
    asRec(res.data) !== null &&
    typeof res.error === 'string' &&
    res.error.toLowerCase().includes('phòng');
  const isRouteMissing =
    !structuredNotFound &&
    (res.status === 404 || res.status === 405 || res.status === 501) &&
    Boolean(options?.fallback);
  if (isRouteMissing && options?.fallback) {
    const listed = await options.fallback.listOpenCandidates();
    if (listed.offline) {
      return {
        room: null,
        joined: false,
        created: false,
        offline: true,
        status: 0,
        error: 'Máy chủ phòng Online hiện chưa sẵn sàng.',
      };
    }
    const open = listed.candidates.find(
      (c) =>
        c.status === 'waiting' &&
        !c.isPrivate &&
        !c.hasPassword &&
        c.playerCount < c.maxPlayers,
    );
    if (!open) {
      return {
        room: null,
        joined: false,
        created: false,
        offline: false,
        notFound: true,
        status: 404,
        error: 'Hiện chưa có phòng công khai nào đang chờ. Hãy tạo phòng mới!',
      };
    }
    const joinedRes = await options.fallback.joinByCode(open.roomCode);
    if (joinedRes.room) {
      return {
        room: joinedRes.room,
        joined: true,
        created: false,
        offline: false,
        status: 200,
      };
    }
    return {
      room: null,
      joined: false,
      created: false,
      offline: joinedRes.offline,
      error: joinedRes.error,
    };
  }

  return {
    room: null,
    joined: false,
    created: false,
    offline: res.offline,
    notFound: res.status === 404,
    status: res.status,
    error:
      res.status === 404
        ? 'Hiện chưa có phòng công khai nào đang chờ. Hãy tạo phòng mới!'
        : res.error,
  };
}

export async function toggleRoomReady<TRoom>(
  game: MiniGameSlug,
  roomId: string,
  ready: boolean,
  normalizeRoom: (raw: unknown) => TRoom | null,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: TRoom | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/ready`,
    {
      method: 'POST',
      body: { ready },
      options,
    },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      status: res.status,
      error: res.error || 'Không thể cập nhật trạng thái sẵn sàng lúc này.',
    };
  }
  return {
    room: normalizeRoom(res.data),
    offline: false,
    status: res.status,
  };
}

export async function kickRoomPlayer<TRoom>(
  game: MiniGameSlug,
  roomId: string,
  actorId: string,
  normalizeRoom: (raw: unknown) => TRoom | null,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: TRoom | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/kick`,
    {
      method: 'POST',
      body: { actorId },
      options,
    },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      status: res.status,
      error: res.error || 'Không thể mời người chơi này ra khỏi phòng.',
    };
  }
  return {
    room: normalizeRoom(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateMonopolyRoomConfig(
  roomId: string,
  body: UpdateMonopolyRoomConfigRequest,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: RoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE}/monopoly/rooms/${encodeURIComponent(roomId)}/config`,
    {
      method: 'POST',
      body,
      options,
    },
  );
  if (!res.ok) {
    return {
      room: null,
      offline: res.offline,
      status: res.status,
      error: res.error || 'Không thể cập nhật cấu hình phòng lúc này.',
    };
  }
  return {
    room: normalizeRoomSnapshot(res.data),
    offline: false,
    status: res.status,
  };
}

export async function updateGunnyRoomConfig(
  roomId: string,
  body: UpdateGunnyRoomConfigRequest,
  options?: ArcadeApiCallOptions,
): Promise<{
  room: GunnyRoomSnapshot | null;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE}/gunny/rooms/${encodeURIComponent(roomId)}/config`,
    {
      method: 'POST',
      body,
      options,
    },
  );
  if (res.ok) {
    return {
      room: normalizeGunnyRoomSnapshot(res.data),
      offline: false,
      status: res.status,
    };
  }

  // Graceful fallback to legacy /loadout on older backend deployments
  if (res.status === 404 || res.status === 405 || res.status === 501) {
    const legacy = await arcadeFetch(
      `${API_BASE}/gunny/rooms/${encodeURIComponent(roomId)}/loadout`,
      {
        method: 'POST',
        body,
        options,
      },
    );
    if (legacy.ok) {
      return {
        room: normalizeGunnyRoomSnapshot(legacy.data),
        offline: false,
        status: legacy.status,
      };
    }
    return {
      room: null,
      offline: legacy.offline,
      status: legacy.status,
      error: legacy.error || 'Không thể cập nhật cấu hình phòng Gunny.',
    };
  }

  return {
    room: null,
    offline: res.offline,
    status: res.status,
    error: res.error || 'Không thể cập nhật cấu hình phòng Gunny.',
  };
}
