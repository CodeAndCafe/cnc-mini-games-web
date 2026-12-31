'use client';

import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { isBoardGameSlug } from '@/lib/minigame/board/boardTypes';
import { initOrFetchGuestSession } from '@/lib/minigame/monopoly/api';
import { getStoredGuestToken } from '@/lib/minigame/monopoly/guestSession';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameSlug,
  isAuthRequiredMiniGame,
  resolveArcadeHomeSearch,
} from '@/lib/minigame/registry';
import { useArcadeLobbySummary } from '@/lib/minigame/shared/useArcadeLobbySummary';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import {
  BauCuaArenaSkeleton,
  BoardArenaSkeleton,
  BomberArenaSkeleton,
  GunnyArenaSkeleton,
  KittensArenaSkeleton,
  LudoArenaSkeleton,
  MonopolyArenaSkeleton,
  SkyGardenArenaSkeleton,
  UnoArenaSkeleton,
} from '@/components/minigame/ArcadeArenaSkeletons';
import { ArcadeCatalogHome } from '@/components/minigame/ArcadeCatalogHome';
import { ArcadeGameHubSwitch } from '@/components/minigame/ArcadeGameHubSwitch';
import { ArcadeGameTopBar } from '@/components/minigame/ArcadeGameTopBar';
import {
  ArcadeMemberGateCard,
  ArcadeNoticeBanners,
  SharedIdentityBar,
} from '@/components/minigame/ArcadeHeaderBar';
import { ArcadeWaitingLobbySwitch } from '@/components/minigame/ArcadeWaitingLobbySwitch';
import { useBauCuaSession } from '@/components/minigame/baucua/useBauCuaSession';
import { useBoardGameSession } from '@/components/minigame/board/useBoardGameSession';
import { useBomberSession } from '@/components/minigame/bomber/useBomberSession';
import { useGunnySession } from '@/components/minigame/gunny/useGunnySession';
import { useKittensSession } from '@/components/minigame/kittens/useKittensSession';
import { useLudoSession } from '@/components/minigame/ludo/useLudoSession';
import type { HubTab } from '@/components/minigame/MiniGameHub';
import { useMonopolySession } from '@/components/minigame/monopoly/useMonopolySession';
import { useSkyGardenSession } from '@/components/minigame/skygarden/useSkyGardenSession';
import { useUnoSession } from '@/components/minigame/uno/useUnoSession';
import { useMiniGamePageRouting } from '@/components/minigame/useMiniGamePageRouting';

const LazyMonopolyGameShell = lazy(
  () => import('@/components/minigame/monopoly/MonopolyGameShell'),
);

const LazyGunnyGameShell = lazy(
  () => import('@/components/minigame/gunny/GunnyGameShell'),
);

const LazyUnoGameShell = lazy(
  () => import('@/components/minigame/uno/UnoGameShell'),
);

const LazyKittensGameShell = lazy(
  () => import('@/components/minigame/kittens/KittensGameShell'),
);

const LazyBomberGameShell = lazy(
  () => import('@/components/minigame/bomber/BomberGameShell'),
);

const LazyLudoGameShell = lazy(
  () => import('@/components/minigame/ludo/LudoGameShell'),
);

const LazyBauCuaGameShell = lazy(
  () => import('@/components/minigame/baucua/BauCuaGameShell'),
);

const LazySkyGardenGameShell = lazy(
  () => import('@/components/minigame/skygarden/SkyGardenGameShell'),
);

const LazyBoardGameShell = lazy(
  () => import('@/components/minigame/board/BoardGameShell'),
);

export interface MiniGamePageProps {
  initialGame?: MiniGameSlug;
  initialTab?: HubTab;
  initialRoom?: string;
  onNavigateSearch?: (
    next: { game?: MiniGameSlug; tab?: HubTab; room?: string },
    opts?: { replace?: boolean },
  ) => void;
}

const GUEST_RETRY_DELAY_MS = 15_000;

