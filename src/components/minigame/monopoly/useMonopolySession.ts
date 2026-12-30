'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  createMonopolyRoom,
  getMonopolyRoom,
  joinMonopolyRoom,
  listMonopolyRooms,
  rematchMonopolyRoom,
  startMonopolyRoom,
} from '@/lib/minigame/monopoly/api';
import { normalizeRoomSnapshot } from '@/lib/minigame/monopoly/backendAdapter';
import { DEFAULT_GAME_RULES } from '@/lib/minigame/monopoly/boardData';
import type {
  GuestProfile,
  MonopolyGameState,
  RoomSnapshot,
  TokenId,
} from '@/lib/minigame/monopoly/types';
import {
  type UpdateMonopolyRoomConfigRequest,
  kickRoomPlayer,
  quickJoinRoom,
  toggleRoomReady,
  updateMonopolyRoomConfig,
} from '@/lib/minigame/shared/lobbyApi';
import { formatKickedNotice } from '@/lib/minigame/shared/roomFormatting';
import type { ArcadeRoomKickedPayload } from '@/lib/minigame/shared/transport';

import {
  buildOfflineMonopolyPlayers,
  CAMERA_MODE_STORAGE_KEY,
  isValidCameraMode,
} from '@/components/minigame/ArcadeHeaderBar';
import type {
  HubTab,
  OnlineRoomCreateConfig,
  SoloBotLaunchConfig,
} from '@/components/minigame/MiniGameHub';
import type { MonopolyCameraMode } from '@/components/minigame/monopoly/MonopolyGameShell';
import { useMonopolyRoomLifecycle } from '@/components/minigame/monopoly/useMonopolyRoomLifecycle';

