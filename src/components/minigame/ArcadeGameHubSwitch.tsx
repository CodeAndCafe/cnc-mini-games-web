'use client';

import React from 'react';

import { isBoardGameSlug } from '@/lib/minigame/board/boardTypes';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import type { MiniGameSlug } from '@/lib/minigame/registry';

import { MonopolyCameraRibbon } from '@/components/minigame/ArcadeHeaderBar';
import { BauCuaHubView } from '@/components/minigame/baucua/BauCuaHubView';
import type { useBauCuaSession } from '@/components/minigame/baucua/useBauCuaSession';
import { BoardGameHubView } from '@/components/minigame/board/BoardGameHubView';
import type { useBoardGameSession } from '@/components/minigame/board/useBoardGameSession';
import { BomberHubView } from '@/components/minigame/bomber/BomberHubView';
import type { useBomberSession } from '@/components/minigame/bomber/useBomberSession';
import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import type { useGunnySession } from '@/components/minigame/gunny/useGunnySession';
import { KittensHubView } from '@/components/minigame/kittens/KittensHubView';
import type { useKittensSession } from '@/components/minigame/kittens/useKittensSession';
import { LudoHubView } from '@/components/minigame/ludo/LudoHubView';
import type { useLudoSession } from '@/components/minigame/ludo/useLudoSession';
import { type HubTab, MiniGameHub } from '@/components/minigame/MiniGameHub';
import type { MonopolyCameraMode } from '@/components/minigame/monopoly/MonopolyGameShell';
import type { useMonopolySession } from '@/components/minigame/monopoly/useMonopolySession';
import { SkyGardenHubView } from '@/components/minigame/skygarden/SkyGardenHubView';
import type { useSkyGardenSession } from '@/components/minigame/skygarden/useSkyGardenSession';
import { UnoHubView } from '@/components/minigame/uno/UnoHubView';
import type { useUnoSession } from '@/components/minigame/uno/useUnoSession';

export interface ArcadeGameHubSwitchProps {
  selectedGame: MiniGameSlug;
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId: string | null;
  guestProfile: GuestProfile | null;
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  preferredCameraMode: MonopolyCameraMode;
  onSelectCameraMode: (mode: MonopolyCameraMode) => void;
  monopoly: Pick<
    ReturnType<typeof useMonopolySession>,
    | 'handleStartSoloBot'
    | 'handleCreateOnlineRoom'
    | 'handleJoinOnlineRoom'
    | 'handleQuickJoinMonopoly'
  >;
  gunny: ReturnType<typeof useGunnySession>;
  uno: ReturnType<typeof useUnoSession>;
  kittens: ReturnType<typeof useKittensSession>;
  bomber: ReturnType<typeof useBomberSession>;
  ludo: ReturnType<typeof useLudoSession>;
  baucua: ReturnType<typeof useBauCuaSession>;
  skygarden: ReturnType<typeof useSkyGardenSession>;
  board: ReturnType<typeof useBoardGameSession>;
}

