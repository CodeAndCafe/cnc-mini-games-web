'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  type CreateKittensRoomRequest,
  type KittensAvatarId,
  type KittensDifficulty,
  type KittensLocalLaunchConfig,
  type KittensMode,
  type KittensRoomSnapshot,
  type KittensTableTheme,
  type UpdateKittensRoomConfigRequest,
  createKittensRoom,
  deleteKittensRoom,
  getDefaultKittensThemeForMode,
  getKittensRoom,
  getKittensRoomLeavePath,
  joinKittensRoom,
  leaveKittensRoom,
  rematchKittensRoom,
  startKittensRoom,
  subscribeKittensRoomStream,
  updateKittensRoomConfig,
} from '@/lib/minigame/kittens';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  formatRoomClosedNotice,
  useSelfCloseTracker,
  useWaitingRoomLeaveGuard,
} from '@/lib/minigame/shared/roomLifecycle';

export interface KittensSoloLaunchRequest {
  mode: KittensMode;
  playerCount: 2 | 3 | 4 | 5;
  aiDifficulty: KittensDifficulty;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  turnTimeoutSec: 15 | 20 | 30;
}

export interface KittensOnlineCreateRequest {
  mode: KittensMode;
  maxPlayers: 2 | 3 | 4 | 5;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  aiDifficulty: KittensDifficulty;
  turnTimeoutSec: 15 | 20 | 30;
  isPrivate: boolean;
}

