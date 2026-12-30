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
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import {
  ArcadeGameSwitcher,
  ArcadeNoticeBanners,
  BomberArenaSkeleton,
  GunnyArenaSkeleton,
  KittensArenaSkeleton,
  LudoArenaSkeleton,
  MonopolyArenaSkeleton,
  MonopolyCameraRibbon,
  SharedIdentityBar,
  syncMiniGameUrlSearch,
  UnoArenaSkeleton,
} from '@/components/minigame/ArcadeHeaderBar';
import { BomberHubView } from '@/components/minigame/bomber/BomberHubView';
import { BomberWaitingLobby } from '@/components/minigame/bomber/BomberWaitingLobby';
import { useBomberSession } from '@/components/minigame/bomber/useBomberSession';
import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { useGunnySession } from '@/components/minigame/gunny/useGunnySession';
import { KittensHubView } from '@/components/minigame/kittens/KittensHubView';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import { useKittensSession } from '@/components/minigame/kittens/useKittensSession';
import { LudoHubView } from '@/components/minigame/ludo/LudoHubView';
import { LudoWaitingLobby } from '@/components/minigame/ludo/LudoWaitingLobby';
import { useLudoSession } from '@/components/minigame/ludo/useLudoSession';
import { type HubTab, MiniGameHub } from '@/components/minigame/MiniGameHub';
import { useMonopolySession } from '@/components/minigame/monopoly/useMonopolySession';
import { UnoHubView } from '@/components/minigame/uno/UnoHubView';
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

export interface MiniGamePageProps {
  initialGame?: MiniGameSlug;
  initialTab?: HubTab;
  initialRoom?: string;
}

