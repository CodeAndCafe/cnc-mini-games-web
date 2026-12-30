import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type ArcadeApiCallOptions,
  type DeleteArcadeRoomResult,
  sendRoomLeaveKeepalive,
} from '@/lib/minigame/shared/transport';

export interface WaitingRoomTarget {
  roomId: string;
  leavePath: string;
  isWaiting: boolean;
  authToken?: string;
  guestToken?: string;
}

export type KeepaliveLeaveSender = (
  path: string,
  options?: ArcadeApiCallOptions,
) => boolean;

export interface WaitingRoomLeaveGuard {
  update: (target: WaitingRoomTarget | null) => void;
  suppress: (roomId?: string) => void;
  flushOnLeave: () => boolean;
  scheduleUnmountFlush: () => void;
  cancelUnmountFlush: () => void;
}

/**
 * Pure state machine guarding waiting-room leave requests on pagehide/unmount.
 * Ensures waiting -> playing transitions, explicit leaves/deletes,
 * server-initiated room closures, and React StrictMode double-invokes never
 * send duplicate or spurious /leave calls, while re-arming cleanly if a user
 * returns to the Hub and re-joins the same waiting room.
 */
export function createWaitingRoomLeaveGuard(
  sendLeave: KeepaliveLeaveSender = sendRoomLeaveKeepalive,
): WaitingRoomLeaveGuard {
  let current: WaitingRoomTarget | null = null;
  let handledRoomId: string | null = null;
  let unmountTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelUnmountFlush = () => {
    if (unmountTimer !== null) {
      clearTimeout(unmountTimer);
      unmountTimer = null;
    }
  };

  const flushOnLeave = (): boolean => {
    cancelUnmountFlush();
    if (!current || !current.isWaiting || !current.roomId) {
      return false;
    }
    if (handledRoomId === current.roomId) {
      return false;
    }
    handledRoomId = current.roomId;
    return sendLeave(current.leavePath, {
      authToken: current.authToken,
      guestToken: current.guestToken,
    });
  };

  return {
    update(target) {
      if (!target || !target.roomId) {
        current = null;
        handledRoomId = null;
        return;
      }
      if (target.roomId !== handledRoomId) {
        handledRoomId = null;
      }
      current = target;
    },
    suppress(roomId) {
      cancelUnmountFlush();
      const id = roomId ?? current?.roomId ?? null;
      if (id) {
        handledRoomId = id;
      }
      if (!roomId || current?.roomId === roomId) {
        current = null;
      }
    },
    flushOnLeave,
    scheduleUnmountFlush() {
      cancelUnmountFlush();
      unmountTimer = setTimeout(() => {
        unmountTimer = null;
        flushOnLeave();
      }, 0);
    },
    cancelUnmountFlush,
  };
}

export interface SelfCloseTracker {
  mark: (roomId: string) => void;
  clear: (roomId?: string) => void;
  isMarked: (roomId?: string | null) => boolean;
}

/**
 * Tracks a room ID that the current client is intentionally deleting or
 * leaving so any SSE `room_closed` event emitted while the HTTP request is
 * still in flight exits silently instead of flashing an error alert.
 */
export function createSelfCloseTracker(): SelfCloseTracker {
  let closingRoomId: string | null = null;
  return {
    mark(roomId) {
      if (roomId) closingRoomId = roomId;
    },
    clear(roomId) {
      if (!roomId || closingRoomId === roomId) {
        closingRoomId = null;
      }
    },
    isMarked(roomId) {
      if (!closingRoomId) return false;
      return roomId ? closingRoomId === roomId : true;
    },
  };
}

export function useSelfCloseTracker(): SelfCloseTracker {
  const trackerRef = useRef<SelfCloseTracker | null>(null);
  if (!trackerRef.current) {
    trackerRef.current = createSelfCloseTracker();
  }
  return trackerRef.current;
}

/**
 * Fires a single best-effort keepalive POST /leave when the user closes the tab
 * (pagehide) or navigates away from the minigame route (unmount) while seated
 * in a waiting room. Never fires when transitioning waiting -> playing, during
 * React StrictMode dev double-invokes, or after an explicit leave/delete/close.
 */
