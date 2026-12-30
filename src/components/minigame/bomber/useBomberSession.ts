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
  rematchBomberRoom,
  startBomberRoom,
  subscribeBomberRoomStream,
  updateBomberRoomConfig,
} from '@/lib/minigame/bomber';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  formatRoomClosedNotice,
  useSelfCloseTracker,
  useWaitingRoomLeaveGuard,
} from '@/lib/minigame/shared/roomLifecycle';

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
  const [deletingBomberRoom, setDeletingBomberRoom] = useState(false);
  const [bomberSessionId, setBomberSessionId] = useState(0);
  const [bomberReplaying, setBomberReplaying] = useState(false);
  const rematchInFlightRef = useRef(false);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeBomberRoom?.id ?? null);
  activeRoomIdRef.current = activeBomberRoom?.id ?? null;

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
    });
  }, [authToken, handleBomberRoomClosed, waitingBomberRoomId]);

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
            mode: 'online_pvp',
            mapId: req.mapId,
            maxPlayers: req.maxPlayers,
            characterId: req.characterId,
            aiDifficulty: req.botDifficulty,
            isPrivate: req.isPrivate,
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
    async (code: string, characterId?: BomberCharacterId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      const chosen = characterId ?? bomberCharacter;
      setBusyAction('bomber_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinBomberRoom(
          cleanCode,
          { characterId: chosen },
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

  return {
    bomberCharacter,
    setBomberCharacter,
    activeBomberRoom,
    activeBomberLocal,
    updatingBomberConfig,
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
    handleUpdateBomberLobbyConfig,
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
