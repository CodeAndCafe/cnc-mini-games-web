'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  createBauCuaRoom,
  deleteBauCuaRoom,
  getBauCuaRoomLeavePath,
  joinBauCuaRoom,
  leaveBauCuaRoom,
  listBauCuaRooms,
  rematchBauCuaRoom,
  startBauCuaRoom,
  subscribeBauCuaRoomStream,
  updateBauCuaRoomConfig,
} from '@/lib/minigame/baucua/api';
import { normalizeBauCuaRoomSnapshot } from '@/lib/minigame/baucua/backendAdapter';
import type {
  BauCuaLocalLaunchConfig,
  BauCuaRoomSnapshot,
  UpdateBauCuaRoomConfigRequest,
} from '@/lib/minigame/baucua/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  kickRoomPlayer,
  quickJoinRoom,
  toggleRoomReady,
} from '@/lib/minigame/shared/lobbyApi';
import {
  formatKickedNotice,
  isSelfRoomKicked,
} from '@/lib/minigame/shared/roomFormatting';
import {
  formatRoomClosedNotice,
  useSelfCloseTracker,
  useWaitingRoomLeaveGuard,
} from '@/lib/minigame/shared/roomLifecycle';
import type { ArcadeRoomKickedPayload } from '@/lib/minigame/shared/transport';

import type {
  BauCuaOnlineCreateRequest,
  BauCuaSoloLaunchRequest,
} from '@/components/minigame/baucua/BauCuaHubView';

export interface UseBauCuaSessionParams {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId: string | null;
  guestProfile: GuestProfile | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  setBusyAction: (action: string | null) => void;
  setErrorMessage: (msg: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export function useBauCuaSession({
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseBauCuaSessionParams) {
  const [activeBauCuaRoom, setActiveBauCuaRoom] =
    useState<BauCuaRoomSnapshot | null>(null);
  const [activeBauCuaLocal, setActiveBauCuaLocal] =
    useState<BauCuaLocalLaunchConfig | null>(null);
  const [bauCuaSessionId, setBauCuaSessionId] = useState(1);
  const [updatingBauCuaConfig, setUpdatingBauCuaConfig] = useState(false);
  const [togglingBauCuaReady, setTogglingBauCuaReady] = useState(false);
  const [kickingBauCuaActorId, setKickingBauCuaActorId] = useState<
    string | null
  >(null);
  const [replayingBauCua, setReplayingBauCua] = useState(false);
  const [deletingBauCuaRoom, setDeletingBauCuaRoom] = useState(false);

  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeBauCuaRoom?.id ?? null;
  const myActorIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeBauCuaRoom) {
      selfClose.clear();
    }
  }, [activeBauCuaRoom, selfClose]);

  const inBauCuaWaitingLobby = Boolean(
    activeBauCuaRoom &&
      activeBauCuaRoom.status === 'waiting' &&
      !activeBauCuaRoom.gameState,
  );
  const inBauCuaArena = Boolean(
    activeBauCuaLocal || (activeBauCuaRoom && activeBauCuaRoom.gameState),
  );

