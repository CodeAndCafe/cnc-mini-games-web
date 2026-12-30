'use client';

import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  applyMonopolyAction,
  getExpectedActorId,
  getMonopolyRoom,
  getPlayerOwnedTiles,
  getTileSpec,
  isMonopolySfxMuted,
  leaveMonopolyRoom,
  mergeMonotonicRoomSnapshot,
  playMonopolySfx,
  startMonopolyRoom,
  submitMonopolyAction,
  subscribeMonopolyRoomStream,
  toggleMonopolySfxMuted,
} from '@/lib/minigame/monopoly';
import type {
  ActionPayload,
  GameSpeed,
  MonopolyGameState,
  RoomSnapshot,
} from '@/lib/minigame/monopoly/types';
import type { UpdateMonopolyRoomConfigRequest } from '@/lib/minigame/shared/lobbyApi';
import { isSelfRoomKicked } from '@/lib/minigame/shared/roomFormatting';
import type { ArcadeRoomKickedPayload } from '@/lib/minigame/shared/transport';

import {
  type CameraMode,
  CardFlipOverlay,
  MonopolyBoard3D,
} from '@/components/minigame/monopoly/board';
import { JailEntryConfirmModal } from '@/components/minigame/monopoly/JailEntryConfirmModal';
import { JailModal } from '@/components/minigame/monopoly/JailModal';
import {
  MonopolyArenaBanners,
  resolveMonopolyLocalPlayerId,
} from '@/components/minigame/monopoly/MonopolyArenaChrome';
import { MonopolyPlayerRail } from '@/components/minigame/monopoly/MonopolyPlayerRail';
import {
  type ArenaModalTarget,
  MonopolyArenaHeader,
  MonopolyMobileActionBar,
  MonopolyTacticalPanel,
  MonopolyWaitingView,
} from '@/components/minigame/monopoly/MonopolyTacticalPanel';
import { TaxChoiceModal } from '@/components/minigame/monopoly/TaxChoiceModal';
import { TitleDeedModal } from '@/components/minigame/monopoly/TitleDeedModal';
import {
  useMonopolyBotRunner,
  useMonopolyChoreography,
} from '@/components/minigame/monopoly/useMonopolyChoreography';

const LazyAuctionModal = lazy(() =>
  import('./AuctionModal').then((m) => ({ default: m.AuctionModal })),
);
const LazyTradeModal = lazy(() =>
  import('./TradeModal').then((m) => ({ default: m.TradeModal })),
);
const LazyLiquidationModal = lazy(() =>
  import('./LiquidationModal').then((m) => ({ default: m.LiquidationModal })),
);
const LazyVictorySummaryModal = lazy(() => import('./VictorySummaryModal'));

export type MonopolyCameraMode = CameraMode;

const CAMERA_KEY = 'cnc_monopoly_camera_mode';
const SPEED_KEY = 'cnc_monopoly_game_speed';
const RECLAIM_THROTTLE_MS = 4000;

const INITIAL_DISMISSED = {
  jail: null as string | null,
  jailEntry: null as string | null,
  tax: null as string | null,
  victory: false,
};

const writeStorage = (key: string, val: string) => {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // Ignore storage restrictions
  }
};

export interface MonopolyGameShellProps {
  initialRoom: RoomSnapshot | null;
  initialOfflineState: MonopolyGameState | null;
  viewerIdentityId?: string | null;
  localPlayerFallbackId?: string | null;
  authToken?: string;
  isGuestViewer: boolean;
  replaying?: boolean;
  deletingRoom?: boolean;
  updatingConfig?: boolean;
  togglingReady?: boolean;
  kickingActorId?: string | null;
  externalError?: string | null;
  onDismissExternalError?: () => void;
  initialCameraMode?: MonopolyCameraMode;
  onCameraModePersist?: (mode: MonopolyCameraMode) => void;
  onLeaveToHub: (targetTab?: 'lobby' | 'leaderboard') => void;
  onDeleteRoom?: () => void;
  onRoomClosed?: (reason?: string) => void;
  onRoomKicked?: (payload: ArcadeRoomKickedPayload) => void;
  onUpdateConfig?: (patch: UpdateMonopolyRoomConfigRequest) => void;
  onToggleReady?: (ready: boolean) => void;
  onKickPlayer?: (actorId: string) => void;
  onRoomLifecycleChange?: (roomId: string, isWaiting: boolean) => void;
  onPlayAgain: () => void;
  onFollowRematch?: (rematchRoomId: string) => void;
}