export interface UseMonopolySessionOptions {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  userId?: string | null;
  guestProfile: GuestProfile | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  runBusy: (key: string, fn: () => Promise<void>) => Promise<void>;
  setActiveTab: (tab: HubTab) => void;
  setErrorMessage: (message: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export function useMonopolySession({
  authToken,
  isAuthenticated,
  username,
  userId,
  guestProfile,
  ensureGuestReady,
  runBusy,
  setActiveTab,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseMonopolySessionOptions) {
  const [preferredCameraMode, setPreferredCameraMode] =
    useState<MonopolyCameraMode>('2.5d');
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [activeOfflineState, setActiveOfflineState] =
    useState<MonopolyGameState | null>(null);
  const [lastSoloConfig, setLastSoloConfig] =
    useState<SoloBotLaunchConfig | null>(null);
  const [monopolySessionId, setMonopolySessionId] = useState(0);
  const [monopolyReplaying, setMonopolyReplaying] = useState(false);
  const [updatingMonopolyConfig, setUpdatingMonopolyConfig] = useState(false);
  const [togglingMonopolyReady, setTogglingMonopolyReady] = useState(false);
  const [kickingMonopolyActorId, setKickingMonopolyActorId] = useState<
    string | null
  >(null);

  const monopolyRematchInFlightRef = useRef(false);

  const resetMonopolyToHub = useCallback(
    (targetTab: 'lobby' | 'leaderboard') => {
      setActiveRoom(null);
      setActiveOfflineState(null);
      setActiveTab(targetTab);
      onRefreshLeaderboard();
    },
    [onRefreshLeaderboard, setActiveTab],
  );

  const {
    deletingMonopolyRoom,
    handleMonopolyLifecycleChange,
    handleLeaveMonopolyToHub,
    handleMonopolyRoomClosed,
    handleDeleteMonopolyLobby,
  } = useMonopolyRoomLifecycle({
    activeRoom,
    authToken,
    onResetToHub: resetMonopolyToHub,
    onErrorMessage: setErrorMessage,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(CAMERA_MODE_STORAGE_KEY);
      if (isValidCameraMode(saved)) setPreferredCameraMode(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSelectCameraMode = useCallback((mode: MonopolyCameraMode) => {
    setPreferredCameraMode(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CAMERA_MODE_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write failures
      }
    }
  }, []);

  const launchOfflineMonopolySolo = useCallback(
    async (config: SoloBotLaunchConfig) => {
      const { createMonopolyGame } = await import(
        '@/lib/minigame/monopoly/engine'
      );
      const localGame = createMonopolyGame({
        mode: 'solo_ai',
        botDifficulty: config.botDifficulty,
        rules: { ...DEFAULT_GAME_RULES, ...config.rules },
        players: buildOfflineMonopolyPlayers({
          isAuthenticated,
          username,
          userId,
          guestProfile,
          tokenId: config.tokenId,
          botCount: config.botCount,
          botDifficulty: config.botDifficulty,
        }),
      });
      setActiveRoom(null);
      setActiveOfflineState(localGame);
      setMonopolySessionId((n) => n + 1);
    },
    [guestProfile, isAuthenticated, userId, username],
  );

  const handleStartSoloBot = useCallback(
    (config: SoloBotLaunchConfig) => {
      setLastSoloConfig(config);
      return runBusy('solo', async () => {
        await ensureGuestReady();
        const res = await createMonopolyRoom(
          {
            name: 'Bàn Đấu Bot AI',
            mode: 'solo_ai',
            maxPlayers: config.botCount + 1,
            botCount: config.botCount,
            botDifficulty: config.botDifficulty,
            tokenId: config.tokenId,
            rules: { ...DEFAULT_GAME_RULES, ...config.rules },
          },
          { authToken },
        );
        if (res.room) {
          if (res.room.gameState) {
            setActiveOfflineState(null);
            setActiveRoom(res.room);
            return;
          }
          const started = await startMonopolyRoom(res.room.id, { authToken });
          if (started.room && started.room.gameState) {
            setActiveOfflineState(null);
            setActiveRoom(started.room);
            return;
          }
        }
        await launchOfflineMonopolySolo(config);
      });
    },
    [authToken, ensureGuestReady, launchOfflineMonopolySolo, runBusy],
  );

  const handleCreateOnlineRoom = useCallback(
    (config: OnlineRoomCreateConfig) =>
      runBusy('create', async () => {
        await ensureGuestReady();
        const res = await createMonopolyRoom(
          {
            name: config.name,
            mode: config.mode,
            maxPlayers: config.maxPlayers,
            botDifficulty: config.botDifficulty,
            tokenId: config.tokenId,
            rules: { ...DEFAULT_GAME_RULES, ...config.rules },
            isPrivate: config.isPrivate,
            password: config.password,
          },
          { authToken },
        );
        if (res.room) {
          setActiveOfflineState(null);
          setActiveRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Máy chủ phòng Online hiện chưa sẵn sàng. Bạn có thể chọn "Chơi Ngay với Bot AI" ở bên trái!'
            : res.error || 'Không thể tạo phòng Online lúc này.',
        );
      }),
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleJoinOnlineRoom = useCallback(
    (code: string, tokenId: TokenId, password?: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return Promise.resolve();
      return runBusy('join', async () => {
        await ensureGuestReady();
        const res = await joinMonopolyRoom(
          cleanCode,
          { tokenId, ...(password ? { password } : {}) },
          { authToken },
        );
        if (res.room) {
          setActiveOfflineState(null);
          setActiveRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online.'
            : res.error || `Không tìm thấy phòng với mã "${cleanCode}".`,
        );
      });
    },
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleQuickJoinMonopoly = useCallback(
    (tokenId: TokenId = 'nonla') =>
      runBusy('monopoly_quick_join', async () => {
        await ensureGuestReady();
        const res = await quickJoinRoom(
          'monopoly',
          { tokenId },
          normalizeRoomSnapshot,
          {
            authToken,
            fallback: {
              listOpenCandidates: async () => {
                const listed = await listMonopolyRooms({ authToken });
                return {
                  offline: listed.offline,
                  candidates: listed.rooms.map((r) => ({
                    roomCode: r.code,
                    status: r.status,
                    isPrivate: r.isPrivate,
                    hasPassword: r.hasPassword,
                    playerCount: r.players.length,
                    maxPlayers: r.maxPlayers,
                  })),
                };
              },
              joinByCode: (roomCode) =>
                joinMonopolyRoom(roomCode, { tokenId }, { authToken }),
            },
          },
        );
        if (res.room) {
          setActiveOfflineState(null);
          setActiveRoom(res.room);
          return;
        }
        setErrorMessage(
          res.offline
            ? 'Không thể kết nối máy chủ phòng Online.'
            : res.error ||
                'Hiện chưa có phòng công khai nào đang chờ. Hãy tạo phòng mới!',
        );
      }),
    [authToken, ensureGuestReady, runBusy, setErrorMessage],
  );

  const handleUpdateMonopolyConfig = useCallback(
    async (patch: UpdateMonopolyRoomConfigRequest) => {
      if (!activeRoom) return;
      setUpdatingMonopolyConfig(true);
      setErrorMessage(null);
      try {
        const res = await updateMonopolyRoomConfig(activeRoom.id, patch, {
          authToken,
        });
        if (res.room) {
          const updated = res.room;
          setActiveRoom((prev) =>
            prev && prev.id === updated.id
              ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
              : updated,
          );
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setUpdatingMonopolyConfig(false);
      }
    },
    [activeRoom, authToken, setErrorMessage],
  );

  const handleToggleMonopolyReady = useCallback(
    async (ready: boolean) => {
      if (!activeRoom || togglingMonopolyReady) return;
      setTogglingMonopolyReady(true);
      setErrorMessage(null);
      try {
        const res = await toggleRoomReady(
          'monopoly',
          activeRoom.id,
          ready,
          normalizeRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updated = res.room;
          setActiveRoom((prev) =>
            prev && prev.id === updated.id
              ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
              : updated,
          );
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setTogglingMonopolyReady(false);
      }
    },
    [activeRoom, authToken, setErrorMessage, togglingMonopolyReady],
  );

  const handleKickMonopolyPlayer = useCallback(
    async (actorId: string) => {
      if (!activeRoom || kickingMonopolyActorId) return;
      setKickingMonopolyActorId(actorId);
      setErrorMessage(null);
      try {
        const res = await kickRoomPlayer(
          'monopoly',
          activeRoom.id,
          actorId,
          normalizeRoomSnapshot,
          { authToken },
        );
        if (res.room) {
          const updated = res.room;
          setActiveRoom((prev) =>
            prev && prev.id === updated.id
              ? { ...updated, myActorId: prev.myActorId ?? updated.myActorId }
              : updated,
          );
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setKickingMonopolyActorId(null);
      }
    },
    [activeRoom, authToken, kickingMonopolyActorId, setErrorMessage],
  );

  const handleMonopolyRoomKicked = useCallback(
    (payload: ArcadeRoomKickedPayload) => {
      handleLeaveMonopolyToHub('lobby');
      setErrorMessage(formatKickedNotice(payload.reason));
    },
    [handleLeaveMonopolyToHub, setErrorMessage],
  );

  const handleMonopolyPlayAgain = useCallback(async () => {
    if (monopolyRematchInFlightRef.current) return;

    if (activeRoom) {
      monopolyRematchInFlightRef.current = true;
      setMonopolyReplaying(true);
      setErrorMessage(null);
      try {
        const res = await rematchMonopolyRoom(activeRoom.id, { authToken });
        if (res.room) {
          setActiveOfflineState(null);
          setActiveRoom(res.room);
          setMonopolySessionId((n) => n + 1);
          return;
        }
        if (res.offline && lastSoloConfig) {
          await launchOfflineMonopolySolo(lastSoloConfig);
          return;
        }
        if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        monopolyRematchInFlightRef.current = false;
        setMonopolyReplaying(false);
      }
      return;
    }

    if (lastSoloConfig) {
      await launchOfflineMonopolySolo(lastSoloConfig);
      return;
    }

    handleLeaveMonopolyToHub('lobby');
  }, [
    activeRoom,
    authToken,
    handleLeaveMonopolyToHub,
    lastSoloConfig,
    launchOfflineMonopolySolo,
    setErrorMessage,
  ]);

  const handleFollowMonopolyRematch = useCallback(
    async (rematchRoomId: string) => {
      if (
        !activeRoom ||
        activeRoom.id === rematchRoomId ||
        monopolyRematchInFlightRef.current
      ) {
        return;
      }
      monopolyRematchInFlightRef.current = true;
      setMonopolyReplaying(true);
      try {
        const res = await rematchMonopolyRoom(activeRoom.id, { authToken });
        const nextRoom =
          res.room ??
          (await getMonopolyRoom(rematchRoomId, { authToken })).room;
        if (nextRoom) {
          setActiveOfflineState(null);
          setActiveRoom(nextRoom);
          setMonopolySessionId((n) => n + 1);
        }
      } finally {
        monopolyRematchInFlightRef.current = false;
        setMonopolyReplaying(false);
      }
    },
    [activeRoom, authToken],
  );

  return {
    preferredCameraMode,
    activeRoom,
    activeOfflineState,
    monopolySessionId,
    monopolyReplaying,
    updatingMonopolyConfig,
    togglingMonopolyReady,
    kickingMonopolyActorId,
    deletingMonopolyRoom,
    inMonopolyArena: Boolean(activeRoom || activeOfflineState),
    handleSelectCameraMode,
    handleStartSoloBot,
    handleCreateOnlineRoom,
    handleJoinOnlineRoom,
    handleQuickJoinMonopoly,
    handleUpdateMonopolyConfig,
    handleToggleMonopolyReady,
    handleKickMonopolyPlayer,
    handleMonopolyRoomKicked,
    handleMonopolyPlayAgain,
    handleFollowMonopolyRematch,
    handleMonopolyLifecycleChange,
    handleLeaveMonopolyToHub,
    handleMonopolyRoomClosed,
    handleDeleteMonopolyLobby,
  };
}
