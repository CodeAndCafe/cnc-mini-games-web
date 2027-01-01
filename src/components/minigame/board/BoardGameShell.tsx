'use client';

import { Flag, Handshake, RotateCcw } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import '@/styles/minigame-board.css';

import {
  leaveBoardRoom,
  postBoardRoomAction,
  recordBoardSoloMatch,
  stepBoardRoomAI,
  subscribeBoardRoomStream,
} from '@/lib/minigame/board/boardApi';
import {
  isBoardSfxMuted,
  playBoardSfx,
  toggleBoardSfxMuted,
} from '@/lib/minigame/board/boardAudio';
import { BOARD_GAME_META } from '@/lib/minigame/board/boardThemes';
import type {
  BoardActionInput,
  BoardGameSlug,
  BoardLocalLaunchConfig,
  BoardMatchOutcome,
  BoardPolarity,
  BoardRoomSnapshotDTO,
  ChessSnapshot,
  XiangqiSnapshot,
} from '@/lib/minigame/board/boardTypes';
import {
  applyLocalChessAction,
  chooseLocalChessAIMove,
  createLocalChessGame,
  getChessSnapshot,
  type LocalChessGame,
} from '@/lib/minigame/board/chessLocal';
import {
  applyDominoAction,
  chooseDominoAiAction,
  createDominoLocalState,
  getDominoSnapshot,
} from '@/lib/minigame/board/dominoLocal';
import type {
  DominoActionInput,
  DominoLocalState,
  DominoSnapshot,
} from '@/lib/minigame/board/dominoTypes';
import {
  applyGoAction,
  chooseGoAiAction,
  createGoLocalState,
  getGoSnapshot,
} from '@/lib/minigame/board/goLocal';
import type {
  GoActionInput,
  GoLocalState,
  GoSnapshot,
} from '@/lib/minigame/board/goTypes';
import {
  applyLocalXiangqiAction,
  chooseLocalXiangqiAIMove,
  createLocalXiangqiGame,
  getXiangqiSnapshot,
  type LocalXiangqiGame,
} from '@/lib/minigame/board/xiangqiLocal';

import { BoardGameSalonBar } from '@/components/minigame/board/BoardGameSalonBar';
import { ChessBoardCanvas } from '@/components/minigame/board/chess/ChessBoardCanvas';
import { ChessRulesSection } from '@/components/minigame/board/chess/ChessRulesSection';
import { DominoBoardCanvas } from '@/components/minigame/board/domino/DominoBoardCanvas';
import { DominoRulesSection } from '@/components/minigame/board/domino/DominoRulesSection';
import { GoBoardCanvas } from '@/components/minigame/board/go/GoBoardCanvas';
import { GoRulesSection } from '@/components/minigame/board/go/GoRulesSection';
import { XiangqiBoardCanvas } from '@/components/minigame/board/xiangqi/XiangqiBoardCanvas';
import { XiangqiRulesSection } from '@/components/minigame/board/xiangqi/XiangqiRulesSection';

import { useTheme } from '@/providers/theme-provider';

export interface BoardGameShellProps {
  initialRoom?: BoardRoomSnapshotDTO | null;
  localConfig?: BoardLocalLaunchConfig | null;
  myActorId?: string | null;
  authToken?: string;
  replaying?: boolean;
  onExit: () => void;
  onRematch: () => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

function formatTimerMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function BoardGameShell({
  initialRoom = null,
  localConfig = null,
  myActorId = null,
  authToken,
  replaying = false,
  onExit,
  onRematch,
  onRoomClosed,
  onMatchFinished,
}: BoardGameShellProps) {
  const { resolvedTheme } = useTheme();
  const [domDark, setDomDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : resolvedTheme !== 'light',
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setDomDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => obs.disconnect();
  }, [resolvedTheme]);
  const polarity: BoardPolarity = domDark ? 'dark' : 'light';

  const isOnline = Boolean(initialRoom);
  const game: BoardGameSlug = initialRoom?.game ?? localConfig?.game ?? 'chess';
  const meta = BOARD_GAME_META[game];

