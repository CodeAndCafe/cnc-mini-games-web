'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  createBoardRoom,
  type CreateBoardRoomRequest,
  deleteBoardRoom,
  joinBoardRoom,
  kickBoardRoomPlayer,
  leaveBoardRoom,
  quickJoinBoardRoom,
  rematchBoardRoom,
  startBoardRoom,
  subscribeBoardRoomStream,
  toggleBoardRoomReady,
  updateBoardRoomConfig,
} from '@/lib/minigame/board/boardApi';
import {
  BOARD_GAME_META,
  getBoardModeOption,
} from '@/lib/minigame/board/boardThemes';
import type {
  BoardAIDifficulty,
  BoardGameSlug,
  BoardLocalLaunchConfig,
  BoardRoomSnapshotDTO,
} from '@/lib/minigame/board/boardTypes';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';

export interface UseBoardGameSessionParams {
  authToken?: string;
  isAuthenticated: boolean;
  username?: string;
  viewerIdentityId: string | null;
  guestProfile: GuestProfile | null;
  ensureGuestReady: () => Promise<GuestProfile | null>;
  setBusyAction: (key: string | null) => void;
  setErrorMessage: (msg: string | null) => void;
  onRefreshLeaderboard: () => void;
}

export interface BoardSoloLaunchRequest {
  game: BoardGameSlug;
  mode: string;
  boardTheme: string;
  aiDifficulty: BoardAIDifficulty;
  maxPlayers?: number;
  targetScore?: 1 | 50 | 100;
  dominoMode?: 'draw' | 'block';
}

export interface BoardOnlineCreateRequest {
  game: BoardGameSlug;
  roomName?: string;
  mode: string;
  boardTheme: string;
  aiDifficulty: BoardAIDifficulty;
  maxPlayers: number;
  targetScore?: 1 | 50 | 100;
  dominoMode?: 'draw' | 'block';
  isPrivate: boolean;
  password?: string;
}

