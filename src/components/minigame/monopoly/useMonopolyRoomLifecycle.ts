'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  deleteMonopolyRoom,
  getMonopolyRoomLeavePath,
} from '@/lib/minigame/monopoly/api';
import type { RoomSnapshot } from '@/lib/minigame/monopoly/types';
import {
  formatRoomClosedNotice,
  useSelfCloseTracker,
  useWaitingRoomLeaveGuard,
} from '@/lib/minigame/shared/roomLifecycle';

export interface UseMonopolyRoomLifecycleOptions {
  activeRoom: RoomSnapshot | null;
  authToken?: string;
  onResetToHub: (targetTab: 'lobby' | 'leaderboard') => void;
  onErrorMessage: (message: string | null) => void;
}

export function useMonopolyRoomLifecycle({
  activeRoom,
  authToken,
  onResetToHub,
  onErrorMessage,
}: UseMonopolyRoomLifecycleOptions) {
  const [deletingMonopolyRoom, setDeletingMonopolyRoom] = useState(false);
  const [monopolyWaitingRoomId, setMonopolyWaitingRoomId] = useState<
    string | null
  >(null);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeRoom?.id ?? null);
  activeRoomIdRef.current = activeRoom?.id ?? null;

  const suppressMonopolyWaitingLeave = useWaitingRoomLeaveGuard(
    monopolyWaitingRoomId
      ? {
          roomId: monopolyWaitingRoomId,
          leavePath: getMonopolyRoomLeavePath(monopolyWaitingRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleMonopolyLifecycleChange = useCallback(
    (roomId: string, isWaiting: boolean) => {
      setMonopolyWaitingRoomId((prev) => {
        const next = isWaiting ? roomId : null;
        return prev === next ? prev : next;
      });
    },
    [],
  );

  useEffect(() => {
    if (!activeRoom) {
      setMonopolyWaitingRoomId(null);
      selfClose.clear();
      return;
    }
    const waiting = activeRoom.status === 'waiting' && !activeRoom.gameState;
    setMonopolyWaitingRoomId(waiting ? activeRoom.id : null);
  }, [activeRoom, selfClose]);

  const handleLeaveMonopolyToHub = useCallback(
    (targetTab: 'lobby' | 'leaderboard' = 'lobby') => {
      const roomId = activeRoomIdRef.current;
      if (roomId) selfClose.mark(roomId);
      suppressMonopolyWaitingLeave(roomId ?? undefined);
      setMonopolyWaitingRoomId(null);
      onResetToHub(targetTab);
    },
    [onResetToHub, selfClose, suppressMonopolyWaitingLeave],
  );

  const handleMonopolyRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressMonopolyWaitingLeave(roomId ?? undefined);
      setMonopolyWaitingRoomId(null);
      onResetToHub('lobby');
      if (!wasSelfInitiated) {
        onErrorMessage(formatRoomClosedNotice(reason));
      }
    },
    [onErrorMessage, onResetToHub, selfClose, suppressMonopolyWaitingLeave],
  );

  const handleDeleteMonopolyLobby = useCallback(async () => {
    if (!activeRoom || deletingMonopolyRoom) return;
    const targetRoomId = activeRoom.id;
    setDeletingMonopolyRoom(true);
    onErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteMonopolyRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressMonopolyWaitingLeave(targetRoomId);
        setMonopolyWaitingRoomId(null);
        onResetToHub('lobby');
        return;
      }
      selfClose.clear(targetRoomId);
      onErrorMessage(res.error || 'Không thể xóa phòng lúc này.');
    } catch (err) {
      selfClose.clear(targetRoomId);
      throw err;
    } finally {
      setDeletingMonopolyRoom(false);
    }
  }, [
    activeRoom,
    authToken,
    deletingMonopolyRoom,
    onErrorMessage,
    onResetToHub,
    selfClose,
    suppressMonopolyWaitingLeave,
  ]);

  return {
    deletingMonopolyRoom,
    handleMonopolyLifecycleChange,
    handleLeaveMonopolyToHub,
    handleMonopolyRoomClosed,
    handleDeleteMonopolyLobby,
  };
}