  const [room, setRoom] = useState<BoardRoomSnapshotDTO | null>(initialRoom);
  const [skinId, setSkinId] = useState<string>(
    initialRoom?.boardTheme || localConfig?.boardTheme || meta.defaultTheme,
  );
  const [flipped, setFlipped] = useState(false);
  const [xqVietLabels, setXqVietLabels] = useState(false);
  const [muted, setMuted] = useState(() => isBoardSfxMuted());
  const [showRules, setShowRules] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [aiRetryTick, setAiRetryTick] = useState(0);

  // Local offline engines for all 4 board games
  const localChessRef = useRef<LocalChessGame | null>(null);
  const localXiangqiRef = useRef<LocalXiangqiGame | null>(null);
  const localDominoRef = useRef<DominoLocalState | null>(null);
  const localGoRef = useRef<GoLocalState | null>(null);
  const [localTick, setLocalTick] = useState(0);
  const [clockTick, setClockTick] = useState(0);
  const startedAtRef = useRef(Date.now());
  const soloReportedRef = useRef(false);

  useEffect(() => {
    if (isOnline || !localConfig) return;
    startedAtRef.current = Date.now();
    soloReportedRef.current = false;
    localChessRef.current = null;
    localXiangqiRef.current = null;
    localDominoRef.current = null;
    localGoRef.current = null;
    if (localConfig.game === 'chess') {
      localChessRef.current = createLocalChessGame(
        localConfig.timeControlSec,
        localConfig.incrementSec,
      );
    } else if (localConfig.game === 'xiangqi') {
      localXiangqiRef.current = createLocalXiangqiGame(
        localConfig.timeControlSec,
        localConfig.incrementSec,
      );
    } else if (localConfig.game === 'domino') {
      const n = (localConfig.maxPlayers === 3 || localConfig.maxPlayers === 4
        ? localConfig.maxPlayers
        : 2) as 2 | 3 | 4;
      localDominoRef.current = createDominoLocalState({
        maxPlayers: n,
        dominoMode: localConfig.dominoMode,
        targetScore: localConfig.targetScore,
        aiDifficulty: localConfig.aiDifficulty,
        seatNames: Array.from({ length: n }, (_, i) =>
          i === 0 ? localConfig.playerName : `Bot #${i}`,
        ),
      });
    } else if (localConfig.game === 'go') {
      localGoRef.current = createGoLocalState({
        boardSize: localConfig.boardSize,
        komi: localConfig.komi,
        timeControlSec: localConfig.timeControlSec,
        incrementSec: localConfig.incrementSec,
        aiDifficulty: localConfig.aiDifficulty,
      });
    }
    setLocalTick((t) => t + 1);
  }, [isOnline, localConfig]);

  // Online SSE stream
  useEffect(() => {
    if (!isOnline || !initialRoom) return;
    return subscribeBoardRoomStream(initialRoom.game, initialRoom.id, {
      authToken,
      onSnapshot: (next) => setRoom(next),
      onClosed: (reason) => onRoomClosed?.(reason),
      onKicked: (reason) => onRoomClosed?.(reason),
    });
  }, [authToken, initialRoom, isOnline, onRoomClosed]);

  const mySeatIndex = useMemo(() => {
    if (!isOnline) return 0;
    if (!room) return 0;
    if (room.mySeatIndex >= 0) return room.mySeatIndex;
    const found = room.players.find((p) => p.actorId === myActorId);
    return found ? found.seatIndex : -1;
  }, [isOnline, myActorId, room]);

  const currentSnapshot = useMemo<unknown>(() => {
    if (isOnline) return room?.state ?? null;
    void localTick;
    if (game === 'chess' && localChessRef.current) {
      return getChessSnapshot(localChessRef.current);
    }
    if (game === 'xiangqi' && localXiangqiRef.current) {
      return getXiangqiSnapshot(localXiangqiRef.current);
    }
    if (game === 'domino' && localDominoRef.current) {
      return getDominoSnapshot(localDominoRef.current, 0);
    }
    if (game === 'go' && localGoRef.current) {
      return getGoSnapshot(localGoRef.current);
    }
    return null;
  }, [game, isOnline, localTick, room?.state]);

