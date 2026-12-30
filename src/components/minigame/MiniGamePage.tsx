'use client';

import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  claimGuestSession,
  initOrFetchGuestSession,
  updateGuestProfile,
} from '@/lib/minigame/monopoly/api';
import { getStoredGuestToken } from '@/lib/minigame/monopoly/guestSession';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameSlug,
  resolveArcadeHomeSearch,
} from '@/lib/minigame/registry';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import {
  BauCuaArenaSkeleton,
  BomberArenaSkeleton,
  GunnyArenaSkeleton,
  KittensArenaSkeleton,
  LudoArenaSkeleton,
  MonopolyArenaSkeleton,
  UnoArenaSkeleton,
} from '@/components/minigame/ArcadeArenaSkeletons';
import { ArcadeCatalogHome } from '@/components/minigame/ArcadeCatalogHome';
import { ArcadeGameHubSwitch } from '@/components/minigame/ArcadeGameHubSwitch';
import { ArcadeGameTopBar } from '@/components/minigame/ArcadeGameTopBar';
import {
  ArcadeNoticeBanners,
  SharedIdentityBar,
  syncMiniGameUrlSearch,
} from '@/components/minigame/ArcadeHeaderBar';
import { BauCuaWaitingLobby } from '@/components/minigame/baucua/BauCuaWaitingLobby';
import { useBauCuaSession } from '@/components/minigame/baucua/useBauCuaSession';
import { BomberWaitingLobby } from '@/components/minigame/bomber/BomberWaitingLobby';
import { useBomberSession } from '@/components/minigame/bomber/useBomberSession';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { useGunnySession } from '@/components/minigame/gunny/useGunnySession';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import { useKittensSession } from '@/components/minigame/kittens/useKittensSession';
import { LudoWaitingLobby } from '@/components/minigame/ludo/LudoWaitingLobby';
import { useLudoSession } from '@/components/minigame/ludo/useLudoSession';
import type { HubTab } from '@/components/minigame/MiniGameHub';
import { useMonopolySession } from '@/components/minigame/monopoly/useMonopolySession';
import { UnoWaitingLobby } from '@/components/minigame/uno/UnoWaitingLobby';
import { useUnoSession } from '@/components/minigame/uno/useUnoSession';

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