export function ArcadeGameHubSwitch({
  selectedGame,
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  busyAction,
  leaderboardRefreshKey,
  lobbyRefreshTrigger,
  preferredCameraMode,
  onSelectCameraMode,
  monopoly,
  gunny,
  uno,
  kittens,
  bomber,
  ludo,
  baucua,
  skygarden,
  board,
}: ArcadeGameHubSwitchProps) {
  const sharedProps = {
    activeTab,
    onTabChange,
    isAuthenticated,
    authToken,
    username,
    viewerIdentityId,
    guestProfile,
    busyAction,
    leaderboardRefreshKey,
    lobbyRefreshTrigger,
  };

  if (selectedGame === 'gunny') {
    return (
      <GunnyHubView
        {...sharedProps}
        selectedWeapon={gunny.gunnyWeapon}
        selectedAvatar={gunny.gunnyAvatar}
        onSelectWeapon={gunny.setGunnyWeapon}
        onSelectAvatar={gunny.setGunnyAvatar}
        onLaunchSolo={(cfg) => void gunny.handleLaunchGunnySolo(cfg)}
        onLaunchBoss={(cfg) => void gunny.handleLaunchGunnyBoss(cfg)}
        onCreateOnlineRoom={(cfg) => void gunny.handleCreateGunnyOnline(cfg)}
        onJoinOnlineRoom={(code, wpn, av, pwd) =>
          void gunny.handleJoinGunnyOnline(code, wpn, av, pwd)
        }
        onQuickJoinOnline={() => void gunny.handleQuickJoinGunny()}
      />
    );
  }

  if (selectedGame === 'uno') {
    return (
      <UnoHubView
        {...sharedProps}
        selectedAvatar={uno.unoAvatar}
        selectedTheme={uno.unoTheme}
        onSelectAvatar={uno.setUnoAvatar}
        onSelectTheme={uno.setUnoTheme}
        onLaunchSolo={(cfg) => void uno.handleLaunchUnoSolo(cfg)}
        onCreateOnlineRoom={(cfg) => void uno.handleCreateUnoOnline(cfg)}
        onJoinOnlineRoom={(code, av, pwd) =>
          void uno.handleJoinUnoOnline(code, av, pwd)
        }
        onQuickJoinOnline={() => void uno.handleQuickJoinUno()}
      />
    );
  }

  if (selectedGame === 'kittens') {
    return (
      <KittensHubView
        {...sharedProps}
        selectedAvatar={kittens.kittensAvatar}
        selectedTheme={kittens.kittensTheme}
        onSelectAvatar={kittens.setKittensAvatar}
        onSelectTheme={kittens.setKittensTheme}
        onLaunchSolo={(cfg) => void kittens.handleLaunchKittensSolo(cfg)}
        onCreateOnlineRoom={(cfg) =>
          void kittens.handleCreateKittensOnline(cfg)
        }
        onJoinOnlineRoom={(code, av, pwd) =>
          void kittens.handleJoinKittensOnline(code, av, pwd)
        }
        onQuickJoinOnline={() => void kittens.handleQuickJoinKittens()}
      />
    );
  }

  if (selectedGame === 'bomber') {
    return (
      <BomberHubView
        {...sharedProps}
        selectedCharacter={bomber.bomberCharacter}
        onSelectCharacter={bomber.setBomberCharacter}
        onLaunchCampaign={(req) => void bomber.handleLaunchBomberCampaign(req)}
        onLaunchAiBattle={(req) => void bomber.handleLaunchBomberAiBattle(req)}
        onCreateOnlineRoom={(req) => void bomber.handleCreateBomberOnline(req)}
        onJoinOnlineRoom={(code, ch, pwd) =>
          void bomber.handleJoinBomberOnline(code, ch, pwd)
        }
        onQuickJoinOnline={() => void bomber.handleQuickJoinBomber()}
      />
    );
  }

  if (selectedGame === 'ludo') {
    return (
      <LudoHubView
        {...sharedProps}
        selectedTheme={ludo.ludoTheme}
        onSelectTheme={ludo.setLudoTheme}
        selectedCameraMode={ludo.ludoCameraMode}
        onSelectCameraMode={ludo.setLudoCameraMode}
        onLaunchSolo={(req) => void ludo.handleLaunchLudoSolo(req)}
        onCreateOnlineRoom={(req) =>
          void ludo.handleCreateLudoOnlineRoom(req)
        }
        onJoinOnlineRoom={(code, pwd) =>
          void ludo.handleJoinLudoOnlineRoom(code, pwd)
        }
        onQuickJoinOnline={() => void ludo.handleQuickJoinLudo()}
      />
    );
  }

  if (selectedGame === 'baucua') {
    return (
      <BauCuaHubView
        {...sharedProps}
        onLaunchSolo={(req) => void baucua.handleLaunchBauCuaSolo(req)}
        onCreateOnlineRoom={(req) =>
          void baucua.handleCreateBauCuaOnlineRoom(req)
        }
        onJoinOnlineRoom={(code, pwd) =>
          void baucua.handleJoinBauCuaOnlineRoom(code, pwd)
        }
        onQuickJoinOnline={() => void baucua.handleQuickJoinBauCua()}
      />
    );
  }

  if (selectedGame === 'skygarden') {
    return (
      <SkyGardenHubView
        {...sharedProps}
        onLaunchSolo={(req) => void skygarden.handleLaunchSkyGardenSolo(req)}
        onCreateOnlineRoom={(req) =>
          void skygarden.handleCreateSkyGardenOnlineRoom(req)
        }
        onJoinOnlineRoom={(code, pwd) =>
          void skygarden.handleJoinSkyGardenOnlineRoom(code, pwd)
        }
        onQuickJoinOnline={() => void skygarden.handleQuickJoinSkyGarden()}
      />
    );
  }

  if (isBoardGameSlug(selectedGame)) {
    return (
      <BoardGameHubView
        {...sharedProps}
        game={selectedGame}
        selectedTheme={board.preferredThemes[selectedGame]}
        onSelectTheme={(themeId) => board.setPreferredTheme(selectedGame, themeId)}
        onLaunchSolo={(req) => void board.handleLaunchBoardSolo(req)}
        onCreateOnlineRoom={(req) => void board.handleCreateBoardOnline(req)}
        onJoinOnlineRoom={(code, pwd) =>
          void board.handleJoinBoardOnline(selectedGame, code, pwd)
        }
        onQuickJoinOnline={() => void board.handleQuickJoinBoard(selectedGame)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <MonopolyCameraRibbon
        preferredCameraMode={preferredCameraMode}
        onSelectCameraMode={onSelectCameraMode}
      />
      <MiniGameHub
        {...sharedProps}
        onStartSoloBot={(cfg) => void monopoly.handleStartSoloBot(cfg)}
        onCreateOnlineRoom={(cfg) => void monopoly.handleCreateOnlineRoom(cfg)}
        onJoinOnlineRoom={(code, token, pwd) =>
          void monopoly.handleJoinOnlineRoom(code, token, pwd)
        }
        onQuickJoinOnline={(token) =>
          void monopoly.handleQuickJoinMonopoly(token)
        }
      />
    </div>
  );
}
