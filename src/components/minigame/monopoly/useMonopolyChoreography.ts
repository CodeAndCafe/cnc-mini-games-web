'use client';

import {
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  getExpectedActorId,
  playMonopolySfx,
  stepBotOnce,
  stepMonopolyAi,
} from '@/lib/minigame/monopoly';
import type {
  DrawnCardDisplay,
  GameEvent,
  GameSpeed,
  MonopolyGameState,
  PlayerState,
  RoomSnapshot,
} from '@/lib/minigame/monopoly/types';

import {
  type BoardCardSpotlight,
  getGameSpeedMultiplier,
  getTokenFinalLandingPauseMs,
  getTokenHopStepMs,
} from '@/components/minigame/monopoly/board';
import { playMonopolyEventSfx } from '@/components/minigame/monopoly/MonopolyArenaChrome';

export type CardFlowStage =
  | 'idle'
  | 'scheduled'
  | 'glow'
  | 'roulette'
  | 'reveal_hold'
  | 'awaiting_human';

export const CARD_TIMERS = [
  'cardStart',
  'cardGlow',
  'cardSafety',
  'botCardHold',
] as const;

export const BOT_DELAY: Record<GameSpeed, number> = {
  relaxed: 2000,
  normal: 1480,
  fast: 820,
};

export interface CardFlowState {
  stage: CardFlowStage;
  spotlight: BoardCardSpotlight | null;
  overlay: DrawnCardDisplay | null;
}

export const IDLE_CARD_FLOW: CardFlowState = {
  stage: 'idle',
  spotlight: null,
  overlay: null,
};

export const INITIAL_CHOREO_RUNTIME = {
  lastSoundSeq: 0,
  lastCardSeq: 0,
  lastLocalRollAt: 0,
  diceEndAt: 0,
  busyUntil: 0,
  activeCard: null as DrawnCardDisplay | null,
  botCardReady: false,
  lastJailConfirmSfxKey: null as string | null,
  prevPositions: {} as Record<string, number>,
};

export const scaledMs = (
  base: number,
  speed: GameSpeed,
  rm: boolean,
  rmVal: number,
): number => (rm ? rmVal : Math.round(base * getGameSpeedMultiplier(speed)));

export function computeMoveHopMs(
  players: readonly PlayerState[],
  prevPos: Record<string, number>,
  diceEv: GameEvent | undefined,
  moveEv: GameEvent | undefined,
  speed: GameSpeed,
  rm: boolean,
): number {
  const actorId = diceEv?.actorId ?? moveEv?.actorId;
  const moved =
    players.find((p) => p.id === actorId) ??
    players.find(
      (p) => prevPos[p.id] !== undefined && prevPos[p.id] !== p.position,
    );
  if (!moved) return 0;
  const prev = prevPos[moved.id];
  const isJailJump =
    prev !== undefined &&
    prev !== moved.position &&
    moved.inJail &&
    moved.position === 10;
  const fwd = prev !== undefined ? (moved.position - prev + 40) % 40 : 0;
  const back = prev !== undefined ? (prev - moved.position + 40) % 40 : 0;
  const diceSum = diceEv?.dice ? diceEv.dice[0] + diceEv.dice[1] : 0;
  const steps = isJailJump
    ? 1
    : prev !== undefined && prev !== moved.position
      ? !diceEv && back > 0 && back <= 4
        ? back
        : diceSum > 0 && fwd <= 12
          ? diceSum
          : Math.min(12, fwd)
      : moveEv && diceSum > 0
        ? diceSum
        : 0;
  if (steps <= 0) return 0;
  if (rm) return 120;
  return Math.min(
    scaledMs(1650, speed, false, 120),
    steps * getTokenHopStepMs(steps, isJailJump, speed) +
      getTokenFinalLandingPauseMs(speed),
  );
}

export interface UseMonopolyChoreographyParams {
  gameState: MonopolyGameState | null;
  localPlayerId: string | null;
  gameSpeed: GameSpeed;
  reducedMotion: boolean;
}

