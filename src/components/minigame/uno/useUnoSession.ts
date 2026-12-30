'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
import {
  createUnoRoom,
  deleteUnoRoom,
  getUnoRoom,
  getUnoRoomLeavePath,
  joinUnoRoom,
  leaveUnoRoom,
  listUnoRooms,
  normalizeUnoRoomSnapshot,
  rematchUnoRoom,
  startUnoRoom,
  subscribeUnoRoomStream,
  updateUnoRoomConfig,
} from '@/lib/minigame/uno/api';
import { getDefaultThemeForMode } from '@/lib/minigame/uno/decks';
import type {
  CreateUnoRoomRequest,
  UnoAvatarId,
  UnoDifficulty,
  UnoLocalLaunchConfig,
  UnoMode,
  UnoRoomSnapshot,
  UnoRulesConfig,
  UnoTableTheme,
  UpdateUnoRoomConfigRequest,
} from '@/lib/minigame/uno/types';

export interface UnoSoloLaunchRequest {
  mode: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  playerCount: 2 | 3 | 4;
  aiDifficulty: UnoDifficulty;
  tableTheme: UnoTableTheme;
  avatarId: UnoAvatarId;
  targetScore: 0 | 200 | 500;
  turnTimeoutSec: 15 | 20 | 30;
}

export interface UnoOnlineCreateRequest {
  name?: string;
  mode: UnoMode;
  rules?: Partial<UnoRulesConfig>;
  maxPlayers: 2 | 3 | 4;
  tableTheme: UnoTableTheme;
  avatarId: UnoAvatarId;
  aiDifficulty: UnoDifficulty;
  targetScore: 0 | 200 | 500;
  turnTimeoutSec: 15 | 20 | 30;
  isPrivate: boolean;
  password?: string;
}