export function MonopolyGameShell({
  initialRoom,
  initialOfflineState,
  viewerIdentityId,
  localPlayerFallbackId,
  authToken,
  isGuestViewer,
  replaying = false,
  deletingRoom = false,
  updatingConfig = false,
  togglingReady = false,
  kickingActorId = null,
  externalError = null,
  onDismissExternalError,
  initialCameraMode,
  onCameraModePersist,
  onLeaveToHub,
  onDeleteRoom,
  onRoomClosed,
  onRoomKicked,
  onUpdateConfig,
  onToggleReady,
  onKickPlayer,
  onRoomLifecycleChange,
  onPlayAgain,
  onFollowRematch,
}: MonopolyGameShellProps) {
  const [room, setRoom] = useState(initialRoom);
  const [offlineState, setOfflineState] = useState(initialOfflineState);
  const [isOfflineMode, setIsOfflineMode] = useState(
    !initialRoom && Boolean(initialOfflineState),
  );
  const [startingRoom, setStartingRoom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [syncingRoom, setSyncingRoom] = useState(false);
  const [streamDegraded, setStreamDegraded] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Presentation & speed (SSR defaults '2.5d' & 'normal' for CLS = 0.0000)
  const [cameraMode, setCameraMode] = useState<MonopolyCameraMode>(
    initialCameraMode ?? '2.5d',
  );
  const [gameSpeed, setGameSpeed] = useState<GameSpeed>('normal');
  const [muted, setMuted] = useState(() => isMonopolySfxMuted());
  const [reducedMotion, setReducedMotion] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [openDialogs, setOpenDialogs] = useState({ deed: false, trade: false });
  const [dismissed, setDismissed] = useState(INITIAL_DISMISSED);

  const exitingRef = useRef(false);
  const lastReclaimAtRef = useRef(0);
  const selfKickIdsRef = useRef<Array<string | null | undefined>>([]);

  // Suppress sticky site header blur while the Monopoly arena is active
  useEffect(() => {
    document.documentElement.dataset.mgArena = 'on';
    return () => {
      delete document.documentElement.dataset.mgArena;
    };
  }, []);

  useEffect(() => {
    try {
      const spd = window.localStorage.getItem(SPEED_KEY);
      if (spd === 'relaxed' || spd === 'normal' || spd === 'fast') {
        setGameSpeed(spd);
      }
      const savedCam = window.localStorage.getItem(CAMERA_KEY);
      const cam = initialCameraMode ?? savedCam;
      if (cam === '3d' || cam === '2.5d' || cam === '2d') {
        setCameraMode(cam);
      } else if (window.innerWidth < 640) {
        setCameraMode('2d');
      }
    } catch {
      // Ignore storage access errors
    }
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const onChange = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [initialCameraMode]);

  const applyRoomSnapshot = useCallback((next: RoomSnapshot | null) => {
    if (!next) return;
    setRoom((prev) => mergeMonotonicRoomSnapshot(prev, next));
  }, []);

  const gameState = isOfflineMode
    ? offlineState
    : (room?.gameState ?? offlineState);
  const roster = useMemo(
    () => gameState?.players ?? room?.players ?? [],
    [gameState?.players, room?.players],
  );
  const isSoloOrOffline = isOfflineMode || room?.mode === 'solo_ai';

  // Strict viewer identity resolution: never fall back to Seat 0 Host in online multiplayer
  const localPlayerId = useMemo(
    () =>
      resolveMonopolyLocalPlayerId({
        roster,
        myActorId: room?.myActorId,
        viewerIdentityId,
        localPlayerFallbackId,
        isSoloOrOffline,
      }),
    [
      isSoloOrOffline,
      localPlayerFallbackId,
      room?.myActorId,
      roster,
      viewerIdentityId,
    ],
  );
  selfKickIdsRef.current = [room?.myActorId, localPlayerId, viewerIdentityId, localPlayerFallbackId];

  const isOnlineHost = Boolean(
    room &&
      (room.isHost === true ||
        (localPlayerId &&
          (room.hostPlayerId === localPlayerId ||
            (viewerIdentityId && room.hostPlayerId === viewerIdentityId))) ||
        room.mode === 'solo_ai'),
  );

  const {
    motion,
    setMotion,
    cardFlow,
    choreoRef,
    clearTimers,
    resetChoreography,
    triggerDiceRoll,
    handleCardRouletteComplete,
    handleDismissCardOverlayOnly,
  } = useMonopolyChoreography({
    gameState,
    localPlayerId,
    gameSpeed,
    reducedMotion,
  });

  const initialRoomId = initialRoom?.id ?? null;
  const initialRoomRef = useRef(initialRoom);
  initialRoomRef.current = initialRoom;

  useEffect(() => {
    const nextRoom = initialRoomRef.current;
    resetChoreography();
    setRoom(nextRoom);
    setOfflineState(initialOfflineState);
    setIsOfflineMode(!nextRoom && Boolean(initialOfflineState));
    setActionError(null);
    setStreamDegraded(false);
    setStartingRoom(false);
    setSubmitting(false);
    setSyncingRoom(false);
    setSelectedTileId(null);
    setOpenDialogs({ deed: false, trade: false });
    setDismissed(INITIAL_DISMISSED);
    lastReclaimAtRef.current = 0;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return () => clearTimers();
  }, [clearTimers, initialOfflineState, initialRoomId, resetChoreography]);

  useEffect(() => {
    if (initialRoom) applyRoomSnapshot(initialRoom);
  }, [applyRoomSnapshot, initialRoom]);

  const activeRoomId = room?.id ?? null;
  const isWaitingInRoom = Boolean(
    room &&
      !isOfflineMode &&
      (room.status === 'waiting' || !gameState || gameState.phase === 'lobby'),
  );
  useEffect(() => {
    if (!activeRoomId || isOfflineMode) return;
    onRoomLifecycleChange?.(activeRoomId, isWaitingInRoom);
  }, [activeRoomId, isOfflineMode, isWaitingInRoom, onRoomLifecycleChange]);

  const resyncOnlineRoom = useCallback(async () => {
    if (!activeRoomId || isOfflineMode) return;
    setSyncingRoom(true);
    try {
      const res = await getMonopolyRoom(activeRoomId, { authToken });
      if (res.room) {
        applyRoomSnapshot(res.room);
        setStreamDegraded(false);
        setActionError(null);
      } else if (res.status === 404 || res.status === 410) {
        if (!exitingRef.current) onRoomClosed?.(res.error);
      } else if (res.offline) {
        setStreamDegraded(true);
      }
    } finally {
      setSyncingRoom(false);
    }
  }, [activeRoomId, applyRoomSnapshot, authToken, isOfflineMode, onRoomClosed]);

  useEffect(() => {
    exitingRef.current = false;
    if (!activeRoomId || isOfflineMode) return;
    return subscribeMonopolyRoomStream(activeRoomId, {
      authToken,
      onRoomUpdate: (next) => {
        setStreamDegraded(false);
        applyRoomSnapshot(next);
      },
      onDegraded: (degraded) => {
        setStreamDegraded(degraded);
      },
      onRematch: (rematchRoomId) => {
        onFollowRematch?.(rematchRoomId);
      },
      onRoomClosed: (reason) => {
        if (!exitingRef.current) onRoomClosed?.(reason);
      },
      onRoomKicked: (payload) => {
        if (exitingRef.current) return;
        if (!isSelfRoomKicked(payload, selfKickIdsRef.current)) return;
        onRoomKicked?.(payload);
      },
    });
  }, [
    activeRoomId,
    applyRoomSnapshot,
    authToken,
    isOfflineMode,
    onFollowRematch,
    onRoomClosed,
    onRoomKicked,
  ]);

  const dispatchAction = useCallback(
    (action: ActionPayload) => {
      if (!gameState || !localPlayerId || submitting) return;
      setActionError(null);
      setSubmitting(true);

      const isDice =
        action.type === 'roll_dice' ||
        action.type === 'roll_jail_doubles' ||
        action.type === 'roll_utility_dice';
      if (isDice) {
        choreoRef.current.lastLocalRollAt = Date.now();
        triggerDiceRoll();
        playMonopolySfx('dice_roll');
      } else {
        playMonopolySfx('ui_click');
      }

      void (async () => {
        try {
          if (!isOfflineMode && room) {
            const res = await submitMonopolyAction(room.id, action, {
              authToken,
            });
            if (res.room) {
              setStreamDegraded(false);
              applyRoomSnapshot(res.room);
              return;
            }
            if (isDice) setMotion((p) => ({ ...p, moving: false }));
            if (res.offline) {
              // Never detach a live online match into local offline mode
              setStreamDegraded(true);
              setActionError(
                'Kết nối tạm gián đoạn. Đang tự động đồng bộ lại trạng thái phòng...',
              );
              void resyncOnlineRoom();
              return;
            }
            if (res.error) setActionError(res.error);
            void resyncOnlineRoom();
            return;
          }
          setOfflineState(
            applyMonopolyAction(gameState, localPlayerId, action),
          );
        } catch (err: unknown) {
          if (isDice) setMotion((p) => ({ ...p, moving: false }));
          setActionError(
            err instanceof Error
              ? err.message
              : 'Không thể thực hiện hành động này.',
          );
        } finally {
          setSubmitting(false);
        }
      })();
    },
    [
      applyRoomSnapshot,
      authToken,
      choreoRef,
      gameState,
      isOfflineMode,
      localPlayerId,
      resyncOnlineRoom,
      room,
      setMotion,
      submitting,
      triggerDiceRoll,
    ],
  );

  // Relaxed Cinematic Bot AI Runner (host-prioritized + 3.5s peer backup fallback)
  useMonopolyBotRunner({
    gameState,
    room,
    isOfflineMode,
    isOnlineHost,
    localPlayerId,
    authToken,
    submitting,
    motionMoving: motion.moving,
    cardFlowStage: cardFlow.stage,
    gameSpeed,
    reducedMotion,
    choreoRef,
    applyRoomSnapshot,
    setOfflineState,
    setStreamDegraded,
  });

  const gameEvents = gameState?.events;
  const recentEvents = useMemo(
    () => (gameEvents ? gameEvents.slice(-12) : []),
    [gameEvents],
  );
  const expectedActorId = gameState ? getExpectedActorId(gameState) : null;
  const currentPlayer = gameState?.players[gameState.currentPlayerIndex];
  const expectedActor = expectedActorId
    ? gameState?.players.find((p) => p.id === expectedActorId)
    : undefined;
  const localPlayer = localPlayerId
    ? gameState?.players.find((p) => p.id === localPlayerId)
    : undefined;
  const buyTile =
    gameState?.phase === 'buy_decision' &&
    gameState.pendingBuyTileIndex !== null
      ? getTileSpec(gameState.pendingBuyTileIndex)
      : null;

  // Automatically reclaim human control if server temporarily marked our seat as bot-takeover
  useEffect(() => {
    if (isOfflineMode || !activeRoomId || !localPlayer?.isBotTakeover) return;
    const now = Date.now();
    if (now - lastReclaimAtRef.current < RECLAIM_THROTTLE_MS) return;
    lastReclaimAtRef.current = now;
    void resyncOnlineRoom();
  }, [activeRoomId, isOfflineMode, localPlayer?.isBotTakeover, resyncOnlineRoom]);

  const isMyTurn = Boolean(
    localPlayerId && currentPlayer?.id === localPlayerId,
  );
  const isMyExpectedAction = Boolean(
    localPlayerId && expectedActorId === localPlayerId,
  );
  const isChoreographyBusy =
    motion.moving || ['scheduled', 'glow', 'roulette'].includes(cardFlow.stage);
  const canRollNow = Boolean(
    gameState?.phase === 'pre_roll' &&
      isMyExpectedAction &&
      !submitting &&
      !isChoreographyBusy,
  );
  const modalGateReady = Boolean(
    gameState && !motion.moving && cardFlow.stage === 'idle',
  );
  const pJail = gameState?.pendingJailEntry;
  const pTax = gameState?.pendingTaxChoice;
  const jailTurnKey = localPlayer
    ? `${gameState?.turnNumber}-${localPlayer.jailTurns}`
    : null;
  const jailEntryKey = pJail
    ? `${gameState?.turnNumber}-${pJail.playerId}-${pJail.source}-${pJail.cardId ?? ''}`
    : null;
  const taxChoiceKey = pTax
    ? `${gameState?.turnNumber}-${pTax.playerId}-${pTax.tileIndex}`
    : null;
  const showJailEntryConfirmModal =
    modalGateReady &&
    gameState?.phase === 'jail_entry_confirm' &&
    pJail?.playerId === localPlayerId &&
    dismissed.jailEntry !== jailEntryKey;
  const showTaxChoiceModal =
    modalGateReady &&
    gameState?.phase === 'tax_choice' &&
    pTax?.playerId === localPlayerId &&
    dismissed.tax !== taxChoiceKey;

  useEffect(() => {
    if (!showJailEntryConfirmModal || !jailEntryKey) return;
    if (choreoRef.current.lastJailConfirmSfxKey === jailEntryKey) return;
    choreoRef.current.lastJailConfirmSfxKey = jailEntryKey;
    playMonopolySfx('jail_confirm_prompt');
  }, [choreoRef, jailEntryKey, showJailEntryConfirmModal]);

  const handleCameraModeChange = useCallback(
    (nextMode: MonopolyCameraMode) => {
      setCameraMode(nextMode);
      writeStorage(CAMERA_KEY, nextMode);
      onCameraModePersist?.(nextMode);
    },
    [onCameraModePersist],
  );
  const handleGameSpeedChange = useCallback((nextSpeed: GameSpeed) => {
    setGameSpeed(nextSpeed);
    playMonopolySfx('ui_click');
    writeStorage(SPEED_KEY, nextSpeed);
  }, []);
  const handleToggleMute = useCallback(
    () => setMuted(toggleMonopolySfxMuted()),
    [],
  );
  const handleQuickRoll = useCallback(() => {
    if (canRollNow) dispatchAction({ type: 'roll_dice' });
  }, [canRollNow, dispatchAction]);
  const handleSelectTile = useCallback((tileId: number) => {
    setSelectedTileId(tileId);
    setOpenDialogs((d) => ({ ...d, deed: true }));
  }, []);
  const openMyFirstDeed = useCallback(() => {
    const owned =
      gameState && localPlayerId
        ? getPlayerOwnedTiles(gameState, localPlayerId)
        : [];
    handleSelectTile(owned[0] ?? localPlayer?.position ?? 1);
  }, [gameState, handleSelectTile, localPlayer?.position, localPlayerId]);
  const handleLeave = useCallback(() => {
    exitingRef.current = true;
    if (room && !isOfflineMode && gameState?.phase !== 'game_over') {
      void leaveMonopolyRoom(room.id, { authToken });
    }
    onLeaveToHub('lobby');
  }, [authToken, gameState?.phase, isOfflineMode, onLeaveToHub, room]);
  const handleOpenTrade = useCallback(
    () => setOpenDialogs((d) => ({ ...d, trade: true })),
    [],
  );
  const handleCloseDeed = useCallback(
    () => setOpenDialogs((d) => ({ ...d, deed: false })),
    [],
  );
  const handleCloseTrade = useCallback(
    () => setOpenDialogs((d) => ({ ...d, trade: false })),
    [],
  );
  const handleOpenModal = useCallback((target: ArenaModalTarget) => {
    if (target === 'liquidation') {
      setOpenDialogs((d) => ({ ...d, trade: false }));
    } else {
      setDismissed((d) => ({
        ...d,
        [target]: target === 'victory' ? false : null,
      }));
    }
  }, []);
  const handleDismissBoardCardOverlay = useCallback(() => {
    const wasOpp =
      choreoRef.current.activeCard &&
      choreoRef.current.activeCard.playerId !== localPlayerId;
    handleDismissCardOverlayOnly();
    if (wasOpp) choreoRef.current.botCardReady = true;
    if (gameState?.phase === 'card_reveal' && isMyExpectedAction) {
      dispatchAction({ type: 'acknowledge_card' });
    }
  }, [
    choreoRef,
    dispatchAction,
    gameState?.phase,
    handleDismissCardOverlayOnly,
    isMyExpectedAction,
    localPlayerId,
  ]);
  const handleStartRoom = useCallback(() => {
    if (!room || startingRoom) return;
    setStartingRoom(true);
    setActionError(null);
    void startMonopolyRoom(room.id, { authToken }).then((res) => {
      if (res.room) applyRoomSnapshot(res.room);
      else if (res.error) setActionError(res.error);
      setStartingRoom(false);
    });
  }, [applyRoomSnapshot, authToken, room, startingRoom]);
  const handleGoLeaderboard = useCallback(
    () => onLeaveToHub('leaderboard'),
    [onLeaveToHub],
  );
  const handleDismissJail = useCallback(
    () => setDismissed((d) => ({ ...d, jail: jailTurnKey })),
    [jailTurnKey],
  );
  const handleDismissJailEntry = useCallback(
    () => setDismissed((d) => ({ ...d, jailEntry: jailEntryKey })),
    [jailEntryKey],
  );
  const handleDismissTax = useCallback(
    () => setDismissed((d) => ({ ...d, tax: taxChoiceKey })),
    [taxChoiceKey],
  );
  const handleDismissVictory = useCallback(
    () => setDismissed((d) => ({ ...d, victory: true })),
    [],
  );
  const handleManualResync = useCallback(() => {
    void resyncOnlineRoom();
  }, [resyncOnlineRoom]);
  const handleRejectIncomingTrade = useCallback(
    (tradeId: string) => dispatchAction({ type: 'reject_trade', tradeId }),
    [dispatchAction],
  );

  const hasLocalDebt = Boolean(
    localPlayerId && gameState?.pendingDebt?.debtorId === localPlayerId,
  );
  const hasLocalMortgageTransfer = Boolean(
    localPlayerId &&
      gameState?.pendingMortgageTransfers.some(
        (t) => t.playerId === localPlayerId,
      ),
  );
  const canManageAssets = Boolean(
    localPlayer &&
      !localPlayer.bankrupt &&
      gameState &&
      gameState.phase !== 'auction' &&
      gameState.phase !== 'game_over' &&
      (isMyTurn || (gameState.phase === 'debt_resolution' && hasLocalDebt)),
  );

  const incomingPendingTrade =
    modalGateReady &&
    localPlayerId &&
    gameState?.activeTrade?.status === 'pending' &&
    gameState.activeTrade.toPlayerId === localPlayerId
      ? gameState.activeTrade
      : null;
  const incomingTradeProposer = incomingPendingTrade
    ? gameState?.players.find((p) => p.id === incomingPendingTrade.fromPlayerId)
    : undefined;

  const modalCommon = useMemo(
    () =>
      gameState
        ? {
            gameState,
            localPlayerId,
            submitting,
            onAction: dispatchAction,
          }
        : null,
    [dispatchAction, gameState, localPlayerId, submitting],
  );

  const sharedCtaProps = useMemo(
    () =>
      gameState
        ? {
            gameState,
            localPlayer,
            currentPlayer,
            expectedActor,
            isMyExpectedAction,
            buyTile,
            hasLocalDebt,
            hasLocalMortgageTransfer,
            submitting,
            isChoreographyBusy,
            onAction: dispatchAction,
            onOpenModal: handleOpenModal,
            onDismissCardOverlay: handleDismissCardOverlayOnly,
          }
        : null,
    [
      buyTile,
      currentPlayer,
      dispatchAction,
      expectedActor,
      gameState,
      handleDismissCardOverlayOnly,
      handleOpenModal,
      hasLocalDebt,
      hasLocalMortgageTransfer,
      isChoreographyBusy,
      isMyExpectedAction,
      localPlayer,
      submitting,
    ],
  );

  if (
    room &&
    (room.status === 'waiting' || !gameState || gameState.phase === 'lobby')
  ) {
    return (
      <MonopolyWaitingView
        room={room}
        localPlayerId={localPlayerId}
        starting={startingRoom}
        actionError={actionError ?? externalError}
        onDismissError={() => {
          setActionError(null);
          onDismissExternalError?.();
        }}
        updatingConfig={updatingConfig}
        togglingReady={togglingReady}
        kickingActorId={kickingActorId}
        onUpdateConfig={onUpdateConfig}
        onToggleReady={onToggleReady}
        onKickPlayer={onKickPlayer}
        onStartGame={handleStartRoom}
        onLeaveRoom={handleLeave}
        onDeleteRoom={onDeleteRoom}
        deletingRoom={deletingRoom}
      />
    );
  }

  if (!gameState || !modalCommon || !sharedCtaProps) return null;

  return (
    <div className="mg-shell-root space-y-3 pb-24 lg:space-y-3.5 lg:pb-6">
      <MonopolyArenaHeader
        gameState={gameState}
        isOfflineMode={isOfflineMode}
        gameSpeed={gameSpeed}
        muted={muted}
        onGameSpeedChange={handleGameSpeedChange}
        onToggleMute={handleToggleMute}
        onLeave={handleLeave}
      />

      <MonopolyArenaBanners
        isOfflineMode={isOfflineMode}
        isBotTakeover={Boolean(localPlayer?.isBotTakeover)}
        streamDegraded={streamDegraded}
        syncingRoom={syncingRoom}
        incomingTrade={openDialogs.trade ? null : incomingPendingTrade}
        incomingTradeProposerName={incomingTradeProposer?.displayName}
        submitting={submitting}
        actionError={actionError}
        onResync={handleManualResync}
        onRejectTrade={handleRejectIncomingTrade}
        onOpenTrade={handleOpenTrade}
      />

      <div className="mg-arena-grid">
        <MonopolyPlayerRail
          gameState={gameState}
          currentPlayerId={currentPlayer?.id ?? null}
          localPlayerId={localPlayerId}
          onSelectTile={handleSelectTile}
        />

        <section
          aria-label="Bàn cờ Ai Là Tỷ Phú?"
          className="order-1 min-w-0 lg:order-2"
        >
          <MonopolyBoard3D
            gameState={gameState}
            activePlayerId={currentPlayer?.id ?? null}
            localPlayerId={localPlayerId}
            selectedTileId={selectedTileId}
            onSelectTile={handleSelectTile}
            recentEvents={recentEvents}
            isRollingDice={motion.rolling}
            diceRollNonce={motion.nonce}
            cameraMode={cameraMode}
            onCameraModeChange={handleCameraModeChange}
            onQuickRoll={handleQuickRoll}
            canRoll={canRollNow}
            reducedMotion={reducedMotion}
            gameSpeed={gameSpeed}
            cardSpotlight={cardFlow.spotlight}
          />
        </section>

        <MonopolyTacticalPanel
          {...sharedCtaProps}
          onSelectTile={handleSelectTile}
          onOpenTrade={handleOpenTrade}
          onOpenMyDeeds={openMyFirstDeed}
        />
      </div>

      <MonopolyMobileActionBar
        {...sharedCtaProps}
        onOpenTrade={handleOpenTrade}
        onOpenMyDeeds={openMyFirstDeed}
      />

      <CardFlipOverlay
        card={cardFlow.overlay}
        sentiment={
          cardFlow.overlay?.sentiment ?? cardFlow.overlay?.card.sentiment
        }
        isLocalPlayer={Boolean(
          cardFlow.overlay && cardFlow.overlay.playerId === localPlayerId,
        )}
        gameSpeed={gameSpeed}
        onRouletteComplete={handleCardRouletteComplete}
        onDismiss={handleDismissBoardCardOverlay}
      />

      {openDialogs.deed ? (
        <TitleDeedModal
          {...modalCommon}
          open
          tileIndex={selectedTileId}
          canManageAssets={canManageAssets}
          onSelectTile={setSelectedTileId}
          onClose={handleCloseDeed}
        />
      ) : null}
      {showJailEntryConfirmModal ? (
        <JailEntryConfirmModal
          {...modalCommon}
          open
          onClose={handleDismissJailEntry}
        />
      ) : null}
      {showTaxChoiceModal ? (
        <TaxChoiceModal {...modalCommon} open onClose={handleDismissTax} />
      ) : null}
      {gameState.phase === 'jail_decision' &&
      isMyExpectedAction &&
      dismissed.jail !== jailTurnKey ? (
        <JailModal {...modalCommon} open onClose={handleDismissJail} />
      ) : null}

      <Suspense fallback={null}>
        {gameState.phase === 'auction' && gameState.activeAuction !== null ? (
          <LazyAuctionModal {...modalCommon} open />
        ) : null}
        {openDialogs.trade ? (
          <LazyTradeModal {...modalCommon} open onClose={handleCloseTrade} />
        ) : null}
        {modalGateReady &&
        !openDialogs.trade &&
        (hasLocalDebt || hasLocalMortgageTransfer) ? (
          <LazyLiquidationModal
            {...modalCommon}
            open
            onOpenTrade={handleOpenTrade}
          />
        ) : null}
        {gameState.phase === 'game_over' && !dismissed.victory ? (
          <LazyVictorySummaryModal
            open
            gameState={gameState}
            localPlayerId={localPlayerId}
            isGuestViewer={isGuestViewer}
            isOfflineMode={isOfflineMode}
            replaying={replaying}
            verifiedResult={room?.verifiedResult ?? null}
            onPlayAgain={onPlayAgain}
            onGoLeaderboard={handleGoLeaderboard}
            onClose={handleDismissVictory}
          />
        ) : null}
      </Suspense>
    </div>
  );
}

export default MonopolyGameShell;