export function MiniGamePage({
  initialGame,
  initialTab,
  initialRoom,
  onNavigateSearch,
}: MiniGamePageProps) {
  const viewer = useAuthViewer();

  const [selectedGame, setSelectedGame] = useState<MiniGameSlug | null>(
    () =>
      resolveArcadeHomeSearch({
        game: initialGame,
        room: initialRoom,
        tab: initialTab,
      }).selectedGame,
  );
  const [activeTab, setActiveTab] = useState<HubTab>(initialTab ?? 'lobby');
  const [guestProfile, setGuestProfile] = useState<GuestProfile | null>(null);
  const [hasClaimableGuest, setHasClaimableGuest] = useState(false);
  const [claimingGuest, setClaimingGuest] = useState(false);
  const [claimNotice, setClaimNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);

  const urlInitializedRef = useRef(false);
  const lastJoinedDeepLinkRef = useRef<string | null>(null);
  const prevRouteKeyRef = useRef(
    `${initialGame ?? ''}|${initialRoom ?? ''}|${initialTab ?? ''}`,
  );
  const guestInitPromiseRef = useRef<Promise<GuestProfile | null> | null>(null);
  const guestRetryAtRef = useRef(0);

  const bumpLeaderboard = useCallback(
    () => setLeaderboardRefreshKey((k) => k + 1),
    [],
  );

  const runBusy = useCallback(async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    setErrorMessage(null);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  }, []);

  const ensureGuestReady =
    useCallback(async (): Promise<GuestProfile | null> => {
      if (viewer.isAuthenticated) return null;
      if (getStoredGuestToken() && guestProfile) return guestProfile;
      if (!guestInitPromiseRef.current) {
        guestInitPromiseRef.current = initOrFetchGuestSession()
          .then((res) => {
            guestRetryAtRef.current = res.offline
              ? Date.now() + GUEST_RETRY_DELAY_MS
              : 0;
            setGuestProfile(res.profile);
            return res.profile;
          })
          .finally(() => {
            guestInitPromiseRef.current = null;
          });
      }
      return guestInitPromiseRef.current;
    }, [guestProfile, viewer.isAuthenticated]);

  const viewerIdentityId = viewer.isAuthenticated
    ? viewer.userId
    : (guestProfile?.id ?? null);

  // Extracted session hooks across all 7 games
  const monopoly = useMonopolySession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    userId: viewer.userId,
    guestProfile,
    ensureGuestReady,
    runBusy,
    setActiveTab,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const {
    preferredCameraMode,
    activeRoom,
    activeOfflineState,
    monopolySessionId,
    monopolyReplaying,
    updatingMonopolyConfig,
    togglingMonopolyReady,
    kickingMonopolyActorId,
    deletingMonopolyRoom,
    inMonopolyArena,
    handleSelectCameraMode,
    handleJoinOnlineRoom,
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
  } = monopoly;

  const sharedSessionParams = {
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  };

  const gunny = useGunnySession({
    authToken: viewer.token,
    viewerIdentityId,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });
  const uno = useUnoSession(sharedSessionParams);
  const kittens = useKittensSession(sharedSessionParams);
  const bomber = useBomberSession(sharedSessionParams);
  const ludo = useLudoSession(sharedSessionParams);
  const baucua = useBauCuaSession(sharedSessionParams);
  const skygarden = useSkyGardenSession(sharedSessionParams);
  const board = useBoardGameSession(sharedSessionParams);

  // Identity Initialization (shared across all 8 games)
  useEffect(() => {
    if (!viewer.mounted) return;
    if (viewer.isAuthenticated) {
      setHasClaimableGuest(Boolean(getStoredGuestToken()));
      return;
    }
    setHasClaimableGuest(false);
    // A failed try sets a new fallback profile, which runs this effect again.
    // Without a pause that loops nonstop and drops frames in every game.
    if (Date.now() < guestRetryAtRef.current) return;
    void ensureGuestReady();
  }, [ensureGuestReady, viewer.isAuthenticated, viewer.mounted]);

  const { gunnyAvatar, gunnyWeapon, handleJoinGunnyOnline } = gunny;
  const { handleJoinUnoOnline } = uno;
  const { handleJoinKittensOnline } = kittens;
  const { handleJoinBomberOnline } = bomber;
  const { handleJoinLudoOnlineRoom } = ludo;
  const { handleJoinBauCuaOnlineRoom } = baucua;
  const { handleJoinSkyGardenOnlineRoom } = skygarden;
  const { handleJoinBoardOnline } = board;

  const closeActiveSessionsRef = useRef<() => void>(() => undefined);
  closeActiveSessionsRef.current = () => {
    if (inMonopolyArena) handleLeaveMonopolyToHub();
    if (gunny.inGunnyWaitingLobby) void gunny.handleLeaveGunnyLobby();
    else if (gunny.inGunnyArena) gunny.handleCloseGunnyShell();
    if (uno.inUnoWaitingLobby) void uno.handleLeaveUnoLobby();
    else if (uno.inUnoArena) uno.handleCloseUnoShell();
    if (kittens.inKittensWaitingLobby) void kittens.handleLeaveKittensLobby();
    else if (kittens.inKittensArena) kittens.handleCloseKittensShell();
    if (bomber.inBomberWaitingLobby) void bomber.handleLeaveBomberLobby();
    else if (bomber.inBomberArena) bomber.handleCloseBomberShell();
    if (ludo.inLudoWaitingLobby) void ludo.handleLeaveLudoLobby();
    else if (ludo.inLudoArena) ludo.handleCloseLudoShell();
    if (baucua.inBauCuaWaitingLobby) void baucua.handleLeaveBauCuaLobby();
    else if (baucua.inBauCuaArena) baucua.handleCloseBauCuaShell();
    if (skygarden.inSkyGardenWaitingLobby) {
      void skygarden.handleLeaveSkyGardenLobby();
    } else if (skygarden.inSkyGardenArena) {
      skygarden.handleCloseSkyGardenShell();
    }
    if (board.inBoardWaitingLobby) void board.handleLeaveBoardLobby();
    else if (board.inBoardArena) board.handleCloseBoardShell();
  };
  const closeActiveSessions = useCallback(() => {
    closeActiveSessionsRef.current();
  }, []);

  const joinRoomBySlug = useCallback(
    async (targetGame: MiniGameSlug, roomCode: string) => {
      if (!viewer.isAuthenticated && isAuthRequiredMiniGame(targetGame)) return;
      await ensureGuestReady();
      if (targetGame === 'gunny') {
        await handleJoinGunnyOnline(roomCode, gunnyWeapon, gunnyAvatar);
      } else if (targetGame === 'uno') {
        await handleJoinUnoOnline(roomCode);
      } else if (targetGame === 'kittens') {
        await handleJoinKittensOnline(roomCode);
      } else if (targetGame === 'bomber') {
        await handleJoinBomberOnline(roomCode);
      } else if (targetGame === 'ludo') {
        await handleJoinLudoOnlineRoom(roomCode);
      } else if (targetGame === 'baucua') {
        await handleJoinBauCuaOnlineRoom(roomCode);
      } else if (targetGame === 'skygarden') {
        await handleJoinSkyGardenOnlineRoom(roomCode);
      } else if (isBoardGameSlug(targetGame)) {
        await handleJoinBoardOnline(targetGame, roomCode);
      } else {
        await handleJoinOnlineRoom(roomCode, 'nonla');
      }
    },
    [
      ensureGuestReady,
      gunnyAvatar,
      gunnyWeapon,
      handleJoinBauCuaOnlineRoom,
      handleJoinBoardOnline,
      handleJoinBomberOnline,
      handleJoinGunnyOnline,
      handleJoinKittensOnline,
      handleJoinLudoOnlineRoom,
      handleJoinOnlineRoom,
      handleJoinSkyGardenOnlineRoom,
      handleJoinUnoOnline,
      viewer.isAuthenticated,
    ],
  );

  const {
    handleSelectGame,
    handleOpenGameLeaderboard,
    handleBackToCatalog,
    handleTabChange,
    handleClaimGuest,
    handleRenameGuest,
    handleRejoinMyRoom,
  } = useMiniGamePageRouting({
    initialGame,
    initialTab,
    initialRoom,
    selectedGame,
    setSelectedGame,
    setActiveTab,
    setErrorMessage,
    setGuestProfile,
    setHasClaimableGuest,
    setClaimingGuest,
    setClaimNotice,
    claimingGuest,
    viewerMounted: viewer.mounted,
    isAuthenticated: viewer.isAuthenticated,
    authToken: viewer.token,
    bumpLeaderboard,
    onNavigateSearch,
    prevRouteKeyRef,
    lastJoinedDeepLinkRef,
    closeActiveSessions,
    joinRoomBySlug,
  });

  // URL Deep-Link Initialization (`?game=skygarden|baucua|ludo|bomber|kittens|uno|gunny|monopoly`, `?room=CODE`, `?tab=...`)
  useEffect(() => {
    if (
      !viewer.mounted ||
      urlInitializedRef.current ||
      typeof window === 'undefined'
    ) {
      return;
    }
    urlInitializedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const normalized = resolveArcadeHomeSearch({
      game: initialGame ?? params.get('game') ?? undefined,
      room: initialRoom ?? params.get('room') ?? undefined,
      tab: initialTab ?? params.get('tab') ?? undefined,
    });
    setSelectedGame(normalized.selectedGame);
    if (normalized.tab) setActiveTab(normalized.tab);
    if (normalized.room) {
      const targetGame = normalized.selectedGame ?? 'monopoly';
      if (viewer.isAuthenticated || !isAuthRequiredMiniGame(targetGame)) {
        const joinKey = `${targetGame}:${normalized.room}`;
        if (lastJoinedDeepLinkRef.current !== joinKey) {
          lastJoinedDeepLinkRef.current = joinKey;
          void joinRoomBySlug(targetGame, normalized.room);
        }
      }
    }
  }, [
    initialGame,
    initialRoom,
    initialTab,
    joinRoomBySlug,
    viewer.isAuthenticated,
    viewer.mounted,
  ]);

  const inAnyWaitingLobby = Boolean(
    gunny.inGunnyWaitingLobby ||
      uno.inUnoWaitingLobby ||
      kittens.inKittensWaitingLobby ||
      bomber.inBomberWaitingLobby ||
      ludo.inLudoWaitingLobby ||
      baucua.inBauCuaWaitingLobby ||
      skygarden.inSkyGardenWaitingLobby ||
      board.inBoardWaitingLobby,
  );

  const inAnyActiveArena = Boolean(
    inMonopolyArena ||
      gunny.inGunnyArena ||
      uno.inUnoArena ||
      kittens.inKittensArena ||
      bomber.inBomberArena ||
      ludo.inLudoArena ||
      baucua.inBauCuaArena ||
      skygarden.inSkyGardenArena ||
      board.inBoardArena,
  );

  const inRestrictedSession = Boolean(
    inMonopolyArena ||
      gunny.inGunnyWaitingLobby ||
      gunny.inGunnyArena ||
      uno.inUnoWaitingLobby ||
      uno.inUnoArena ||
      kittens.inKittensWaitingLobby ||
      kittens.inKittensArena ||
      bomber.inBomberWaitingLobby ||
      bomber.inBomberArena ||
      baucua.inBauCuaWaitingLobby ||
      baucua.inBauCuaArena ||
      skygarden.inSkyGardenWaitingLobby ||
      skygarden.inSkyGardenArena,
  );

  useEffect(() => {
    if (viewer.mounted && !viewer.isAuthenticated && inRestrictedSession) {
      closeActiveSessions();
    }
  }, [
    closeActiveSessions,
    inRestrictedSession,
    viewer.isAuthenticated,
    viewer.mounted,
  ]);

  const requiresLoginForSelected = Boolean(
    selectedGame !== null &&
      isAuthRequiredMiniGame(selectedGame) &&
      !viewer.isAuthenticated,
  );

  useEffect(() => {
    if (!inAnyActiveArena && !inAnyWaitingLobby && !initialRoom) {
      lastJoinedDeepLinkRef.current = null;
    }
  }, [inAnyActiveArena, inAnyWaitingLobby, initialRoom]);

  const resolvedGuestToken = viewer.isAuthenticated
    ? undefined
    : guestProfile?.guestToken ||
      (viewer.mounted ? getStoredGuestToken() || undefined : undefined);

  const { summary: lobbySummary, lobbyVersion } = useArcadeLobbySummary({
    enabled: viewer.mounted && !inAnyActiveArena && !inAnyWaitingLobby,
    authToken: viewer.token,
    guestToken: resolvedGuestToken,
  });

  useEffect(() => {
    const root = document.documentElement;
    if (inAnyActiveArena) {
      root.dataset.arcadeArena = 'on';
    } else {
      delete root.dataset.arcadeArena;
      delete root.dataset.arcadeFocus;
    }
    return () => {
      delete root.dataset.arcadeArena;
      delete root.dataset.arcadeFocus;
    };
  }, [inAnyActiveArena]);

  const resolvedPlayerName = viewer.isAuthenticated
    ? viewer.username || 'Thành viên'
    : guestProfile?.displayName || 'Xạ Thủ Khách';

  return (
    <main className="cnc-arcade-main mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-6 sm:py-7">
      {inMonopolyArena ? (
        <Suspense fallback={<MonopolyArenaSkeleton />}>
          <LazyMonopolyGameShell
            key={`${activeRoom?.id ?? 'local'}-${monopolySessionId}`}
            initialRoom={activeRoom}
            initialOfflineState={activeOfflineState}
            viewerIdentityId={viewerIdentityId}
            localPlayerFallbackId={activeOfflineState ? 'local-human' : null}
            authToken={viewer.token}
            isGuestViewer={!viewer.isAuthenticated}
            replaying={monopolyReplaying}
            deletingRoom={deletingMonopolyRoom}
            updatingConfig={updatingMonopolyConfig}
            togglingReady={togglingMonopolyReady}
            kickingActorId={kickingMonopolyActorId}
            externalError={errorMessage}
            onDismissExternalError={() => setErrorMessage(null)}
            initialCameraMode={preferredCameraMode}
            onCameraModePersist={handleSelectCameraMode}
            onLeaveToHub={handleLeaveMonopolyToHub}
            onDeleteRoom={() => void handleDeleteMonopolyLobby()}
            onRoomClosed={handleMonopolyRoomClosed}
            onRoomKicked={handleMonopolyRoomKicked}
            onUpdateConfig={(patch) => void handleUpdateMonopolyConfig(patch)}
            onToggleReady={(ready) => void handleToggleMonopolyReady(ready)}
            onKickPlayer={(actorId) => void handleKickMonopolyPlayer(actorId)}
            onRoomLifecycleChange={handleMonopolyLifecycleChange}
            onPlayAgain={() => void handleMonopolyPlayAgain()}
            onFollowRematch={(rematchRoomId) =>
              void handleFollowMonopolyRematch(rematchRoomId)
            }
          />
        </Suspense>
      ) : inAnyWaitingLobby ? (
        <ArcadeWaitingLobbySwitch
          busyAction={busyAction}
          errorMessage={errorMessage}
          onDismissError={() => setErrorMessage(null)}
          gunny={gunny}
          uno={uno}
          kittens={kittens}
          bomber={bomber}
          ludo={ludo}
          baucua={baucua}
          skygarden={skygarden}
          board={board}
        />
      ) : gunny.inGunnyArena ? (
        <Suspense fallback={<GunnyArenaSkeleton />}>
          <LazyGunnyGameShell
            key={`${gunny.activeGunnyRoom?.id ?? 'local'}-${gunny.gunnySessionId}`}
            {...gunny.gunnyShellMeta}
            initialState={gunny.activeGunnyRoom?.gameState ?? undefined}
            initialVerifiedResult={
              gunny.activeGunnyRoom?.verifiedResult ?? null
            }
            roomId={gunny.activeGunnyRoom?.id}
            roomCode={gunny.activeGunnyRoom?.roomCode}
            myPlayerId={gunny.gunnyRoomMyActorId ?? undefined}
            authToken={viewer.token}
            playerName={resolvedPlayerName}
            isGuest={!viewer.isAuthenticated}
            replaying={gunny.gunnyReplaying}
            onExit={gunny.handleCloseGunnyShell}
            onRematch={() => void gunny.handleRematchGunny()}
            onFollowRematch={(rematchRoomId) =>
              void gunny.handleFollowGunnyRematch(rematchRoomId)
            }
            onRoomClosed={gunny.handleGunnyRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : uno.inUnoArena ? (
        <Suspense fallback={<UnoArenaSkeleton />}>
          <LazyUnoGameShell
            key={`${uno.activeUnoRoom?.id ?? 'local'}-${uno.unoSessionId}`}
            initialState={uno.activeUnoRoom?.gameState ?? undefined}
            initialVerifiedResult={uno.activeUnoRoom?.verifiedResult ?? null}
            localConfig={uno.activeUnoLocal ?? undefined}
            roomId={uno.activeUnoRoom?.id}
            roomCode={uno.activeUnoRoom?.roomCode}
            isSoloAiRoom={uno.isSoloAiRoom}
            myPlayerId={uno.unoRoomMyActorId ?? undefined}
            authToken={viewer.token}
            replaying={uno.unoReplaying}
            onExit={uno.handleCloseUnoShell}
            onRematch={() => void uno.handleRematchUno()}
            onFollowRematch={(rematchRoomId) =>
              void uno.handleFollowUnoRematch(rematchRoomId)
            }
            onRoomClosed={uno.handleUnoRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : kittens.inKittensArena ? (
        <Suspense fallback={<KittensArenaSkeleton />}>
          <LazyKittensGameShell
            key={`${kittens.activeKittensRoom?.id ?? 'local'}-${kittens.kittensSessionId}`}
            initialState={kittens.activeKittensRoom?.gameState ?? undefined}
            initialVerifiedResult={
              kittens.activeKittensRoom?.verifiedResult ?? null
            }
            localConfig={kittens.activeKittensLocal ?? undefined}
            roomId={kittens.activeKittensRoom?.id}
            roomCode={kittens.activeKittensRoom?.roomCode}
            isSoloAiRoom={kittens.isSoloAiRoom}
            myPlayerId={kittens.kittensRoomMyActorId ?? undefined}
            authToken={viewer.token}
            replaying={kittens.kittensReplaying}
            onExit={kittens.handleCloseKittensShell}
            onRematch={() => void kittens.handleRematchKittens()}
            onFollowRematch={(rematchRoomId) =>
              void kittens.handleFollowKittensRematch(rematchRoomId)
            }
            onRoomClosed={kittens.handleKittensRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : bomber.inBomberArena ? (
        <Suspense fallback={<BomberArenaSkeleton />}>
          <LazyBomberGameShell
            key={`${bomber.activeBomberRoom?.id ?? 'local'}-${bomber.bomberSessionId}`}
            initialState={bomber.activeBomberRoom?.gameState ?? undefined}
            initialVerifiedResult={
              bomber.activeBomberRoom?.verifiedResult ?? null
            }
            localConfig={bomber.activeBomberLocal ?? undefined}
            roomId={bomber.activeBomberRoom?.id}
            roomCode={bomber.activeBomberRoom?.roomCode}
            myPlayerId={bomber.bomberRoomMyActorId ?? undefined}
            authToken={viewer.token}
            replaying={bomber.bomberReplaying}
            onExit={bomber.handleCloseBomberShell}
            onRematch={() => void bomber.handleRematchBomber()}
            onNextStage={(nextStage) => bomber.handleNextBomberStage(nextStage)}
            onFollowRematch={(rematchRoomId) =>
              void bomber.handleFollowBomberRematch(rematchRoomId)
            }
            onRoomClosed={bomber.handleBomberRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : ludo.inLudoArena ? (
        <Suspense fallback={<LudoArenaSkeleton />}>
          <LazyLudoGameShell
            key={`${ludo.activeLudoRoom?.id ?? 'local'}-${ludo.ludoSessionId}`}
            initialState={ludo.activeLudoRoom?.gameState ?? undefined}
            initialVerifiedResult={ludo.activeLudoRoom?.verifiedResult ?? null}
            localConfig={ludo.activeLudoLocal ?? undefined}
            cameraMode={ludo.ludoCameraMode}
            onCameraModeChange={ludo.setLudoCameraMode}
            roomId={ludo.activeLudoRoom?.id}
            roomCode={ludo.activeLudoRoom?.roomCode}
            myPlayerId={ludo.ludoMyActorId ?? undefined}
            authToken={viewer.token}
            replaying={ludo.replayingLudo}
            onExit={ludo.handleCloseLudoShell}
            onRematch={() => void ludo.handleRematchLudo()}
            onFollowRematch={(rematchRoomId, room) =>
              void ludo.handleFollowLudoRematch(rematchRoomId, room)
            }
            onRoomClosed={ludo.handleLudoRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : baucua.inBauCuaArena ? (
        <Suspense fallback={<BauCuaArenaSkeleton />}>
          <LazyBauCuaGameShell
            key={`${baucua.activeBauCuaRoom?.id ?? 'local'}-${baucua.bauCuaSessionId}`}
            initialState={baucua.activeBauCuaRoom?.gameState ?? undefined}
            initialVerifiedResult={
              baucua.activeBauCuaRoom?.verifiedResult ?? null
            }
            localConfig={baucua.activeBauCuaLocal ?? undefined}
            roomId={baucua.activeBauCuaRoom?.id}
            roomCode={baucua.activeBauCuaRoom?.roomCode}
            myPlayerId={baucua.bauCuaMyActorId ?? undefined}
            isHost={Boolean(
              baucua.activeBauCuaRoom &&
                (baucua.activeBauCuaRoom.isHost ||
                  baucua.activeBauCuaRoom.hostActorId ===
                    baucua.bauCuaMyActorId),
            )}
            hostActorId={baucua.activeBauCuaRoom?.hostActorId}
            authToken={viewer.token}
            replaying={baucua.replayingBauCua}
            onExit={baucua.handleCloseBauCuaShell}
            onRematch={() => void baucua.handleRematchBauCua()}
            onFollowRematch={(rematchRoomId, room) =>
              void baucua.handleFollowBauCuaRematch(rematchRoomId, room)
            }
            onRoomClosed={baucua.handleBauCuaRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : skygarden.inSkyGardenArena ? (
        <Suspense fallback={<SkyGardenArenaSkeleton />}>
          <LazySkyGardenGameShell
            key={`${skygarden.activeSkyGardenRoom?.id ?? 'local'}-${skygarden.skyGardenSessionId}`}
            initialState={skygarden.activeSkyGardenRoom?.gameState ?? undefined}
            initialVerifiedResult={
              skygarden.activeSkyGardenRoom?.verifiedResult ?? null
            }
            localConfig={skygarden.activeSkyGardenLocal ?? undefined}
            roomId={skygarden.activeSkyGardenRoom?.id}
            roomCode={skygarden.activeSkyGardenRoom?.roomCode}
            myPlayerId={skygarden.skyGardenMyActorId ?? undefined}
            authToken={viewer.token}
            replaying={skygarden.replayingSkyGarden}
            onExit={skygarden.handleCloseSkyGardenShell}
            onRematch={() => void skygarden.handleRematchSkyGarden()}
            onFollowRematch={(rematchRoomId, room) =>
              void skygarden.handleFollowSkyGardenRematch(rematchRoomId, room)
            }
            onRoomClosed={skygarden.handleSkyGardenRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : board.inBoardArena ? (
        <Suspense fallback={<BoardArenaSkeleton />}>
          <LazyBoardGameShell
            key={`${board.activeBoardRoom?.id ?? board.activeBoardLocal?.game ?? 'board'}-${board.boardSessionId}`}
            initialRoom={board.activeBoardRoom}
            localConfig={board.activeBoardLocal}
            myActorId={board.boardMyActorId}
            authToken={viewer.token}
            replaying={board.replayingBoard}
            onExit={board.handleCloseBoardShell}
            onRematch={() => void board.handleRematchBoard()}
            onRoomClosed={board.handleBoardRoomClosed}
            onMatchFinished={bumpLeaderboard}
          />
        </Suspense>
      ) : (
        <div className="space-y-5">
          <SharedIdentityBar
            activeGame={selectedGame}
            roomCode={initialRoom}
            isAuthenticated={viewer.isAuthenticated}
            username={viewer.username}
            guestProfile={guestProfile}
            hasClaimableGuest={hasClaimableGuest}
            claimingGuest={claimingGuest}
            onClaimGuest={() => void handleClaimGuest()}
            onRenameGuest={handleRenameGuest}
          />

          <ArcadeNoticeBanners
            claimNotice={claimNotice}
            errorMessage={errorMessage}
            onClearError={() => setErrorMessage(null)}
          />

          {selectedGame === null ? (
            <ArcadeCatalogHome
              onSelectGame={handleSelectGame}
              onOpenGameLeaderboard={handleOpenGameLeaderboard}
              onRejoinRoom={handleRejoinMyRoom}
              lobbySummary={lobbySummary}
              authToken={viewer.token}
              isAuthenticated={viewer.isAuthenticated}
              username={viewer.username}
              guestProfile={guestProfile}
              leaderboardRefreshKey={leaderboardRefreshKey}
              initialView={activeTab === 'leaderboard' ? 'leaderboard' : 'games'}
            />
          ) : requiresLoginForSelected && selectedGame ? (
            <ArcadeMemberGateCard
              activeGame={selectedGame}
              roomCode={initialRoom}
              onBackToCatalog={handleBackToCatalog}
            />
          ) : (
            <div className="space-y-4">
              <ArcadeGameTopBar
                activeGame={selectedGame}
                isAuthenticated={viewer.isAuthenticated}
                onBackToCatalog={handleBackToCatalog}
                onSwitchGame={handleSelectGame}
              />

              <ArcadeGameHubSwitch
                selectedGame={selectedGame}
                activeTab={activeTab}
                onTabChange={handleTabChange}
                isAuthenticated={viewer.isAuthenticated}
                authToken={viewer.token}
                username={viewer.username}
                viewerIdentityId={viewerIdentityId}
                guestProfile={guestProfile}
                busyAction={busyAction}
                leaderboardRefreshKey={leaderboardRefreshKey}
                lobbyRefreshTrigger={lobbyVersion}
                preferredCameraMode={preferredCameraMode}
                onSelectCameraMode={handleSelectCameraMode}
                monopoly={monopoly}
                gunny={gunny}
                uno={uno}
                kittens={kittens}
                bomber={bomber}
                ludo={ludo}
                baucua={baucua}
                skygarden={skygarden}
                board={board}
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default MiniGamePage;