export function useMonopolyChoreography({
  gameState,
  localPlayerId,
  gameSpeed,
  reducedMotion,
}: UseMonopolyChoreographyParams) {
  const [motion, setMotion] = useState({
    rolling: false,
    nonce: 0,
    moving: false,
  });
  const [cardFlow, setCardFlow] = useState<CardFlowState>(IDLE_CARD_FLOW);

  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const choreoRef = useRef({
    speed: 'normal' as GameSpeed,
    reducedMotion: false,
    aiBusy: false,
    ...INITIAL_CHOREO_RUNTIME,
  });

  useEffect(() => {
    choreoRef.current.speed = gameSpeed;
    choreoRef.current.reducedMotion = reducedMotion;
  }, [gameSpeed, reducedMotion]);

  const clearTimers = useCallback((keys?: readonly string[]) => {
    for (const k of keys ?? Object.keys(timersRef.current)) {
      if (timersRef.current[k]) {
        clearTimeout(timersRef.current[k]);
        delete timersRef.current[k];
      }
    }
  }, []);

  const setTimer = useCallback(
    (key: string, fn: () => void, ms: number) => {
      clearTimers([key]);
      timersRef.current[key] = setTimeout(() => {
        delete timersRef.current[key];
        fn();
      }, ms);
    },
    [clearTimers],
  );

  const resetChoreography = useCallback(() => {
    clearTimers();
    setMotion({ rolling: false, nonce: 0, moving: false });
    setCardFlow(IDLE_CARD_FLOW);
    Object.assign(choreoRef.current, INITIAL_CHOREO_RUNTIME, {
      aiBusy: false,
      prevPositions: {},
    });
  }, [clearTimers]);

  const triggerDiceRoll = useCallback(() => {
    const { speed, reducedMotion: rm } = choreoRef.current;
    const dMs = scaledMs(1050, speed, rm, 180);
    choreoRef.current.diceEndAt = Date.now() + dMs;
    choreoRef.current.busyUntil = Math.max(
      choreoRef.current.busyUntil,
      choreoRef.current.diceEndAt,
    );
    setMotion((p) => ({ rolling: true, nonce: p.nonce + 1, moving: true }));
    setTimer('roll', () => setMotion((p) => ({ ...p, rolling: false })), dMs);
    setTimer('move', () => setMotion((p) => ({ ...p, moving: false })), dMs);
    return dMs;
  }, [setTimer]);

  const handleCardRouletteComplete = useCallback(() => {
    clearTimers(['cardSafety']);
    const card = choreoRef.current.activeCard;
    if (!card) return;
    const isLocal = card.playerId === localPlayerId;
    setCardFlow((p) => ({
      ...p,
      stage: isLocal ? 'awaiting_human' : 'reveal_hold',
      spotlight: p.spotlight ? { ...p.spotlight, stage: 'reveal' } : null,
    }));
    if (isLocal) return;
    const { speed, reducedMotion: rm } = choreoRef.current;
    const hold = scaledMs(1650, speed, rm, 900);
    choreoRef.current.busyUntil = Math.max(
      choreoRef.current.busyUntil,
      Date.now() + hold,
    );
    setTimer(
      'botCardHold',
      () => {
        choreoRef.current.activeCard = null;
        choreoRef.current.botCardReady = true;
        setCardFlow(IDLE_CARD_FLOW);
      },
      hold,
    );
  }, [clearTimers, localPlayerId, setTimer]);

  const scheduleCardSequence = useCallback(
    (drawnCard: DrawnCardDisplay, tileIndex: number, delayMs: number) => {
      clearTimers(CARD_TIMERS);
      choreoRef.current.activeCard = drawnCard;
      choreoRef.current.botCardReady = false;
      const { speed, reducedMotion: rm } = choreoRef.current;
      const spot = {
        deck: drawnCard.card.deck,
        tileIndex,
        sentiment: drawnCard.sentiment ?? drawnCard.card.sentiment,
      };
      const gMs = scaledMs(650, speed, rm, 180);
      const runGlow = () => {
        setCardFlow({
          stage: 'glow',
          spotlight: { ...spot, stage: 'glow' },
          overlay: null,
        });
        playMonopolySfx('card_tile_glow');
        setTimer(
          'cardGlow',
          () => {
            setCardFlow({
              stage: 'roulette',
              spotlight: { ...spot, stage: 'roulette' },
              overlay: drawnCard,
            });
            playMonopolySfx('card_swoosh');
            setTimer(
              'cardSafety',
              handleCardRouletteComplete,
              scaledMs(4500, speed, rm, 900),
            );
          },
          gMs,
        );
      };
      choreoRef.current.busyUntil = Math.max(
        choreoRef.current.busyUntil,
        Date.now() + delayMs + gMs + 600,
      );
      if (delayMs > 0) {
        setCardFlow({ stage: 'scheduled', spotlight: null, overlay: null });
        setTimer('cardStart', runGlow, delayMs);
      } else {
        runGlow();
      }
    },
    [clearTimers, handleCardRouletteComplete, setTimer],
  );

  const handleDismissCardOverlayOnly = useCallback(() => {
    clearTimers(CARD_TIMERS);
    choreoRef.current.activeCard = null;
    setCardFlow(IDLE_CARD_FLOW);
  }, [clearTimers]);

  // Strict Turn Choreography with multi-turn resync fast-forward
  useEffect(() => {
    if (!gameState) return;
    const nextPos = Object.fromEntries(
      gameState.players.map((p) => [p.id, p.position]),
    );
    if (Object.keys(choreoRef.current.prevPositions).length === 0) {
      choreoRef.current.prevPositions = nextPos;
    }
    if (gameState.events.length === 0) return;
    const latestSeq = gameState.events[gameState.events.length - 1].seq;
    if (choreoRef.current.lastSoundSeq === 0) {
      choreoRef.current.lastSoundSeq = latestSeq;
      choreoRef.current.prevPositions = nextPos;
      return;
    }
    const fresh = gameState.events.filter(
      (ev) => ev.seq > choreoRef.current.lastSoundSeq,
    );
    if (fresh.length === 0) return;
    choreoRef.current.lastSoundSeq = latestSeq;

    // Fast-forward stale resync bursts (> 6 events or > 1 turn jump) cleanly
    const turnEndedCount = fresh.reduce(
      (acc, ev) => acc + (ev.type === 'turn_ended' ? 1 : 0),
      0,
    );
    if (fresh.length > 6 || turnEndedCount >= 2) {
      clearTimers();
      choreoRef.current.prevPositions = nextPos;
      choreoRef.current.lastCardSeq = latestSeq;
      choreoRef.current.busyUntil = 0;
      choreoRef.current.diceEndAt = 0;
      choreoRef.current.activeCard = null;
      choreoRef.current.botCardReady = false;
      setMotion((p) =>
        p.rolling || p.moving ? { ...p, rolling: false, moving: false } : p,
      );
      setCardFlow(IDLE_CARD_FLOW);
      return;
    }

    const { speed, reducedMotion: rm, prevPositions } = choreoRef.current;
    choreoRef.current.prevPositions = nextPos;
    const diceEv =
      fresh.find(
        (ev) =>
          (ev.type === 'dice_rolled' || ev.type === 'left_jail') &&
          Boolean(ev.dice),
      ) ?? fresh.find((ev) => ev.type === 'dice_rolled');
    const moveEv = fresh.find((ev) => ev.type === 'player_moved');
    const hopMs = computeMoveHopMs(
      gameState.players,
      prevPositions,
      diceEv,
      moveEv,
      speed,
      rm,
    );

    let settleMs = hopMs;
    if (diceEv) {
      const isEcho =
        Boolean(localPlayerId) &&
        diceEv.actorId === localPlayerId &&
        Date.now() - choreoRef.current.lastLocalRollAt < 2200;
      const remDiceMs = isEcho
        ? Math.max(120, choreoRef.current.diceEndAt - Date.now())
        : (playMonopolySfx('dice_roll'), triggerDiceRoll());
      if (diceEv.dice && diceEv.dice[0] === diceEv.dice[1]) {
        setTimer(
          'doubles',
          () => playMonopolySfx('doubles_spark'),
          Math.round(remDiceMs * 0.65),
        );
      }
      settleMs = remDiceMs + hopMs + (hopMs === 0 ? (rm ? 80 : 220) : 0);
    }

    if (settleMs > 0) {
      choreoRef.current.busyUntil = Math.max(
        choreoRef.current.busyUntil,
        Date.now() + settleMs,
      );
      setMotion((p) => ({ ...p, moving: true }));
      setTimer(
        'move',
        () => setMotion((p) => ({ ...p, moving: false })),
        settleMs,
      );
    }

    for (const ev of fresh) {
      if (ev.type === 'card_drawn') {
        const drawn = gameState.lastDrawnCard;
        if (drawn && ev.seq > choreoRef.current.lastCardSeq) {
          choreoRef.current.lastCardSeq = ev.seq;
          const actor = gameState.players.find((p) => p.id === drawn.playerId);
          const spotTile =
            drawn.tileIndex ??
            ev.tileIndex ??
            moveEv?.tileIndex ??
            actor?.position ??
            (drawn.card.deck === 'chance' ? 7 : 2);
          scheduleCardSequence(drawn, spotTile, settleMs);
        }
      } else {
        playMonopolyEventSfx(ev, gameState);
      }
    }
  }, [
    clearTimers,
    gameState,
    localPlayerId,
    scheduleCardSequence,
    setTimer,
    triggerDiceRoll,
  ]);

  return {
    motion,
    setMotion,
    cardFlow,
    choreoRef,
    clearTimers,
    resetChoreography,
    triggerDiceRoll,
    handleCardRouletteComplete,
    handleDismissCardOverlayOnly,
  };
}

