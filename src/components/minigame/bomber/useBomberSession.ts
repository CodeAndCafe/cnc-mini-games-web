'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  type BomberCharacterId,
  type BomberLocalLaunchConfig,
  type BomberRoomSnapshot,
  type UpdateBomberRoomConfigRequest,
  createBomberRoom,
  deleteBomberRoom,
  getBomberRoom,
  getBomberRoomLeavePath,
  joinBomberRoom,
  leaveBomberRoom,
  listBomberRooms,
  normalizeBomberRoomSnapshot,
  rematchBomberRoom,
  startBomberRoom,
  subscribeBomberRoomStream,
  updateBomberRoomConfig,
} from '@/lib/minigame/bomber';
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
  BomberAiBattleLaunchRequest,
  BomberCampaignLaunchRequest,
  BomberOnlineCreateRequest,
} from '@/components/minigame/bomber/BomberHubView';

export interface UseBomberSessionOptions {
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

export function useBomberSession({
  authToken,
  isAuthenticated,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseBomberSessionOptions) {
  const [bomberCharacter, setBomberCharacter] =
    useState<BomberCharacterId>('classic');
  const [activeBomberRoom, setActiveBomberRoom] =
    useState<BomberRoomSnapshot | null>(null);
  const [activeBomberLocal, setActiveBomberLocal] =
    useState<BomberLocalLaunchConfig | null>(null);
  const [updatingBomberConfig, setUpdatingBomberConfig] = useState(false);
  const [togglingBomberReady, setTogglingBomberReady] = useState(false);
  const [kickingBomberActorId, setKickingBomberActorId] = useState<
    string | null
  >(null);
  const [deletingBomberRoom, setDeletingBomberRoom] = useState(false);
  const [bomberSessionId, setBomberSessionId] = useState(0);
  const [bomberReplaying, setBomberReplaying] = useState(false);
  const rematchInFlightRef = useRef(false);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeBomberRoom?.id ?? null);
  activeRoomIdRef.current = activeBomberRoom?.id ?? null;
  const myActorIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeBomberRoom) {
      selfClose.clear();
    }
  }, [activeBomberRoom, selfClose]);

  const inBomberWaitingLobby = Boolean(
    activeBomberRoom &&
      activeBomberRoom.status === 'waiting' &&
      !activeBomberRoom.gameState,
  );
  const inBomberArena = Boolean(
    activeBomberLocal || (activeBomberRoom && activeBomberRoom.gameState),
  );

  const waitingBomberRoomId =
    inBomberWaitingLobby && activeBomberRoom ? activeBomberRoom.id : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingBomberRoomId
      ? {
          roomId: waitingBomberRoomId,
          leavePath: getBomberRoomLeavePath(waitingBomberRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleBomberRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveBomberRoom(null);
      setActiveBomberLocal(null);
      if (!wasSelfInitiated) {
        setErrorMessage(formatRoomClosedNotice(reason));
      }
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  const handleBomberRoomKicked = useCallback(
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
      setActiveBomberRoom(null);
      setActiveBomberLocal(null);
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
    if (!waitingBomberRoomId) return;
    return subscribeBomberRoomStream(waitingBomberRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveBomberRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleBomberRoomClosed,
      onRoomKicked: handleBomberRoomKicked,
    });
  }, [
    authToken,
    handleBomberRoomClosed,
    handleBomberRoomKicked,
    waitingBomberRoomId,
  ]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Chiến Binh Khách';

  const handleLaunchBomberCampaign = useCallback(
    async (req: BomberCampaignLaunchRequest) => {
      setBusyAction('bomber_campaign');
      setErrorMessage(null);
      setBomberCharacter(req.characterId);
      try {
        await ensureGuestReady();
        setActiveBomberRoom(null);
        setActiveBomberLocal({
          mode: 'campaign',
          stageNumber: req.stageNumber,
          mapId: 'cafe_plaza',
          characterId: req.characterId,
          difficulty: req.difficulty,
          botCount: 1,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setBomberSessionId((n) => n + 1);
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

  const handleLaunchBomberAiBattle = useCallback(
    async (req: BomberAiBattleLaunchRequest) => {
      setBusyAction('bomber_ai');
      setErrorMessage(null);
      setBomberCharacter(req.characterId);
      try {
        await ensureGuestReady();
        setActiveBomberRoom(null);
        setActiveBomberLocal({
          mode: 'ai_battle',
          stageNumber: 0,
          mapId: req.mapId,
          characterId: req.characterId,
          difficulty: req.difficulty,
          botCount: req.botCount,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setBomberSessionId((n) => n + 1);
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

  const handleCreateBomberOnline = useCallback(
    async (req: BomberOnlineCreateRequest) => {
      setBusyAction('bomber_create');
      setErrorMessage(null);
      setBomberCharacter(req.characterId);
      try {
        await ensureGuestReady();
        const res = await createBomberRoom(
          {
            ...(req.name?.trim() ? { name: req.name.trim() } : {}),
            mode: 'online_pvp',
            mapId: req.mapId,
            maxPlayers: req.maxPlayers,
            characterId: req.characterId,
            aiDifficulty: req.botDifficulty,
            isPrivate: req.isPrivate,
            ...(req.password ? { password: req.password } : {}),
          },
          { authToken },
        );
        if (res.room) {
          setActiveBomberLocal(null);
          setActiveBomberRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online Đặt Boom chưa sẵn sàng. Bạn có thể chiến ngay chế độ Chiến Dịch hoặc Đấu Trường AI!'
            : res.error || 'Không thể tạo phòng Đặt Boom Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinBomberOnline = useCallback(
    async (
      code: string,
      characterId?: BomberCharacterId,
      password?: string,
    ) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosen = characterId ?? bomberCharacter;
      setBusyAction('bomber_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinBomberRoom(
          cleanCode,
          { characterId: chosen, ...(password ? { password } : {}) },
          { authToken },
        );
        if (res.room) {
          setBomberCharacter(chosen);
          setActiveBomberLocal(null);
          setActiveBomberRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Đặt Boom.'
            : res.error || `Không tìm thấy phòng Đặt Boom với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [
      authToken,
      bomberCharacter,
      ensureGuestReady,
      setBusyAction,
      setErrorMessage,
    ],
  );

  const handleQuickJoinBomber = useCallback(async () => {
    setBusyAction('bomber_quick_join');
    setErrorMessage(null);
    try {
      await ensureGuestReady();
      const res = await quickJoinRoom(
        'bomber',
        { characterId: bomberCharacter },
        normalizeBomberRoomSnapshot,
        {
          authToken,
          fallback: {
            listOpenCandidates: async () => {
              const listed = await listBomberRooms({ authToken });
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
            joinByCode: (roomCode) =>
              joinBomberRoom(
                roomCode,
                { characterId: bomberCharacter },
                { authToken },
              ),
          },
        },
      );
      if (res.room) {
        setActiveBomberLocal(null);
        setActiveBomberRoom(res.room);
        return;
      }
      setErrorMessage(
        res.offline
          ? 'Không thể kết nối máy chủ phòng Online Đặt Boom.'
          : res.error ||
              'Hiện chưa có phòng Đặt Boom công khai nào đang chờ. Hãy tạo phòng mới!',
      );
    } finally {
      setBusyAction(null);
    }
  }, [
    authToken,
    bomberCharacter,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
  ]);

  const handleToggleBomberReady = useCallback(
    async (ready: boolean) => {
      if (!activeBomberRoom || togglingBomberReady) return;
      setTogglingBomberReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'bomber',
          activeBomberRoom.id,
          ready,
          normalizeBomberRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveBomberRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingBomberReady(false);
      }
    },
    [activeBomberRoom, authToken, setErrorMessage, togglingBomberReady],
  );

  const handleKickBomberPlayer = useCallback(
    async (actorId: string) => {
      if (!activeBomberRoom || kickingBomberActorId) return;
      setKickingBomberActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'bomber',
          activeBomberRoom.id,
          actorId,
          normalizeBomberRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveBomberRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingBomberActorId(null);
      }
    },
    [activeBomberRoom, authToken, kickingBomberActorId, setErrorMessage],
  );

  const handleUpdateBomberLobbyConfig = useCallback(
    async (patch: UpdateBomberRoomConfigRequest) => {
      if (!activeBomberRoom) return;
      if (patch.characterId) setBomberCharacter(patch.characterId);
      setUpdatingBomberConfig(true);
      const res = await updateBomberRoomConfig(activeBomberRoom.id, patch, {
        authToken,
      });
      if (res.room) {
        setActiveBomberRoom((prev) =>
          res.room
            ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
            : prev,
        );
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingBomberConfig(false);
    },
    [activeBomberRoom, authToken, setErrorMessage],
  );

  const handleStartBomberLobbyMatch = useCallback(async () => {
    if (!activeBomberRoom) return;
    setBusyAction('bomber_start');
    setErrorMessage(null);
    const res = await startBomberRoom(activeBomberRoom.id, { authToken });
    if (res.room) {
      setActiveBomberRoom((prev) =>
        res.room
          ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
          : prev,
      );
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeBomberRoom, authToken, setBusyAction, setErrorMessage]);

  const handleCloseBomberShell = useCallback(() => {
    setActiveBomberRoom(null);
    setActiveBomberLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveBomberLobby = useCallback(async () => {
    const targetRoomId =
      activeBomberRoom && activeBomberRoom.status === 'waiting'
        ? activeBomberRoom.id
        : null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveBomberRoom(targetRoomId, { authToken });
    }
    setActiveBomberRoom(null);
    setActiveBomberLocal(null);
    onRefreshLeaderboard();
  }, [
    activeBomberRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteBomberLobby = useCallback(async () => {
    if (!activeBomberRoom || deletingBomberRoom) return;
    const targetRoomId = activeBomberRoom.id;
    setDeletingBomberRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteBomberRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveBomberRoom(null);
        setActiveBomberLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng Đặt Boom lúc này.');
    } catch (err) {
      selfClose.clear(targetRoomId);
      throw err;
    } finally {
      setDeletingBomberRoom(false);
    }
  }, [
    activeBomberRoom,
    authToken,
    deletingBomberRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const handleNextBomberStage = useCallback((nextStage: number) => {
    setActiveBomberLocal((prev) =>
      prev ? { ...prev, stageNumber: nextStage } : prev,
    );
    setBomberSessionId((n) => n + 1);
  }, []);

  const handleRematchBomber = useCallback(async () => {
    if (rematchInFlightRef.current) return;
    if (!activeBomberRoom) {
      if (activeBomberLocal) {
        setBomberSessionId((n) => n + 1);
      }
      return;
    }
    rematchInFlightRef.current = true;
    setBomberReplaying(true);
    setErrorMessage(null);
    try {
      const res = await rematchBomberRoom(activeBomberRoom.id, { authToken });
      if (res.room) {
        setActiveBomberLocal(null);
        setActiveBomberRoom(res.room);
        setBomberSessionId((n) => n + 1);
        return;
      }
      if (res.error) setErrorMessage(res.error);
    } finally {
      rematchInFlightRef.current = false;
      setBomberReplaying(false);
    }
  }, [activeBomberLocal, activeBomberRoom, authToken, setErrorMessage]);

  const handleFollowBomberRematch = useCallback(
    async (rematchRoomId: string) => {
      if (
        !activeBomberRoom ||
        activeBomberRoom.id === rematchRoomId ||
        rematchInFlightRef.current
      ) {
        return;
      }
      rematchInFlightRef.current = true;
      setBomberReplaying(true);
      try {
        const res = await rematchBomberRoom(activeBomberRoom.id, { authToken });
        const nextRoom =
          res.room ?? (await getBomberRoom(rematchRoomId, { authToken })).room;
        if (nextRoom) {
          setActiveBomberLocal(null);
          setActiveBomberRoom(nextRoom);
          setBomberSessionId((n) => n + 1);
        }
      } finally {
        rematchInFlightRef.current = false;
        setBomberReplaying(false);
      }
    },
    [activeBomberRoom, authToken],
  );

  const bomberRoomMyActorId = useMemo(() => {
    if (!activeBomberRoom) return null;
    if (activeBomberRoom.myActorId) return activeBomberRoom.myActorId;
    const matched = activeBomberRoom.players.find(
      (p) => p.playerId && p.playerId === viewerIdentityId,
    );
    return matched?.id ?? activeBomberRoom.hostActorId;
  }, [activeBomberRoom, viewerIdentityId]);
  myActorIdRef.current = bomberRoomMyActorId;

  return {
    bomberCharacter,
    setBomberCharacter,
    activeBomberRoom,
    activeBomberLocal,
    updatingBomberConfig,
    togglingBomberReady,
    kickingBomberActorId,
    deletingBomberRoom,
    bomberSessionId,
    bomberReplaying,
    inBomberWaitingLobby,
    inBomberArena,
    bomberRoomMyActorId,
    handleLaunchBomberCampaign,
    handleLaunchBomberAiBattle,
    handleCreateBomberOnline,
    handleJoinBomberOnline,
    handleQuickJoinBomber,
    handleUpdateBomberLobbyConfig,
    handleToggleBomberReady,
    handleKickBomberPlayer,
    handleStartBomberLobbyMatch,
    handleCloseBomberShell,
    handleLeaveBomberLobby,
    handleDeleteBomberLobby,
    handleBomberRoomClosed,
    handleNextBomberStage,
    handleRematchBomber,
    handleFollowBomberRematch,
  };
}
