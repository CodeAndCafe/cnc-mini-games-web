'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  createGunnyRoom,
  deleteGunnyRoom,
  getGunnyRoom,
  getGunnyRoomLeavePath,
  joinGunnyRoom,
  leaveGunnyRoom,
  openGunnyRoomStream,
  rematchGunnyRoom,
  startGunnyRoom,
  updateGunnyLoadout,
} from '@/lib/minigame/gunny/api';
import type {
  AvatarId,
  BossId,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyRoomSnapshot,
  GunnyTeam,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  formatRoomClosedNotice,
  useSelfCloseTracker,
  useWaitingRoomLeaveGuard,
} from '@/lib/minigame/shared/roomLifecycle';

import {
  type GunnyLocalLaunchState,
  resolveGunnyMyActor,
  resolveGunnyTeamSize,
} from '@/components/minigame/ArcadeHeaderBar';
import type {
  GunnyBossLaunchConfig,
  GunnyOnlineCreateConfig,
  GunnySoloLaunchConfig,
} from '@/components/minigame/gunny/GunnyHubView';

export interface UseGunnySessionOptions {
  authToken?: string;
  viewerIdentityId: string | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  setBusyAction: (action: string | null) => void;
  setErrorMessage: (message: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export function useGunnySession({
  authToken,
  viewerIdentityId,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseGunnySessionOptions) {
  const [gunnyWeapon, setGunnyWeapon] = useState<WeaponId>('luudan');
  const [gunnyAvatar, setGunnyAvatar] = useState<AvatarId>('knight');
  const [activeGunnyRoom, setActiveGunnyRoom] =
    useState<GunnyRoomSnapshot | null>(null);
  const [activeGunnyLocal, setActiveGunnyLocal] =
    useState<GunnyLocalLaunchState | null>(null);
  const [updatingGunnyLoadout, setUpdatingGunnyLoadout] = useState(false);
  const [deletingGunnyRoom, setDeletingGunnyRoom] = useState(false);
  const [gunnySessionId, setGunnySessionId] = useState(0);
  const [gunnyReplaying, setGunnyReplaying] = useState(false);
  const rematchInFlightRef = useRef(false);
  const selfClose = useSelfCloseTracker();
  const activeRoomIdRef = useRef<string | null>(activeGunnyRoom?.id ?? null);
  activeRoomIdRef.current = activeGunnyRoom?.id ?? null;

  useEffect(() => {
    if (!activeGunnyRoom) {
      selfClose.clear();
    }
  }, [activeGunnyRoom, selfClose]);

  const runBusy = useCallback(
    async (key: string, fn: () => Promise<void>) => {
      setBusyAction(key);
      setErrorMessage(null);
      try {
        await fn();
      } finally {
        setBusyAction(null);
      }
    },
    [setBusyAction, setErrorMessage],
  );

  const inGunnyWaitingLobby = Boolean(
    activeGunnyRoom &&
      activeGunnyRoom.status === 'waiting' &&
      !activeGunnyRoom.gameState,
  );
  const inGunnyArena = Boolean(
    activeGunnyLocal || (activeGunnyRoom && activeGunnyRoom.gameState),
  );

  const waitingGunnyRoomId =
    inGunnyWaitingLobby && activeGunnyRoom ? activeGunnyRoom.id : null;

  const suppressWaitingLeave = useWaitingRoomLeaveGuard(
    waitingGunnyRoomId
      ? {
          roomId: waitingGunnyRoomId,
          leavePath: getGunnyRoomLeavePath(waitingGunnyRoomId),
          isWaiting: true,
          authToken,
        }
      : null,
  );

  const handleGunnyRoomClosed = useCallback(
    (reason?: string) => {
      const roomId = activeRoomIdRef.current;
      const wasSelfInitiated = selfClose.isMarked(roomId);
      suppressWaitingLeave(roomId ?? undefined);
      setActiveGunnyRoom(null);
      setActiveGunnyLocal(null);
      if (!wasSelfInitiated) {
        setErrorMessage(formatRoomClosedNotice(reason));
      }
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, selfClose, setErrorMessage, suppressWaitingLeave],
  );

  // Live SSE sync while inside Gunny Waiting Lobby (strictly preserves local myActorId)
  useEffect(() => {
    if (!waitingGunnyRoomId) return;
    return openGunnyRoomStream(waitingGunnyRoomId, {
      authToken,
      onRoomUpdate: (updated) => {
        setActiveGunnyRoom((prev) =>
          prev && prev.id === updated.id
            ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
            : updated,
        );
      },
      onRoomClosed: handleGunnyRoomClosed,
    });
  }, [authToken, handleGunnyRoomClosed, waitingGunnyRoomId]);

  const launchGunnyWithFallback = useCallback(
    (
      busyKey: 'gunny_solo' | 'gunny_boss',
      localCfg: GunnyLocalLaunchState,
      maxPlayers: number,
    ) =>
      runBusy(busyKey, async () => {
        await ensureGuestReady();
        const res = await createGunnyRoom(
          {
            mode: localCfg.mode,
            pvpFormat: localCfg.pvpFormat,
            pveMode: localCfg.pveMode,
            bossRushCount: localCfg.bossRushCount,
            allyBotCount: localCfg.allyBotCount,
            mapId: localCfg.mapId,
            bossId: localCfg.bossId,
            maxPlayers,
            botDifficulty: localCfg.botDifficulty,
            weaponId: localCfg.weaponId,
            avatarId: localCfg.avatarId,
          },
          { authToken },
        );
        if (res.room) {
          if (res.room.gameState) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom(res.room);
            return;
          }
          const started = await startGunnyRoom(res.room.id, {
            authToken,
            fillBots: true,
          });
          if (started.room && started.room.gameState) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom({
              ...started.room,
              myActorId: res.room.myActorId ?? started.room.myActorId,
            });
            return;
          }
        }
        setActiveGunnyRoom(null);
        setActiveGunnyLocal(localCfg);
      }),
    [authToken, ensureGuestReady, runBusy],
  );

  const handleLaunchGunnySolo = useCallback(
    (config: GunnySoloLaunchConfig) =>
      launchGunnyWithFallback(
        'gunny_solo',
        {
          mode: 'solo_pvp',
          pvpFormat: config.pvpFormat,
          mapId: config.mapId,
          weaponId: config.weaponId,
          avatarId: config.avatarId,
          teamSize: config.teamSize,
          maxPlayers: config.maxPlayers,
          botDifficulty: config.botDifficulty,
        },
        config.maxPlayers,
      ),
    [launchGunnyWithFallback],
  );

  const handleLaunchGunnyBoss = useCallback(
    async (config: GunnyBossLaunchConfig) => {
      if (config.partyMode === 'online_coop') {
        await runBusy('gunny_boss', async () => {
          await ensureGuestReady();
          const res = await createGunnyRoom(
            {
              mode: 'boss_raid',
              pvpFormat: 'teams',
              pveMode: config.pveMode,
              bossRushCount:
                config.pveMode === 'boss_rush'
                  ? config.bossRushCount
                  : undefined,
              mapId: config.mapId,
              bossId: config.bossId,
              maxPlayers: 4,
              botDifficulty: config.botDifficulty,
              weaponId: config.weaponId,
              avatarId: config.avatarId,
              isPrivate: false,
            },
            { authToken },
          );
          if (res.room) {
            setActiveGunnyLocal(null);
            setActiveGunnyRoom(res.room);
            return;
          }
          setErrorMessage(
            res.offline
              ? 'Máy chủ phòng Online chưa sẵn sàng. Bạn có thể chọn "Đội AI 2P-4P" để săn Boss ngay!'
              : res.error || 'Không thể tạo phòng Co-op Boss lúc này.',
          );
        });
        return;
      }
      const squadSize: 1 | 2 | 3 | 4 =
        config.partyMode === 'solo'
          ? 1
          : config.partyMode === 'coop_2_bot'
            ? 2
            : config.partyMode === 'coop_3_bot'
              ? 3
              : 4;
      const allyBotCount = (squadSize - 1) as 0 | 1 | 2 | 3;
      await launchGunnyWithFallback(
        'gunny_boss',
        {
          mode: 'boss_raid',
          pvpFormat: 'teams',
          pveMode: config.pveMode,
          bossRushCount:
            config.pveMode === 'boss_rush' ? config.bossRushCount : undefined,
          mapId: config.mapId,
          bossId: config.bossId,
          weaponId: config.weaponId,
          avatarId: config.avatarId,
          teamSize: squadSize,
          maxPlayers: squadSize,
          allyBotCount,
          botDifficulty: config.botDifficulty,
        },
        squadSize,
      );
    },
    [
      authToken,
      ensureGuestReady,
      launchGunnyWithFallback,
      runBusy,
      setErrorMessage,
    ],
  );

  const handleCreateGunnyOnline = useCallback(
    (config: GunnyOnlineCreateConfig) =>
      runBusy('gunny_create', async () => {
        await ensureGuestReady();
        const res = await createGunnyRoom(config, { authToken });
        if (res.room) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online Gunny chưa sẵn sàng. Hãy thử chế độ Solo vs AI hoặc Phó Bản Boss!'
            : res.error || 'Không thể tạo phòng Gunny Online lúc này.',
        );
      }),
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleJoinGunnyOnline = useCallback(
    (code: string, weaponId: WeaponId, avatarId: AvatarId) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return Promise.resolve();
      return runBusy('gunny_join', async () => {
        await ensureGuestReady();
        const res = await joinGunnyRoom(
          cleanCode,
          { weaponId, avatarId },
          { authToken },
        );
        if (res.room) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online Gunny.'
            : res.error || `Không tìm thấy phòng Gunny với mã "${cleanCode}".`,
        );
      });
    },
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleUpdateGunnyLobbyLoadout = useCallback(
    async (patch: {
      weaponId?: WeaponId;
      avatarId?: AvatarId;
      mapId?: MapId;
      bossId?: BossId;
      pvpFormat?: GunnyPvpFormat;
      pveMode?: GunnyPveMode;
      bossRushCount?: 3 | 5;
      team?: GunnyTeam;
    }) => {
      if (!activeGunnyRoom) return;
      if (patch.weaponId) setGunnyWeapon(patch.weaponId);
      if (patch.avatarId) setGunnyAvatar(patch.avatarId);
      setUpdatingGunnyLoadout(true);
      const res = await updateGunnyLoadout(activeGunnyRoom.id, patch, {
        authToken,
      });
      const updatedRoom = res.room;
      if (updatedRoom) {
        setActiveGunnyRoom((prev) => ({
          ...updatedRoom,
          myActorId: prev?.myActorId ?? updatedRoom.myActorId,
        }));
      } else if (res.error) {
        setErrorMessage(res.error);
      }
      setUpdatingGunnyLoadout(false);
    },
    [activeGunnyRoom, authToken, setErrorMessage],
  );

