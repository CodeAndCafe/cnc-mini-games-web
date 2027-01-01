import type {
  BoardAIDifficulty,
  BoardGameSlug,
  BoardLeaderboardEntry,
  BoardMatchHistoryItem,
  BoardMatchOutcome,
  BoardRoomPlayerDTO,
  BoardRoomSnapshotDTO,
} from '@/lib/minigame/board/boardTypes';
import {
  kickRoomPlayer,
  type QuickJoinResult,
  quickJoinRoom,
  toggleRoomReady,
} from '@/lib/minigame/shared/lobbyApi';
import {
  type ArcadeApiCallOptions,
  arcadeFetch,
  buildArcadeHeaders,
  createSseParser,
  type ParsedSseFrame,
  resolveApiBaseUrl,
} from '@/lib/minigame/shared/transport';

const API_BASE = '/api/minigames';

type AnyRec = Record<string, unknown>;

function asRec(raw: unknown): AnyRec | null {
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as AnyRec)
    : null;
}

function asStr(raw: unknown, fallback = ''): string {
  return typeof raw === 'string' ? raw : fallback;
}

function asNum(raw: unknown, fallback = 0): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function normalizePlayer(raw: unknown, idx: number): BoardRoomPlayerDTO | null {
  const r = asRec(raw);
  if (!r) return null;
  const actorId = asStr(r.actorId ?? r.id).trim();
  if (!actorId) return null;
  const pType = asStr(r.playerType);
  return {
    actorId,
    displayName: asStr(r.displayName, 'Kỳ Thủ'),
    avatarUrl: asStr(r.avatarUrl),
    playerType:
      pType === 'user' || pType === 'bot' ? pType : 'guest',
    isHost: Boolean(r.isHost),
    isBot: Boolean(r.isBot) || pType === 'bot',
    isReady: Boolean(r.isReady ?? r.ready),
    seatIndex: Math.max(0, Math.floor(asNum(r.seatIndex, idx))),
    seatSide: asStr(r.seatSide, `p${idx}`),
    timeLeftMs: Math.max(0, Math.floor(asNum(r.timeLeftMs, 0))),
    score: Math.floor(asNum(r.score, 0)),
    connected: r.connected !== false,
  };
}

function normalizeOutcome(raw: unknown): BoardMatchOutcome | null {
  const r = asRec(raw);
  if (!r || !r.finished) return null;
  return {
    finished: true,
    winnerSeat: Math.floor(asNum(r.winnerSeat, -1)),
    winnerSide: asStr(r.winnerSide, 'draw'),
    reason: asStr(r.reason, 'finished'),
    scores: Array.isArray(r.scores) ? r.scores.map((x) => Math.floor(asNum(x, 0))) : [],
    summaryText: asStr(r.summaryText, 'Trận đấu đã kết thúc.'),
  };
}

export function normalizeBoardRoomSnapshot(
  game: BoardGameSlug,
  raw: unknown,
): BoardRoomSnapshotDTO | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const r = asRec(outer.room) ?? asRec(outer.data) ?? outer;
  if (!r) return null;
  const id = asStr(r.id ?? r.roomId).trim();
  if (!id) return null;
  const statusRaw = asStr(r.status, 'waiting');
  const status: BoardRoomSnapshotDTO['status'] =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';
  const rawPlayers = Array.isArray(r.players) ? r.players : [];
  const players = rawPlayers
    .map((p, idx) => normalizePlayer(p, idx))
    .filter((p): p is BoardRoomPlayerDTO => p !== null);

  const diffRaw = asStr(r.aiDifficulty, 'medium');
  const aiDifficulty: BoardAIDifficulty =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

  return {
    game: (asStr(r.game) as BoardGameSlug) || game,
    id,
    roomCode: asStr(r.roomCode ?? r.code, id).toUpperCase(),
    roomName: asStr(r.roomName ?? r.name, `Phòng ${id}`),
    status,
    hostActorId: asStr(r.hostActorId),
    myActorId: asStr(r.myActorId),
    mySeatIndex: Math.floor(asNum(r.mySeatIndex, -1)),
    hasPassword: Boolean(r.hasPassword),
    isPrivate: Boolean(r.isPrivate),
    mode: asStr(r.mode, 'rapid'),
    boardTheme: asStr(r.boardTheme),
    aiDifficulty,
    maxPlayers: Math.max(2, Math.floor(asNum(r.maxPlayers, 2))),
    timeControlSec: Math.max(0, Math.floor(asNum(r.timeControlSec, 600))),
    incrementSec: Math.max(0, Math.floor(asNum(r.incrementSec, 5))),
    boardSize: Math.floor(asNum(r.boardSize, 9)),
    komi: asNum(r.komi, 6.5),
    targetScore: Math.floor(asNum(r.targetScore, 100)),
    dominoMode: asStr(r.dominoMode) === 'block' ? 'block' : 'draw',
    version: Math.max(1, Math.floor(asNum(r.version, 1))),
    players,
    state: r.state ?? null,
    outcome: normalizeOutcome(r.outcome),
    updatedAt: asStr(r.updatedAt, new Date().toISOString()),
  };
}