export interface MiniGamePageProps {
  initialGame?: MiniGameSlug;
  initialTab?: HubTab;
  initialRoom?: string;
  onNavigateSearch?: (
    next: { game?: MiniGameSlug; tab?: HubTab; room?: string },
    opts?: { replace?: boolean },
  ) => void;
}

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
  const deepLinkJoinedRef = useRef(false);
  const prevRouteKeyRef = useRef(
    `${initialGame ?? ''}|${initialRoom ?? ''}|${initialTab ?? ''}`,
  );
  const guestInitPromiseRef = useRef<Promise<GuestProfile | null> | null>(null);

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
    deletingMonopolyRoom,
    inMonopolyArena,
    handleSelectCameraMode,
    handleJoinOnlineRoom,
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

  // Identity Initialization (shared across all 7 games)
  useEffect(() => {
    if (!viewer.mounted) return;
    if (viewer.isAuthenticated) {
      setHasClaimableGuest(Boolean(getStoredGuestToken()));
      return;
    }
    setHasClaimableGuest(false);
    void ensureGuestReady();
  }, [ensureGuestReady, viewer.isAuthenticated, viewer.mounted]);

  const navigateSearch = useCallback(
    (
      game: MiniGameSlug | null,
      tab: HubTab,
      mode: 'push' | 'replace',
    ) => {
      if (onNavigateSearch) {
        onNavigateSearch(
          game === null
            ? {}
            : {
                game,
                tab: tab === 'lobby' ? undefined : tab,
              },
          { replace: mode === 'replace' },
        );
      } else {
        syncMiniGameUrlSearch(game, tab, mode);
      }
    },
    [onNavigateSearch],
  );

  const handleSelectGame = useCallback(
    (slug: MiniGameSlug) => {
      setSelectedGame(slug);
      setActiveTab('lobby');
      setErrorMessage(null);
      navigateSearch(slug, 'lobby', 'push');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [navigateSearch],
  );

  const handleOpenGameLeaderboard = useCallback(
    (slug: MiniGameSlug) => {
      setSelectedGame(slug);
      setActiveTab('leaderboard');
      setErrorMessage(null);
      navigateSearch(slug, 'leaderboard', 'push');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [navigateSearch],
  );

  const handleBackToCatalog = useCallback(() => {
    setSelectedGame(null);
    setActiveTab('lobby');
    setErrorMessage(null);
    navigateSearch(null, 'lobby', 'push');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [navigateSearch]);

  const handleTabChange = useCallback(
    (tab: HubTab) => {
      setActiveTab(tab);
      if (selectedGame) {
        navigateSearch(selectedGame, tab, 'replace');
      }
    },
    [navigateSearch, selectedGame],
  );

  const handleClaimGuest = useCallback(async () => {
    if (!viewer.isAuthenticated || claimingGuest) return;
    setClaimingGuest(true);
    setErrorMessage(null);
    const res = await claimGuestSession({ authToken: viewer.token });
    if (res.claimed) {
      setHasClaimableGuest(false);
      setClaimNotice(
        res.mergedGames && res.mergedGames > 0
          ? `Đã gộp thành công ${res.mergedGames} trận đấu Khách (Tỷ Phú, Gunny II, UNO HD, Mèo Nổ HD, Đặt Boom HD, Cờ Cá Ngựa HD & Bầu Cua 3D) vào tài khoản!`
          : 'Đã gộp thành tích Khách vào tài khoản chính thức của bạn!',
      );
      bumpLeaderboard();
    } else if (res.error) {
      setErrorMessage(`Không thể gộp phiên Khách: ${res.error}`);
    }
    setClaimingGuest(false);
  }, [bumpLeaderboard, claimingGuest, viewer.isAuthenticated, viewer.token]);

  const handleRenameGuest = useCallback(async (newName: string) => {
    setErrorMessage(null);
    const res = await updateGuestProfile(newName);
    setGuestProfile(res.profile);
    if (res.error && !res.offline) setErrorMessage(res.error);
  }, []);

  const { gunnyAvatar, gunnyWeapon, handleJoinGunnyOnline } = gunny;
  const { handleJoinUnoOnline } = uno;
  const { handleJoinKittensOnline } = kittens;
  const { handleJoinBomberOnline } = bomber;
  const { handleJoinLudoOnlineRoom } = ludo;
  const { handleJoinBauCuaOnlineRoom } = baucua;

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
  };

  // Sync selected game whenever TanStack Router search updates (Logo click or Back/Forward)
  useEffect(() => {
    const nextKey = `${initialGame ?? ''}|${initialRoom ?? ''}|${initialTab ?? ''}`;
    if (prevRouteKeyRef.current === nextKey) return;
    const [prevGamePart = '', prevRoomPart = ''] =
      prevRouteKeyRef.current.split('|');
    prevRouteKeyRef.current = nextKey;
    const resolved = resolveArcadeHomeSearch({
      game: initialGame,
      room: initialRoom,
      tab: initialTab,
    });
    const prevResolved = resolveArcadeHomeSearch({
      game: prevGamePart || undefined,
      room: prevRoomPart || undefined,
    });
    const gameChanged = prevResolved.selectedGame !== resolved.selectedGame;
    if (gameChanged) {
      closeActiveSessionsRef.current();
    }
    setSelectedGame(resolved.selectedGame);
    setActiveTab(resolved.tab ?? 'lobby');
    setErrorMessage(null);
    if (typeof window !== 'undefined' && gameChanged) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [initialGame, initialRoom, initialTab]);

  // Fallback popstate listener when mounted without router-driven onNavigateSearch
  useEffect(() => {
    if (onNavigateSearch || typeof window === 'undefined') return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const resolved = resolveArcadeHomeSearch({
        game: params.get('game') ?? undefined,
        room: params.get('room') ?? undefined,
        tab: params.get('tab') ?? undefined,
      });
      closeActiveSessionsRef.current();
      setSelectedGame(resolved.selectedGame);
      setActiveTab(resolved.tab ?? 'lobby');
      setErrorMessage(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [onNavigateSearch]);

  // URL Deep-Link Initialization (`?game=baucua|ludo|bomber|kittens|uno|gunny|monopoly`, `?room=CODE`, `?tab=...`)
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
    if (normalized.room && !deepLinkJoinedRef.current) {
      deepLinkJoinedRef.current = true;
      const targetGame = normalized.selectedGame ?? 'monopoly';
      void (async () => {
        await ensureGuestReady();
        if (targetGame === 'gunny') {
          await handleJoinGunnyOnline(
            normalized.room as string,
            gunnyWeapon,
            gunnyAvatar,
          );
        } else if (targetGame === 'uno') {
          await handleJoinUnoOnline(normalized.room as string);
        } else if (targetGame === 'kittens') {
          await handleJoinKittensOnline(normalized.room as string);
        } else if (targetGame === 'bomber') {
          await handleJoinBomberOnline(normalized.room as string);
        } else if (targetGame === 'ludo') {
          await handleJoinLudoOnlineRoom(normalized.room as string);
        } else if (targetGame === 'baucua') {
          await handleJoinBauCuaOnlineRoom(normalized.room as string);
        } else {
          await handleJoinOnlineRoom(normalized.room as string, 'nonla');
        }
      })();
    }
  }, [
    ensureGuestReady,
    gunnyAvatar,
    gunnyWeapon,
    handleJoinBauCuaOnlineRoom,
    handleJoinBomberOnline,
    handleJoinGunnyOnline,
    handleJoinKittensOnline,
    handleJoinLudoOnlineRoom,
    handleJoinOnlineRoom,
    handleJoinUnoOnline,
    initialGame,
    initialRoom,
    initialTab,
    viewer.mounted,
  ]);

  const inAnyActiveArena = Boolean(
    inMonopolyArena ||
      gunny.inGunnyArena ||
      uno.inUnoArena ||
      kittens.inKittensArena ||
      bomber.inBomberArena ||
      ludo.inLudoArena ||
      baucua.inBauCuaArena,
  );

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
            initialCameraMode={preferredCameraMode}
            onCameraModePersist={handleSelectCameraMode}
            onLeaveToHub={handleLeaveMonopolyToHub}
            onDeleteRoom={() => void handleDeleteMonopolyLobby()}
            onRoomClosed={handleMonopolyRoomClosed}
            onRoomLifecycleChange={handleMonopolyLifecycleChange}
            onPlayAgain={() => void handleMonopolyPlayAgain()}
            onFollowRematch={(rematchRoomId) =>
              void handleFollowMonopolyRematch(rematchRoomId)
            }
          />
        </Suspense>
      ) : gunny.inGunnyWaitingLobby && gunny.activeGunnyRoom ? (
        <GunnyWaitingLobby
          room={gunny.activeGunnyRoom}
          myActorId={gunny.gunnyRoomMyActorId}
          starting={busyAction === 'gunny_start'}
          updatingLoadout={gunny.updatingGunnyLoadout}
          deletingRoom={gunny.deletingGunnyRoom}
          onUpdateLoadout={(patch) =>
            void gunny.handleUpdateGunnyLobbyLoadout(patch)
          }
          onStartMatch={(opts) => void gunny.handleStartGunnyLobbyMatch(opts)}
          onLeaveRoom={() => void gunny.handleLeaveGunnyLobby()}
          onDeleteRoom={() => void gunny.handleDeleteGunnyLobby()}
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
      ) : uno.inUnoWaitingLobby && uno.activeUnoRoom ? (
        <UnoWaitingLobby
          room={uno.activeUnoRoom}
          myActorId={uno.unoRoomMyActorId}
          starting={busyAction === 'uno_start'}
          updatingConfig={uno.updatingUnoConfig}
          deletingRoom={uno.deletingUnoRoom}
          onUpdateConfig={(patch) => void uno.handleUpdateUnoLobbyConfig(patch)}
          onStartMatch={() => void uno.handleStartUnoLobbyMatch()}
          onLeaveRoom={() => void uno.handleLeaveUnoLobby()}
          onDeleteRoom={() => void uno.handleDeleteUnoLobby()}
        />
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
      ) : kittens.inKittensWaitingLobby && kittens.activeKittensRoom ? (
        <KittensWaitingLobby
          room={kittens.activeKittensRoom}
          myActorId={kittens.kittensRoomMyActorId}
          starting={busyAction === 'kittens_start'}
          updatingConfig={kittens.updatingKittensConfig}
          deletingRoom={kittens.deletingKittensRoom}
          onUpdateConfig={(patch) =>
            void kittens.handleUpdateKittensLobbyConfig(patch)
          }
          onStartMatch={() => void kittens.handleStartKittensLobbyMatch()}
          onLeaveRoom={() => void kittens.handleLeaveKittensLobby()}
          onDeleteRoom={() => void kittens.handleDeleteKittensLobby()}
        />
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
      ) : bomber.inBomberWaitingLobby && bomber.activeBomberRoom ? (
        <BomberWaitingLobby
          room={bomber.activeBomberRoom}
          myActorId={bomber.bomberRoomMyActorId}
          starting={busyAction === 'bomber_start'}
          updatingConfig={bomber.updatingBomberConfig}
          deletingRoom={bomber.deletingBomberRoom}
          onUpdateConfig={(patch) =>
            void bomber.handleUpdateBomberLobbyConfig(patch)
          }
          onStartMatch={() => void bomber.handleStartBomberLobbyMatch()}
          onLeaveRoom={() => void bomber.handleLeaveBomberLobby()}
          onDeleteRoom={() => void bomber.handleDeleteBomberLobby()}
        />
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
      ) : ludo.inLudoWaitingLobby && ludo.activeLudoRoom ? (
        <LudoWaitingLobby
          room={ludo.activeLudoRoom}
          myActorId={ludo.ludoMyActorId}
          starting={busyAction === 'ludo_start'}
          updatingConfig={ludo.updatingLudoConfig}
          deletingRoom={ludo.deletingLudoRoom}
          onUpdateConfig={(patch) => void ludo.handleUpdateLudoLobbyConfig(patch)}
          onStartMatch={() => void ludo.handleStartLudoLobbyMatch()}
          onLeaveRoom={() => void ludo.handleLeaveLudoLobby()}
          onDeleteRoom={() => void ludo.handleDeleteLudoLobby()}
        />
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
      ) : baucua.inBauCuaWaitingLobby && baucua.activeBauCuaRoom ? (
        <BauCuaWaitingLobby
          room={baucua.activeBauCuaRoom}
          myActorId={baucua.bauCuaMyActorId}
          starting={busyAction === 'baucua_start'}
          updatingConfig={baucua.updatingBauCuaConfig}
          deletingRoom={baucua.deletingBauCuaRoom}
          onUpdateConfig={(patch) =>
            void baucua.handleUpdateBauCuaLobbyConfig(patch)
          }
          onStartMatch={() => void baucua.handleStartBauCuaLobbyMatch()}
          onLeaveRoom={() => void baucua.handleLeaveBauCuaLobby()}
          onDeleteRoom={() => void baucua.handleDeleteBauCuaLobby()}
        />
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
      ) : (
        <div className="space-y-5">
          <SharedIdentityBar
            activeGame={selectedGame}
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
              authToken={viewer.token}
              isAuthenticated={viewer.isAuthenticated}
              username={viewer.username}
              guestProfile={guestProfile}
              leaderboardRefreshKey={leaderboardRefreshKey}
              initialView={activeTab === 'leaderboard' ? 'leaderboard' : 'games'}
            />
          ) : (
            <div className="space-y-4">
              <ArcadeGameTopBar
                activeGame={selectedGame}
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
                preferredCameraMode={preferredCameraMode}
                onSelectCameraMode={handleSelectCameraMode}
                monopoly={monopoly}
                gunny={gunny}
                uno={uno}
                kittens={kittens}
                bomber={bomber}
                ludo={ludo}
                baucua={baucua}
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default MiniGamePage;