  const handleStartGunnyLobbyMatch = useCallback(
    (options?: { fillBots?: boolean }) => {
      if (!activeGunnyRoom) return Promise.resolve();
      return runBusy('gunny_start', async () => {
        const res = await startGunnyRoom(activeGunnyRoom.id, {
          authToken,
          fillBots: options?.fillBots,
        });
        const updatedRoom = res.room;
        if (updatedRoom) {
          setActiveGunnyRoom((prev) => ({
            ...updatedRoom,
            myActorId: prev?.myActorId ?? updatedRoom.myActorId,
          }));
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      });
    },
    [activeGunnyRoom, authToken, runBusy, setErrorMessage],
  );

  const handleCloseGunnyShell = useCallback(() => {
    // GunnyGameShell already dispatches leaveGunnyRoom() for online rooms on exit.
    setActiveGunnyRoom(null);
    setActiveGunnyLocal(null);
    onRefreshLeaderboard();
  }, [onRefreshLeaderboard]);

  const handleLeaveGunnyLobby = useCallback(async () => {
    const targetRoomId = activeGunnyRoom?.id ?? null;
    if (targetRoomId) {
      selfClose.mark(targetRoomId);
      suppressWaitingLeave(targetRoomId);
      await leaveGunnyRoom(targetRoomId, { authToken });
    }
    setActiveGunnyRoom(null);
    setActiveGunnyLocal(null);
    onRefreshLeaderboard();
  }, [
    activeGunnyRoom,
    authToken,
    onRefreshLeaderboard,
    selfClose,
    suppressWaitingLeave,
  ]);

  const handleDeleteGunnyLobby = useCallback(async () => {
    if (!activeGunnyRoom || deletingGunnyRoom) return;
    const targetRoomId = activeGunnyRoom.id;
    setDeletingGunnyRoom(true);
    setErrorMessage(null);
    selfClose.mark(targetRoomId);
    try {
      const res = await deleteGunnyRoom(targetRoomId, { authToken });
      if (res.ok || res.notFound) {
        suppressWaitingLeave(targetRoomId);
        setActiveGunnyRoom(null);
        setActiveGunnyLocal(null);
        onRefreshLeaderboard();
        return;
      }
      selfClose.clear(targetRoomId);
      setErrorMessage(res.error || 'Không thể xóa phòng Gunny lúc này.');
    } catch (err) {
      selfClose.clear(targetRoomId);
      throw err;
    } finally {
      setDeletingGunnyRoom(false);
    }
  }, [
    activeGunnyRoom,
    authToken,
    deletingGunnyRoom,
    onRefreshLeaderboard,
    selfClose,
    setErrorMessage,
    suppressWaitingLeave,
  ]);

  const gunnyTeamSize = useMemo(
    () => resolveGunnyTeamSize(activeGunnyRoom, activeGunnyLocal),
    [activeGunnyLocal, activeGunnyRoom],
  );

  const { actorId: gunnyRoomMyActorId, player: gunnyRoomMyPlayer } = useMemo(
    () => resolveGunnyMyActor(activeGunnyRoom, viewerIdentityId),
    [activeGunnyRoom, viewerIdentityId],
  );

  const handleRematchGunny = useCallback(async () => {
    if (rematchInFlightRef.current) return;
    if (!activeGunnyRoom) {
      if (activeGunnyLocal) {
        setGunnySessionId((n) => n + 1);
      }
      return;
    }

    rematchInFlightRef.current = true;
    setGunnyReplaying(true);
    setErrorMessage(null);
    try {
      const res = await rematchGunnyRoom(activeGunnyRoom.id, { authToken });
      if (res.room) {
        setActiveGunnyLocal(null);
        setActiveGunnyRoom(res.room);
        setGunnySessionId((n) => n + 1);
        return;
      }
      if (res.offline && activeGunnyRoom.mode !== 'online_pvp') {
        setActiveGunnyRoom(null);
        setActiveGunnyLocal({
          mode: activeGunnyRoom.mode,
          pvpFormat: activeGunnyRoom.pvpFormat,
          pveMode: activeGunnyRoom.pveMode,
          bossRushCount: activeGunnyRoom.bossRushCount,
          mapId: activeGunnyRoom.mapId,
          bossId: activeGunnyRoom.bossId,
          weaponId: gunnyRoomMyPlayer?.weaponId ?? gunnyWeapon,
          avatarId: gunnyRoomMyPlayer?.avatarId ?? gunnyAvatar,
          teamSize: gunnyTeamSize,
          maxPlayers: Math.max(1, Math.min(4, activeGunnyRoom.maxPlayers)) as
            | 1
            | 2
            | 3
            | 4,
          allyBotCount: activeGunnyRoom.allyBotCount as
            | 0
            | 1
            | 2
            | 3
            | undefined,
          botDifficulty: activeGunnyRoom.botDifficulty,
        });
        setGunnySessionId((n) => n + 1);
        return;
      }
      if (res.error) {
        setErrorMessage(res.error);
      }
    } finally {
      rematchInFlightRef.current = false;
      setGunnyReplaying(false);
    }
  }, [
    activeGunnyLocal,
    activeGunnyRoom,
    authToken,
    gunnyAvatar,
    gunnyRoomMyPlayer?.avatarId,
    gunnyRoomMyPlayer?.weaponId,
    gunnyTeamSize,
    gunnyWeapon,
    setErrorMessage,
  ]);

  const handleFollowGunnyRematch = useCallback(
    async (rematchRoomId: string) => {
      if (
        !activeGunnyRoom ||
        activeGunnyRoom.id === rematchRoomId ||
        rematchInFlightRef.current
      ) {
        return;
      }
      rematchInFlightRef.current = true;
      setGunnyReplaying(true);
      try {
        const res = await rematchGunnyRoom(activeGunnyRoom.id, { authToken });
        const nextRoom =
          res.room ?? (await getGunnyRoom(rematchRoomId, { authToken })).room;
        if (nextRoom) {
          setActiveGunnyLocal(null);
          setActiveGunnyRoom(nextRoom);
          setGunnySessionId((n) => n + 1);
        }
      } finally {
        rematchInFlightRef.current = false;
        setGunnyReplaying(false);
      }
    },
    [activeGunnyRoom, authToken],
  );

  const gunnyShellMeta = useMemo(
    () => ({
      mode: activeGunnyRoom?.mode ?? activeGunnyLocal?.mode ?? 'solo_pvp',
      pvpFormat: activeGunnyRoom?.pvpFormat ?? activeGunnyLocal?.pvpFormat,
      pveMode: activeGunnyRoom?.pveMode ?? activeGunnyLocal?.pveMode,
      bossRushCount:
        activeGunnyRoom?.bossRushCount ?? activeGunnyLocal?.bossRushCount,
      maxPlayers: (activeGunnyRoom?.maxPlayers ??
        activeGunnyLocal?.maxPlayers) as 1 | 2 | 3 | 4 | undefined,
      allyBotCount: (activeGunnyRoom?.allyBotCount ??
        activeGunnyLocal?.allyBotCount) as 0 | 1 | 2 | 3 | undefined,
      mapId: activeGunnyRoom?.mapId ?? activeGunnyLocal?.mapId ?? 'bridge',
      bossId: activeGunnyRoom?.bossId ?? activeGunnyLocal?.bossId,
      weaponId:
        gunnyRoomMyPlayer?.weaponId ??
        activeGunnyLocal?.weaponId ??
        gunnyWeapon,
      avatarId:
        gunnyRoomMyPlayer?.avatarId ??
        activeGunnyLocal?.avatarId ??
        gunnyAvatar,
      teamSize: gunnyTeamSize,
      botDifficulty:
        activeGunnyRoom?.botDifficulty ??
        activeGunnyLocal?.botDifficulty ??
        'medium',
    }),
    [
      activeGunnyLocal,
      activeGunnyRoom,
      gunnyAvatar,
      gunnyRoomMyPlayer?.avatarId,
      gunnyRoomMyPlayer?.weaponId,
      gunnyTeamSize,
      gunnyWeapon,
    ],
  );

  return {
    gunnyWeapon,
    setGunnyWeapon,
    gunnyAvatar,
    setGunnyAvatar,
    activeGunnyRoom,
    activeGunnyLocal,
    updatingGunnyLoadout,
    deletingGunnyRoom,
    gunnySessionId,
    gunnyReplaying,
    inGunnyWaitingLobby,
    inGunnyArena,
    gunnyRoomMyActorId,
    gunnyRoomMyPlayer,
    gunnyTeamSize,
    gunnyShellMeta,
    handleLaunchGunnySolo,
    handleLaunchGunnyBoss,
    handleCreateGunnyOnline,
    handleJoinGunnyOnline,
    handleUpdateGunnyLobbyLoadout,
    handleStartGunnyLobbyMatch,
    handleCloseGunnyShell,
    handleLeaveGunnyLobby,
    handleDeleteGunnyLobby,
    handleGunnyRoomClosed,
    handleRematchGunny,
    handleFollowGunnyRematch,
  };
}
