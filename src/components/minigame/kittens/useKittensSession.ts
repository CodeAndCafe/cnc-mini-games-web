'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  type CreateKittensRoomRequest,
  type KittensAvatarId,
  type KittensDifficulty,
  type KittensLocalLaunchConfig,
  type KittensMode,
  type KittensPlayerCount,
  type KittensRoomSnapshot,
  type KittensTableTheme,
  type UpdateKittensRoomConfigRequest,
  clampKittensPlayerCount,
  createKittensRoom,
  deleteKittensRoom,
  getDefaultKittensThemeForMode,
  getKittensRoom,
  getKittensRoomLeavePath,
  joinKittensRoom,
  leaveKittensRoom,
  listKittensRooms,
  normalizeKittensRoomSnapshot,
  rematchKittensRoom,
  startKittensRoom,
  subscribeKittensRoomStream,
  updateKittensRoomConfig,
} from '@/lib/minigame/kittens';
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

export interface KittensSoloLaunchRequest {
  mode: KittensMode;
  playerCount: KittensPlayerCount;
  aiDifficulty: KittensDifficulty;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  turnTimeoutSec: 15 | 20 | 30;
}

export interface KittensOnlineCreateRequest {
  name?: string;
  mode: KittensMode;
  maxPlayers: KittensPlayerCount;
  tableTheme: KittensTableTheme;
  avatarId: KittensAvatarId;
  aiDifficulty: KittensDifficulty;
  turnTimeoutSec: 15 | 20 | 30;
  isPrivate: boolean;
  password?: string;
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
  const [togglingKittensReady, setTogglingKittensReady] = useState(false);
  const [kickingKittensActorId, setKickingKittensActorId] = useState<
    string | null
  >(null);
  const [deletingKittensRoom, setDeletingKittensRoom] = useState(false);
  const [kittensSessionId, setKittensSessionId] = useState(0);
  const [kittensReplaying, setKittensReplaying] = useState(false);
  const rematchInFlightRef = useRef(false);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeKittensRoom?.id ?? null);
  activeRoomIdRef.current = activeKittensRoom?.id ?? null;
  const myActorIdRef = useRef<string | null>(null);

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

  const handleKittensRoomKicked = useCallback(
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
      setActiveKittensRoom(null);
      setActiveKittensLocal(null);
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
      onRoomKicked: handleKittensRoomKicked,
    });
  }, [
    authToken,
    handleKittensRoomClosed,
    handleKittensRoomKicked,
    waitingKittensRoomId,
  ]);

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
            ...(config.name?.trim() ? { name: config.name.trim() } : {}),
            mode: config.mode,
            maxPlayers: config.maxPlayers,
            tableTheme: config.tableTheme,
            avatarId: config.avatarId,
            isSoloAi: false,
            aiDifficulty: config.aiDifficulty,
            turnTimeoutSec: config.turnTimeoutSec,
            isPrivate: config.isPrivate,
            ...(config.password ? { password: config.password } : {}),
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
    async (code: string, avatarId?: KittensAvatarId, password?: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosenAvatar = avatarId ?? kittensAvatar;
      setBusyAction('kittens_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinKittensRoom(
          cleanCode,
          { avatarId: chosenAvatar, ...(password ? { password } : {}) },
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

  const handleQuickJoinKittens = useCallback(async () => {
    setBusyAction('kittens_quick_join');
    setErrorMessage(null);
    try {
      await ensureGuestReady();
      const res = await quickJoinRoom(
        'kittens',
        { avatarId: kittensAvatar, tableTheme: kittensTheme },
        normalizeKittensRoomSnapshot,
        {
          authToken,
          fallback: {
            listOpenCandidates: async () => {
              const listed = await listKittensRooms({ authToken });
              return {
                offline: listed.offline,
                candidates: listed.rooms.map((r) => ({
                  roomCode: r.roomCode,
                  status: r.status,
                  isPrivate: r.isPrivate,
                  hasPassword: r.hasPassword,
                  playerCount: r.playerCount,
                  maxPlayers: r.maxPlayers,
                })),
              };
            },
            joinByCode: (roomCode) =>
              joinKittensRoom(
                roomCode,
                { avatarId: kittensAvatar },
                { authToken },
              ),
          },
        },
      );
      if (res.room) {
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
          : res.error ||
              'Hiện chưa có phòng Mèo Nổ công khai nào đang chờ. Hãy tạo phòng mới!',
      );
    } finally {
      setBusyAction(null);
    }
  }, [
    authToken,
    ensureGuestReady,
    kittensAvatar,
    kittensTheme,
    setBusyAction,
    setErrorMessage,
  ]);

  const handleToggleKittensReady = useCallback(
    async (ready: boolean) => {
      if (!activeKittensRoom || togglingKittensReady) return;
      setTogglingKittensReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'kittens',
          activeKittensRoom.id,
          ready,
          normalizeKittensRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveKittensRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingKittensReady(false);
      }
    },
    [activeKittensRoom, authToken, setErrorMessage, togglingKittensReady],
  );

  const handleKickKittensPlayer = useCallback(
    async (actorId: string) => {
      if (!activeKittensRoom || kickingKittensActorId) return;
      setKickingKittensActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'kittens',
          activeKittensRoom.id,
          actorId,
          normalizeKittensRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveKittensRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingKittensActorId(null);
      }
    },
    [activeKittensRoom, authToken, kickingKittensActorId, setErrorMessage],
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
  myActorIdRef.current = kittensRoomMyActorId;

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
          playerCount: clampKittensPlayerCount(
            activeKittensRoom.players.length || activeKittensRoom.maxPlayers,
          ),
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
    togglingKittensReady,
    kickingKittensActorId,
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
    handleQuickJoinKittens,
    handleUpdateKittensLobbyConfig,
    handleToggleKittensReady,
    handleKickKittensPlayer,
    handleStartKittensLobbyMatch,
    handleCloseKittensShell,
    handleLeaveKittensLobby,
    handleDeleteKittensLobby,
    handleKittensRoomClosed,
    handleRematchKittens,
    handleFollowKittensRematch,
  };
}
