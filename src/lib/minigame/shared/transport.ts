import { getBrowserCookies } from '@/lib/cookies';
import { getStoredGuestToken } from '@/lib/minigame/monopoly/guestSession';
import { getRuntimeApiUrl } from '@/lib/runtime-config';

const DEFAULT_REQUEST_TIMEOUT_MS = 12_000;

export interface ArcadeApiCallOptions {
  authToken?: string;
  guestToken?: string;
  signal?: AbortSignal;
}

export interface RawFetchResult {
  ok: boolean;
  status: number;
  data: unknown;
  offline: boolean;
  error?: string;
}

export function resolveApiBaseUrl(): string {
  const configured = getRuntimeApiUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

export function resolveBearerToken(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const cookies = getBrowserCookies();
  if (!cookies) return '';
  const raw = cookies.get('accessToken') || cookies.get('ssoToken');
  return typeof raw === 'string' ? raw.trim() : '';
}

export function resolveGuestToken(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  return getStoredGuestToken();
}

export function buildArcadeHeaders(
  options?: ArcadeApiCallOptions,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...extra,
  };
  const bearer = resolveBearerToken(options?.authToken);
  if (bearer) {
    headers.Authorization = `Bearer ${bearer}`;
  }
  const guest = resolveGuestToken(options?.guestToken);
  if (guest) {
    headers['X-Guest-Token'] = guest;
  }
  return headers;
}