export async function listBoardRooms(
  game: BoardGameSlug,
  options?: ArcadeApiCallOptions,
): Promise<{ rooms: BoardRoomSnapshotDTO[]; offline: boolean }> {
  const res = await arcadeFetch(`${API_BASE}/${game}/rooms`, {
    method: 'GET',
    options,
  });
  if (!res.ok) return { rooms: [], offline: res.offline };
  const outer = asRec(res.data);
  const arr = Array.isArray(outer?.rooms)
    ? outer.rooms
    : Array.isArray(outer?.data)
      ? outer.data
      : Array.isArray(res.data)
        ? res.data
        : [];
  const rooms = arr
    .map((item) => normalizeBoardRoomSnapshot(game, item))
    .filter((x): x is BoardRoomSnapshotDTO => x !== null);
  return { rooms, offline: false };
}

export interface CreateBoardRoomRequest {
  roomName?: string;
  mode: string;
  boardTheme: string;
  aiDifficulty: BoardAIDifficulty;
  maxPlayers: number;
  timeControlSec: number;
  incrementSec: number;
  boardSize?: number;
  komi?: number;
  targetScore?: number;
  dominoMode?: 'draw' | 'block';
  isPrivate?: boolean;
  password?: string;
}

export async function createBoardRoom(
  game: BoardGameSlug,
  body: CreateBoardRoomRequest,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(`${API_BASE}/${game}/rooms`, {
    method: 'POST',
    body,
    options,
  });
  if (!res.ok) return { room: null, offline: res.offline, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data), offline: false };
}

export async function joinBoardRoom(
  game: BoardGameSlug,
  codeOrId: string,
  password?: string,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; offline: boolean; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(codeOrId.trim().toUpperCase())}/join`,
    {
      method: 'POST',
      body: password ? { password } : {},
      options,
    },
  );
  if (!res.ok) return { room: null, offline: res.offline, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data), offline: false };
}

export async function quickJoinBoardRoom(
  game: BoardGameSlug,
  mode: string,
  boardTheme: string,
  options?: ArcadeApiCallOptions,
): Promise<QuickJoinResult<BoardRoomSnapshotDTO>> {
  return quickJoinRoom<BoardRoomSnapshotDTO>(
    game,
    { mode, boardTheme },
    (raw) => normalizeBoardRoomSnapshot(game, raw),
    options,
  );
}

export async function leaveBoardRoom(
  game: BoardGameSlug,
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<void> {
  await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/leave`,
    { method: 'POST', body: {}, options },
  );
}

export async function deleteBoardRoom(
  game: BoardGameSlug,
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{
  ok: boolean;
  notFound: boolean;
  offline: boolean;
  status: number;
  error?: string;
}> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}`,
    { method: 'DELETE', options },
  );
  return {
    ok: res.ok,
    notFound: res.status === 404,
    offline: res.offline,
    status: res.status,
    error: res.error,
  };
}

export async function updateBoardRoomConfig(
  game: BoardGameSlug,
  roomId: string,
  patch: Partial<CreateBoardRoomRequest>,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/config`,
    { method: 'POST', body: patch, options },
  );
  if (!res.ok) return { room: null, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data) };
}

export async function toggleBoardRoomReady(
  game: BoardGameSlug,
  roomId: string,
  ready: boolean,
  options?: ArcadeApiCallOptions,
) {
  return toggleRoomReady<BoardRoomSnapshotDTO>(
    game,
    roomId,
    ready,
    (raw) => normalizeBoardRoomSnapshot(game, raw),
    options,
  );
}