export function MiniGamePage({
  initialGame,
  initialTab,
  initialRoom,
}: MiniGamePageProps) {
  const viewer = useAuthViewer();

  const [activeGame, setActiveGame] = useState<MiniGameSlug>(
    initialGame ?? 'monopoly',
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

  // Extracted session hooks across all 5 games
  const {
    preferredCameraMode,
    activeRoom,
    activeOfflineState,
    monopolySessionId,
    monopolyReplaying,
    deletingMonopolyRoom,
    inMonopolyArena,
    handleSelectCameraMode,
    handleStartSoloBot,
    handleCreateOnlineRoom,
    handleJoinOnlineRoom,
    handleMonopolyPlayAgain,
    handleFollowMonopolyRematch,
    handleMonopolyLifecycleChange,
    handleLeaveMonopolyToHub,
    handleMonopolyRoomClosed,
    handleDeleteMonopolyLobby,
  } = useMonopolySession({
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

  const gunny = useGunnySession({
    authToken: viewer.token,
    viewerIdentityId,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const uno = useUnoSession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const kittens = useKittensSession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const bomber = useBomberSession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  const ludo = useLudoSession({
    authToken: viewer.token,
    isAuthenticated: viewer.isAuthenticated,
    username: viewer.username,
    viewerIdentityId,
    guestProfile,
    ensureGuestReady,
    setBusyAction,
    setErrorMessage,
    onRefreshLeaderboard: bumpLeaderboard,
  });

  // Identity Initialization (shared across all 6 games)
  useEffect(() => {
    if (!viewer.mounted) return;
    if (viewer.isAuthenticated) {
      setHasClaimableGuest(Boolean(getStoredGuestToken()));
      return;
    }
    setHasClaimableGuest(false);
    void ensureGuestReady();
  }, [ensureGuestReady, viewer.isAuthenticated, viewer.mounted]);

  const handleSwitchGame = useCallback(
    (slug: MiniGameSlug) => {
      setActiveGame(slug);
      setErrorMessage(null);
      syncMiniGameUrlSearch(slug, activeTab);
    },
    [activeTab],
  );

  const handleTabChange = useCallback(
    (tab: HubTab) => {
      setActiveTab(tab);
      syncMiniGameUrlSearch(activeGame, tab);
    },
    [activeGame],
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
          ? `Đã gộp thành công ${res.mergedGames} trận đấu Khách (Tỷ Phú, Gunny II, UNO HD, Mèo Nổ HD, Đặt Boom HD & Cờ Cá Ngựa HD) vào tài khoản!`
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

  // URL Deep-Link Initialization (`?game=ludo|bomber|kittens|uno|gunny|monopoly`, `?room=CODE`, `?tab=...`)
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
    const normalized = resolveMiniGameSearch({
      game: initialGame ?? params.get('game') ?? undefined,
      room: initialRoom ?? params.get('room') ?? undefined,
      tab: initialTab ?? params.get('tab') ?? undefined,
    });
    setActiveGame(normalized.game);
    if (normalized.tab) setActiveTab(normalized.tab);
    if (normalized.room && !deepLinkJoinedRef.current) {
      deepLinkJoinedRef.current = true;
      void (async () => {
        await ensureGuestReady();
        if (normalized.game === 'gunny') {
          await handleJoinGunnyOnline(
            normalized.room as string,
            gunnyWeapon,
            gunnyAvatar,
          );
        } else if (normalized.game === 'uno') {
          await handleJoinUnoOnline(normalized.room as string);
        } else if (normalized.game === 'kittens') {
          await handleJoinKittensOnline(normalized.room as string);
        } else if (normalized.game === 'bomber') {
          await handleJoinBomberOnline(normalized.room as string);
        } else if (normalized.game === 'ludo') {
          await handleJoinLudoOnlineRoom(normalized.room as string);
        } else {
          await handleJoinOnlineRoom(normalized.room as string, 'nonla');
        }
      })();
    }
  }, [
    ensureGuestReady,
    gunnyAvatar,
    gunnyWeapon,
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

  const resolvedPlayerName = viewer.isAuthenticated
    ? viewer.username || 'Thành viên'
    : guestProfile?.displayName || 'Xạ Thủ Khách';

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 py-5 sm:px-6 sm:py-7">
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
          onStartMatch={() => void gunny.handleStartGunnyLobbyMatch()}
          onLeaveRoom={() => void gunny.handleLeaveGunnyLobby()}
          onDeleteRoom={() => void gunny.handleDeleteGunnyLobby()}
        />
      ) : gunny.inGunnyArena ? (
        <Suspense fallback={<GunnyArenaSkeleton />}>
          <LazyGunnyGameShell
            key={`${gunny.activeGunnyRoom?.id ?? 'local'}-${gunny.gunnySessionId}`}
            mode={
              gunny.activeGunnyRoom?.mode ??
              gunny.activeGunnyLocal?.mode ??
              'solo_pvp'
            }
            initialState={gunny.activeGunnyRoom?.gameState ?? undefined}
            initialVerifiedResult={
              gunny.activeGunnyRoom?.verifiedResult ?? null
            }
            roomId={gunny.activeGunnyRoom?.id}
            roomCode={gunny.activeGunnyRoom?.roomCode}
            myPlayerId={gunny.gunnyRoomMyActorId ?? undefined}
            authToken={viewer.token}
            mapId={
              gunny.activeGunnyRoom?.mapId ??
              gunny.activeGunnyLocal?.mapId ??
              'bridge'
            }
            bossId={
              gunny.activeGunnyRoom?.bossId ?? gunny.activeGunnyLocal?.bossId
            }
            weaponId={
              gunny.gunnyRoomMyPlayer?.weaponId ??
              gunny.activeGunnyLocal?.weaponId ??
              gunny.gunnyWeapon
            }
            avatarId={
              gunny.gunnyRoomMyPlayer?.avatarId ??
              gunny.activeGunnyLocal?.avatarId ??
              gunny.gunnyAvatar
            }
            teamSize={gunny.gunnyTeamSize}
            botDifficulty={
              gunny.activeGunnyRoom?.botDifficulty ??
              gunny.activeGunnyLocal?.botDifficulty ??
              'medium'
            }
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
      ) : (
        <div className="space-y-5">
          <SharedIdentityBar
            activeGame={activeGame}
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

          <ArcadeGameSwitcher
            activeGame={activeGame}
            onSwitchGame={handleSwitchGame}
          />

          {activeGame === 'gunny' ? (
            <GunnyHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              viewerIdentityId={viewerIdentityId}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedWeapon={gunny.gunnyWeapon}
              selectedAvatar={gunny.gunnyAvatar}
              onSelectWeapon={gunny.setGunnyWeapon}
              onSelectAvatar={gunny.setGunnyAvatar}
              onLaunchSolo={(cfg) => void gunny.handleLaunchGunnySolo(cfg)}
              onLaunchBoss={(cfg) => void gunny.handleLaunchGunnyBoss(cfg)}
              onCreateOnlineRoom={(cfg) =>
                void gunny.handleCreateGunnyOnline(cfg)
              }
              onJoinOnlineRoom={(code, wpn, av) =>
                void gunny.handleJoinGunnyOnline(code, wpn, av)
              }
            />
          ) : activeGame === 'uno' ? (
            <UnoHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              viewerIdentityId={viewerIdentityId}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedAvatar={uno.unoAvatar}
              selectedTheme={uno.unoTheme}
              onSelectAvatar={uno.setUnoAvatar}
              onSelectTheme={uno.setUnoTheme}
              onLaunchSolo={(cfg) => void uno.handleLaunchUnoSolo(cfg)}
              onCreateOnlineRoom={(cfg) => void uno.handleCreateUnoOnline(cfg)}
              onJoinOnlineRoom={(code, av) =>
                void uno.handleJoinUnoOnline(code, av)
              }
            />
          ) : activeGame === 'kittens' ? (
            <KittensHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              viewerIdentityId={viewerIdentityId}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedAvatar={kittens.kittensAvatar}
              selectedTheme={kittens.kittensTheme}
              onSelectAvatar={kittens.setKittensAvatar}
              onSelectTheme={kittens.setKittensTheme}
              onLaunchSolo={(cfg) => void kittens.handleLaunchKittensSolo(cfg)}
              onCreateOnlineRoom={(cfg) =>
                void kittens.handleCreateKittensOnline(cfg)
              }
              onJoinOnlineRoom={(code, av) =>
                void kittens.handleJoinKittensOnline(code, av)
              }
            />
          ) : activeGame === 'bomber' ? (
            <BomberHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              viewerIdentityId={viewerIdentityId}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedCharacter={bomber.bomberCharacter}
              onSelectCharacter={bomber.setBomberCharacter}
              onLaunchCampaign={(req) =>
                void bomber.handleLaunchBomberCampaign(req)
              }
              onLaunchAiBattle={(req) =>
                void bomber.handleLaunchBomberAiBattle(req)
              }
              onCreateOnlineRoom={(req) =>
                void bomber.handleCreateBomberOnline(req)
              }
              onJoinOnlineRoom={(code, ch) =>
                void bomber.handleJoinBomberOnline(code, ch)
              }
            />
          ) : activeGame === 'ludo' ? (
            <LudoHubView
              activeTab={activeTab}
              onTabChange={handleTabChange}
              isAuthenticated={viewer.isAuthenticated}
              authToken={viewer.token}
              username={viewer.username}
              viewerIdentityId={viewerIdentityId}
              guestProfile={guestProfile}
              busyAction={busyAction}
              leaderboardRefreshKey={leaderboardRefreshKey}
              selectedTheme={ludo.ludoTheme}
              onSelectTheme={ludo.setLudoTheme}
              onLaunchSolo={(req) => void ludo.handleLaunchLudoSolo(req)}
              onCreateOnlineRoom={(req) =>
                void ludo.handleCreateLudoOnlineRoom(req)
              }
              onJoinOnlineRoom={(code) =>
                void ludo.handleJoinLudoOnlineRoom(code)
              }
            />
          ) : (
            <div className="space-y-4">
              <MonopolyCameraRibbon
                preferredCameraMode={preferredCameraMode}
                onSelectCameraMode={handleSelectCameraMode}
              />
              <MiniGameHub
                activeTab={activeTab}
                onTabChange={handleTabChange}
                isAuthenticated={viewer.isAuthenticated}
                authToken={viewer.token}
                username={viewer.username}
                viewerIdentityId={viewerIdentityId}
                guestProfile={guestProfile}
                busyAction={busyAction}
                leaderboardRefreshKey={leaderboardRefreshKey}
                onStartSoloBot={(cfg) => void handleStartSoloBot(cfg)}
                onCreateOnlineRoom={(cfg) => void handleCreateOnlineRoom(cfg)}
                onJoinOnlineRoom={(code, token) =>
                  void handleJoinOnlineRoom(code, token)
                }
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default MiniGamePage;
