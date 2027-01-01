'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  createLudoRoom,
  deleteLudoRoom,
  getLudoRoomLeavePath,
  joinLudoRoom,
  leaveLudoRoom,
  listLudoRooms,
  rematchLudoRoom,
  startLudoRoom,
  subscribeLudoRoomStream,
  updateLudoRoomConfig,
} from '@/lib/minigame/ludo/api';
import { normalizeLudoRoomSnapshot } from '@/lib/minigame/ludo/backendAdapter';
import {
  isValidLudoCameraMode,
  LUDO_CAMERA_STORAGE_KEY,
  type LudoBoardThemeId,
  type LudoCameraMode,
  type LudoLocalLaunchConfig,
  type LudoRoomSnapshot,
  type UpdateLudoRoomConfigRequest,
} from '@/lib/minigame/ludo/types';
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
  LudoOnlineCreateRequest,
  LudoSoloLaunchRequest,
} from '@/components/minigame/ludo/LudoHubView';

export interface UseLudoSessionParams {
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

export function useLudoSession({
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseLudoSessionParams) {
  const [ludoTheme, setLudoTheme] = useState<LudoBoardThemeId>('royal_wood');
  const [ludoCameraMode, setLudoCameraModeState] = useState<LudoCameraMode>(
    () => {
      if (typeof window !== 'undefined') {
        try {
          const saved = window.localStorage.getItem(LUDO_CAMERA_STORAGE_KEY);
          if (isValidLudoCameraMode(saved)) return saved;
        } catch {
          // Ignore storage errors
        }
      }
      return '3d';
    },
  );
  const setLudoCameraMode = useCallback((mode: LudoCameraMode) => {
    setLudoCameraModeState(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LUDO_CAMERA_STORAGE_KEY, mode);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);
  const [activeLudoRoom, setActiveLudoRoom] = useState<LudoRoomSnapshot | null>(
    null,
  );
  const [activeLudoLocal, setActiveLudoLocal] =
    useState<LudoLocalLaunchConfig | null>(null);
  const [ludoSessionId, setLudoSessionId] = useState(1);
  const [updatingLudoConfig, setUpdatingLudoConfig] = useState(false);
  const [togglingLudoReady, setTogglingLudoReady] = useState(false);
  const [kickingLudoActorId, setKickingLudoActorId] = useState<string | null>(
    null,
  );
  const [replayingLudo, setReplayingLudo] = useState(false);
  const [deletingLudoRoom, setDeletingLudoRoom] = useState(false);

  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeLudoRoom?.id ?? null;
  const myActorIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeLudoRoom) {
      selfClose.clear();
    }
  }, [activeLudoRoom, selfClose]);

  const inLudoWaitingLobby = Boolean(
    activeLudoRoom &&
      activeLudoRoom.status === 'waiting' &&
      !activeLudoRoom.gameState,
  );
  const inLudoArena = Boolean(
    activeLudoLocal || (activeLudoRoom && activeLudoRoom.gameState),
  );