export async function kickBoardRoomPlayer(
  game: BoardGameSlug,
  roomId: string,
  actorId: string,
  options?: ArcadeApiCallOptions,
) {
  return kickRoomPlayer<BoardRoomSnapshotDTO>(
    game,
    roomId,
    actorId,
    (raw) => normalizeBoardRoomSnapshot(game, raw),
    options,
  );
}

export async function startBoardRoom(
  game: BoardGameSlug,
  roomId: string,
  fillWithBots = false,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/start`,
    { method: 'POST', body: { fillWithBots }, options },
  );
  if (!res.ok) return { room: null, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data) };
}

export async function postBoardRoomAction(
  game: BoardGameSlug,
  roomId: string,
  type: string,
  payload: Record<string, unknown> = {},
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/action`,
    { method: 'POST', body: { type, payload }, options },
  );
  if (!res.ok) return { room: null, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data) };
}

export async function stepBoardRoomAI(
  game: BoardGameSlug,
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/step-ai`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) return { room: null, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data) };
}

export async function rematchBoardRoom(
  game: BoardGameSlug,
  roomId: string,
  options?: ArcadeApiCallOptions,
): Promise<{ room: BoardRoomSnapshotDTO | null; error?: string }> {
  const res = await arcadeFetch(
    `${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/rematch`,
    { method: 'POST', body: {}, options },
  );
  if (!res.ok) return { room: null, error: res.error };
  return { room: normalizeBoardRoomSnapshot(game, res.data) };
}

export interface RecordBoardSoloMatchInput {
  mode: string;
  aiDifficulty: BoardAIDifficulty;
  result: 'win' | 'loss' | 'draw';
  reason: string;
  movesCount: number;
  durationSec: number;
  score?: number;
}

export function buildBoardSoloRecordPayload(body: RecordBoardSoloMatchInput) {
  return {
    ...body,
    outcome: body.result,
    won: body.result === 'win',
    draw: body.result === 'draw',
    movesPlayed: body.movesCount,
    durationSeconds: body.durationSec,
  };
}

export async function recordBoardSoloMatch(
  game: BoardGameSlug,
  body: RecordBoardSoloMatchInput,
  options?: ArcadeApiCallOptions,
): Promise<{ ok: boolean; eloDelta?: number }> {
  const res = await arcadeFetch(`${API_BASE}/${game}/solo/record`, {
    method: 'POST',
    body: buildBoardSoloRecordPayload(body),
    options,
  });
  if (!res.ok) return { ok: false };
  const rec = asRec(res.data);
  return { ok: true, eloDelta: Math.round(asNum(rec?.eloDelta, 0)) };
}

export async function fetchBoardLeaderboard(
  game: BoardGameSlug,
  options?: ArcadeApiCallOptions & { limit?: number },
): Promise<{ entries: BoardLeaderboardEntry[]; offline: boolean }> {
  const qs = new URLSearchParams({ limit: String(options?.limit ?? 30) });
  const res = await arcadeFetch(`${API_BASE}/${game}/leaderboard?${qs.toString()}`, {
    method: 'GET',
    options,
  });
  if (!res.ok) return { entries: [], offline: res.offline };
  const outer = asRec(res.data);
  const rawList = Array.isArray(outer?.entries)
    ? outer.entries
    : Array.isArray(outer?.leaderboard)
      ? outer.leaderboard
      : Array.isArray(res.data)
        ? res.data
        : [];
  const entries: BoardLeaderboardEntry[] = rawList
    .map((item, idx) => {
      const r = asRec(item);
      if (!r) return null;
      const matches = Math.max(0, Math.floor(asNum(r.matches ?? r.gamesPlayed, 0)));
      const wins = Math.max(0, Math.floor(asNum(r.wins, 0)));
      const draws = Math.max(0, Math.floor(asNum(r.draws, 0)));
      const losses = Math.max(0, Math.floor(asNum(r.losses, Math.max(0, matches - wins - draws))));
      return {
        rank: Math.max(1, Math.floor(asNum(r.rank, idx + 1))),
        actorId: asStr(r.actorId ?? r.playerId ?? r.id, `p-${idx}`),
        displayName: asStr(r.displayName, 'Kỳ Thủ'),
        playerType: asStr(r.playerType) === 'user' ? 'user' : 'guest',
        elo: Math.round(asNum(r.elo ?? r.eloRating, 1200)),
        peakElo: Math.round(asNum(r.peakElo ?? r.elo, 1200)),
        matches,
        wins,
        losses,
        draws,
        winRate: matches > 0 ? Math.round((wins / matches) * 100) : 0,
        bestStreak: Math.max(0, Math.floor(asNum(r.bestStreak, 0))),
      };
    })
    .filter((x): x is BoardLeaderboardEntry => x !== null);
  return { entries, offline: false };
}

export async function fetchBoardHistory(
  game: BoardGameSlug,
  options?: ArcadeApiCallOptions,
): Promise<{ items: BoardMatchHistoryItem[]; offline: boolean }> {
  const res = await arcadeFetch(`${API_BASE}/${game}/history?limit=12`, {
    method: 'GET',
    options,
  });
  if (!res.ok) return { items: [], offline: res.offline };
  const outer = asRec(res.data);
  const arr = Array.isArray(outer?.history)
    ? outer.history
    : Array.isArray(outer?.matches)
      ? outer.matches
      : [];
  const items: BoardMatchHistoryItem[] = arr
    .map((item, idx) => {
      const r = asRec(item);
      if (!r) return null;
      const resRaw = asStr(r.result, 'draw');
      return {
        id: asStr(r.id, `h-${idx}`),
        game,
        mode: asStr(r.mode, 'rapid'),
        result: resRaw === 'win' || resRaw === 'loss' ? resRaw : 'draw',
        opponentName: asStr(r.opponentName, 'Bot AI'),
        eloDelta: Math.round(asNum(r.eloDelta, 0)),
        reason: asStr(r.reason),
        playedAt: asStr(r.playedAt ?? r.createdAt),
      };
    })
    .filter((x): x is BoardMatchHistoryItem => x !== null);
  return { items, offline: false };
}

export function subscribeBoardRoomStream(
  game: BoardGameSlug,
  roomId: string,
  handlers: {
    authToken?: string;
    onSnapshot: (room: BoardRoomSnapshotDTO) => void;
    onClosed?: (reason?: string) => void;
    onKicked?: (reason?: string) => void;
  },
): () => void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return () => {};
  }
  let closed = false;
  let controller: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const scheduleReconnect = () => {
    if (closed || reconnectTimer !== null) return;
    const delay = Math.min(12_000, 1_000 * Math.pow(2, attempt));
    attempt = Math.min(attempt + 1, 4);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delay);
  };

  const onFrame = (frame: ParsedSseFrame) => {
    if (closed) return;
    if (frame.event === 'room_closed') {
      handlers.onClosed?.('Phòng đã được đóng bởi chủ phòng.');
      return;
    }
    if (frame.event === 'room_kicked') {
      handlers.onKicked?.('Bạn đã bị mời rời khỏi phòng.');
      return;
    }
    if (!frame.data) return;
    try {
      const parsed = JSON.parse(frame.data) as unknown;
      const snap = normalizeBoardRoomSnapshot(game, parsed);
      if (snap) handlers.onSnapshot(snap);
    } catch {
      // Ignore malformed SSE heartbeats
    }
  };

  const connect = async () => {
    if (closed) return;
    const base = resolveApiBaseUrl();
    const url = `${base}${API_BASE}/${game}/rooms/${encodeURIComponent(roomId)}/stream`;
    const headers = buildArcadeHeaders(
      { authToken: handlers.authToken },
      { Accept: 'text/event-stream', 'Cache-Control': 'no-cache' },
    );
    controller = new AbortController();
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        credentials: 'include',
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        scheduleReconnect();
        return;
      }
      attempt = 0;
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      const parser = createSseParser(onFrame);
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done || closed) break;
          if (value) parser.push(decoder.decode(value, { stream: true }));
        }
      } finally {
        reader.releaseLock();
      }
      scheduleReconnect();
    } catch {
      if (!closed) scheduleReconnect();
    }
  };

  void connect();

  return () => {
    closed = true;
    if (reconnectTimer !== null) clearTimeout(reconnectTimer);
    controller?.abort();
  };
}
