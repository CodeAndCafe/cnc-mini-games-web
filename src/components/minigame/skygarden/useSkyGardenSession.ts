'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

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
  createSkyGardenRoom,
  deleteSkyGardenRoom,
  getSkyGardenRoomLeavePath,
  joinSkyGardenRoom,
  leaveSkyGardenRoom,
  listSkyGardenRooms,
  rematchSkyGardenRoom,
  startSkyGardenRoom,
  subscribeSkyGardenRoomStream,
  updateSkyGardenRoomConfig,
} from '@/lib/minigame/skygarden/api';
import { normalizeSkyGardenRoomSnapshot } from '@/lib/minigame/skygarden/leaderboardAdapter';
import type {
  SkyGardenLocalLaunchConfig,
  SkyGardenRoomSnapshot,
  UpdateSkyGardenRoomConfigRequest,
} from '@/lib/minigame/skygarden/types';

import type {
  SkyGardenOnlineCreateRequest,
  SkyGardenSoloLaunchRequest,
} from '@/components/minigame/skygarden/SkyGardenHubView';

export interface UseSkyGardenSessionParams {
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

export function useSkyGardenSession({
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseSkyGardenSessionParams) {
  const [activeSkyGardenRoom, setActiveSkyGardenRoom] =
    useState<SkyGardenRoomSnapshot | null>(null);
  const [activeSkyGardenLocal, setActiveSkyGardenLocal] =
    useState<SkyGardenLocalLaunchConfig | null>(null);
  const [skyGardenSessionId, setSkyGardenSessionId] = useState(1);
  const [updatingSkyGardenConfig, setUpdatingSkyGardenConfig] = useState(false);
  const [togglingSkyGardenReady, setTogglingSkyGardenReady] = useState(false);
  const [kickingSkyGardenActorId, setKickingSkyGardenActorId] = useState<
    string | null
  >(null);
  const [replayingSkyGarden, setReplayingSkyGarden] = useState(false);
  const [deletingSkyGardenRoom, setDeletingSkyGardenRoom] = useState(false);

  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(null);
  activeRoomIdRef.current = activeSkyGardenRoom?.id ?? null;
  const myActorIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeSkyGardenRoom) selfClose.clear();
  }, [activeSkyGardenRoom, selfClose]);

  const inSkyGardenWaitingLobby = Boolean(
    activeSkyGardenRoom &&
      activeSkyGardenRoom.status === 'waiting' &&
      !activeSkyGardenRoom.gameState,
  );
  const inSkyGardenArena = Boolean(
    activeSkyGardenLocal ||
      (activeSkyGardenRoom && activeSkyGardenRoom.gameState),
  );

  const waitingRoomId =
    inSkyGardenWaitingLobby && activeSkyGardenRoom
      ? activeSkyGardenRoom.id
      : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingRoomId
      ? {
          roomId: waitingRoomId,
          leavePath: getSkyGardenRoomLeavePath(waitingRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleSkyGardenRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelf = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveSkyGardenRoom(null);
      setActiveSkyGardenLocal(null);
      if (!wasSelf) setErrorMessage(formatRoomClosedNotice(reason));
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  const handleSkyGardenRoomKicked = useCallback(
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
      setActiveSkyGardenRoom(null);
      setActiveSkyGardenLocal(null);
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
    if (!waitingRoomId) return;
    return subscribeSkyGardenRoomStream(waitingRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveSkyGardenRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleSkyGardenRoomClosed,
      onRoomKicked: handleSkyGardenRoomKicked,
    });
  }, [
    authToken,
    handleSkyGardenRoomClosed,
    handleSkyGardenRoomKicked,
    waitingRoomId,
  ]);

  const resolvedPlayerName = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Nông Dân Mây';

  const handleLaunchSkyGardenSolo = useCallback(
    async (req: SkyGardenSoloLaunchRequest) => {
      setBusyAction('skygarden_solo');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        setActiveSkyGardenRoom(null);
        setActiveSkyGardenLocal({
          mode: req.mode,
          playerCount: req.playerCount,
          difficulty: req.difficulty,
          durationSec: 180,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setSkyGardenSessionId((n) => n + 1);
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

  const handleCreateSkyGardenOnlineRoom = useCallback(
    async (req: SkyGardenOnlineCreateRequest) => {
      setBusyAction('skygarden_create');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await createSkyGardenRoom(req, { authToken });
        if (res.room) {
          setActiveSkyGardenLocal(null);
          setActiveSkyGardenRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online tạm ngoại tuyến. Bạn vẫn có thể chơi Vườn Mây Bất Tận hoặc Solo 12x ngay!'
            : res.error || 'Không thể tạo phòng Vườn Mây Online lúc này.',
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleJoinSkyGardenOnlineRoom = useCallback(
    async (code: string, password?: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setBusyAction('skygarden_join');
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinSkyGardenRoom(cleanCode, {
          authToken,
          ...(password ? { password } : {}),
        });
        if (res.room) {
          setActiveSkyGardenLocal(null);
          setActiveSkyGardenRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Vườn Mây.'
            : res.error || `Không tìm thấy phòng Vườn Mây với mã "${cleanCode}".`,
        );
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleQuickJoinSkyGarden = useCallback(async () => {
    setBusyAction('skygarden_quick_join');
    setErrorMessage(null);
    try {
      await ensureGuestReady();
      const res = await quickJoinRoom(
        'skygarden',
        {},
        normalizeSkyGardenRoomSnapshot,
        {
          authToken,
          fallback: {
            listOpenCandidates: async () => {
              const listed = await listSkyGardenRooms({ authToken });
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
              joinSkyGardenRoom(roomCode, { authToken }),
          },
        },
      );
      if (res.room) {
        setActiveSkyGardenLocal(null);
        setActiveSkyGardenRoom(res.room);
        return;
      }
      setErrorMessage(
        res.offline
          ? 'Không thể kết nối máy chủ phòng Online Vườn Mây.'
          : res.error ||
              'Hiện chưa có phòng Vườn Mây công khai nào đang chờ. Hãy tạo phòng mới!',
      );
    } finally {
      setBusyAction(null);
    }
  }, [authToken, ensureGuestReady, setBusyAction, setErrorMessage]);

  const handleToggleSkyGardenReady = useCallback(
    async (ready: boolean) => {
      if (!activeSkyGardenRoom || togglingSkyGardenReady) return;
      setTogglingSkyGardenReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'skygarden',
          activeSkyGardenRoom.id,
          ready,
          normalizeSkyGardenRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveSkyGardenRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingSkyGardenReady(false);
      }
    },
    [activeSkyGardenRoom, authToken, setErrorMessage, togglingSkyGardenReady],
  );

  const handleKickSkyGardenPlayer = useCallback(
    async (actorId: string) => {
      if (!activeSkyGardenRoom || kickingSkyGardenActorId) return;
      setKickingSkyGardenActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'skygarden',
          activeSkyGardenRoom.id,
          actorId,
          normalizeSkyGardenRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updatedRoom = res.room;
          setActiveSkyGardenRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingSkyGardenActorId(null);
      }
    },
    [activeSkyGardenRoom, authToken, kickingSkyGardenActorId, setErrorMessage],
  );

  const handleUpdateSkyGardenLobbyConfig = useCallback(
    async (patch: UpdateSkyGardenRoomConfigRequest) => {
      if (!activeSkyGardenRoom) return;
      setUpdatingSkyGardenConfig(true);
      const res = await updateSkyGardenRoomConfig(activeSkyGardenRoom.id, patch, {
        authToken,
      });
      if (res.room) {
        setActiveSkyGardenRoom((prev) =>
          res.room
            ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
            : prev,
        );
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingSkyGardenConfig(false);
    },
    [activeSkyGardenRoom, authToken, setErrorMessage],
  );

  const handleStartSkyGardenLobbyMatch = useCallback(async () => {
    if (!activeSkyGardenRoom) return;
    setBusyAction('skygarden_start');
    setErrorMessage(null);
    const res = await startSkyGardenRoom(activeSkyGardenRoom.id, { authToken }, true);
    if (res.room) {
      setActiveSkyGardenRoom((prev) =>
        res.room
          ? { ...res.room, myActorId: prev?.myActorId ?? res.room.myActorId }
          : prev,
      );
    } else if (res.error) {
      setErrorMessage(res.error);
    }
    setBusyAction(null);
  }, [activeSkyGardenRoom, authToken, setBusyAction, setErrorMessage]);

  const handleCloseSkyGardenShell = useCallback(() => {
    setActiveSkyGardenRoom(null);
    setActiveSkyGardenLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveSkyGardenLobby = useCallback(async () => {
    const targetRoomId =
      activeSkyGardenRoom && activeSkyGardenRoom.status === 'waiting'
        ? activeSkyGardenRoom.id
        : null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveSkyGardenRoom(targetRoomId, { authToken });
    }
    setActiveSkyGardenRoom(null);
    setActiveSkyGardenLocal(null);
    onRefreshLeaderboard();
  }, [
    activeSkyGardenRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteSkyGardenLobby = useCallback(async () => {
    if (!activeSkyGardenRoom || deletingSkyGardenRoom) return;
    const targetRoomId = activeSkyGardenRoom.id;
    setDeletingSkyGardenRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteSkyGardenRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveSkyGardenRoom(null);
        setActiveSkyGardenLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng Vườn Mây lúc này.');
    } finally {
      setDeletingSkyGardenRoom(false);
    }
  }, [
    activeSkyGardenRoom,
    authToken,
    deletingSkyGardenRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const handleFollowSkyGardenRematch = useCallback(
    async (rematchRoomId: string, providedRoom?: SkyGardenRoomSnapshot | null) => {
      setReplayingSkyGarden(true);
      setErrorMessage(null);
      try {
        if (providedRoom && providedRoom.gameState) {
          setActiveSkyGardenLocal(null);
          setActiveSkyGardenRoom(providedRoom);
          setSkyGardenSessionId((n) => n + 1);
          return;
        }
        await ensureGuestReady();
        const res = await joinSkyGardenRoom(rematchRoomId, { authToken });
        if (res.room) {
          setActiveSkyGardenLocal(null);
          setActiveSkyGardenRoom(res.room);
          setSkyGardenSessionId((n) => n + 1);
        }
      } finally {
        setReplayingSkyGarden(false);
      }
    },
    [authToken, ensureGuestReady, setErrorMessage],
  );

  const handleRematchSkyGarden = useCallback(async () => {
    if (replayingSkyGarden) return;
    setReplayingSkyGarden(true);
    setErrorMessage(null);
    try {
      if (activeSkyGardenRoom) {
        const res = await rematchSkyGardenRoom(activeSkyGardenRoom.id, { authToken });
        if (res.room) {
          setActiveSkyGardenLocal(null);
          setActiveSkyGardenRoom(res.room);
          setSkyGardenSessionId((n) => n + 1);
          return;
        }
        if (res.rematchRoomId) {
          await handleFollowSkyGardenRematch(res.rematchRoomId, null);
          return;
        }
        setActiveSkyGardenRoom(null);
        setActiveSkyGardenLocal({
          mode: activeSkyGardenRoom.mode,
          playerCount: Math.max(2, Math.min(4, activeSkyGardenRoom.maxPlayers)),
          difficulty: activeSkyGardenRoom.botDifficulty ?? 'medium',
          durationSec: activeSkyGardenRoom.matchDurationSec ?? 180,
          playerName: resolvedPlayerName,
          isGuest: !isAuthenticated,
          playerId: viewerIdentityId,
        });
        setSkyGardenSessionId((n) => n + 1);
        return;
      }
      if (activeSkyGardenLocal) {
        setActiveSkyGardenLocal({ ...activeSkyGardenLocal });
        setSkyGardenSessionId((n) => n + 1);
      }
    } finally {
      setReplayingSkyGarden(false);
    }
  }, [
    activeSkyGardenLocal,
    activeSkyGardenRoom,
    authToken,
    handleFollowSkyGardenRematch,
    isAuthenticated,
    replayingSkyGarden,
    resolvedPlayerName,
    setErrorMessage,
    viewerIdentityId,
  ]);

  const skyGardenMyActorId = activeSkyGardenRoom
    ? (activeSkyGardenRoom.myActorId ??
      activeSkyGardenRoom.players.find((p) => p.id === viewerIdentityId)?.id ??
      activeSkyGardenRoom.hostActorId)
    : 'local-human';
  myActorIdRef.current = activeSkyGardenRoom ? skyGardenMyActorId : null;

  return {
    activeSkyGardenRoom,
    activeSkyGardenLocal,
    skyGardenSessionId,
    updatingSkyGardenConfig,
    togglingSkyGardenReady,
    kickingSkyGardenActorId,
    replayingSkyGarden,
    deletingSkyGardenRoom,
    inSkyGardenWaitingLobby,
    inSkyGardenArena,
    skyGardenMyActorId,
    handleLaunchSkyGardenSolo,
    handleCreateSkyGardenOnlineRoom,
    handleJoinSkyGardenOnlineRoom,
    handleQuickJoinSkyGarden,
    handleUpdateSkyGardenLobbyConfig,
    handleToggleSkyGardenReady,
    handleKickSkyGardenPlayer,
    handleStartSkyGardenLobbyMatch,
    handleCloseSkyGardenShell,
    handleLeaveSkyGardenLobby,
    handleDeleteSkyGardenLobby,
    handleFollowSkyGardenRematch,
    handleRematchSkyGarden,
    handleSkyGardenRoomClosed,
  };
}