export function useBoardGameSession({
  authToken,
  isAuthenticated,
  username,
  viewerIdentityId,
  guestProfile,
  ensureGuestReady,
  setBusyAction,
  setErrorMessage,
  onRefreshLeaderboard,
}: UseBoardGameSessionParams) {
  const [activeBoardRoom, setActiveBoardRoom] =
    useState<BoardRoomSnapshotDTO | null>(null);
  const [activeBoardLocal, setActiveBoardLocal] =
    useState<BoardLocalLaunchConfig | null>(null);
  const [boardSessionId, setBoardSessionId] = useState(0);
  const [replayingBoard, setReplayingBoard] = useState(false);
  const [updatingBoardConfig, setUpdatingBoardConfig] = useState(false);
  const [togglingBoardReady, setTogglingBoardReady] = useState(false);
  const [kickingBoardActorId, setKickingBoardActorId] = useState<string | null>(
    null,
  );
  const [deletingBoardRoom, setDeletingBoardRoom] = useState(false);
  const [preferredThemes, setPreferredThemes] = useState<
    Record<BoardGameSlug, string>
  >({
    chess: BOARD_GAME_META.chess.defaultTheme,
    xiangqi: BOARD_GAME_META.xiangqi.defaultTheme,
    domino: BOARD_GAME_META.domino.defaultTheme,
    go: BOARD_GAME_META.go.defaultTheme,
  });

  const inBoardWaitingLobby = Boolean(
    activeBoardRoom && activeBoardRoom.status === 'waiting',
  );
  const inBoardArena = Boolean(
    activeBoardLocal ||
      (activeBoardRoom && activeBoardRoom.status !== 'waiting'),
  );
  const boardMyActorId =
    activeBoardRoom?.myActorId || viewerIdentityId || guestProfile?.id || null;

  const setPreferredTheme = useCallback(
    (game: BoardGameSlug, themeId: string) => {
      setPreferredThemes((prev) => ({ ...prev, [game]: themeId }));
    },
    [],
  );

  // Subscribe to waiting-lobby SSE updates while waiting
  useEffect(() => {
    if (!inBoardWaitingLobby || !activeBoardRoom) return;
    return subscribeBoardRoomStream(activeBoardRoom.game, activeBoardRoom.id, {
      authToken,
      onSnapshot: (snap) => setActiveBoardRoom(snap),
      onClosed: (reason) => {
        setActiveBoardRoom(null);
        setErrorMessage(reason || 'Phòng đã đóng.');
      },
      onKicked: (reason) => {
        setActiveBoardRoom(null);
        setErrorMessage(reason || 'Bạn đã bị mời khỏi phòng.');
      },
    });
  }, [activeBoardRoom, authToken, inBoardWaitingLobby, setErrorMessage]);

  const handleLaunchBoardSolo = useCallback(
    async (req: BoardSoloLaunchRequest) => {
      const gp = isAuthenticated ? null : await ensureGuestReady();
      const modeOpt = getBoardModeOption(req.game, req.mode);
      const playerName = isAuthenticated
        ? username || 'Kỳ Thủ'
        : gp?.displayName || guestProfile?.displayName || 'Kỳ Thủ Khách';
      const playerId =
        viewerIdentityId || gp?.id || guestProfile?.id || 'local-human';

      setActiveBoardRoom(null);
      setPreferredTheme(req.game, req.boardTheme);
      setActiveBoardLocal({
        game: req.game,
        mode: modeOpt.id,
        boardTheme: req.boardTheme,
        aiDifficulty: req.aiDifficulty,
        maxPlayers: req.game === 'domino' ? (req.maxPlayers ?? 2) : 2,
        timeControlSec: modeOpt.timeControlSec,
        incrementSec: modeOpt.incrementSec,
        boardSize: modeOpt.boardSize ?? 9,
        komi: modeOpt.komi ?? 6.5,
        targetScore: req.targetScore ?? 100,
        dominoMode: req.dominoMode ?? modeOpt.dominoMode ?? 'draw',
        playerName,
        playerId,
        isGuest: !isAuthenticated,
      });
      setBoardSessionId((s) => s + 1);
    },
    [
      ensureGuestReady,
      guestProfile,
      isAuthenticated,
      setPreferredTheme,
      username,
      viewerIdentityId,
    ],
  );

  const handleCreateBoardOnline = useCallback(
    async (req: BoardOnlineCreateRequest) => {
      setBusyAction(`board_create_${req.game}`);
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const modeOpt = getBoardModeOption(req.game, req.mode);
        const body: CreateBoardRoomRequest = {
          roomName: req.roomName?.trim() || undefined,
          mode: modeOpt.id,
          boardTheme: req.boardTheme,
          aiDifficulty: req.aiDifficulty,
          maxPlayers: req.game === 'domino' ? req.maxPlayers : 2,
          timeControlSec: modeOpt.timeControlSec,
          incrementSec: modeOpt.incrementSec,
          boardSize: modeOpt.boardSize,
          komi: modeOpt.komi,
          targetScore: req.targetScore,
          dominoMode: req.dominoMode ?? modeOpt.dominoMode,
          isPrivate: req.isPrivate,
          password: req.password?.trim() || undefined,
        };
        const res = await createBoardRoom(req.game, body, { authToken });
        if (res.room) {
          setActiveBoardLocal(null);
          setActiveBoardRoom(res.room);
          setPreferredTheme(req.game, req.boardTheme);
          setBoardSessionId((s) => s + 1);
        } else {
          setErrorMessage(
            res.error || 'Không thể tạo phòng Online lúc này. Hãy thử chơi với Bot AI!',
          );
        }
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage, setPreferredTheme],
  );

  const handleJoinBoardOnline = useCallback(
    async (game: BoardGameSlug, code: string, password?: string) => {
      setBusyAction(`board_join_${game}`);
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const res = await joinBoardRoom(game, code, password, { authToken });
        if (res.room) {
          setActiveBoardLocal(null);
          setActiveBoardRoom(res.room);
          setBoardSessionId((s) => s + 1);
        } else {
          setErrorMessage(res.error || 'Không tìm thấy phòng hoặc sai mật khẩu.');
        }
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, setBusyAction, setErrorMessage],
  );

  const handleQuickJoinBoard = useCallback(
    async (game: BoardGameSlug) => {
      setBusyAction(`board_quick_${game}`);
      setErrorMessage(null);
      try {
        await ensureGuestReady();
        const meta = BOARD_GAME_META[game];
        const res = await quickJoinBoardRoom(
          game,
          meta.defaultMode,
          preferredThemes[game] || meta.defaultTheme,
          { authToken },
        );
        if (res.room) {
          setActiveBoardLocal(null);
          setActiveBoardRoom(res.room);
          setBoardSessionId((s) => s + 1);
        } else {
          setErrorMessage(
            res.error || 'Chưa có phòng công khai đang chờ. Bạn có thể tạo phòng mới!',
          );
        }
      } finally {
        setBusyAction(null);
      }
    },
    [authToken, ensureGuestReady, preferredThemes, setBusyAction, setErrorMessage],
  );

  const handleUpdateBoardConfig = useCallback(
    async (patch: Partial<CreateBoardRoomRequest>) => {
      if (!activeBoardRoom) return;
      setUpdatingBoardConfig(true);
      try {
        const res = await updateBoardRoomConfig(
          activeBoardRoom.game,
          activeBoardRoom.id,
          patch,
          { authToken },
        );
        if (res.room) setActiveBoardRoom(res.room);
        else if (res.error) setErrorMessage(res.error);
      } finally {
        setUpdatingBoardConfig(false);
      }
    },
    [activeBoardRoom, authToken, setErrorMessage],
  );

  const handleToggleBoardReady = useCallback(
    async (ready: boolean) => {
      if (!activeBoardRoom) return;
      setTogglingBoardReady(true);
      try {
        const res = await toggleBoardRoomReady(
          activeBoardRoom.game,
          activeBoardRoom.id,
          ready,
          { authToken },
        );
        if (res.room) setActiveBoardRoom(res.room);
        else if (res.error) setErrorMessage(res.error);
      } finally {
        setTogglingBoardReady(false);
      }
    },
    [activeBoardRoom, authToken, setErrorMessage],
  );

  const handleKickBoardPlayer = useCallback(
    async (actorId: string) => {
      if (!activeBoardRoom) return;
      setKickingBoardActorId(actorId);
      try {
        const res = await kickBoardRoomPlayer(
          activeBoardRoom.game,
          activeBoardRoom.id,
          actorId,
          { authToken },
        );
        if (res.room) setActiveBoardRoom(res.room);
        else if (res.error) setErrorMessage(res.error);
      } finally {
        setKickingBoardActorId(null);
      }
    },
    [activeBoardRoom, authToken, setErrorMessage],
  );

  const handleStartBoardLobbyMatch = useCallback(
    async (fillWithBots = false) => {
      if (!activeBoardRoom) return;
      setBusyAction('board_start');
      setErrorMessage(null);
      try {
        const res = await startBoardRoom(
          activeBoardRoom.game,
          activeBoardRoom.id,
          fillWithBots,
          { authToken },
        );
        if (res.room) {
          setActiveBoardRoom(res.room);
          setBoardSessionId((s) => s + 1);
        } else if (res.error) {
          setErrorMessage(res.error);
        }
      } finally {
        setBusyAction(null);
      }
    },
    [activeBoardRoom, authToken, setBusyAction, setErrorMessage],
  );

  const handleLeaveBoardLobby = useCallback(async () => {
    const rm = activeBoardRoom;
    setActiveBoardRoom(null);
    if (rm) {
      await leaveBoardRoom(rm.game, rm.id, { authToken });
    }
  }, [activeBoardRoom, authToken]);

  const handleDeleteBoardLobby = useCallback(async () => {
    if (!activeBoardRoom) return;
    setDeletingBoardRoom(true);
    try {
      const res = await deleteBoardRoom(activeBoardRoom.game, activeBoardRoom.id, {
        authToken,
      });
      if (res.ok) setActiveBoardRoom(null);
      else if (res.error) setErrorMessage(res.error);
    } finally {
      setDeletingBoardRoom(false);
    }
  }, [activeBoardRoom, authToken, setErrorMessage]);

  const handleCloseBoardShell = useCallback(() => {
    if (activeBoardRoom) {
      void leaveBoardRoom(activeBoardRoom.game, activeBoardRoom.id, {
        authToken,
      });
    }
    setActiveBoardRoom(null);
    setActiveBoardLocal(null);
    onRefreshLeaderboard();
  }, [activeBoardRoom, authToken, onRefreshLeaderboard]);

  const handleRematchBoard = useCallback(async () => {
    if (activeBoardLocal) {
      setBoardSessionId((s) => s + 1);
      return;
    }
    if (!activeBoardRoom) return;
    setReplayingBoard(true);
    try {
      const res = await rematchBoardRoom(activeBoardRoom.game, activeBoardRoom.id, {
        authToken,
      });
      if (res.room) {
        setActiveBoardRoom(res.room);
        setBoardSessionId((s) => s + 1);
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    } finally {
      setReplayingBoard(false);
    }
  }, [activeBoardLocal, activeBoardRoom, authToken, setErrorMessage]);

  const handleBoardRoomClosed = useCallback(
    (reason?: string) => {
      setActiveBoardRoom(null);
      setActiveBoardLocal(null);
      if (reason) setErrorMessage(reason);
    },
    [setErrorMessage],
  );

  return {
    activeBoardRoom,
    activeBoardLocal,
    boardSessionId,
    inBoardWaitingLobby,
    inBoardArena,
    boardMyActorId,
    replayingBoard,
    updatingBoardConfig,
    togglingBoardReady,
    kickingBoardActorId,
    deletingBoardRoom,
    preferredThemes,
    setPreferredTheme,
    setActiveBoardRoom,
    handleLaunchBoardSolo,
    handleCreateBoardOnline,
    handleJoinBoardOnline,
    handleQuickJoinBoard,
    handleUpdateBoardConfig,
    handleToggleBoardReady,
    handleKickBoardPlayer,
    handleStartBoardLobbyMatch,
    handleLeaveBoardLobby,
    handleDeleteBoardLobby,
    handleCloseBoardShell,
    handleRematchBoard,
    handleBoardRoomClosed,
  };
}