  const outcome: BoardMatchOutcome | null = useMemo(() => {
    if (isOnline && room?.outcome) return room.outcome;
    const s = currentSnapshot as { outcome?: BoardMatchOutcome | null } | null;
    return s?.outcome ?? null;
  }, [currentSnapshot, isOnline, room?.outcome]);

  // Local 1s chess/xiangqi clock ticker. A tick only moves the clocks (setClockTick); the
  // position snapshot and the board repaint wait for a real change (setLocalTick).
  useEffect(() => {
    if (isOnline || !localConfig || localConfig.timeControlSec <= 0 || outcome) {
      return;
    }
    const id = window.setInterval(() => {
      if (game === 'chess' && localChessRef.current && !localChessRef.current.outcome) {
        const g = localChessRef.current;
        g.timeLeftMs[g.turn] = Math.max(0, g.timeLeftMs[g.turn] - 1000);
        if (g.timeLeftMs[g.turn] === 0) {
          const winSide = g.turn === 'white' ? 'black' : 'white';
          const winSeat = winSide === 'white' ? 0 : 1;
          g.outcome = {
            finished: true,
            winnerSeat: winSeat,
            winnerSide: winSide,
            reason: 'timeout',
            scores: winSeat === 0 ? [1, 0] : [0, 1],
            summaryText: `Hết giờ! ${winSide === 'white' ? 'Quân Trắng' : 'Quân Đen'} chiến thắng.`,
          };
          setLocalTick((t) => t + 1);
        }
        setClockTick((t) => t + 1);
      } else if (
        game === 'xiangqi' &&
        localXiangqiRef.current &&
        !localXiangqiRef.current.outcome
      ) {
        const g = localXiangqiRef.current;
        g.timeLeftMs[g.turn] = Math.max(0, g.timeLeftMs[g.turn] - 1000);
        if (g.timeLeftMs[g.turn] === 0) {
          const winSide = g.turn === 'red' ? 'black' : 'red';
          const winSeat = winSide === 'red' ? 0 : 1;
          g.outcome = {
            finished: true,
            winnerSeat: winSeat,
            winnerSide: winSide,
            reason: 'timeout',
            scores: winSeat === 0 ? [1, 0] : [0, 1],
            summaryText: `Hết giờ! ${winSide === 'red' ? 'Quân Đỏ' : 'Quân Đen'} chiến thắng.`,
          };
          setLocalTick((t) => t + 1);
        }
        setClockTick((t) => t + 1);
      } else if (
        game === 'go' &&
        localGoRef.current &&
        localGoRef.current.phase === 'playing'
      ) {
        const g = localGoRef.current;
        g.timeLeftMs[g.turn] = Math.max(0, g.timeLeftMs[g.turn] - 1000);
        if (g.timeLeftMs[g.turn] === 0) {
          const r = applyGoAction(g, { seatIndex: g.turn === 'black' ? 1 : 0, type: 'claim_timeout' });
          localGoRef.current = r.state;
          setLocalTick((t) => t + 1);
        }
        setClockTick((t) => t + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [game, isOnline, localConfig, outcome]);

  // Auto-step AI for Solo offline games (450ms natural pacing)
  useEffect(() => {
    if (isOnline || !localConfig || outcome) return;
    if (game === 'chess' && localChessRef.current?.turn === 'black') {
      const timer = window.setTimeout(() => {
        const g = localChessRef.current;
        if (!g || g.outcome || g.turn !== 'black') return;
        const m = chooseLocalChessAIMove(g, localConfig.aiDifficulty);
        if (m) {
          const res = applyLocalChessAction(g, 1, 'move', m);
          if (res.ok) {
            playBoardSfx(
              res.check ? 'chess_check' : res.captured ? 'chess_capture' : 'chess_move',
            );
          }
          setLocalTick((t) => t + 1);
        }
      }, 420);
      return () => window.clearTimeout(timer);
    }
    if (game === 'xiangqi' && localXiangqiRef.current?.turn === 'black') {
      const timer = window.setTimeout(() => {
        const g = localXiangqiRef.current;
        if (!g || g.outcome || g.turn !== 'black') return;
        const m = chooseLocalXiangqiAIMove(g, localConfig.aiDifficulty);
        if (m) {
          const res = applyLocalXiangqiAction(g, 1, 'move', m);
          if (res.ok) {
            playBoardSfx(
              res.check ? 'chess_check' : res.captured ? 'xiangqi_capture' : 'xiangqi_move',
            );
          }
          setLocalTick((t) => t + 1);
        }
      }, 420);
      return () => window.clearTimeout(timer);
    }
    if (
      game === 'domino' &&
      localDominoRef.current &&
      localDominoRef.current.phase === 'playing' &&
      localDominoRef.current.turnSeat > 0
    ) {
      const timer = window.setTimeout(() => {
        const st = localDominoRef.current;
        if (!st || st.phase !== 'playing' || st.turnSeat === 0) return;
        const aiAct = chooseDominoAiAction(st, localConfig.aiDifficulty);
        const res = applyDominoAction(st, aiAct);
        if (!res.error) {
          localDominoRef.current = res.state;
          playBoardSfx(aiAct.type === 'draw' ? 'domino_draw' : 'domino_place');
          setLocalTick((t) => t + 1);
        } else {
          setNotice(res.error);
        }
      }, 520);
      return () => window.clearTimeout(timer);
    }
    if (
      game === 'go' &&
      localGoRef.current &&
      ((localGoRef.current.phase === 'playing' && localGoRef.current.turn === 'white') ||
        (localGoRef.current.phase === 'scoring' && !localGoRef.current.scoreConfirmedBy.white))
    ) {
      const timer = window.setTimeout(() => {
        const st = localGoRef.current;
        if (!st || st.phase === 'finished') return;
        const aiAct =
          st.phase === 'scoring'
            ? ({ seatIndex: 1, type: 'confirm_score' } as GoActionInput)
            : chooseGoAiAction(st, localConfig.aiDifficulty);
        const res = applyGoAction(st, aiAct);
        if (!res.error) {
          localGoRef.current = res.state;
          playBoardSfx(
            (res.state.lastMove?.capturedCount ?? 0) > 0 ? 'go_capture' : 'go_stone',
          );
          setLocalTick((t) => t + 1);
        } else {
          setNotice(res.error);
        }
      }, 460);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [game, isOnline, localConfig, localTick, outcome]);

  // Reset online AI retry counter whenever room version advances
  useEffect(() => {
    setAiRetryTick(0);
  }, [room?.id, room?.version]);

  // Auto-step online bot seat (host 450ms, seated human fallback 1800ms, retry 1200ms)
  useEffect(() => {
    if (!isOnline || !room || room.status !== 'playing' || outcome) return;
    const isHost = Boolean(myActorId && room.hostActorId === myActorId);
    if (!isHost && mySeatIndex < 0) return;
    const snap = room.state as {
      turn?: string;
      turnSeat?: number;
      phase?: string;
      scoreConfirmedBy?: { black?: boolean; white?: boolean };
    } | null;
    if (
      !snap ||
      snap.phase === 'match_end' ||
      snap.phase === 'finished' ||
      (room.game === 'domino' && snap.phase === 'round_end')
    ) {
      return;
    }
    const botNeedsStep =
      room.game === 'go' && snap.phase === 'scoring'
        ? room.players.some(
            (p) =>
              p.isBot &&
              (p.seatIndex === 0 ? !snap.scoreConfirmedBy?.black : !snap.scoreConfirmedBy?.white),
          )
        : Boolean(
            room.players.find(
              (p) =>
                p.seatIndex ===
                (typeof snap.turnSeat === 'number'
                  ? snap.turnSeat
                  : room.game === 'go'
                    ? snap.turn === 'white'
                      ? 1
                      : 0
                    : snap.turn === 'black'
                      ? 1
                      : 0),
            )?.isBot,
          );
    if (!botNeedsStep) return;
    let cancelled = false;
    const delayMs = aiRetryTick > 0 ? 1200 : isHost ? 450 : 1800;
    const timer = window.setTimeout(() => {
      void stepBoardRoomAI(room.game, room.id, { authToken })
        .then((res) => {
          if (cancelled) return;
          if (res.room && (res.room.version !== room.version || res.room.status !== room.status)) {
            setRoom(res.room);
            setAiRetryTick(0);
          } else {
            setAiRetryTick((t) => t + 1);
          }
        })
        .catch(() => {
          if (!cancelled) setAiRetryTick((t) => t + 1);
        });
    }, delayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [aiRetryTick, authToken, isOnline, myActorId, mySeatIndex, outcome, room]);

  // Record finished solo match to leaderboard + play victory/defeat fanfare
  useEffect(() => {
    if (!outcome) return;
    if (outcome.winnerSeat === mySeatIndex) playBoardSfx('victory');
    else if (outcome.winnerSeat >= 0) playBoardSfx('defeat');
    if (isOnline || !localConfig || soloReportedRef.current) return;
    soloReportedRef.current = true;
    const resStr: 'win' | 'loss' | 'draw' =
      outcome.winnerSeat < 0
        ? 'draw'
        : outcome.winnerSeat === 0
          ? 'win'
          : 'loss';
    const movesCount =
      game === 'chess'
        ? (localChessRef.current?.moves.length ?? 0)
        : game === 'xiangqi'
          ? (localXiangqiRef.current?.moves.length ?? 0)
          : game === 'go'
            ? (localGoRef.current?.moves.length ?? 0)
            : (localDominoRef.current?.chain.length ?? 0);
    void recordBoardSoloMatch(
      game,
      {
        mode: localConfig.mode,
        aiDifficulty: localConfig.aiDifficulty,
        result: resStr,
        reason: outcome.reason,
        movesCount,
        durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
      },
      { authToken },
    ).then(() => onMatchFinished?.());
  }, [authToken, game, isOnline, localConfig, mySeatIndex, onMatchFinished, outcome]);

  const handleAction = useCallback(
    async (action: BoardActionInput) => {
      if (busy || outcome) return;
      setNotice(null);
      if (isOnline && room) {
        setBusy(true);
        try {
          const res = await postBoardRoomAction(
            room.game,
            room.id,
            action.type,
            action.payload ?? {},
            { authToken },
          );
          if (res.room) {
            setRoom(res.room);
            playBoardSfx(
              game === 'xiangqi'
                ? 'xiangqi_move'
                : game === 'domino'
                  ? 'domino_place'
                  : game === 'go'
                    ? 'go_stone'
                    : 'chess_move',
            );
          } else if (res.error) {
            setNotice(res.error);
          }
        } finally {
          setBusy(false);
        }
        return;
      }

      if (game === 'chess' && localChessRef.current) {
        const res = applyLocalChessAction(
          localChessRef.current,
          0,
          action.type,
          action.payload,
        );
        if (!res.ok) setNotice(res.error || 'Nước đi không hợp lệ.');
        else {
          playBoardSfx(
            res.check ? 'chess_check' : res.captured ? 'chess_capture' : 'chess_move',
          );
          setLocalTick((t) => t + 1);
        }
      } else if (game === 'xiangqi' && localXiangqiRef.current) {
        const res = applyLocalXiangqiAction(
          localXiangqiRef.current,
          0,
          action.type,
          action.payload,
        );
        if (!res.ok) setNotice(res.error || 'Nước đi không hợp lệ.');
        else {
          playBoardSfx(
            res.check ? 'chess_check' : res.captured ? 'xiangqi_capture' : 'xiangqi_move',
          );
          setLocalTick((t) => t + 1);
        }
      } else if (game === 'domino' && localDominoRef.current) {
        const res = applyDominoAction(localDominoRef.current, {
          seatIndex: 0,
          type: action.type as DominoActionInput['type'],
          payload: action.payload as DominoActionInput['payload'],
        });
        if (res.error) setNotice(res.error);
        else {
          localDominoRef.current = res.state;
          playBoardSfx(action.type === 'draw' ? 'domino_draw' : 'domino_place');
          setLocalTick((t) => t + 1);
        }
      } else if (game === 'go' && localGoRef.current) {
        const res = applyGoAction(localGoRef.current, {
          seatIndex: 0,
          type: action.type as GoActionInput['type'],
          payload: action.payload as GoActionInput['payload'],
        });
        if (res.error) setNotice(res.error);
        else {
          localGoRef.current = res.state;
          playBoardSfx(
            (res.state.lastMove?.capturedCount ?? 0) > 0 ? 'go_capture' : 'go_stone',
          );
          setLocalTick((t) => t + 1);
        }
      }
    },
    [authToken, busy, game, isOnline, outcome, room],
  );

  const handleExit = useCallback(() => {
    if (isOnline && room) {
      void leaveBoardRoom(room.game, room.id, { authToken });
    }
    onExit();
  }, [authToken, isOnline, onExit, room]);

  const chessSnap = game === 'chess' ? (currentSnapshot as ChessSnapshot | null) : null;
  const xqSnap = game === 'xiangqi' ? (currentSnapshot as XiangqiSnapshot | null) : null;
  const dominoSnap = game === 'domino' ? (currentSnapshot as DominoSnapshot | null) : null;
  const goSnap = game === 'go' ? (currentSnapshot as GoSnapshot | null) : null;

  const plaqueSeats = useMemo(() => {
    void clockTick; // the clocks tick inside the local game refs
    if (isOnline && room) {
      return room.players.map((p) => ({
        seatIndex: p.seatIndex,
        name: p.displayName,
        side: p.seatSide,
        timeMs: p.timeLeftMs,
        score: p.score,
      }));
    }
    const pName = localConfig?.playerName || 'Kỳ Thủ';
    const diffLabel =
      localConfig?.aiDifficulty === 'hard'
        ? 'Bot Đại Sư'
        : localConfig?.aiDifficulty === 'easy'
          ? 'Bot Dễ'
          : 'Bot Vừa';
    if (game === 'chess' && chessSnap) {
      return [
        { seatIndex: 0, name: pName, side: 'Trắng', timeMs: (localChessRef.current ?? chessSnap).timeLeftMs.white, score: Math.max(0, chessSnap.materialDiff) },
        { seatIndex: 1, name: diffLabel, side: 'Đen', timeMs: (localChessRef.current ?? chessSnap).timeLeftMs.black, score: Math.max(0, -chessSnap.materialDiff) },
      ];
    }
    if (game === 'xiangqi' && xqSnap) {
      return [
        { seatIndex: 0, name: pName, side: 'Đỏ', timeMs: (localXiangqiRef.current ?? xqSnap).timeLeftMs.red, score: Math.max(0, xqSnap.materialDiff) },
        { seatIndex: 1, name: diffLabel, side: 'Đen', timeMs: (localXiangqiRef.current ?? xqSnap).timeLeftMs.black, score: Math.max(0, -xqSnap.materialDiff) },
      ];
    }
    if (game === 'domino' && dominoSnap) {
      return dominoSnap.hands.map((h, i) => ({
        seatIndex: i,
        name: i === 0 ? pName : `Bot #${i}`,
        side: `${h.count} quân`,
        timeMs: 0,
        score: dominoSnap.scores[i] ?? 0,
      }));
    }
    if (game === 'go' && goSnap) {
      return [
        { seatIndex: 0, name: pName, side: `Đen · Bắt ${goSnap.capturesBlack}`, timeMs: (localGoRef.current ?? goSnap).timeLeftMs.black, score: 0 },
        { seatIndex: 1, name: diffLabel, side: `Trắng · Bắt ${goSnap.capturesWhite}`, timeMs: (localGoRef.current ?? goSnap).timeLeftMs.white, score: 0 },
      ];
    }
    return [
      { seatIndex: 0, name: pName, side: 'Ghế 1', timeMs: 0, score: 0 },
      { seatIndex: 1, name: diffLabel, side: 'Ghế 2', timeMs: 0, score: 0 },
    ];
  }, [chessSnap, clockTick, dominoSnap, game, goSnap, isOnline, localConfig, room, xqSnap]);

  const activeTurnSeat = useMemo(() => {
    if (chessSnap) return chessSnap.turn === 'white' ? 0 : 1;
    if (xqSnap) return xqSnap.turn === 'red' ? 0 : 1;
    if (dominoSnap) return dominoSnap.turnSeat;
    if (goSnap) return goSnap.turn === 'black' ? 0 : 1;
    return 0;
  }, [chessSnap, dominoSnap, goSnap, xqSnap]);

  const moveItems = useMemo<Array<{ ply: number; text: string }>>(() => {
    if (chessSnap) return chessSnap.moves.map((m) => ({ ply: m.ply, text: m.san }));
    if (xqSnap) return xqSnap.moves.map((m) => ({ ply: m.ply, text: m.notation }));
    if (goSnap) return goSnap.moves.map((m) => ({ ply: m.ply, text: m.pass ? 'Bỏ lượt' : m.coord }));
    if (dominoSnap && dominoSnap.lastAction) {
      return [{ ply: dominoSnap.chain.length || 1, text: dominoSnap.lastAction.message }];
    }
    return [];
  }, [chessSnap, dominoSnap, goSnap, xqSnap]);

  return (
    <section
      className="bg-atelier-shell"
      data-polarity={polarity}
      aria-label={`Đấu trường ${meta.nameVi}`}
    >
      <BoardGameSalonBar
        game={game}
        meta={meta}
        roomCode={room?.roomCode}
        skinId={skinId}
        xqVietLabels={xqVietLabels}
        showRules={showRules}
        muted={muted}
        onSelectSkin={(nextSkin) => {
          setSkinId(nextSkin);
          playBoardSfx('ui_click');
        }}
        onToggleXqVietLabels={() => {
          setXqVietLabels((prev) => !prev);
          playBoardSfx('ui_click');
        }}
        onToggleFlip={() => setFlipped((f) => !f)}
        onToggleRules={() => setShowRules((v) => !v)}
        onToggleMute={() => setMuted(toggleBoardSfxMuted())}
        onExit={handleExit}
      />

      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-700 dark:text-rose-300"
        >
          {notice}
        </div>
      ) : null}

      {/* Main Split: Sculpted Board Canvas + Precision Side Panel */}
      <div className="bg-arena-layout">
        <div className="bg-board-column">
          {/* Precision Player Plaques */}
          <div className="bg-plaque-row">
            {plaqueSeats.map((seat) => (
              <div
                key={seat.seatIndex}
                className="bg-plaque"
                data-active={!outcome && activeTurnSeat === seat.seatIndex}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-black text-[var(--bg-ink)]">
                    {seat.name}
                  </p>
                  <p className="text-[11px] font-bold text-[var(--bg-muted)]">
                    {seat.side}
                    {seat.score > 0 ? ` · +${seat.score}` : ''}
                  </p>
                </div>
                {seat.timeMs > 0 ? (
                  <span
                    className="bg-clock-pill"
                    data-low={seat.timeMs <= 30_000}
                  >
                    {formatTimerMs(seat.timeMs)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {/* Active Luxury Canvas */}
          {game === 'chess' && chessSnap ? (
            <ChessBoardCanvas
              snapshot={chessSnap}
              mySeatIndex={mySeatIndex}
              themeSkin={skinId}
              polarity={polarity}
              disabled={busy}
              flipped={flipped}
              onAction={(act) => void handleAction(act)}
              onPlaySound={playBoardSfx}
            />
          ) : game === 'xiangqi' && xqSnap ? (
            <XiangqiBoardCanvas
              snapshot={xqSnap}
              mySeatIndex={mySeatIndex}
              themeSkin={skinId}
              polarity={polarity}
              disabled={busy}
              flipped={flipped}
              useVietLabels={xqVietLabels}
              onToggleVietLabels={() => setXqVietLabels((prev) => !prev)}
              onAction={(act) => void handleAction(act)}
              onPlaySound={playBoardSfx}
            />
          ) : game === 'domino' && dominoSnap ? (
            <DominoBoardCanvas
              snapshot={dominoSnap}
              mySeatIndex={mySeatIndex}
              themeSkin={skinId}
              polarity={polarity}
              disabled={busy}
              onAction={(type, payload) => void handleAction({ type, payload })}
              onPlaySound={(s) =>
                playBoardSfx(
                  s === 'draw' ? 'domino_draw' : s === 'win' ? 'victory' : s === 'select' ? 'ui_click' : 'domino_place',
                )
              }
            />
          ) : game === 'go' && goSnap ? (
            <GoBoardCanvas
              snapshot={goSnap}
              mySeatIndex={mySeatIndex}
              themeSkin={skinId}
              polarity={polarity}
              disabled={busy}
              onAction={(type, payload) => void handleAction({ type, payload })}
              onPlaySound={(s) =>
                playBoardSfx(
                  s === 'capture' ? 'go_capture' : s === 'atari' ? 'chess_check' : s === 'win' ? 'victory' : s === 'select' ? 'ui_click' : 'go_stone',
                )
              }
            />
          ) : (
            <div className="bg-board-stage-frame p-8 text-center text-xs text-[var(--bg-muted)]">
              Đang nạp bàn đấu {meta.nameVi}...
            </div>
          )}
        </div>

        {/* Precision Salon Side Panel */}
        <aside className="bg-side-panel">
          {outcome ? (
            <div className="bg-outcome-banner space-y-2.5">
              <p className="text-xs font-black uppercase tracking-wider text-[var(--bg-brass)]">
                Kết Quả Trận Đấu
              </p>
              <p className="text-sm font-black text-[var(--bg-ink)]">
                {outcome.summaryText}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={replaying}
                  onClick={onRematch}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#8c6a32] px-4 text-xs font-black text-white dark:bg-[#c8a45e] dark:text-slate-950"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{replaying ? 'Đang tạo ván...' : 'Đấu Lại'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="min-h-[38px] rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-4 text-xs font-black text-[var(--bg-ink)]"
                >
                  Về Sảnh
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider text-[var(--bg-brass)]">
                Điều Khiển Bàn Đấu
              </p>
              <div className="flex flex-wrap gap-2">
                {game === 'chess' || game === 'xiangqi' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAction({ type: 'offer_draw' })}
                    className="bg-salon-pill"
                  >
                    <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cầu Hòa</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction({ type: 'resign' })}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 text-xs font-black text-rose-600 dark:text-rose-300"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xin Thua</span>
                </button>
              </div>
            </div>
          )}

          {/* Move History Log */}
          <div className="space-y-2 border-t border-[var(--bg-border)] pt-3">
            <p className="text-xs font-black uppercase tracking-wider text-[var(--bg-muted)]">
              Biên Bản Nước Đi ({moveItems.length})
            </p>
            {moveItems.length === 0 ? (
              <p className="text-xs text-[var(--bg-muted)]">
                Chưa có nước đi nào. Chọn quân cờ để khai cuộc!
              </p>
            ) : (
              <div className="bg-history-list">
                {moveItems.map((m) => (
                  <div key={m.ply} className="bg-history-item">
                    <span className="font-mono text-[10px] text-[var(--bg-brass)]">
                      {m.ply}.
                    </span>
                    <span className="truncate">{m.text}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {showRules ? (
        <div className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] p-4">
          {game === 'xiangqi' ? (
            <XiangqiRulesSection />
          ) : game === 'domino' ? (
            <DominoRulesSection />
          ) : game === 'go' ? (
            <GoRulesSection />
          ) : (
            <ChessRulesSection />
          )}
        </div>
      ) : null}
    </section>
  );
}

export default BoardGameShell;