const PEER_BOT_BACKUP_DELAY_MS = 3500;

export interface UseMonopolyBotRunnerParams {
  gameState: MonopolyGameState | null;
  room: RoomSnapshot | null;
  isOfflineMode: boolean;
  isOnlineHost: boolean;
  localPlayerId: string | null;
  authToken?: string;
  submitting: boolean;
  motionMoving: boolean;
  cardFlowStage: CardFlowStage;
  gameSpeed: GameSpeed;
  reducedMotion: boolean;
  choreoRef: MutableRefObject<{
    aiBusy: boolean;
    botCardReady: boolean;
    busyUntil: number;
  }>;
  applyRoomSnapshot: (next: RoomSnapshot | null) => void;
  setOfflineState: Dispatch<SetStateAction<MonopolyGameState | null>>;
  setStreamDegraded: Dispatch<SetStateAction<boolean>>;
}

export function useMonopolyBotRunner({
  gameState,
  room,
  isOfflineMode,
  isOnlineHost,
  localPlayerId,
  authToken,
  submitting,
  motionMoving,
  cardFlowStage,
  gameSpeed,
  reducedMotion,
  choreoRef,
  applyRoomSnapshot,
  setOfflineState,
  setStreamDegraded,
}: UseMonopolyBotRunnerParams): void {
  useEffect(() => {
    if (
      !gameState ||
      gameState.phase === 'game_over' ||
      gameState.phase === 'lobby' ||
      submitting ||
      motionMoving ||
      cardFlowStage !== 'idle'
    ) {
      return;
    }

    const expected = gameState.players.find(
      (p) => p.id === getExpectedActorId(gameState),
    );
    const isBotControlled = Boolean(
      expected && (expected.playerType === 'bot' || expected.isBotTakeover),
    );
    if (!expected || !isBotControlled) return;
    // Never drive bot-step against our own human seat while auto-reclaiming control
    if (!isOfflineMode && localPlayerId && expected.id === localPlayerId) {
      return;
    }

    const baseDelay =
      gameState.phase === 'card_reveal'
        ? choreoRef.current.botCardReady
          ? 180
          : scaledMs(1650, gameSpeed, reducedMotion, 900)
        : gameState.phase === 'auction' ||
            gameState.phase === 'jail_entry_confirm'
          ? Math.round(1400 * getGameSpeedMultiplier(gameSpeed))
          : BOT_DELAY[gameSpeed];
    const peerBackupOffsetMs =
      !isOfflineMode && room && !isOnlineHost ? PEER_BOT_BACKUP_DELAY_MS : 0;
    const delay =
      Math.max(baseDelay, choreoRef.current.busyUntil - Date.now()) +
      peerBackupOffsetMs;

    const timer = setTimeout(() => {
      if (choreoRef.current.aiBusy) return;
      choreoRef.current.botCardReady = false;
      choreoRef.current.aiBusy = true;
      void (async () => {
        try {
          if (!isOfflineMode && room) {
            const res = await stepMonopolyAi(room.id, { authToken });
            if (res.room) {
              setStreamDegraded(false);
              applyRoomSnapshot(res.room);
            } else if (res.offline) {
              setStreamDegraded(true);
            }
            return;
          }
          const stepped = stepBotOnce(gameState);
          if (stepped) setOfflineState(stepped.state);
        } finally {
          choreoRef.current.aiBusy = false;
        }
      })();
    }, delay);

    return () => clearTimeout(timer);
  }, [
    applyRoomSnapshot,
    authToken,
    cardFlowStage,
    choreoRef,
    gameSpeed,
    gameState,
    isOfflineMode,
    isOnlineHost,
    localPlayerId,
    motionMoving,
    reducedMotion,
    room,
    setOfflineState,
    setStreamDegraded,
    submitting,
  ]);
}