export interface UseUnoSessionOptions {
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

export function useUnoSession({
  authToken,
  isAuthenticated,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseUnoSessionOptions) {
  const [unoAvatar, setUnoAvatar] = useState<UnoAvatarId>('fox');
  const [unoTheme, setUnoTheme] = useState<UnoTableTheme>('emerald');
  const [activeUnoRoom, setActiveUnoRoom] = useState<UnoRoomSnapshot | null>(
    null,
  );
  const [activeUnoLocal, setActiveUnoLocal] =
    useState<UnoLocalLaunchConfig | null>(null);
  const [updatingUnoConfig, setUpdatingUnoConfig] = useState(false);
  const [togglingUnoReady, setTogglingUnoReady] = useState(false);
  const [kickingUnoActorId, setKickingUnoActorId] = useState<string | null>(
    null,
  );
  const [deletingUnoRoom, setDeletingUnoRoom] = useState(false);
  const [unoSessionId, setUnoSessionId] = useState(0);
  const [unoReplaying, setUnoReplaying] = useState(false);
  const rematchInFlightRef = useRef(false);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeUnoRoom?.id ?? null);
  activeRoomIdRef.current = activeUnoRoom?.id ?? null;
  const myActorIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeUnoRoom) {
      selfClose.clear();
    }
  }, [activeUnoRoom, selfClose]);

  const inUnoWaitingLobby = Boolean(
    activeUnoRoom &&
      activeUnoRoom.status === 'waiting' &&
      !activeUnoRoom.gameState,
  );
  const inUnoArena = Boolean(
    activeUnoLocal || (activeUnoRoom && activeUnoRoom.gameState),
  );

  const waitingUnoRoomId = inUnoWaitingLobby && activeUnoRoom ? activeUnoRoom.id : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingUnoRoomId
      ? {
          roomId: waitingUnoRoomId,
          leavePath: getUnoRoomLeavePath(waitingUnoRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleUnoRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveUnoRoom(null);
      setActiveUnoLocal(null);
      if (!wasSelfInitiated) {
        setErrorMessage(formatRoomClosedNotice(reason));
      }
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  const handleUnoRoomKicked = useCallback(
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
      setActiveUnoRoom(null);
      setActiveUnoLocal(null);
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

  // Live SSE sync while inside UNO Waiting Lobby (strictly preserves local myActorId)
  useEffect(() => {
    if (!waitingUnoRoomId) return;
    return subscribeUnoRoomStream(waitingUnoRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveUnoRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleUnoRoomClosed,
      onRoomKicked: handleUnoRoomKicked,
    });
  }, [authToken, handleUnoRoomClosed, handleUnoRoomKicked, waitingUnoRoomId]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Bài Thủ Khách';

  const handleLaunchUnoSolo = useCallback(
    async (config: UnoSoloLaunchRequest) => {
      setBusyAction('uno_solo');
      setErrorMessage(null);
      setUnoAvatar(config.avatarId);
      setUnoTheme(config.tableTheme);

      const localFallback: UnoLocalLaunchConfig = {
        mode: config.mode,
        rules: config.rules,
        playerCount: config.playerCount,
        aiDifficulty: config.aiDifficulty,
        tableTheme: config.tableTheme,
        avatarId: config.avatarId,
        playerName: resolvedPlayerName,
        targetScore: config.targetScore,
        turnTimeoutSec: config.turnTimeoutSec,
      };

      try {
        await ensureGuestReady();
        const req: CreateUnoRoomRequest = {
          mode: config.mode,
          rules: config.rules,
          maxPlayers: config.playerCount,
          tableTheme: config.tableTheme,
          avatarId: config.avatarId,
          isSoloAi: true,
          aiCount: Math.max(1, config.playerCount - 1),
          aiDifficulty: config.aiDifficulty,
          targetScore: config.targetScore,
          turnTimeoutSec: config.turnTimeoutSec,
          isPrivate: true,
        };
        const res = await createUnoRoom(req, { authToken });
        if (res.room) {
          if (res.room.gameState) {
            setActiveUnoLocal(null);
            setActiveUnoRoom(res.room);
            return;
          }
          const started = await startUnoRoom(res.room.id, { authToken });
          if (started.room && started.room.gameState) {
            setActiveUnoLocal(null);
            setActiveUnoRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveUnoRoom(null);
        setActiveUnoLocal(localFallback);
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

  const handleCreateUnoOnline = useCallback(
    async (config: UnoOnlineCreateRequest) => {
      setBusyAction('uno_create');
      setErrorMessage(null);
      setUnoAvatar(config.avatarId);
      setUnoTheme(config.tableTheme);
      try {
        await ensureGuestReady();
        const res = await createUnoRoom(
          {
            ...(config.name?.trim() ? { name: config.name.trim() } : {}),
            mode: config.mode,
            rules: config.rules,
            maxPlayers: config.maxPlayers,
            tableTheme: config.tableTheme,
            avatarId: config.avatarId,
            isSoloAi: false,
            aiDifficulty: config.aiDifficulty,
            targetScore: config.targetScore,
            turnTimeoutSec: config.turnTimeoutSec,
            isPrivate: config.isPrivate,
            ...(config.password ? { password: config.password } : {}),
          },
          { authToken },
        );
        if (res.room) {
          setActiveUnoLocal(null);
          setActiveUnoRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online UNO chưa sẵn sàng. Bạn có thể chọn "Đấu Ngay với Bot AI"!'
            : res.error || 'Không thể tạo phòng UNO Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinUnoOnline = useCallback(
    async (code: string, avatarId?: UnoAvatarId, password?: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosenAvatar = avatarId ?? unoAvatar;
      setBusyAction('uno_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinUnoRoom(
          cleanCode,
          { avatarId: chosenAvatar, ...(password ? { password } : {}) },
          { authToken },
        );
        if (res.room) {
          setUnoAvatar(chosenAvatar);
          setUnoTheme(
            res.room.tableTheme ?? getDefaultThemeForMode(res.room.mode),
          );
          setActiveUnoLocal(null);
          setActiveUnoRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online UNO.'
            : res.error || `Không tìm thấy phòng UNO với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage, unoAvatar],
  );

  const handleQuickJoinUno = useCallback(async () => {
    setBusyAction('uno_quick_join');
    setErrorMessage(null);
    try {
      await ensureGuestReady();
      const res = await quickJoinRoom(
        'uno',
        { avatarId: unoAvatar, tableTheme: unoTheme },
        normalizeUnoRoomSnapshot,
        {
          authToken,
          fallback: {
            listOpenCandidates: async () => {
              const listed = await listUnoRooms({ authToken });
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
              joinUnoRoom(roomCode, { avatarId: unoAvatar }, { authToken }),
          },
        },
      );
      if (res.room) {
        setUnoTheme(
          res.room.tableTheme ?? getDefaultThemeForMode(res.room.mode),
        );
        setActiveUnoLocal(null);
        setActiveUnoRoom(res.room);
        return;
      }
      setErrorMessage(
        res.offline
          ? 'Không thể kết nối máy chủ phòng Online UNO.'
          : res.error ||
              'Hiện chưa có phòng UNO công khai nào đang chờ. Hãy tạo phòng mới!',
      );
    } finally {
      setBusyAction(null);
    }
  }, [
    authToken,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    unoAvatar,
    unoTheme,
  ]);

  const handleToggleUnoReady = useCallback(
    async (ready: boolean) => {
      if (!activeUnoRoom || togglingUnoReady) return;
      setTogglingUnoReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'uno',
          activeUnoRoom.id,
          ready,
          normalizeUnoRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveUnoRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingUnoReady(false);
      }
    },
    [activeUnoRoom, authToken, setErrorMessage, togglingUnoReady],
  );

  const handleKickUnoPlayer = useCallback(
    async (actorId: string) => {
      if (!activeUnoRoom || kickingUnoActorId) return;
      setKickingUnoActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'uno',
          activeUnoRoom.id,
          actorId,
          normalizeUnoRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveUnoRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingUnoActorId(null);
      }
    },
    [activeUnoRoom, authToken, kickingUnoActorId, setErrorMessage],
  );

  const handleUpdateUnoLobbyConfig = useCallback(
    async (patch: UpdateUnoRoomConfigRequest) => {
      if (!activeUnoRoom) return;
      if (patch.avatarId) setUnoAvatar(patch.avatarId);
      if (patch.tableTheme) setUnoTheme(patch.tableTheme);
      setUpdatingUnoConfig(true);
      const res = await updateUnoRoomConfig(activeUnoRoom.id, patch, {
        authToken,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveUnoRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingUnoConfig(false);
    },
    [activeUnoRoom, authToken, setErrorMessage],
  );

  const handleStartUnoLobbyMatch = useCallback(async () => {
    if (!activeUnoRoom) return;
    setBusyAction('uno_start');
    setErrorMessage(null);
    const res = await startUnoRoom(activeUnoRoom.id, { authToken });
    const updatedRoom = res.room;
    if (updatedRoom) {
      setActiveUnoRoom((prev) => ({
        ...updatedRoom,
        myActorId: prev?.myActorId ?? updatedRoom.myActorId,
      }));
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeUnoRoom, authToken, setBusyAction, setErrorMessage]);

  // Separated from handleLeaveUnoLobby: UnoGameShell dispatches leaveUnoRoom() on active exit.
  // Calling this after match_over or shell exit NEVER triggers a duplicate POST /leave 404!
  const handleCloseUnoShell = useCallback(() => {
    setActiveUnoRoom(null);
    setActiveUnoLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveUnoLobby = useCallback(async () => {
    const targetRoomId =
      activeUnoRoom && activeUnoRoom.status === 'waiting'
        ? activeUnoRoom.id
        : null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveUnoRoom(targetRoomId, { authToken });
    }
    setActiveUnoRoom(null);
    setActiveUnoLocal(null);
    onRefreshLeaderboard();
  }, [
    activeUnoRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteUnoLobby = useCallback(async () => {
    if (!activeUnoRoom || deletingUnoRoom) return;
    const targetRoomId = activeUnoRoom.id;
    setDeletingUnoRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteUnoRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveUnoRoom(null);
        setActiveUnoLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng UNO lúc này.');
    } catch (err) {
      selfClose.clear(targetRoomId);
      throw err;
    } finally {
      setDeletingUnoRoom(false);
    }
  }, [
    activeUnoRoom,
    authToken,
    deletingUnoRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const unoRoomMyActorId = useMemo(() => {
    if (!activeUnoRoom) return null;
    if (activeUnoRoom.myActorId) return activeUnoRoom.myActorId;
    const matched = activeUnoRoom.players.find(
      (p) => p.playerId && p.playerId === viewerIdentityId,
    );
    return matched?.id ?? activeUnoRoom.hostActorId;
  }, [activeUnoRoom, viewerIdentityId]);
  myActorIdRef.current = unoRoomMyActorId;

  const isSoloAiRoom = Boolean(
    activeUnoRoom?.isPrivate &&
      activeUnoRoom.players.filter((p) => !p.isAi).length <= 1,
  );

  const handleRematchUno = useCallback(async () => {
    if (rematchInFlightRef.current) return;
    if (!activeUnoRoom) {
      if (activeUnoLocal) {
        setUnoSessionId((n) => n + 1);
      }
      return;
    }

    rematchInFlightRef.current = true;
    setUnoReplaying(true);
    setErrorMessage(null);
    try {
      const res = await rematchUnoRoom(activeUnoRoom.id, { authToken });
      if (res.room) {
        setActiveUnoLocal(null);
        setActiveUnoRoom(res.room);
        setUnoSessionId((n) => n + 1);
        return;
      }
      if (res.offline && isSoloAiRoom) {
        setActiveUnoRoom(null);
        setActiveUnoLocal({
          mode: activeUnoRoom.mode,
          rules: activeUnoRoom.rules,
          playerCount: Math.max(
            2,
            Math.min(4, activeUnoRoom.players.length || activeUnoRoom.maxPlayers),
          ) as 2 | 3 | 4,
          aiDifficulty: activeUnoRoom.aiDifficulty,
          tableTheme: activeUnoRoom.tableTheme,
          avatarId: unoAvatar,
          playerName: resolvedPlayerName,
          targetScore: activeUnoRoom.rules.targetScore as 0 | 200 | 500,
          turnTimeoutSec: activeUnoRoom.rules.turnTimeoutSec as 15 | 20 | 30,
        });
        setUnoSessionId((n) => n + 1);
        return;
      }
      if (res.error) {
        setErrorMessage(res.error);
      }
    } finally {
      rematchInFlightRef.current = false;
      setUnoReplaying(false);
    }
  }, [
    activeUnoLocal,
    activeUnoRoom,
    authToken,
    isSoloAiRoom,
    resolvedPlayerName,
    setErrorMessage,
    unoAvatar,
  ]);

  const handleFollowUnoRematch = useCallback(
    async (rematchRoomId: string) => {
      if (
        !activeUnoRoom ||
        activeUnoRoom.id === rematchRoomId ||
        rematchInFlightRef.current
      ) {
        return;
      }
      rematchInFlightRef.current = true;
      setUnoReplaying(true);
      try {
        const res = await rematchUnoRoom(activeUnoRoom.id, { authToken });
        const nextRoom =
          res.room ?? (await getUnoRoom(rematchRoomId, { authToken })).room;
        if (nextRoom) {
          setActiveUnoLocal(null);
          setActiveUnoRoom(nextRoom);
          setUnoSessionId((n) => n + 1);
        }
      } finally {
        rematchInFlightRef.current = false;
        setUnoReplaying(false);
      }
    },
    [activeUnoRoom, authToken],
  );

  return {
    unoAvatar,
    setUnoAvatar,
    unoTheme,
    setUnoTheme,
    activeUnoRoom,
    activeUnoLocal,
    updatingUnoConfig,
    togglingUnoReady,
    kickingUnoActorId,
    deletingUnoRoom,
    unoSessionId,
    unoReplaying,
    inUnoWaitingLobby,
    inUnoArena,
    unoRoomMyActorId,
    isSoloAiRoom,
    handleLaunchUnoSolo,
    handleCreateUnoOnline,
    handleJoinUnoOnline,
    handleQuickJoinUno,
    handleUpdateUnoLobbyConfig,
    handleToggleUnoReady,
    handleKickUnoPlayer,
    handleStartUnoLobbyMatch,
    handleCloseUnoShell,
    handleLeaveUnoLobby,
    handleDeleteUnoLobby,
    handleUnoRoomClosed,
    handleRematchUno,
    handleFollowUnoRematch,
  };
}