  const waitingLudoRoomId =
    inLudoWaitingLobby && activeLudoRoom ? activeLudoRoom.id : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingLudoRoomId
      ? {
          roomId: waitingLudoRoomId,
          leavePath: getLudoRoomLeavePath(waitingLudoRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleLudoRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveLudoRoom(null);
      setActiveLudoLocal(null);
      if (!wasSelfInitiated) {
        setErrorMessage(formatRoomClosedNotice(reason));
      }
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  const handleLudoRoomKicked = useCallback(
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
      setActiveLudoRoom(null);
      setActiveLudoLocal(null);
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
    if (!waitingLudoRoomId) return;
    return subscribeLudoRoomStream(waitingLudoRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveLudoRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleLudoRoomClosed,
      onRoomKicked: handleLudoRoomKicked,
    });
  }, [authToken, handleLudoRoomClosed, handleLudoRoomKicked, waitingLudoRoomId]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Kỵ Sĩ Khách';

  const handleLaunchLudoSolo = useCallback(
    async (req: LudoSoloLaunchRequest) => {
      setBusyAction('ludo_solo');
      setErrorMessage(null);
      setLudoTheme(req.boardTheme);
      try {
        await ensureGuestReady();
        setActiveLudoRoom(null);
        setActiveLudoLocal({
          mode: req.mode,
          boardTheme: req.boardTheme,
          playerCount: req.playerCount,
          difficulty: req.difficulty,
          playerColor: req.playerColor,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setLudoSessionId((n) => n + 1);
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

  const handleCreateLudoOnlineRoom = useCallback(
    async (req: LudoOnlineCreateRequest) => {
      setBusyAction('ludo_create');
      setErrorMessage(null);
      setLudoTheme(req.boardTheme);
      try {
        await ensureGuestReady();
        const res = await createLudoRoom(req, { authToken });
        if (res.room) {
          setActiveLudoLocal(null);
          setActiveLudoRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể đấu Solo vs Bot AI ngay!'
            : res.error || 'Không thể tạo phòng Cờ Cá Ngựa Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinLudoOnlineRoom = useCallback(
    async (code: string, password?: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setBusyAction('ludo_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinLudoRoom(cleanCode, {
          authToken,
          ...(password ? { password } : {}),
        });
        if (res.room) {
          setActiveLudoLocal(null);
          setActiveLudoRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Cờ Cá Ngựa.'
            : res.error || `Không tìm thấy phòng Cờ Cá Ngựa với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleQuickJoinLudo = useCallback(async () => {
    setBusyAction('ludo_quick_join');
    setErrorMessage(null);
    try {
      await ensureGuestReady();
      const res = await quickJoinRoom(
        'ludo',
        { boardTheme: ludoTheme },
        normalizeLudoRoomSnapshot,
        {
          authToken,
          fallback: {
            listOpenCandidates: async () => {
              const listed = await listLudoRooms({ authToken });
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
            joinByCode: (roomCode) => joinLudoRoom(roomCode, { authToken }),
          },
        },
      );
      if (res.room) {
        setActiveLudoLocal(null);
        setActiveLudoRoom(res.room);
        return;
      }
      setErrorMessage(
        res.offline
          ? 'Không thể kết nối máy chủ phòng Online Cờ Cá Ngựa.'
          : res.error ||
              'Hiện chưa có phòng Cờ Cá Ngựa công khai nào đang chờ. Hãy tạo phòng mới!',
      );
    } finally {
      setBusyAction(null);
    }
  }, [authToken, ensureGuestReady, ludoTheme, setBusyAction, setErrorMessage]);

  const handleToggleLudoReady = useCallback(
    async (ready: boolean) => {
      if (!activeLudoRoom || togglingLudoReady) return;
      setTogglingLudoReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'ludo',
          activeLudoRoom.id,
          ready,
          normalizeLudoRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveLudoRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingLudoReady(false);
      }
    },
    [activeLudoRoom, authToken, setErrorMessage, togglingLudoReady],
  );

  const handleKickLudoPlayer = useCallback(
    async (actorId: string) => {
      if (!activeLudoRoom || kickingLudoActorId) return;
      setKickingLudoActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'ludo',
          activeLudoRoom.id,
          actorId,
          normalizeLudoRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveLudoRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingLudoActorId(null);
      }
    },
    [activeLudoRoom, authToken, kickingLudoActorId, setErrorMessage],
  );

  const handleUpdateLudoLobbyConfig = useCallback(
    async (patch: UpdateLudoRoomConfigRequest) => {
      if (!activeLudoRoom) return;
      if (patch.boardTheme) setLudoTheme(patch.boardTheme);
      setUpdatingLudoConfig(true);
      const res = await updateLudoRoomConfig(activeLudoRoom.id, patch, {
        authToken,
      });
      if (res.room) {
        setActiveLudoRoom((prev) =>
          res.room
            ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
            : prev,
        );
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingLudoConfig(false);
    },
    [activeLudoRoom, authToken, setErrorMessage],
  );

  const handleStartLudoLobbyMatch = useCallback(async () => {
    if (!activeLudoRoom) return;
    setBusyAction('ludo_start');
    setErrorMessage(null);
    const res = await startLudoRoom(activeLudoRoom.id, { authToken }, true);
    if (res.room) {
      setActiveLudoRoom((prev) =>
        res.room
          ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
          : prev,
      );
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeLudoRoom, authToken, setBusyAction, setErrorMessage]);

  const handleCloseLudoShell = useCallback(() => {
    setActiveLudoRoom(null);
    setActiveLudoLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveLudoLobby = useCallback(async () => {
    const targetRoomId =
      activeLudoRoom && activeLudoRoom.status === 'waiting'
        ? activeLudoRoom.id
        : null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveLudoRoom(targetRoomId, { authToken });
    }
    setActiveLudoRoom(null);
    setActiveLudoLocal(null);
    onRefreshLeaderboard();
  }, [
    activeLudoRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteLudoLobby = useCallback(async () => {
    if (!activeLudoRoom || deletingLudoRoom) return;
    const targetRoomId = activeLudoRoom.id;
    setDeletingLudoRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteLudoRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveLudoRoom(null);
        setActiveLudoLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng Cờ Cá Ngựa lúc này.');
    } finally {
      setDeletingLudoRoom(false);
    }
  }, [
    activeLudoRoom,
    authToken,
    deletingLudoRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const handleFollowLudoRematch = useCallback(
    async (rematchRoomId: string, providedRoom?: LudoRoomSnapshot | null) => {
      setReplayingLudo(true);
      setErrorMessage(null);
      try {
        if (providedRoom && providedRoom.gameState) {
          setActiveLudoLocal(null);
          setActiveLudoRoom(providedRoom);
          setLudoSessionId((n) => n + 1);
          return;
        }
        await ensureGuestReady();
        const res = await joinLudoRoom(rematchRoomId, { authToken });
        if (res.room) {
          setActiveLudoLocal(null);
          setActiveLudoRoom(res.room);
          setLudoSessionId((n) => n + 1);
        }
      } finally {
        setReplayingLudo(false);
      }
    },
    [authToken, ensureGuestReady, setErrorMessage],
  );

  const handleRematchLudo = useCallback(async () => {
    if (replayingLudo) return;
    setReplayingLudo(true);
    setErrorMessage(null);
    try {
      if (activeLudoRoom) {
        const res = await rematchLudoRoom(activeLudoRoom.id, { authToken });
        if (res.room) {
          setActiveLudoLocal(null);
          setActiveLudoRoom(res.room);
          setLudoSessionId((n) => n + 1);
          return;
        }
        if (res.rematchRoomId) {
          await handleFollowLudoRematch(res.rematchRoomId, null);
          return;
        }
        setErrorMessage(
          res.error ||
            'Không thể tạo ván đấu lại Online. Đang mở ván đấu với Bot AI...',
        );
        setActiveLudoRoom(null);
        setActiveLudoLocal({
          mode: activeLudoRoom.mode,
          boardTheme: activeLudoRoom.boardTheme,
          playerCount: Math.max(2, Math.min(4, activeLudoRoom.maxPlayers)) as
            | 2
            | 3
            | 4,
          difficulty: activeLudoRoom.aiDifficulty,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setLudoSessionId((n) => n + 1);
        return;
      }

      if (activeLudoLocal) {
        setActiveLudoLocal({ ...activeLudoLocal, seed: undefined });
        setLudoSessionId((n) => n + 1);
      }
    } finally {
      setReplayingLudo(false);
    }
  }, [
    activeLudoLocal,
    activeLudoRoom,
    authToken,
    handleFollowLudoRematch,
    isAuthenticated,
    replayingLudo,
    resolvedPlayerName,
    setErrorMessage,
    viewerIdentityId,
  ]);

  const ludoMyActorId = activeLudoRoom
    ? (activeLudoRoom.myActorId ??
      activeLudoRoom.players.find(
        (p) => p.playerId && p.playerId === viewerIdentityId,
      )?.id ??
      activeLudoRoom.hostActorId)
    : 'p1';
  myActorIdRef.current = activeLudoRoom ? ludoMyActorId : null;

  return {
    ludoTheme,
    setLudoTheme,
    ludoCameraMode,
    setLudoCameraMode,
    activeLudoRoom,
    activeLudoLocal,
    ludoSessionId,
    updatingLudoConfig,
    togglingLudoReady,
    kickingLudoActorId,
    replayingLudo,
    deletingLudoRoom,
    inLudoWaitingLobby,
    inLudoArena,
    ludoMyActorId,
    handleLaunchLudoSolo,
    handleCreateLudoOnlineRoom,
    handleJoinLudoOnlineRoom,
    handleQuickJoinLudo,
    handleUpdateLudoLobbyConfig,
    handleToggleLudoReady,
    handleKickLudoPlayer,
    handleStartLudoLobbyMatch,
    handleCloseLudoShell,
    handleLeaveLudoLobby,
    handleDeleteLudoLobby,
    handleFollowLudoRematch,
    handleRematchLudo,
    handleLudoRoomClosed,
  };
}