export interface UseKittensSessionOptions {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  viewerIdentityId: string | null;
  guestProfile: GuestProfile | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  setBusyAction: (action: string | null) => void;
  setErrorMessage: (message: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export function useKittensSession({
  authToken,
  isAuthenticated,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseKittensSessionOptions) {
  const [kittensAvatar, setKittensAvatar] = useState<KittensAvatarId>('bomber');
  const [kittensTheme, setKittensTheme] =
    useState<KittensTableTheme>('cat_cafe');
  const [activeKittensRoom, setActiveKittensRoom] =
    useState<KittensRoomSnapshot | null>(null);
  const [activeKittensLocal, setActiveKittensLocal] =
    useState<KittensLocalLaunchConfig | null>(null);
  const [updatingKittensConfig, setUpdatingKittensConfig] = useState(false);
  const [deletingKittensRoom, setDeletingKittensRoom] = useState(false);
  const [kittensSessionId, setKittensSessionId] = useState(0);
  const [kittensReplaying, setKittensReplaying] = useState(false);
  const rematchInFlightRef = useRef(false);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeKittensRoom?.id ?? null);
  activeRoomIdRef.current = activeKittensRoom?.id ?? null;

  useEffect(() => {
    if (!activeKittensRoom) {
      selfClose.clear();
    }
  }, [activeKittensRoom, selfClose]);

  const inKittensWaitingLobby = Boolean(
    activeKittensRoom &&
      activeKittensRoom.status === 'waiting' &&
      !activeKittensRoom.gameState,
  );
  const inKittensArena = Boolean(
    activeKittensLocal || (activeKittensRoom && activeKittensRoom.gameState),
  );

  const waitingKittensRoomId =
    inKittensWaitingLobby && activeKittensRoom ? activeKittensRoom.id : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingKittensRoomId
      ? {
          roomId: waitingKittensRoomId,
          leavePath: getKittensRoomLeavePath(waitingKittensRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleKittensRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveKittensRoom(null);
      setActiveKittensLocal(null);
      if (!wasSelfInitiated) {
        setErrorMessage(formatRoomClosedNotice(reason));
      }
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  // Live SSE sync while inside Kittens Waiting Lobby (strictly preserves local myActorId)
  useEffect(() => {
    if (!waitingKittensRoomId) return;
    return subscribeKittensRoomStream(waitingKittensRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveKittensRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleKittensRoomClosed,
    });
  }, [authToken, handleKittensRoomClosed, waitingKittensRoomId]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Mèo Thủ Khách';

  const handleLaunchKittensSolo = useCallback(
    async (config: KittensSoloLaunchRequest) => {
      setBusyAction('kittens_solo');
      setErrorMessage(null);
      setKittensAvatar(config.avatarId);
      setKittensTheme(config.tableTheme);

      const localFallback: KittensLocalLaunchConfig = {
        mode: config.mode,
        playerCount: config.playerCount,
        aiDifficulty: config.aiDifficulty,
        tableTheme: config.tableTheme,
        avatarId: config.avatarId,
        playerName: resolvedPlayerName,
        turnTimeoutSec: config.turnTimeoutSec,
      };

      try {
        await ensureGuestReady();
        const req: CreateKittensRoomRequest = {
          mode: config.mode,
          maxPlayers: config.playerCount,
          tableTheme: config.tableTheme,
          avatarId: config.avatarId,
          isSoloAi: true,
          aiCount: Math.max(1, config.playerCount - 1),
          aiDifficulty: config.aiDifficulty,
          turnTimeoutSec: config.turnTimeoutSec,
          isPrivate: true,
        };
        const res = await createKittensRoom(req, { authToken });
        if (res.room) {
          if (res.room.gameState) {
            setActiveKittensLocal(null);
            setActiveKittensRoom(res.room);
            return;
          }
          const started = await startKittensRoom(res.room.id, { authToken });
          if (started.room && started.room.gameState) {
            setActiveKittensLocal(null);
            setActiveKittensRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveKittensRoom(null);
        setActiveKittensLocal(localFallback);
      } finally {
        setBusyAction(null);
      }
    },
    [
      authToken,
      ensureGuestReady,
      resolvedPlayerName,
      setBusyAction,
      setErrorMessage,
    ],
  );

  const handleCreateKittensOnline = useCallback(
    async (config: KittensOnlineCreateRequest) => {
      setBusyAction('kittens_create');
      setErrorMessage(null);
      setKittensAvatar(config.avatarId);
      setKittensTheme(config.tableTheme);
      try {
        await ensureGuestReady();
        const res = await createKittensRoom(
          {
            mode: config.mode,
            maxPlayers: config.maxPlayers,
            tableTheme: config.tableTheme,
            avatarId: config.avatarId,
            isSoloAi: false,
            aiDifficulty: config.aiDifficulty,
            turnTimeoutSec: config.turnTimeoutSec,
            isPrivate: config.isPrivate,
          },
          { authToken },
        );
        if (res.room) {
          setActiveKittensLocal(null);
          setActiveKittensRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online Mèo Nổ chưa sẵn sàng. Bạn có thể chọn "Bắt Đầu Đấu Bot Ngay"!'
            : res.error || 'Không thể tạo phòng Mèo Nổ Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinKittensOnline = useCallback(
    async (code: string, avatarId?: KittensAvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosenAvatar = avatarId ?? kittensAvatar;
      setBusyAction('kittens_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinKittensRoom(
          cleanCode,
          { avatarId: chosenAvatar },
          { authToken },
        );
        if (res.room) {
          setKittensAvatar(chosenAvatar);
          setKittensTheme(
            res.room.tableTheme ?? getDefaultKittensThemeForMode(res.room.mode),
          );
          setActiveKittensLocal(null);
          setActiveKittensRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Mèo Nổ.'
            : res.error || `Không tìm thấy phòng Mèo Nổ với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [
      authToken,
      ensureGuestReady,
      kittensAvatar,
      setBusyAction,
      setErrorMessage,
    ],
  );

  const handleUpdateKittensLobbyConfig = useCallback(
    async (patch: UpdateKittensRoomConfigRequest) => {
      if (!activeKittensRoom) return;
      if (patch.avatarId) setKittensAvatar(patch.avatarId);
      if (patch.tableTheme) setKittensTheme(patch.tableTheme);
      setUpdatingKittensConfig(true);
      const res = await updateKittensRoomConfig(activeKittensRoom.id, patch, {
        authToken,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveKittensRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingKittensConfig(false);
    },
    [activeKittensRoom, authToken, setErrorMessage],
  );

  const handleStartKittensLobbyMatch = useCallback(async () => {
    if (!activeKittensRoom) return;
    setBusyAction('kittens_start');
    setErrorMessage(null);
    const res = await startKittensRoom(activeKittensRoom.id, { authToken });
    const updatedRoom = res.room;
    if (updatedRoom) {
      setActiveKittensRoom((prev) => ({
        ...updatedRoom,
        myActorId: prev?.myActorId ?? updatedRoom.myActorId,
      }));
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeKittensRoom, authToken, setBusyAction, setErrorMessage]);

  // Separated from handleLeaveKittensLobby: KittensGameShell dispatches leaveKittensRoom() on active exit.
  // Calling this after match_over or shell exit NEVER triggers a duplicate POST /leave 404!
  const handleCloseKittensShell = useCallback(() => {
    setActiveKittensRoom(null);
    setActiveKittensLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveKittensLobby = useCallback(async () => {
    const targetRoomId =
      activeKittensRoom && activeKittensRoom.status === 'waiting'
        ? activeKittensRoom.id
        : null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveKittensRoom(targetRoomId, { authToken });
    }
    setActiveKittensRoom(null);
    setActiveKittensLocal(null);
    onRefreshLeaderboard();
  }, [
    activeKittensRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteKittensLobby = useCallback(async () => {
    if (!activeKittensRoom || deletingKittensRoom) return;
    const targetRoomId = activeKittensRoom.id;
    setDeletingKittensRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteKittensRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveKittensRoom(null);
        setActiveKittensLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng Mèo Nổ lúc này.');
    } catch (err) {
      selfClose.clear(targetRoomId);
      throw err;
    } finally {
      setDeletingKittensRoom(false);
    }
  }, [
    activeKittensRoom,
    authToken,
    deletingKittensRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const kittensRoomMyActorId = useMemo(() => {
    if (!activeKittensRoom) return null;
    if (activeKittensRoom.myActorId) return activeKittensRoom.myActorId;
    const matched = activeKittensRoom.players.find(
      (p) => p.playerId && p.playerId === viewerIdentityId,
    );
    return matched?.id ?? activeKittensRoom.hostActorId;
  }, [activeKittensRoom, viewerIdentityId]);

  const isSoloAiRoom = Boolean(
    activeKittensRoom?.isPrivate &&
      activeKittensRoom.players.filter((p) => !p.isAi).length <= 1,
  );

  const handleRematchKittens = useCallback(async () => {
    if (rematchInFlightRef.current) return;
    if (!activeKittensRoom) {
      if (activeKittensLocal) {
        setKittensSessionId((n) => n + 1);
      }
      return;
    }

    rematchInFlightRef.current = true;
    setKittensReplaying(true);
    setErrorMessage(null);
    try {
      const res = await rematchKittensRoom(activeKittensRoom.id, { authToken });
      if (res.room) {
        setActiveKittensLocal(null);
        setActiveKittensRoom(res.room);
        setKittensSessionId((n) => n + 1);
        return;
      }
      if (res.offline && isSoloAiRoom) {
        setActiveKittensRoom(null);
        setActiveKittensLocal({
          mode: activeKittensRoom.mode,
          playerCount: Math.max(
            2,
            Math.min(
              5,
              activeKittensRoom.players.length || activeKittensRoom.maxPlayers,
            ),
          ) as 2 | 3 | 4 | 5,
          aiDifficulty: activeKittensRoom.aiDifficulty,
          tableTheme: activeKittensRoom.tableTheme,
          avatarId: kittensAvatar,
          playerName: resolvedPlayerName,
          turnTimeoutSec: activeKittensRoom.turnTimeoutSec as 15 | 20 | 30,
        });
        setKittensSessionId((n) => n + 1);
        return;
      }
      if (res.error) {
        setErrorMessage(res.error);
      }
    } finally {
      rematchInFlightRef.current = false;
      setKittensReplaying(false);
    }
  }, [
    activeKittensLocal,
    activeKittensRoom,
    authToken,
    isSoloAiRoom,
    kittensAvatar,
    resolvedPlayerName,
    setErrorMessage,
  ]);

  const handleFollowKittensRematch = useCallback(
    async (rematchRoomId: string) => {
      if (
        !activeKittensRoom ||
        activeKittensRoom.id === rematchRoomId ||
        rematchInFlightRef.current
      ) {
        return;
      }
      rematchInFlightRef.current = true;
      setKittensReplaying(true);
      try {
        const res = await rematchKittensRoom(activeKittensRoom.id, {
          authToken,
        });
        const nextRoom =
          res.room ?? (await getKittensRoom(rematchRoomId, { authToken })).room;
        if (nextRoom) {
          setActiveKittensLocal(null);
          setActiveKittensRoom(nextRoom);
          setKittensSessionId((n) => n + 1);
        }
      } finally {
        rematchInFlightRef.current = false;
        setKittensReplaying(false);
      }
    },
    [activeKittensRoom, authToken],
  );

  return {
    kittensAvatar,
    setKittensAvatar,
    kittensTheme,
    setKittensTheme,
    activeKittensRoom,
    activeKittensLocal,
    updatingKittensConfig,
    deletingKittensRoom,
    kittensSessionId,
    kittensReplaying,
    inKittensWaitingLobby,
    inKittensArena,
    kittensRoomMyActorId,
    isSoloAiRoom,
    handleLaunchKittensSolo,
    handleCreateKittensOnline,
    handleJoinKittensOnline,
    handleUpdateKittensLobbyConfig,
    handleStartKittensLobbyMatch,
    handleCloseKittensShell,
    handleLeaveKittensLobby,
    handleDeleteKittensLobby,
    handleKittensRoomClosed,
    handleRematchKittens,
    handleFollowKittensRematch,
  };
}