export async function arcadeFetch(
  path: string,
  init?: {
    method?: string;
    body?: unknown;
    options?: ArcadeApiCallOptions;
    timeoutMs?: number;
  },
): Promise<RawFetchResult> {
  const base = resolveApiBaseUrl();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const method = (init?.method || 'GET').toUpperCase();
  const headers = buildArcadeHeaders(
    init?.options,
    init?.body !== undefined
      ? { 'Content-Type': 'application/json' }
      : undefined,
  );

  const controller = new AbortController();
  const timeoutMs = init?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const externalSignal = init?.options?.signal;
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: 'include',
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = text;
      }
    }

    if (res.ok) {
      return { ok: true, status: res.status, data: parsed, offline: false };
    }

    const isJsonObject =
      parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
    const isUnavailable =
      res.status === 502 ||
      res.status === 503 ||
      res.status === 504 ||
      (res.status === 404 && !isJsonObject);
    const errMsg =
      parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message?: unknown }).message ?? '')
        : parsed && typeof parsed === 'object' && 'error' in parsed
          ? String((parsed as { error?: unknown }).error ?? '')
          : `HTTP ${res.status}`;
    return {
      ok: false,
      status: res.status,
      data: parsed,
      offline: isUnavailable,
      error: errMsg || `HTTP ${res.status}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      data: null,
      offline: true,
      error: err instanceof Error ? err.message : 'Network unavailable',
    };
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

export interface ParsedSseFrame {
  event: string;
  data: string;
}

/**
 * Incrementally parses Server-Sent Events chunks (supporting CRLF and LF).
 */
export function createSseParser(onFrame: (frame: ParsedSseFrame) => void): {
  push: (chunk: string) => void;
  reset: () => void;
} {
  let buffer = '';
  let eventName = 'message';
  let dataLines: string[] = [];

  const flushEvent = () => {
    if (dataLines.length > 0) {
      onFrame({ event: eventName || 'message', data: dataLines.join('\n') });
    }
    eventName = 'message';
    dataLines = [];
  };

  return {
    push(chunk: string) {
      buffer += chunk;
      let lineEnd = buffer.indexOf('\n');
      while (lineEnd !== -1) {
        let line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 1);
        if (line.endsWith('\r')) {
          line = line.slice(0, -1);
        }
        if (line === '') {
          flushEvent();
        } else if (line.startsWith(':')) {
          // Keepalive comment frame
        } else if (line.startsWith('event:')) {
          eventName = line.slice(6).trim() || 'message';
        } else if (line.startsWith('data:')) {
          const val = line.slice(5);
          dataLines.push(val.startsWith(' ') ? val.slice(1) : val);
        }
        lineEnd = buffer.indexOf('\n');
      }
    },
    reset() {
      buffer = '';
      eventName = 'message';
      dataLines = [];
    },
  };
}

export interface ArcadeRoomKickedPayload {
  roomId?: string;
  kickedActorId?: string;
  reason?: string;
}

export interface ArcadeRoomStreamHandlers<TRoom> {
  onRoomUpdate: (room: TRoom) => void;
  onRematch?: (rematchRoomId: string, room?: TRoom | null) => void;
  onRoomClosed?: (reason?: string) => void;
  onRoomKicked?: (payload: ArcadeRoomKickedPayload) => void;
  onConnected?: () => void;
  onResync?: () => void;
  onDegraded?: (degraded: boolean) => void;
  onError?: (message: string) => void;
  authToken?: string;
  guestToken?: string;
}

export interface SubscribeArcadeSseOptions<TRoom> {
  streamPath: string;
  handlers: ArcadeRoomStreamHandlers<TRoom>;
  normalizeRoom: (raw: unknown) => TRoom | null;
  refetchRoom: () => Promise<{ room: TRoom | null; status?: number }>;
  errorLabel?: string;
  /** Watchdog timeout (ms) to recycle silent half-open SSE sockets. Defaults to 45s. */
  idleTimeoutMs?: number;
}

/**
 * Header-authenticated fetch-based SSE subscriber (zero URL query-string
 * credential leakage) with automatic exponential-backoff reconnect,
 * `resync` recovery, and `rematch` event forwarding.
 */
export function subscribeArcadeSse<TRoom>({
  streamPath,
  handlers,
  normalizeRoom,
  refetchRoom,
  errorLabel = 'Stream',
  idleTimeoutMs = 45_000,
}: SubscribeArcadeSseOptions<TRoom>): () => void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return () => {};
  }

  let closed = false;
  let roomClosedNotified = false;
  let activeAbort: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let lastWakeResyncAt = 0;
  let degraded = false;

  const setDegraded = (next: boolean) => {
    if (degraded === next) return;
    degraded = next;
    handlers.onDegraded?.(next);
  };

  const clearWatchdog = () => {
    if (watchdogTimer !== null) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  };

  const armWatchdog = (controller: AbortController) => {
    clearWatchdog();
    if (idleTimeoutMs <= 0) return;
    watchdogTimer = setTimeout(() => {
      watchdogTimer = null;
      if (closed || activeAbort !== controller) return;
      setDegraded(true);
      controller.abort();
      void triggerResync();
    }, idleTimeoutMs);
  };

  const closePermanently = (reason?: string) => {
    closed = true;
    clearWatchdog();
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeAbort) {
      activeAbort.abort();
      activeAbort = null;
    }
    setDegraded(false);
    if (!roomClosedNotified) {
      roomClosedNotified = true;
      handlers.onRoomClosed?.(reason);
    }
  };

  const triggerResync = async () => {
    if (closed) return;
    handlers.onResync?.();
    const res = await refetchRoom();
    if (closed) return;
    if (res.status === 404 || res.status === 410) {
      closePermanently(res.status === 410 ? 'expired' : 'deleted');
      return;
    }
    if (res.room) {
      handlers.onRoomUpdate(res.room);
    }
  };

  const handleFrame = (frame: ParsedSseFrame) => {
    if (closed) return;
    if (frame.event === 'resync') {
      void triggerResync();
      return;
    }

    if (frame.event === 'room_closed' || frame.event === 'room_deleted') {
      let reason: string | undefined;
      if (frame.data) {
        try {
          const rec = JSON.parse(frame.data) as Record<string, unknown> | null;
          if (rec && typeof rec.reason === 'string' && rec.reason.trim()) {
            reason = rec.reason.trim();
          }
        } catch {
          // Ignore malformed room_closed payload
        }
      }
      closePermanently(reason);
      return;
    }

    if (frame.event === 'room_kicked') {
      const payload: ArcadeRoomKickedPayload = {};
      if (frame.data) {
        try {
          const rec = JSON.parse(frame.data) as Record<string, unknown> | null;
          if (rec) {
            if (typeof rec.roomId === 'string' && rec.roomId.trim()) {
              payload.roomId = rec.roomId.trim();
            }
            const rawActor = rec.kickedActorId ?? rec.actorId;
            if (typeof rawActor === 'string' && rawActor.trim()) {
              payload.kickedActorId = rawActor.trim();
            }
            if (typeof rec.reason === 'string' && rec.reason.trim()) {
              payload.reason = rec.reason.trim();
            }
          }
        } catch {
          // Ignore malformed room_kicked payload
        }
      }
      handlers.onRoomKicked?.(payload);
      return;
    }

    let parsed: unknown = null;
    if (frame.data) {
      try {
        parsed = JSON.parse(frame.data) as unknown;
      } catch {
        return;
      }
    }

    if (frame.event === 'connected') {
      const wasReconnect = attempt > 0 || degraded;
      attempt = 0;
      setDegraded(false);
      handlers.onConnected?.();
      const room = normalizeRoom(parsed);
      if (room) handlers.onRoomUpdate(room);
      if (wasReconnect) {
        void triggerResync();
      }
      return;
    }

    if (frame.event === 'rematch') {
      const rec =
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, unknown>)
          : null;
      const room = normalizeRoom(parsed);
      const rawRematchId =
        (typeof rec?.rematchRoomId === 'string' && rec.rematchRoomId.trim()) ||
        (rec?.room &&
        typeof rec.room === 'object' &&
        typeof (rec.room as Record<string, unknown>).rematchRoomId === 'string'
          ? String((rec.room as Record<string, unknown>).rematchRoomId).trim()
          : '');
      if (room) {
        handlers.onRoomUpdate(room);
      }
      if (rawRematchId) {
        handlers.onRematch?.(rawRematchId, room);
      }
      return;
    }

    const room = normalizeRoom(parsed);
    if (room) {
      handlers.onRoomUpdate(room);
    }
  };

  const scheduleReconnect = () => {
    if (closed || reconnectTimer !== null) return;
    const delayMs = Math.min(15_000, 1_000 * Math.pow(2, attempt));
    attempt = Math.min(attempt + 1, 5);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delayMs);
  };

  const connect = async () => {
    if (closed) return;
    const base = resolveApiBaseUrl();
    const url = `${base}${streamPath.startsWith('/') ? streamPath : `/${streamPath}`}`;
    const headers = buildArcadeHeaders(
      { authToken: handlers.authToken, guestToken: handlers.guestToken },
      { Accept: 'text/event-stream', 'Cache-Control': 'no-cache' },
    );

    const abortController = new AbortController();
    activeAbort = abortController;

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers,
        credentials: 'include',
        signal: abortController.signal,
      });

      if (!res.ok || !res.body) {
        if (!closed) {
          if (res.status === 404 || res.status === 410) {
            closePermanently(res.status === 410 ? 'expired' : 'deleted');
            return;
          }
          setDegraded(true);
          handlers.onError?.(`${errorLabel} disconnected, reconnecting...`);
          scheduleReconnect();
        }
        return;
      }

      setDegraded(false);
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      const parser = createSseParser(handleFrame);

      try {
        for (;;) {
          armWatchdog(abortController);
          const { done, value } = await reader.read();
          clearWatchdog();
          if (done || closed) break;
          if (value) {
            parser.push(decoder.decode(value, { stream: true }));
          }
        }
      } finally {
        clearWatchdog();
        reader.releaseLock();
      }

      if (!closed) {
        setDegraded(true);
        scheduleReconnect();
      }
    } catch {
      clearWatchdog();
      if (!closed) {
        setDegraded(true);
        handlers.onError?.(`${errorLabel} disconnected, reconnecting...`);
        scheduleReconnect();
      }
    } finally {
      clearWatchdog();
      if (activeAbort === abortController) {
        activeAbort = null;
      }
    }
  };

  const triggerWakeRecovery = () => {
    if (closed) return;
    const now = Date.now();
    if (now - lastWakeResyncAt < 800) return;
    lastWakeResyncAt = now;
    void triggerResync();
    if (degraded && reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
      void connect();
    }
  };

  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && !document.hidden) {
      triggerWakeRecovery();
    }
  };
  const onOnline = () => {
    triggerWakeRecovery();
  };

  const hasDocListener =
    typeof document !== 'undefined' &&
    typeof document.addEventListener === 'function';
  const hasWinListener = typeof window.addEventListener === 'function';
  if (hasDocListener) {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (hasWinListener) {
    window.addEventListener('online', onOnline);
  }

  void connect();

  return () => {
    closed = true;
    clearWatchdog();
    if (hasDocListener) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (hasWinListener) {
      window.removeEventListener('online', onOnline);
    }
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeAbort) {
      activeAbort.abort();
      activeAbort = null;
    }
  };
}

export interface RematchApiResult<TRoom> {
  rematchRoomId: string | null;
  room: TRoom | null;
  offline: boolean;
  error?: string;
}

export function extractRematchResponse<TRoom>(
  raw: unknown,
  normalizeRoom: (payload: unknown) => TRoom | null,
): { rematchRoomId: string | null; room: TRoom | null } {
  const rec =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const room = normalizeRoom(rec?.room ?? raw);
  const rawId =
    typeof rec?.rematchRoomId === 'string' && rec.rematchRoomId.trim()
      ? rec.rematchRoomId.trim()
      : room &&
          typeof room === 'object' &&
          typeof (room as Record<string, unknown>).id === 'string'
        ? String((room as Record<string, unknown>).id).trim()
        : null;
  return { rematchRoomId: rawId, room };
}

export interface DeleteArcadeRoomResult {
  ok: boolean;
  notFound: boolean;
  offline: boolean;
  status: number;
  error?: string;
}

export async function deleteArcadeRoom(
  path: string,
  options?: ArcadeApiCallOptions,
): Promise<DeleteArcadeRoomResult> {
  const res = await arcadeFetch(path, {
    method: 'DELETE',
    options,
  });
  if (res.ok) {
    return {
      ok: true,
      notFound: false,
      offline: false,
      status: res.status,
    };
  }
  const notFound = res.status === 404 || res.status === 410;
  return {
    ok: false,
    notFound,
    offline: notFound ? false : res.offline,
    status: res.status,
    error: res.error,
  };
}

/**
 * Best-effort keepalive POST /leave request suitable for pagehide/unmount.
 * Uses fetch keepalive so Authorization and X-Guest-Token headers are included.
 */
export function sendRoomLeaveKeepalive(
  path: string,
  options?: ArcadeApiCallOptions,
): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return false;
  }
  const base = resolveApiBaseUrl();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = buildArcadeHeaders(options, {
    'Content-Type': 'application/json',
  });
  try {
    void fetch(url, {
      method: 'POST',
      headers,
      body: '{}',
      credentials: 'include',
      keepalive: true,
    }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