  const waitingBauCuaRoomId =
    inBauCuaWaitingLobby && activeBauCuaRoom ? activeBauCuaRoom.id : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingBauCuaRoomId
      ? {
          roomId: waitingBauCuaRoomId,
          leavePath: getBauCuaRoomLeavePath(waitingBauCuaRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleBauCuaRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveBauCuaRoom(null);
      setActiveBauCuaLocal(null);
      if (!wasSelfInitiated) {
        setErrorMessage(formatRoomClosedNotice(reason));
      }
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  const handleBauCuaRoomKicked = useCallback(
    (payload: ArcadeRoomKickedPayload) => {
      if (
        !isSelfRoomKicked(payload, [
          myActorIdRef.current,
          viewerIdentityId,
          guestProfile?.id,
        ])
      ) {
        return;
      }
      const roomId = activeRoomIdRef.current;
      suppressWaitingLeave(roomId ?? undefined);
      setActiveBauCuaRoom(null);
      setActiveBauCuaLocal(null);
      setErrorMessage(formatKickedNotice(payload.reason));
      onRefreshLeaderboard();
    },
    [
      guestProfile?.id,
      onRefreshLeaderboard,
      setErrorMessage,
      suppressWaitingLeave,
      viewerIdentityId,
    ],
  );

  useEffect(() => {
    if (!waitingBauCuaRoomId) return;
    return subscribeBauCuaRoomStream(waitingBauCuaRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveBauCuaRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleBauCuaRoomClosed,
      onRoomKicked: handleBauCuaRoomKicked,
    });
  }, [
    authToken,
    handleBauCuaRoomClosed,
    handleBauCuaRoomKicked,
    waitingBauCuaRoomId,
  ]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Khách Xuân';

  const handleLaunchBauCuaSolo = useCallback(
    async (req: BauCuaSoloLaunchRequest) => {
      setBusyAction('baucua_solo');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        setActiveBauCuaRoom(null);
        setActiveBauCuaLocal({
          mode: req.mode,
          playerCount: req.playerCount,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setBauCuaSessionId((n) => n + 1);
      } finally {
        setBusyAction(null);
      }
    },
    [
      ensureGuestReady,
      isAuthenticated,
      resolvedPlayerName,
      setBusyAction,
      setErrorMessage,
      viewerIdentityId,
    ],
  );

  const handleCreateBauCuaOnlineRoom = useCallback(
    async (req: BauCuaOnlineCreateRequest) => {
      setBusyAction('baucua_create');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await createBauCuaRoom(req, { authToken });
        if (res.room) {
          setActiveBauCuaLocal(null);
          setActiveBauCuaRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể chơi Solo vs Bot AI ngay!'
            : res.error || 'Không thể tạo phòng Bầu Cua Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinBauCuaOnlineRoom = useCallback(
    async (code: string, password?: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setBusyAction('baucua_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinBauCuaRoom(cleanCode, {
          authToken,
          ...(password ? { password } : {}),
        });
        if (res.room) {
          setActiveBauCuaLocal(null);
          setActiveBauCuaRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Bầu Cua 3D.'
            : res.error || `Không tìm thấy phòng Bầu Cua với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleQuickJoinBauCua = useCallback(async () => {
    setBusyAction('baucua_quick_join');
    setErrorMessage(null);
    try {
      await ensureGuestReady();
      const res = await quickJoinRoom(
        'baucua',
        {},
        normalizeBauCuaRoomSnapshot,
        {
          authToken,
          fallback: {
            listOpenCandidates: async () => {
              const listed = await listBauCuaRooms({ authToken });
              return {
                offline: listed.offline,
                candidates: listed.rooms.map((r) => ({
                  roomCode: r.roomCode,
                  status: r.status,
                  isPrivate: r.isPrivate,
                  hasPassword: r.hasPassword,
                  playerCount: r.players.length,
                  maxPlayers: r.maxPlayers,
                })),
              };
            },
            joinByCode: (roomCode) => joinBauCuaRoom(roomCode, { authToken }),
          },
        },
      );
      if (res.room) {
        setActiveBauCuaLocal(null);
        setActiveBauCuaRoom(res.room);
        return;
      }
      setErrorMessage(
        res.offline
          ? 'Không thể kết nối máy chủ phòng Online Bầu Cua 3D.'
          : res.error ||
              'Hiện chưa có phòng Bầu Cua công khai nào đang chờ. Hãy tạo phòng mới!',
      );
    } finally {
      setBusyAction(null);
    }
  }, [authToken, ensureGuestReady, setBusyAction, setErrorMessage]);

  const handleToggleBauCuaReady = useCallback(
    async (ready: boolean) => {
      if (!activeBauCuaRoom || togglingBauCuaReady) return;
      setTogglingBauCuaReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'baucua',
          activeBauCuaRoom.id,
          ready,
          normalizeBauCuaRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveBauCuaRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingBauCuaReady(false);
      }
    },
    [activeBauCuaRoom, authToken, setErrorMessage, togglingBauCuaReady],
  );

  const handleKickBauCuaPlayer = useCallback(
    async (actorId: string) => {
      if (!activeBauCuaRoom || kickingBauCuaActorId) return;
      setKickingBauCuaActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'baucua',
          activeBauCuaRoom.id,
          actorId,
          normalizeBauCuaRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveBauCuaRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingBauCuaActorId(null);
      }
    },
    [activeBauCuaRoom, authToken, kickingBauCuaActorId, setErrorMessage],
  );

  const handleUpdateBauCuaLobbyConfig = useCallback(
    async (patch: UpdateBauCuaRoomConfigRequest) => {
      if (!activeBauCuaRoom) return;
      setUpdatingBauCuaConfig(true);
      const res = await updateBauCuaRoomConfig(activeBauCuaRoom.id, patch, {
        authToken,
      });
      if (res.room) {
        setActiveBauCuaRoom((prev) =>
          res.room
            ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
            : prev,
        );
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingBauCuaConfig(false);
    },
    [activeBauCuaRoom, authToken, setErrorMessage],
  );

  const handleStartBauCuaLobbyMatch = useCallback(async () => {
    if (!activeBauCuaRoom) return;
    setBusyAction('baucua_start');
    setErrorMessage(null);
    const res = await startBauCuaRoom(activeBauCuaRoom.id, { authToken }, true);
    if (res.room) {
      setActiveBauCuaRoom((prev) =>
        res.room
          ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
          : prev,
      );
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeBauCuaRoom, authToken, setBusyAction, setErrorMessage]);

  const handleCloseBauCuaShell = useCallback(() => {
    setActiveBauCuaRoom(null);
    setActiveBauCuaLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveBauCuaLobby = useCallback(async () => {
    const targetRoomId =
      activeBauCuaRoom && activeBauCuaRoom.status === 'waiting'
        ? activeBauCuaRoom.id
        : null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveBauCuaRoom(targetRoomId, { authToken });
    }
    setActiveBauCuaRoom(null);
    setActiveBauCuaLocal(null);
    onRefreshLeaderboard();
  }, [
    activeBauCuaRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteBauCuaLobby = useCallback(async () => {
    if (!activeBauCuaRoom || deletingBauCuaRoom) return;
    const targetRoomId = activeBauCuaRoom.id;
    setDeletingBauCuaRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteBauCuaRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveBauCuaRoom(null);
        setActiveBauCuaLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng Bầu Cua lúc này.');
    } finally {
      setDeletingBauCuaRoom(false);
    }
  }, [
    activeBauCuaRoom,
    authToken,
    deletingBauCuaRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const handleFollowBauCuaRematch = useCallback(
    async (rematchRoomId: string, providedRoom?: BauCuaRoomSnapshot | null) => {
      setReplayingBauCua(true);
      setErrorMessage(null);
      try {
        if (providedRoom && providedRoom.gameState) {
          setActiveBauCuaLocal(null);
          setActiveBauCuaRoom(providedRoom);
          setBauCuaSessionId((n) => n + 1);
          return;
        }
        await ensureGuestReady();
        const res = await joinBauCuaRoom(rematchRoomId, { authToken });
        if (res.room) {
          setActiveBauCuaLocal(null);
          setActiveBauCuaRoom(res.room);
          setBauCuaSessionId((n) => n + 1);
        }
      } finally {
        setReplayingBauCua(false);
      }
    },
    [authToken, ensureGuestReady, setErrorMessage],
  );

  const handleRematchBauCua = useCallback(async () => {
    if (replayingBauCua) return;
    setReplayingBauCua(true);
    setErrorMessage(null);
    try {
      if (activeBauCuaRoom) {
        const res = await rematchBauCuaRoom(activeBauCuaRoom.id, { authToken });
        if (res.room) {
          setActiveBauCuaLocal(null);
          setActiveBauCuaRoom(res.room);
          setBauCuaSessionId((n) => n + 1);
          return;
        }
        if (res.rematchRoomId) {
          await handleFollowBauCuaRematch(res.rematchRoomId, null);
          return;
        }
        setErrorMessage(
          res.error ||
            'Không thể tạo bàn chơi lại Online. Đang mở sòng đấu với Bot AI...',
        );
        setActiveBauCuaRoom(null);
        setActiveBauCuaLocal({
          mode: activeBauCuaRoom.mode,
          playerCount: Math.max(2, Math.min(8, activeBauCuaRoom.maxPlayers)),
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setBauCuaSessionId((n) => n + 1);
        return;
      }

      if (activeBauCuaLocal) {
        setActiveBauCuaLocal({ ...activeBauCuaLocal, seed: undefined });
        setBauCuaSessionId((n) => n + 1);
      }
    } finally {
      setReplayingBauCua(false);
    }
  }, [
    activeBauCuaLocal,
    activeBauCuaRoom,
    authToken,
    handleFollowBauCuaRematch,
    isAuthenticated,
    replayingBauCua,
    resolvedPlayerName,
    setErrorMessage,
    viewerIdentityId,
  ]);

  const bauCuaMyActorId = activeBauCuaRoom
    ? (activeBauCuaRoom.myActorId ??
      activeBauCuaRoom.players.find(
        (p) => p.playerId && p.playerId === viewerIdentityId,
      )?.id ??
      activeBauCuaRoom.hostActorId)
    : 'p1';
  myActorIdRef.current = activeBauCuaRoom ? bauCuaMyActorId : null;

  return {
    activeBauCuaRoom,
    activeBauCuaLocal,
    bauCuaSessionId,
    updatingBauCuaConfig,
    togglingBauCuaReady,
    kickingBauCuaActorId,
    replayingBauCua,
    deletingBauCuaRoom,
    inBauCuaWaitingLobby,
    inBauCuaArena,
    bauCuaMyActorId,
    handleLaunchBauCuaSolo,
    handleCreateBauCuaOnlineRoom,
    handleJoinBauCuaOnlineRoom,
    handleQuickJoinBauCua,
    handleUpdateBauCuaLobbyConfig,
    handleToggleBauCuaReady,
    handleKickBauCuaPlayer,
    handleStartBauCuaLobbyMatch,
    handleCloseBauCuaShell,
    handleLeaveBauCuaLobby,
    handleDeleteBauCuaLobby,
    handleFollowBauCuaRematch,
    handleRematchBauCua,
    handleBauCuaRoomClosed,
  };
}
