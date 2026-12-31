'use client';

import { useCallback, useEffect } from 'react';

import {
  claimGuestSession,
  updateGuestProfile,
} from '@/lib/minigame/monopoly/api';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import {
  type MiniGameSlug,
  isAuthRequiredMiniGame,
  resolveArcadeHomeSearch,
} from '@/lib/minigame/registry';
import type { ArcadeMyRoomItem } from '@/lib/minigame/shared/lobbyApi';
import { shouldCloseSessionsOnGameSync } from '@/lib/minigame/shared/roomFormatting';

import { syncMiniGameUrlSearch } from '@/components/minigame/ArcadeHeaderBar';
import type { HubTab } from '@/components/minigame/MiniGameHub';

export interface UseMiniGamePageRoutingParams {
  initialGame?: MiniGameSlug;
  initialTab?: HubTab;
  initialRoom?: string;
  selectedGame: MiniGameSlug | null;
  setSelectedGame: (slug: MiniGameSlug | null) => void;
  setActiveTab: (tab: HubTab) => void;
  setErrorMessage: (msg: string | null) => void;
  setGuestProfile: (profile: GuestProfile | null) => void;
  setHasClaimableGuest: (v: boolean) => void;
  setClaimingGuest: (v: boolean) => void;
  setClaimNotice: (msg: string | null) => void;
  claimingGuest: boolean;
  viewerMounted: boolean;
  isAuthenticated: boolean;
  authToken?: string;
  bumpLeaderboard: () => void;
  onNavigateSearch?: (
    next: { game?: MiniGameSlug; tab?: HubTab; room?: string },
    opts?: { replace?: boolean },
  ) => void;
  prevRouteKeyRef: React.MutableRefObject<string>;
  lastJoinedDeepLinkRef: React.MutableRefObject<string | null>;
  closeActiveSessions: () => void;
  joinRoomBySlug: (targetGame: MiniGameSlug, roomCode: string) => Promise<void>;
}

/**
 * Shared URL navigation, guest claim/rename, and deep-link route-sync helpers
 * extracted from MiniGamePage.tsx so the shell stays compact (<= 820L).
 */