export function useWaitingRoomLeaveGuard(
  target: WaitingRoomTarget | null,
): (roomId?: string) => void {
  const guardRef = useRef<WaitingRoomLeaveGuard | null>(null);
  if (!guardRef.current) {
    guardRef.current = createWaitingRoomLeaveGuard();
  }

  const roomId = target?.roomId ?? null;
  const leavePath = target?.leavePath ?? '';
  const isWaiting = Boolean(target?.isWaiting);
  const authToken = target?.authToken;
  const guestToken = target?.guestToken;

  useEffect(() => {
    guardRef.current?.update(
      roomId
        ? { roomId, leavePath, isWaiting, authToken, guestToken }
        : null,
    );
  }, [authToken, guestToken, isWaiting, leavePath, roomId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPageHide = () => {
      guardRef.current?.flushOnLeave();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  useEffect(() => {
    guardRef.current?.cancelUnmountFlush();
    return () => {
      guardRef.current?.scheduleUnmountFlush();
    };
  }, []);

  return useCallback((targetRoomId?: string) => {
    guardRef.current?.suppress(targetRoomId);
  }, []);
}

export interface RoomHostCandidate {
  isHost?: boolean;
  hostPlayerId?: string | null;
  hostActorId?: string | null;
  players?: ReadonlyArray<{
    id?: string;
    playerId?: string | null;
    isHost?: boolean;
  }>;
}

/**
 * Determines whether the current viewer owns/hosts a listed room.
 * Prefers backend-computed boolean `isHost` and falls back to ID matching.
 */
export function isViewerRoomHost(
  room: RoomHostCandidate,
  viewerIdentityId?: string | null,
): boolean {
  if (typeof room.isHost === 'boolean') {
    return room.isHost;
  }
  const identity = viewerIdentityId?.trim();
  if (!identity) return false;
  if (room.hostPlayerId && room.hostPlayerId === identity) {
    return true;
  }
  if (room.hostActorId && room.hostActorId === identity) {
    return true;
  }
  if (Array.isArray(room.players)) {
    return room.players.some(
      (p) => p.isHost && (p.playerId === identity || p.id === identity),
    );
  }
  return false;
}

export function formatRoomClosedNotice(reason?: string): string {
  switch (reason) {
    case 'deleted':
      return 'Chủ phòng đã xóa phòng chơi này.';
    case 'empty':
      return 'Phòng chơi đã đóng do không còn người chơi.';
    case 'expired':
      return 'Phòng chơi đã hết hạn và tự động đóng.';
    default:
      return 'Phòng chơi đã đóng hoặc không còn tồn tại.';
  }
}

export interface UseHubRoomDeleteOptions {
  deleteRoom: (roomId: string) => Promise<DeleteArcadeRoomResult>;
  onRemoved: (roomId: string) => void;
  fallbackError?: string;
}

export function useHubRoomDelete({
  deleteRoom,
  onRemoved,
  fallbackError = 'Không thể xóa phòng lúc này.',
}: UseHubRoomDeleteOptions) {
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);
  const [roomActionError, setRoomActionError] = useState<string | null>(null);

  const handleDeleteRoom = useCallback(
    async (roomId: string) => {
      if (deletingRoomId) return;
      setDeletingRoomId(roomId);
      setRoomActionError(null);
      try {
        const res = await deleteRoom(roomId);
        if (res.ok || res.notFound) {
          onRemoved(roomId);
          return;
        }
        setRoomActionError(res.error || fallbackError);
      } finally {
        setDeletingRoomId(null);
      }
    },
    [deleteRoom, deletingRoomId, fallbackError, onRemoved],
  );

  return { deletingRoomId, roomActionError, handleDeleteRoom };
}

export interface UseHubOpenRoomsOptions<TRoom extends { id: string; status: string }> {
  enabled: boolean;
  initialRooms?: TRoom[];
  refreshTrigger?: number;
  listRooms: () => Promise<{ rooms: TRoom[]; offline: boolean }>;
  deleteRoom: (roomId: string) => Promise<DeleteArcadeRoomResult>;
  fallbackDeleteError?: string;
}

export function useHubOpenRooms<TRoom extends { id: string; status: string }>({
  enabled,
  initialRooms,
  refreshTrigger,
  listRooms,
  deleteRoom,
  fallbackDeleteError,
}: UseHubOpenRoomsOptions<TRoom>) {
  const [openRooms, setOpenRooms] = useState<TRoom[]>(initialRooms ?? []);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [roomsOffline, setRoomsOffline] = useState(false);

  const fetchOpenRooms = useCallback(async () => {
    setLoadingRooms(true);
    const res = await listRooms();
    setOpenRooms(res.rooms.filter((r) => r.status === 'waiting'));
    setRoomsOffline(res.offline);
    setLoadingRooms(false);
  }, [listRooms]);

  useEffect(() => {
    if (!enabled) return;
    void fetchOpenRooms();
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void fetchOpenRooms();
      }
    }, 15_000);
    return () => clearInterval(timer);
  }, [enabled, fetchOpenRooms]);

  const lastTriggerRef = useRef<number | undefined>(refreshTrigger);
  useEffect(() => {
    if (!enabled || refreshTrigger === undefined) return;
    if (lastTriggerRef.current === refreshTrigger) return;
    lastTriggerRef.current = refreshTrigger;
    if (typeof document === 'undefined' || !document.hidden) {
      void fetchOpenRooms();
    }
  }, [enabled, fetchOpenRooms, refreshTrigger]);

  const { deletingRoomId, roomActionError, handleDeleteRoom } =
    useHubRoomDelete({
      deleteRoom,
      onRemoved: useCallback(
        (id: string) => {
          setOpenRooms((prev) => prev.filter((r) => r.id !== id));
          void fetchOpenRooms();
        },
        [fetchOpenRooms],
      ),
      fallbackError: fallbackDeleteError,
    });

  return {
    openRooms,
    loadingRooms,
    roomsOffline,
    deletingRoomId,
    roomActionError,
    fetchOpenRooms,
    handleDeleteRoom,
  };
}