export function useMiniGamePageRouting({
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
  viewerMounted,
  isAuthenticated,
  authToken,
  bumpLeaderboard,
  onNavigateSearch,
  prevRouteKeyRef,
  lastJoinedDeepLinkRef,
  closeActiveSessions,
  joinRoomBySlug,
}: UseMiniGamePageRoutingParams) {
  const navigateSearch = useCallback(
    (game: MiniGameSlug | null, tab: HubTab, mode: 'push' | 'replace') => {
      if (onNavigateSearch) {
        onNavigateSearch(
          game === null ? {} : { game, tab: tab === 'lobby' ? undefined : tab },
          { replace: mode === 'replace' },
        );
      } else {
        syncMiniGameUrlSearch(game, tab, mode);
      }
    },
    [onNavigateSearch],
  );

  const navigateCatalogView = useCallback(
    (slug: MiniGameSlug | null, tab: HubTab) => {
      lastJoinedDeepLinkRef.current = null;
      setSelectedGame(slug);
      setActiveTab(tab);
      setErrorMessage(null);
      navigateSearch(slug, tab, 'push');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [
      lastJoinedDeepLinkRef,
      navigateSearch,
      setActiveTab,
      setErrorMessage,
      setSelectedGame,
    ],
  );

  const handleSelectGame = useCallback(
    (slug: MiniGameSlug) => navigateCatalogView(slug, 'lobby'),
    [navigateCatalogView],
  );
  const handleOpenGameLeaderboard = useCallback(
    (slug: MiniGameSlug) => navigateCatalogView(slug, 'leaderboard'),
    [navigateCatalogView],
  );
  const handleBackToCatalog = useCallback(
    () => navigateCatalogView(null, 'lobby'),
    [navigateCatalogView],
  );
  const handleTabChange = useCallback(
    (tab: HubTab) => {
      setActiveTab(tab);
      if (selectedGame) navigateSearch(selectedGame, tab, 'replace');
    },
    [navigateSearch, selectedGame, setActiveTab],
  );

  const handleClaimGuest = useCallback(async () => {
    if (!isAuthenticated || claimingGuest) return;
    setClaimingGuest(true);
    setErrorMessage(null);
    const res = await claimGuestSession({ authToken });
    if (res.claimed) {
      setHasClaimableGuest(false);
      setClaimNotice(
        res.mergedGames && res.mergedGames > 0
          ? `Đã gộp thành công ${res.mergedGames} trận đấu Khách vào tài khoản!`
          : 'Đã gộp thành tích Khách vào tài khoản chính thức của bạn!',
      );
      bumpLeaderboard();
    } else if (res.error) {
      setErrorMessage(`Không thể gộp phiên Khách: ${res.error}`);
    }
    setClaimingGuest(false);
  }, [
    authToken,
    bumpLeaderboard,
    claimingGuest,
    isAuthenticated,
    setClaimNotice,
    setClaimingGuest,
    setErrorMessage,
    setHasClaimableGuest,
  ]);

  const handleRenameGuest = useCallback(
    async (newName: string) => {
      setErrorMessage(null);
      const res = await updateGuestProfile(newName);
      setGuestProfile(res.profile);
      if (res.error && !res.offline) setErrorMessage(res.error);
    },
    [setErrorMessage, setGuestProfile],
  );

  const handleRejoinMyRoom = useCallback(
    (item: ArcadeMyRoomItem) => {
      prevRouteKeyRef.current = `${item.game}|${item.roomCode}|`;
      lastJoinedDeepLinkRef.current = `${item.game}:${item.roomCode}`;
      setSelectedGame(item.game);
      setActiveTab('lobby');
      setErrorMessage(null);
      if (onNavigateSearch) {
        onNavigateSearch(
          { game: item.game, room: item.roomCode },
          { replace: false },
        );
      }
      void joinRoomBySlug(item.game, item.roomCode);
    },
    [
      joinRoomBySlug,
      lastJoinedDeepLinkRef,
      onNavigateSearch,
      prevRouteKeyRef,
      setActiveTab,
      setErrorMessage,
      setSelectedGame,
    ],
  );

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
    if (
      shouldCloseSessionsOnGameSync(
        prevResolved.selectedGame,
        resolved.selectedGame,
      )
    ) {
      closeActiveSessions();
    }
    if (!resolved.room) lastJoinedDeepLinkRef.current = null;
    setSelectedGame(resolved.selectedGame);
    setActiveTab(resolved.tab ?? 'lobby');
    setErrorMessage(null);
    if (typeof window !== 'undefined' && gameChanged) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (resolved.room && viewerMounted) {
      const targetGame = resolved.selectedGame ?? 'monopoly';
      if (isAuthenticated || !isAuthRequiredMiniGame(targetGame)) {
        const joinKey = `${targetGame}:${resolved.room}`;
        if (lastJoinedDeepLinkRef.current !== joinKey) {
          lastJoinedDeepLinkRef.current = joinKey;
          void joinRoomBySlug(targetGame, resolved.room);
        }
      }
    }
  }, [
    closeActiveSessions,
    initialGame,
    initialRoom,
    initialTab,
    isAuthenticated,
    joinRoomBySlug,
    lastJoinedDeepLinkRef,
    prevRouteKeyRef,
    setActiveTab,
    setErrorMessage,
    setSelectedGame,
    viewerMounted,
  ]);

  useEffect(() => {
    if (onNavigateSearch || typeof window === 'undefined') return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const resolved = resolveArcadeHomeSearch({
        game: params.get('game') ?? undefined,
        room: params.get('room') ?? undefined,
        tab: params.get('tab') ?? undefined,
      });
      closeActiveSessions();
      if (!resolved.room) lastJoinedDeepLinkRef.current = null;
      setSelectedGame(resolved.selectedGame);
      setActiveTab(resolved.tab ?? 'lobby');
      setErrorMessage(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (resolved.room) {
        const targetGame = resolved.selectedGame ?? 'monopoly';
        if (isAuthenticated || !isAuthRequiredMiniGame(targetGame)) {
          const joinKey = `${targetGame}:${resolved.room}`;
          if (lastJoinedDeepLinkRef.current !== joinKey) {
            lastJoinedDeepLinkRef.current = joinKey;
            void joinRoomBySlug(targetGame, resolved.room);
          }
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    closeActiveSessions,
    isAuthenticated,
    joinRoomBySlug,
    lastJoinedDeepLinkRef,
    onNavigateSearch,
    setActiveTab,
    setErrorMessage,
    setSelectedGame,
  ]);

  return {
    handleSelectGame,
    handleOpenGameLeaderboard,
    handleBackToCatalog,
    handleTabChange,
    handleClaimGuest,
    handleRenameGuest,
    handleRejoinMyRoom,
  };
}
