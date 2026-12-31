import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  BAU_CUA_ASSETS,
  BAU_CUA_MODE_LIST,
} from '@/lib/minigame/baucua/rules';
import type { BauCuaRoomSnapshot } from '@/lib/minigame/baucua/types';
import { BOMBER_CHARACTER_LIST } from '@/lib/minigame/bomber/characters';
import { BOMBER_STAGES } from '@/lib/minigame/bomber/stages';
import type { BomberRoomSnapshot } from '@/lib/minigame/bomber/types';
import { createGunnyMatch } from '@/lib/minigame/gunny/engine';
import { GUNNY_BOSS_LIST, GUNNY_MAP_LIST } from '@/lib/minigame/gunny/maps';
import type { GunnyRoomSnapshot } from '@/lib/minigame/gunny/types';
import {
  GUNNY_AVATAR_LIST,
  GUNNY_ITEM_LIST,
  GUNNY_WEAPON_LIST,
} from '@/lib/minigame/gunny/weapons';
import {
  type KittensRoomSnapshot,
  createKittensMatch,
  KITTENS_AVATAR_LIST,
  KITTENS_MODE_LIST,
  KITTENS_POSTER_URL,
  KITTENS_TABLE_THEME_LIST,
} from '@/lib/minigame/kittens';
import {
  LUDO_MODE_LIST,
  LUDO_THEME_LIST,
} from '@/lib/minigame/ludo/themes';
import type { LudoRoomSnapshot } from '@/lib/minigame/ludo/types';
import {
  AUTH_REQUIRED_MINIGAME_SLUGS,
  buildMiniGameShareUrl,
  MINIGAME_BY_SLUG,
  MINIGAME_CATALOG,
  PUBLIC_MINIGAME_CATALOG,
  resolveArcadeHomeSearch,
  resolveMiniGameSearch,
} from '@/lib/minigame/registry';
import {
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_LIST,
} from '@/lib/minigame/skygarden/catalog';
import type { SkyGardenRoomSnapshot } from '@/lib/minigame/skygarden/types';
import {
  getDefaultUnoRules,
  UNO_AVATAR_LIST,
  UNO_MODE_LIST,
  UNO_POSTER_URL,
  UNO_TABLE_THEME_LIST,
} from '@/lib/minigame/uno/decks';
import type { UnoRoomSnapshot } from '@/lib/minigame/uno/types';

import { ArcadeCatalogHome } from '@/components/minigame/ArcadeCatalogHome';
import { ArcadeGameTopBar } from '@/components/minigame/ArcadeGameTopBar';
import { ArcadeMemberGateCard } from '@/components/minigame/ArcadeHeaderBar';
import { BauCuaHubView } from '@/components/minigame/baucua/BauCuaHubView';
import { BauCuaLeaderboardPanel } from '@/components/minigame/baucua/BauCuaLeaderboardPanel';
import { BauCuaWaitingLobby } from '@/components/minigame/baucua/BauCuaWaitingLobby';
import { BomberHubView } from '@/components/minigame/bomber/BomberHubView';
import { BomberLeaderboardPanel } from '@/components/minigame/bomber/BomberLeaderboardPanel';
import { BomberWaitingLobby } from '@/components/minigame/bomber/BomberWaitingLobby';
import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import { GunnyTopBar } from '@/components/minigame/gunny/GunnyHud';
import { GunnyLeaderboardPanel } from '@/components/minigame/gunny/GunnyLeaderboardPanel';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { KittensHubView } from '@/components/minigame/kittens/KittensHubView';
import { KittensLeaderboardPanel } from '@/components/minigame/kittens/KittensLeaderboardPanel';
import { KittensTargetPickerModal } from '@/components/minigame/kittens/KittensModals';
import { KittensTableStage } from '@/components/minigame/kittens/KittensTableStage';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import { LudoHubView } from '@/components/minigame/ludo/LudoHubView';
import { LudoLeaderboardPanel } from '@/components/minigame/ludo/LudoLeaderboardPanel';
import { LudoWaitingLobby } from '@/components/minigame/ludo/LudoWaitingLobby';
import { MiniGameHub } from '@/components/minigame/MiniGameHub';
import { MonopolyWaitingLobby } from '@/components/minigame/monopoly/MonopolyWaitingLobby';
import { RulesEncyclopedia } from '@/components/minigame/RulesEncyclopedia';
import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';
import { LeaderboardMyRankCard } from '@/components/minigame/shared/LeaderboardPrimitives';
import { SkyGardenHubView } from '@/components/minigame/skygarden/SkyGardenHubView';
import { SkyGardenLeaderboardPanel } from '@/components/minigame/skygarden/SkyGardenLeaderboardPanel';
import { SkyGardenWaitingLobby } from '@/components/minigame/skygarden/SkyGardenWaitingLobby';
import { UnoHubView } from '@/components/minigame/uno/UnoHubView';
import { UnoLeaderboardPanel } from '@/components/minigame/uno/UnoLeaderboardPanel';
import { UnoWaitingLobby } from '@/components/minigame/uno/UnoWaitingLobby';

function flattenKeys(
  obj: Record<string, unknown>,
  prefix = '',
  out: string[] = [],
): string[] {
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenKeys(v as Record<string, unknown>, next, out);
    } else {
      out.push(next);
    }
  }
  return out.sort();
}

const OWNED_NON_TEST_FILES = [
  'src/lib/minigame/registry.ts',
  'src/lib/minigame/shared/rankTier.ts',
  'src/lib/minigame/shared/arcadeLeaderboardApi.ts',
  'src/lib/minigame/shared/lobbyApi.ts',
  'src/lib/minigame/shared/roomFormatting.ts',
  'src/lib/minigame/shared/useArcadeLobbySummary.ts',
  'src/lib/minigame/shared/useCopyFeedback.ts',
  'src/lib/minigame/monopoly/leaderboardAdapter.ts',
  'src/lib/winter-season.ts',
  'src/components/winter-snowfall-throttle.ts',
  'src/components/WinterSnowfall.tsx',
  'src/components/minigame/shared/ArenaFullscreenButton.tsx',
  'src/components/minigame/shared/LeaderboardBadges.tsx',
  'src/components/minigame/shared/LeaderboardPrimitives.tsx',
  'src/components/minigame/shared/LeaderboardRankedList.tsx',
  'src/components/minigame/shared/OnlineLobbyPanel.tsx',
  'src/components/minigame/shared/WaitingRoomShell.tsx',
  'src/components/minigame/ArcadeWaitingLobbySwitch.tsx',
  'src/styles/arcade-responsive.css',
  'src/components/minigame/monopoly/board/monopoly-responsive.css',
  'src/components/minigame/gunny/gunny-responsive.css',
  'src/components/minigame/uno/uno-responsive.css',
  'src/components/minigame/kittens/kittens-responsive.css',
  'src/components/minigame/baucua/baucua-responsive.css',
  'src/components/minigame/ArcadeGlobalLeaderboard.tsx',
  'src/routes/mini-game.tsx',
  'src/components/minigame/ArcadeArenaSkeletons.tsx',
  'src/components/minigame/ArcadeCatalogHome.tsx',
  'src/components/minigame/ArcadeGameHubSwitch.tsx',
  'src/components/minigame/ArcadeGameTopBar.tsx',
  'src/components/minigame/ArcadeHeaderBar.tsx',
  'src/components/minigame/MiniGamePage.tsx',
  'src/components/minigame/MiniGameHub.tsx',
  'src/components/minigame/LeaderboardPanel.tsx',
  'src/components/minigame/RulesEncyclopedia.tsx',
  'src/lib/minigame/gunny/types.ts',
  'src/lib/minigame/gunny/bossCatalog.ts',
  'src/lib/minigame/gunny/bossModes.ts',
  'src/lib/minigame/gunny/bossShared.ts',
  'src/lib/minigame/gunny/bossMathias.ts',
  'src/lib/minigame/gunny/bossStages.ts',
  'src/lib/minigame/gunny/bosses.ts',
  'src/lib/minigame/gunny/matchSetup.ts',
  'src/lib/minigame/gunny/engine.ts',
  'src/lib/minigame/gunny/maps.ts',
  'src/lib/minigame/gunny/combat.ts',
  'src/lib/minigame/gunny/items.ts',
  'src/lib/minigame/gunny/backendAdapter.ts',
  'src/lib/minigame/gunny/backendEventAdapter.ts',
  'src/lib/minigame/gunny/api.ts',
  'src/lib/minigame/gunny/soundFx.ts',
  'src/lib/minigame/verifier/verifyGunny.ts',
  'src/components/minigame/gunny/GunnyBossVfx.ts',
  'src/components/minigame/gunny/GunnyCanvasRenderer.tsx',
  'src/components/minigame/gunny/GunnyParticles.tsx',
  'src/components/minigame/gunny/gunnyRehearsal.ts',
  'src/components/minigame/gunny/GunnyItemBar.tsx',
  'src/components/minigame/gunny/GunnyShotPlayer.ts',
  'src/components/minigame/gunny/GunnyStage.ts',
  'src/components/minigame/gunny/GunnyTerrainSurface.ts',
  'src/components/minigame/gunny/gunnyTerrainThemes.ts',
  'src/components/minigame/gunny/gunnyTerrainArt.ts',
  'src/components/minigame/gunny/GunnyHud.tsx',
  'src/components/minigame/gunny/GunnyVictoryModal.tsx',
  'src/components/minigame/gunny/gunny-cockpit.css',
  'src/components/minigame/gunny/gunny-boss-hud.css',
  'src/components/minigame/gunny/GunnyArmorySection.tsx',
  'src/components/minigame/gunny/GunnyOnlineSection.tsx',
  'src/components/minigame/gunny/GunnyHubView.tsx',
  'src/components/minigame/gunny/GunnyLeaderboardPanel.tsx',
  'src/components/minigame/gunny/GunnyRulesSection.tsx',
  'src/components/minigame/gunny/GunnyWaitingLobby.tsx',
  'src/components/minigame/gunny/useGunnySession.ts',
  'src/components/minigame/kittens/useKittensSession.ts',
  'src/components/minigame/kittens/KittensHubCustomizeSection.tsx',
  'src/components/minigame/kittens/KittensHubView.tsx',
  'src/components/minigame/kittens/KittensWaitingLobby.tsx',
  'src/components/minigame/kittens/KittensLeaderboardPanel.tsx',
  'src/components/minigame/kittens/KittensRulesSection.tsx',
  'src/components/minigame/kittens/KittensCardFace.tsx',
  'src/components/minigame/kittens/KittensOpponentSeat.tsx',
  'src/components/minigame/kittens/KittensArenaOverlays.tsx',
  'src/components/minigame/kittens/KittensTableStage.tsx',
  'src/components/minigame/kittens/KittensEndModals.tsx',
  'src/components/minigame/kittens/KittensModals.tsx',
  'src/components/minigame/kittens/useKittensArenaEffects.ts',
  'src/components/minigame/kittens/KittensGameShell.tsx',
  'src/components/minigame/kittens/kittens-table.css',
  'src/components/minigame/kittens/kittens-cards.css',
  'src/components/minigame/kittens/kittens-modals.css',
  'src/styles/minigame-kittens.css',
  'src/components/minigame/uno/useUnoSession.ts',
  'src/components/minigame/uno/UnoHubCustomizeSection.tsx',
  'src/components/minigame/uno/UnoHubView.tsx',
  'src/components/minigame/uno/UnoWaitingLobby.tsx',
  'src/components/minigame/uno/UnoLeaderboardPanel.tsx',
  'src/components/minigame/uno/UnoRulesSection.tsx',
  'src/components/minigame/uno/UnoCardFace.tsx',
  'src/components/minigame/uno/UnoOpponentSeat.tsx',
  'src/components/minigame/uno/UnoTableStage.tsx',
  'src/components/minigame/uno/UnoModals.tsx',
  'src/components/minigame/uno/UnoGameShell.tsx',
  'src/components/minigame/uno/uno-table.css',
  'src/components/minigame/uno/uno-cards.css',
  'src/components/minigame/uno/uno-modals.css',
  'src/styles/minigame-uno.css',
  'src/components/minigame/monopoly/useMonopolySession.ts',
  'src/components/minigame/monopoly/MonopolyArenaChrome.tsx',
  'src/components/minigame/monopoly/useMonopolyChoreography.ts',
  'src/components/minigame/monopoly/MonopolyGameShell.tsx',
  'src/components/minigame/monopoly/MonopolyTacticalPanel.tsx',
  'src/components/minigame/monopoly/MonopolyPlayerRail.tsx',
  'src/components/minigame/monopoly/TradeModal.tsx',
  'src/components/minigame/monopoly/board/MonopolyBoard3D.tsx',
  'src/components/minigame/monopoly/board/BoardTokenLayer.tsx',
  'src/components/minigame/monopoly/board/boardFxEngine.ts',
  'src/components/minigame/monopoly/board/boardCardFx.ts',
  'src/components/minigame/monopoly/board/monopoly-theme.css',
  'src/components/minigame/monopoly/board/monopoly-tiles.css',
  'src/components/minigame/monopoly/board/monopoly-overlays.css',
  'src/components/minigame/monopoly/board/monopoly-card-fx.css',
  'src/components/minigame/monopoly/board3d/MonopolyBoardWebGL3D.tsx',
  'src/components/minigame/monopoly/board3d/webglBoardAtlas.ts',
  'src/components/minigame/monopoly/board3d/webglBoardEffects.ts',
  'src/components/minigame/monopoly/board3d/webglBoardScene.ts',
  'src/lib/minigame/monopoly/types.ts',
  'src/lib/minigame/monopoly/engineHelpers.ts',
  'src/lib/minigame/monopoly/engine.ts',
  'src/lib/minigame/monopoly/aiBot.ts',
  'src/lib/minigame/monopoly/wireHelpers.ts',
  'src/lib/minigame/monopoly/backendAdapter.ts',
  'src/lib/minigame/shared/transport.ts',
  'src/lib/minigame/bomber/types.ts',
  'src/lib/minigame/bomber/characters.ts',
  'src/lib/minigame/bomber/easterEggs.ts',
  'src/lib/minigame/bomber/maps.ts',
  'src/lib/minigame/bomber/stages.ts',
  'src/lib/minigame/bomber/engineHazards.ts',
  'src/lib/minigame/bomber/engineCombat.ts',
  'src/lib/minigame/bomber/engineDamage.ts',
  'src/lib/minigame/bomber/enginePowerUps.ts',
  'src/lib/minigame/bomber/aiBot.ts',
  'src/lib/minigame/bomber/engine.ts',
  'src/lib/minigame/bomber/soundFx.ts',
  'src/lib/minigame/bomber/backendAdapter.ts',
  'src/lib/minigame/bomber/api.ts',
  'src/lib/minigame/bomber/matchController.ts',
  'src/lib/minigame/verifier/verifyBomber.ts',
  'src/components/minigame/bomber/BomberParticles.ts',
  'src/components/minigame/bomber/BomberSpriteAtlas.ts',
  'src/components/minigame/bomber/BomberTilePainter.ts',
  'src/components/minigame/bomber/BomberCanvasRenderer.ts',
  'src/components/minigame/bomber/BomberStage.ts',
  'src/components/minigame/bomber/BomberCanvas.tsx',
  'src/components/minigame/bomber/useBomberKeyboard.ts',
  'src/components/minigame/bomber/BomberTouchControls.tsx',
  'src/components/minigame/bomber/BomberEasterEggCodex.tsx',
  'src/components/minigame/bomber/BomberVictoryModal.tsx',
  'src/components/minigame/bomber/BomberRulesSection.tsx',
  'src/components/minigame/bomber/BomberLeaderboardPanel.tsx',
  'src/components/minigame/bomber/BomberWaitingLobby.tsx',
  'src/components/minigame/bomber/BomberHubOnlineSection.tsx',
  'src/components/minigame/bomber/BomberHubView.tsx',
  'src/components/minigame/bomber/BomberGameShell.tsx',
  'src/components/minigame/bomber/useBomberSession.ts',
  'src/styles/minigame-bomber.css',
  'src/lib/minigame/ludo/types.ts',
  'src/lib/minigame/ludo/themes.ts',
  'src/lib/minigame/ludo/rules.ts',
  'src/lib/minigame/ludo/engine.ts',
  'src/lib/minigame/ludo/aiBot.ts',
  'src/lib/minigame/ludo/soundFx.ts',
  'src/lib/minigame/ludo/backendAdapter.ts',
  'src/lib/minigame/ludo/api.ts',
  'src/lib/minigame/ludo/matchController.ts',
  'src/lib/minigame/verifier/verifyLudo.ts',
  'src/components/minigame/ludo/LudoParticles.ts',
  'src/components/minigame/ludo/LudoAnimations.ts',
  'src/components/minigame/ludo/LudoHorsePainter.ts',
  'src/components/minigame/ludo/LudoDicePainter.ts',
  'src/components/minigame/ludo/ludoBoardGeometry25d.ts',
  'src/components/minigame/ludo/ludoBoardSurface25d.ts',
  'src/components/minigame/ludo/LudoBoardRenderer.ts',
  'src/components/minigame/ludo/LudoStage.ts',
  'src/components/minigame/ludo/board3d/ludo3dTypes.ts',
  'src/components/minigame/ludo/board3d/ludo3dMeshes.ts',
  'src/components/minigame/ludo/board3d/ludo3dShaders.ts',
  'src/components/minigame/ludo/board3d/ludo3dAtlas.ts',
  'src/components/minigame/ludo/board3d/ludo3dGpu.ts',
  'src/components/minigame/ludo/board3d/ludo3dScene.ts',
  'src/components/minigame/ludo/board3d/LudoBoardWebGL3D.tsx',
  'src/components/minigame/ludo/LudoCanvas.tsx',
  'src/components/minigame/ludo/LudoVictoryModal.tsx',
  'src/components/minigame/ludo/LudoGameShell.tsx',
  'src/components/minigame/ludo/LudoHubOnlineSection.tsx',
  'src/components/minigame/ludo/LudoHubView.tsx',
  'src/components/minigame/ludo/LudoWaitingLobby.tsx',
  'src/components/minigame/ludo/LudoLeaderboardPanel.tsx',
  'src/components/minigame/ludo/LudoRulesSection.tsx',
  'src/components/minigame/ludo/useLudoSession.ts',
  'src/styles/minigame-ludo.css',
  'src/lib/minigame/baucua/types.ts',
  'src/lib/minigame/baucua/rules.ts',
  'src/lib/minigame/baucua/engine.ts',
  'src/lib/minigame/baucua/soundFx.ts',
  'src/lib/minigame/baucua/backendAdapter.ts',
  'src/lib/minigame/baucua/api.ts',
  'src/lib/minigame/baucua/index.ts',
  'src/lib/minigame/verifier/verifyBauCua.ts',
  'src/components/minigame/baucua/BauCuaVfxCanvas.tsx',
  'src/components/minigame/baucua/BauCua3DDiceStage.tsx',
  'src/components/minigame/baucua/BauCuaBettingMat.tsx',
  'src/components/minigame/baucua/BauCuaSideWidgets.tsx',
  'src/components/minigame/baucua/BauCuaVictoryModal.tsx',
  'src/components/minigame/baucua/BauCuaGameShell.tsx',
  'src/components/minigame/baucua/BauCuaHubOnlineSection.tsx',
  'src/components/minigame/baucua/BauCuaHubView.tsx',
  'src/components/minigame/baucua/BauCuaWaitingLobby.tsx',
  'src/components/minigame/baucua/BauCuaLeaderboardPanel.tsx',
  'src/components/minigame/baucua/BauCuaRulesSection.tsx',
  'src/components/minigame/baucua/useBauCuaSession.ts',
  'src/components/minigame/baucua/baucua-stage.css',
  'src/styles/minigame-baucua.css',
  'src/components/minigame/useMiniGamePageRouting.ts',
  'src/lib/minigame/skygarden/types.ts',
  'src/lib/minigame/skygarden/catalog.ts',
  'src/lib/minigame/skygarden/core.ts',
  'src/lib/minigame/skygarden/actions.ts',
  'src/lib/minigame/skygarden/roomEngine.ts',
  'src/lib/minigame/skygarden/engine.ts',
  'src/lib/minigame/skygarden/leaderboardAdapter.ts',
  'src/lib/minigame/skygarden/api.ts',
  'src/lib/minigame/skygarden/soundFx.ts',
  'src/lib/minigame/verifier/verifySkyGarden.ts',
  'src/components/minigame/skygarden/skyEffects.ts',
  'src/components/minigame/skygarden/skyScene.ts',
  'src/components/minigame/skygarden/skyLayout.ts',
  'src/components/minigame/skygarden/skyStage.ts',
  'src/components/minigame/skygarden/SkyGardenCanvas.tsx',
  'src/components/minigame/skygarden/SkyGardenSprite.tsx',
  'src/components/minigame/skygarden/SkyGardenVisualGuide.tsx',
  'src/components/minigame/skygarden/SkyGardenTopHud.tsx',
  'src/components/minigame/skygarden/SkyGardenActionBar.tsx',
  'src/components/minigame/skygarden/SkyGardenPlotTray.tsx',
  'src/components/minigame/skygarden/SkyGardenGardenSheet.tsx',
  'src/components/minigame/skygarden/SkyGardenCampaignSheet.tsx',
  'src/components/minigame/skygarden/SkyGardenOfflineModal.tsx',
  'src/components/minigame/skygarden/useSkyGardenArenaController.ts',
  'src/components/minigame/skygarden/skygarden-chrome.css',
  'src/components/minigame/skygarden/SkyGardenWorkshopHybridTabs.tsx',
  'src/components/minigame/skygarden/SkyGardenAirshipMarketTab.tsx',
  'src/components/minigame/skygarden/SkyGardenDrawers.tsx',
  'src/components/minigame/skygarden/SkyGardenSocialAlmanacTab.tsx',
  'src/components/minigame/skygarden/SkyGardenVictoryModal.tsx',
  'src/components/minigame/skygarden/SkyGardenGameShell.tsx',
  'src/components/minigame/skygarden/SkyGardenHubOnlineSection.tsx',
  'src/components/minigame/skygarden/SkyGardenHubView.tsx',
  'src/components/minigame/skygarden/SkyGardenWaitingLobby.tsx',
  'src/components/minigame/skygarden/SkyGardenLeaderboardPanel.tsx',
  'src/components/minigame/skygarden/SkyGardenRulesSection.tsx',
  'src/components/minigame/skygarden/useSkyGardenSession.ts',
  'src/styles/minigame-skygarden.css',
  'src/lib/minigame/board/boardTypes.ts',
  'src/lib/minigame/board/boardThemes.ts',
  'src/lib/minigame/board/boardAudio.ts',
  'src/lib/minigame/board/boardApi.ts',
  'src/lib/minigame/board/chessLocal.ts',
  'src/lib/minigame/board/xiangqiLocal.ts',
  'src/lib/minigame/board/dominoTypes.ts',
  'src/lib/minigame/board/dominoLocal.ts',
  'src/lib/minigame/board/goTypes.ts',
  'src/lib/minigame/board/goLocal.ts',
  'src/components/minigame/board/useBoardGameSession.ts',
  'src/components/minigame/board/BoardGameHubView.tsx',
  'src/components/minigame/board/BoardGameWaitingLobby.tsx',
  'src/components/minigame/board/BoardGameLeaderboardPanel.tsx',
  'src/components/minigame/board/BoardGameSalonBar.tsx',
  'src/components/minigame/board/BoardGameShell.tsx',
  'src/components/minigame/board/chess/ChessBoardCanvas.tsx',
  'src/components/minigame/board/chess/ChessRulesSection.tsx',
  'src/components/minigame/board/xiangqi/XiangqiBoardCanvas.tsx',
  'src/components/minigame/board/xiangqi/XiangqiRulesSection.tsx',
  'src/components/minigame/board/domino/DominoBoardCanvas.tsx',
  'src/components/minigame/board/domino/DominoRulesSection.tsx',
  'src/components/minigame/board/go/GoBoardCanvas.tsx',
  'src/components/minigame/board/go/GoRulesSection.tsx',
  'src/styles/minigame-board.css',
] as const;

describe('Multi-Game Arcade Hub Registry, Routing & URL Backward Compatibility', () => {
  it('registers all 12 games including Sky Garden and Atelier 2027 Board Suite with bespoke banners', () => {
    assert.equal(MINIGAME_CATALOG.length, 12);
    assert.equal(
      MINIGAME_BY_SLUG.monopoly.heroBanner,
      '/minigames/monopoly/hero-banner.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.gunny.heroBanner,
      '/minigames/gunny/hero-banner.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.gunny.trophyIcon,
      '/minigames/gunny/trophy.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.uno.heroBanner,
      '/minigames/uno/poster_uno_studio_hd.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.uno.trophyIcon,
      '/minigames/uno/emblem_uno_crown_callout.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.kittens.heroBanner,
      '/minigames/kittens/poster_kittens_studio_hd.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.kittens.trophyIcon,
      '/minigames/kittens/art_exploding_kitten.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.bomber.heroBanner,
      '/minigames/bomber/hero-banner.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.bomber.trophyIcon,
      '/minigames/bomber/trophy.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.ludo.heroBanner,
      '/minigames/ludo/hero-banner.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.ludo.trophyIcon,
      '/minigames/ludo/trophy.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.baucua.heroBanner,
      '/minigames/baucua/poster.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.baucua.trophyIcon,
      '/minigames/baucua/prop-jackpot-pouch.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.skygarden.heroBanner,
      '/minigames/skygarden/poster.webp',
    );
    assert.equal(
      MINIGAME_BY_SLUG.skygarden.trophyIcon,
      '/minigames/skygarden/trophy.webp',
    );
    assert.equal(MINIGAME_BY_SLUG.monopoly.liveBadgeVi, '3D / 2.5D');
    assert.equal(MINIGAME_BY_SLUG.gunny.liveBadgeVi, 'Bắn Tọa Độ HD');
    assert.equal(MINIGAME_BY_SLUG.uno.liveBadgeVi, 'Studio-HD');
    assert.equal(MINIGAME_BY_SLUG.kittens.liveBadgeVi, 'Mèo Nổ HD');
    assert.equal(MINIGAME_BY_SLUG.bomber.liveBadgeVi, 'Đặt Boom HD');
    assert.equal(MINIGAME_BY_SLUG.ludo.liveBadgeVi, 'Cờ Cá Ngựa HD');
    assert.equal(MINIGAME_BY_SLUG.baucua.liveBadgeVi, 'Bầu Cua 3D');
    assert.equal(MINIGAME_BY_SLUG.skygarden.liveBadgeVi, 'Vườn Mây 60fps');
    assert.equal(MINIGAME_BY_SLUG.chess.heroBanner, '/minigames/chess/hero-banner.webp');
    assert.equal(MINIGAME_BY_SLUG.xiangqi.heroBanner, '/minigames/xiangqi/hero-banner.webp');
    assert.equal(MINIGAME_BY_SLUG.domino.heroBanner, '/minigames/domino/hero-banner.webp');
    assert.equal(MINIGAME_BY_SLUG.go.heroBanner, '/minigames/go/hero-banner.webp');
    assert.equal(MINIGAME_BY_SLUG.chess.liveBadgeVi, 'Atelier 2027');
    assert.equal(MINIGAME_BY_SLUG.xiangqi.liveBadgeVi, 'Hoàng Gia 2027');
    assert.equal(MINIGAME_BY_SLUG.domino.liveBadgeVi, 'Monte Carlo 2-4P');
    assert.equal(MINIGAME_BY_SLUG.go.liveBadgeVi, 'Kyoto 9x9-19x19');
  });

  it('resolves search params with strict backward compatibility for Monopoly, Gunny, UNO, and Kittens', () => {
    assert.deepEqual(resolveMiniGameSearch({}), {
      game: 'monopoly',
      room: undefined,
      tab: undefined,
    });
    assert.deepEqual(resolveMiniGameSearch({ room: 'vn8824' }), {
      game: 'monopoly',
      room: 'VN8824',
      tab: undefined,
    });
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'gunny',
        room: 'gn4821',
        tab: 'leaderboard',
      }),
      {
        game: 'gunny',
        room: 'GN4821',
        tab: 'leaderboard',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'uno',
        room: 'un7788',
        tab: 'rules',
      }),
      {
        game: 'uno',
        room: 'UN7788',
        tab: 'rules',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'kittens',
        room: 'ek4821',
        tab: 'rules',
      }),
      {
        game: 'kittens',
        room: 'EK4821',
        tab: 'rules',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'bomber',
        room: 'bm4041',
        tab: 'leaderboard',
      }),
      {
        game: 'bomber',
        room: 'BM4041',
        tab: 'leaderboard',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'ludo',
        room: 'ld8821',
        tab: 'rules',
      }),
      {
        game: 'ludo',
        room: 'LD8821',
        tab: 'rules',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({
        game: 'baucua',
        room: 'bc8888',
        tab: 'leaderboard',
      }),
      {
        game: 'baucua',
        room: 'BC8888',
        tab: 'leaderboard',
      },
    );
    assert.deepEqual(
      resolveMiniGameSearch({ game: 'unknown', tab: 'invalid' }),
      {
        game: 'monopoly',
        room: undefined,
        tab: undefined,
      },
    );

    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'monopoly', 'vn1234'),
      'https://codeandcafe.com/?game=monopoly&room=VN1234',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'gunny', 'gn9988'),
      'https://codeandcafe.com/?game=gunny&room=GN9988',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'uno', 'un5522'),
      'https://codeandcafe.com/?game=uno&room=UN5522',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'kittens', 'ek5522'),
      'https://codeandcafe.com/?game=kittens&room=EK5522',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'bomber', 'bm4041'),
      'https://codeandcafe.com/?game=bomber&room=BM4041',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'ludo', 'ld8821'),
      'https://codeandcafe.com/?game=ludo&room=LD8821',
    );
    assert.equal(
      buildMiniGameShareUrl('https://codeandcafe.com/', 'baucua', 'bc8888'),
      'https://codeandcafe.com/?game=baucua&room=BC8888',
    );
  });

  it('resolves catalog-first Arcade Home search params while preserving legacy ?room=CODE links', () => {
    assert.deepEqual(resolveArcadeHomeSearch({}), {
      selectedGame: null,
      room: undefined,
      tab: undefined,
    });
    assert.deepEqual(resolveArcadeHomeSearch({ game: 'unknown' }), {
      selectedGame: null,
      room: undefined,
      tab: undefined,
    });
    assert.deepEqual(resolveArcadeHomeSearch({ room: 'vn8824' }), {
      selectedGame: 'monopoly',
      room: 'VN8824',
      tab: undefined,
    });
    assert.deepEqual(
      resolveArcadeHomeSearch({ game: 'ludo', tab: 'leaderboard' }),
      {
        selectedGame: 'ludo',
        room: undefined,
        tab: 'leaderboard',
      },
    );
    assert.deepEqual(
      resolveArcadeHomeSearch({ game: 'bomber', room: 'bm4041' }),
      {
        selectedGame: 'bomber',
        room: 'BM4041',
        tab: undefined,
      },
    );
  });

  it('hides restricted games before login and renders full 12-game ArcadeCatalogHome + ArcadeGameTopBar for authenticated members', () => {
    const guestCatalogHtml = renderToStaticMarkup(
      React.createElement(ArcadeCatalogHome, {
        isAuthenticated: false,
        onSelectGame: () => undefined,
      }),
    );

    assert.ok(guestCatalogHtml.includes('Chọn Trò Chơi Để Bắt Đầu'));
    assert.ok(
      guestCatalogHtml.includes(`Khám Phá ${PUBLIC_MINIGAME_CATALOG.length} Game`),
    );
    assert.ok(guestCatalogHtml.includes('Bảng Vàng Tổng'));
    assert.ok(guestCatalogHtml.includes('Kho trò chơi mở rộng dành riêng cho thành viên'));
    assert.ok(guestCatalogHtml.includes('/login?redirect=%2F'));
    for (const entry of PUBLIC_MINIGAME_CATALOG) {
      assert.ok(
        guestCatalogHtml.includes(entry.titleVi),
        `Guest catalog missing public game ${entry.titleVi}`,
      );
      assert.ok(
        guestCatalogHtml.includes(entry.heroBanner),
        `Guest catalog missing public banner ${entry.heroBanner}`,
      );
    }
    for (const entry of MINIGAME_CATALOG) {
      if (AUTH_REQUIRED_MINIGAME_SLUGS.includes(entry.slug)) {
        assert.equal(
          guestCatalogHtml.includes(entry.titleVi),
          false,
          `Guest catalog leaked restricted game ${entry.titleVi}`,
        );
        assert.equal(
          guestCatalogHtml.includes(entry.heroBanner),
          false,
          `Guest catalog leaked restricted banner ${entry.heroBanner}`,
        );
      }
    }

    const guestGlobalLbHtml = renderToStaticMarkup(
      React.createElement(ArcadeCatalogHome, {
        isAuthenticated: false,
        onSelectGame: () => undefined,
        initialView: 'leaderboard',
      }),
    );
    assert.ok(guestGlobalLbHtml.includes('Bảng Vàng Tổng Code &amp; Cafe Arcade'));
    assert.ok(
      guestGlobalLbHtml.includes(
        `Hồ Sơ Xếp Hạng ${PUBLIC_MINIGAME_CATALOG.length} Tựa Game Của Bạn`,
      ),
    );
    assert.equal(guestGlobalLbHtml.includes('Bầu Cua'), false);
    assert.equal(guestGlobalLbHtml.includes('Gunny II'), false);

    const catalogHtml = renderToStaticMarkup(
      React.createElement(ArcadeCatalogHome, {
        isAuthenticated: true,
        onSelectGame: () => undefined,
      }),
    );

    assert.ok(catalogHtml.includes('Chọn Trò Chơi Để Bắt Đầu'));
    assert.ok(catalogHtml.includes('Khám Phá 12 Game'));
    assert.ok(catalogHtml.includes('Bảng Vàng Tổng'));
    assert.ok(catalogHtml.includes('Cờ &amp; Bàn Cờ'));

    const globalLbHtml = renderToStaticMarkup(
      React.createElement(ArcadeCatalogHome, {
        isAuthenticated: true,
        onSelectGame: () => undefined,
        initialView: 'leaderboard',
      }),
    );
    assert.ok(globalLbHtml.includes('Bảng Vàng Tổng Code &amp; Cafe Arcade'));
    assert.ok(globalLbHtml.includes('Hồ Sơ Xếp Hạng 12 Tựa Game Của Bạn'));
    assert.ok(globalLbHtml.includes('Sức Mạnh Arcade'));

    const searchFilteredRankHtml = renderToStaticMarkup(
      React.createElement(LeaderboardMyRankCard, {
        heading: 'Thứ hạng của bạn',
        displayName: 'UnscopedPlayer',
        playerType: 'user',
        rank: 12,
        totalPlayers: 1,
        elo: 1350,
        rankTier: {
          id: 'gold',
          labelVi: 'Vàng',
          minElo: 1300,
          nextTierElo: 1450,
          progressPct: 33,
        },
        accent: 'amber',
        metrics: [],
      }),
    );
    assert.ok(searchFilteredRankHtml.includes('#12'));
    assert.equal(searchFilteredRankHtml.includes('#12 / 1'), false);
    assert.ok(catalogHtml.includes('Bài &amp; Chiến Thuật'));
    assert.ok(catalogHtml.includes('Hành Động &amp; Boss'));
    assert.ok(catalogHtml.includes('Chơi Ngay'));
    for (const entry of MINIGAME_CATALOG) {
      assert.ok(
        catalogHtml.includes(entry.titleVi),
        `Catalog home missing game ${entry.titleVi}`,
      );
      assert.ok(
        catalogHtml.includes(entry.heroBanner),
        `Catalog home missing banner ${entry.heroBanner}`,
      );
    }
    assert.equal(
      catalogHtml.includes('Góc nhìn bàn cờ khi vào trận'),
      false,
      'Catalog home must not stack Monopoly lobby forms underneath',
    );

    const guestTopBarHtml = renderToStaticMarkup(
      React.createElement(ArcadeGameTopBar, {
        activeGame: 'ludo',
        isAuthenticated: false,
        onBackToCatalog: () => undefined,
        onSwitchGame: () => undefined,
      }),
    );
    assert.ok(guestTopBarHtml.includes('Danh sách game'));
    assert.ok(guestTopBarHtml.includes('Cờ Cá Ngựa HD'));
    assert.ok(guestTopBarHtml.includes('Đổi game'));

    const memberGateHtml = renderToStaticMarkup(
      React.createElement(ArcadeMemberGateCard, {
        activeGame: 'baucua',
        onBackToCatalog: () => undefined,
      }),
    );
    assert.ok(memberGateHtml.includes('Khu vực dành riêng cho thành viên'));
    assert.ok(memberGateHtml.includes('Đăng nhập ngay'));
    assert.equal(memberGateHtml.includes('Bầu Cua'), false);
  });
});

describe('Gunny II, UNO Studio-HD & Monopoly Hub SSR Rendering Verification', () => {
  it('renders GunnyHubView with all 8 weapons, 4 avatars, 5 arenas, and 3 Boss Raids', () => {
    const html = renderToStaticMarkup(
      React.createElement(GunnyHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedWeapon: 'ronglua',
        selectedAvatar: 'knight',
        onSelectWeapon: () => undefined,
        onSelectAvatar: () => undefined,
        onLaunchSolo: () => undefined,
        onLaunchBoss: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('/minigames/gunny/hero-banner.webp'));
    for (const wpn of GUNNY_WEAPON_LIST) {
      assert.ok(html.includes(wpn.nameVi), `missing weapon ${wpn.nameVi}`);
      assert.ok(
        html.includes(wpn.spriteUrl),
        `missing sprite ${wpn.spriteUrl}`,
      );
    }
    for (const av of GUNNY_AVATAR_LIST) {
      assert.ok(html.includes(av.nameVi), `missing avatar ${av.nameVi}`);
    }
    for (const map of GUNNY_MAP_LIST) {
      assert.ok(html.includes(map.nameVi), `missing map ${map.nameVi}`);
      assert.ok(
        html.includes(map.backdropUrl),
        `missing backdrop ${map.backdropUrl}`,
      );
    }
    for (const boss of GUNNY_BOSS_LIST) {
      assert.ok(html.includes(boss.nameVi), `missing boss ${boss.nameVi}`);
      assert.ok(
        html.includes(boss.spriteUrl),
        `missing boss art ${boss.spriteUrl}`,
      );
    }
    assert.ok(html.includes('Hỏa Long Nộ Hống'));
    assert.ok(html.includes('Phòng Online PvP'));
  });

  it('renders UnoHubView with all 3 modes, 6 chibi avatars, 4 luxury felts, and Studio-HD poster', () => {
    const html = renderToStaticMarkup(
      React.createElement(UnoHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'fox',
        selectedTheme: 'emerald',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes(UNO_POSTER_URL));
    for (const mode of UNO_MODE_LIST) {
      assert.ok(html.includes(mode.nameVi), `missing UNO mode ${mode.nameVi}`);
    }
    for (const av of UNO_AVATAR_LIST) {
      assert.ok(html.includes(av.nameVi), `missing UNO avatar ${av.nameVi}`);
      assert.ok(
        html.includes(av.imageUrl),
        `missing UNO avatar img ${av.imageUrl}`,
      );
    }
    for (const theme of UNO_TABLE_THEME_LIST) {
      assert.ok(
        html.includes(theme.nameVi),
        `missing UNO felt ${theme.nameVi}`,
      );
      assert.ok(
        html.includes(theme.feltUrl),
        `missing UNO felt img ${theme.feltUrl}`,
      );
    }
    assert.ok(html.includes('Đấu Ngay với Bot AI'));
    assert.ok(html.includes('Phòng Online Bạn Bè &amp; Khách'));
  });

  it('renders KittensHubView with all 3 modes, 6 chibi cat avatars, 3 luxury felts, and Studio-HD poster', () => {
    const html = renderToStaticMarkup(
      React.createElement(KittensHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'bomber',
        selectedTheme: 'cat_cafe',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes(KITTENS_POSTER_URL));
    for (const mode of KITTENS_MODE_LIST) {
      assert.ok(
        html.includes(mode.nameVi),
        `missing Kittens mode ${mode.nameVi}`,
      );
    }
    for (const av of KITTENS_AVATAR_LIST) {
      assert.ok(
        html.includes(av.nameVi),
        `missing Kittens avatar ${av.nameVi}`,
      );
      assert.ok(
        html.includes(av.imageUrl),
        `missing Kittens avatar img ${av.imageUrl}`,
      );
    }
    for (const theme of KITTENS_TABLE_THEME_LIST) {
      assert.ok(
        html.includes(theme.nameVi),
        `missing Kittens felt ${theme.nameVi}`,
      );
      assert.ok(
        html.includes(theme.feltUrl),
        `missing Kittens felt img ${theme.feltUrl}`,
      );
    }
    assert.ok(html.includes('Đấu Nhanh Solo vs Bot AI'));
    assert.ok(html.includes('Phòng Đấu Online (2-10 Người)'));
  });

  it('renders BomberHubView with banner, 10+1 stages, character skins, and Codex trigger', () => {
    const html = renderToStaticMarkup(
      React.createElement(BomberHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedCharacter: 'classic',
        onSelectCharacter: () => undefined,
        onLaunchCampaign: () => undefined,
        onLaunchAiBattle: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('/minigames/bomber/hero-banner.webp'));
    assert.ok(html.includes('Đặt Boom Đại Chiến HD'));
    assert.ok(html.includes('Sổ Tay Bí Mật'));
    for (const ch of BOMBER_CHARACTER_LIST.filter((c) => !c.unlockRequirementVi)) {
      assert.ok(html.includes(ch.nameVi), `missing Bomber skin ${ch.nameVi}`);
      assert.ok(html.includes(ch.spriteUrl), `missing Bomber 2D portrait ${ch.spriteUrl}`);
    }
    for (const st of BOMBER_STAGES.filter((s) => !s.isSecret)) {
      const expected = st.nameVi.replace(/&/g, '&amp;');
      assert.ok(html.includes(expected), `missing Bomber stage ${st.nameVi}`);
    }
    assert.ok(html.includes('Phòng Server 404'));
  });

  it('renders BomberWaitingLobby and BomberLeaderboardPanel cleanly', () => {
    const mockBomberRoom: BomberRoomSnapshot = {
      id: 'bomber-room-1',
      roomCode: 'BM4041',
      status: 'waiting',
      mode: 'online_pvp',
      mapId: 'portal_lab',
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostBomber',
          characterId: 'classic',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const lobbyHtml = renderToStaticMarkup(
      React.createElement(BomberWaitingLobby, {
        room: mockBomberRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(lobbyHtml.includes('BM4041'));
    assert.ok(lobbyHtml.includes('HostBomber'));
    assert.ok(lobbyHtml.includes('Bắt Đầu Đặt Boom'));
    assert.ok(lobbyHtml.includes('Xóa Phòng'));

    const lbHtml = renderToStaticMarkup(
      React.createElement(BomberLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );
    assert.ok(lbHtml.includes('/minigames/bomber/trophy.webp'));
    assert.ok(lbHtml.includes('Thứ hạng Đặt Boom của bạn'));
    assert.ok(lbHtml.includes('Lịch Sử Trận Đấu Gần Đây'));
  });

  it('renders LudoHubView, LudoWaitingLobby, and LudoLeaderboardPanel cleanly', () => {
    const hubHtml = renderToStaticMarkup(
      React.createElement(LudoHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedTheme: 'royal_wood',
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(hubHtml.includes('/minigames/ludo/hero-banner.webp'));
    assert.ok(hubHtml.includes('Cờ Cá Ngựa HD'));
    for (const m of LUDO_MODE_LIST) {
      assert.ok(hubHtml.includes(m.nameVi), `missing Ludo mode ${m.nameVi}`);
    }
    for (const th of LUDO_THEME_LIST) {
      assert.ok(hubHtml.includes(th.nameVi), `missing Ludo theme ${th.nameVi}`);
    }

    const mockLudoRoom: LudoRoomSnapshot = {
      id: 'ludo-room-1',
      roomCode: 'LD8821',
      status: 'waiting',
      mode: 'classic_vn',
      boardTheme: 'jade_cafe',
      maxPlayers: 4,
      aiDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostLudo',
          color: 'red',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const lobbyHtml = renderToStaticMarkup(
      React.createElement(LudoWaitingLobby, {
        room: mockLudoRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(lobbyHtml.includes('LD8821'));
    assert.ok(lobbyHtml.includes('HostLudo'));
    assert.ok(lobbyHtml.includes('Bắt Đầu Ván Cờ Cá Ngựa'));
    assert.ok(lobbyHtml.includes('Xóa Phòng'));

    const lbHtml = renderToStaticMarkup(
      React.createElement(LudoLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );
    assert.ok(lbHtml.includes('/minigames/ludo/trophy.webp'));
    assert.ok(lbHtml.includes('Thứ hạng Cờ Cá Ngựa của bạn'));
    assert.ok(lbHtml.includes('Lịch Sử Trận Đấu Gần Đây'));
  });

  it('renders BauCuaHubView, BauCuaWaitingLobby, and BauCuaLeaderboardPanel cleanly with all 12 webp assets present', () => {
    const baucuaAssetFiles = [
      'face-bau.webp',
      'face-cua.webp',
      'face-tom.webp',
      'face-ca.webp',
      'face-ga.webp',
      'face-nai.webp',
      'prop-bowl.webp',
      'prop-plate.webp',
      'prop-chip-gold.webp',
      'prop-jackpot-pouch.webp',
      'table-bg.webp',
      'poster.webp',
    ];
    for (const file of baucuaAssetFiles) {
      assert.equal(
        fs.existsSync(path.resolve(process.cwd(), 'public/minigames/baucua', file)),
        true,
        `Missing Bau Cua asset: public/minigames/baucua/${file}`,
      );
    }

    const hubHtml = renderToStaticMarkup(
      React.createElement(BauCuaHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(hubHtml.includes(BAU_CUA_ASSETS.poster));
    assert.ok(hubHtml.includes('Bầu Cua Tôm Cá 3D'));
    for (const m of BAU_CUA_MODE_LIST) {
      assert.ok(hubHtml.includes(m.nameVi), `missing Bau Cua mode ${m.nameVi}`);
    }

    const mockRoom: BauCuaRoomSnapshot = {
      id: 'bc-room-1',
      roomCode: 'BC8888',
      status: 'waiting',
      mode: 'festival_chaos',
      maxPlayers: 8,
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostTet',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const lobbyHtml = renderToStaticMarkup(
      React.createElement(BauCuaWaitingLobby, {
        room: mockRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(lobbyHtml.includes('BC8888'));
    assert.ok(lobbyHtml.includes('HostTet'));
    assert.ok(lobbyHtml.includes('Bắt Đầu Bầu Cua 3D'));
    assert.ok(lobbyHtml.includes('Xóa Phòng'));

    const lbHtml = renderToStaticMarkup(
      React.createElement(BauCuaLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );
    assert.ok(lbHtml.includes(BAU_CUA_ASSETS.jackpotPouch));
    assert.ok(lbHtml.includes('Thứ hạng Bầu Cua 3D của bạn'));
    assert.ok(lbHtml.includes('Lịch Sử Trận Đấu Gần Đây'));
  });

  it('renders KittensWaitingLobby with room code, seats, AI-fill indicator, and host start CTA', () => {
    const mockKittensRoom: KittensRoomSnapshot = {
      id: 'kittens-room-1',
      roomCode: 'EK4821',
      status: 'waiting',
      mode: 'chaos',
      tableTheme: 'bomb_bunker',
      maxPlayers: 5,
      aiDifficulty: 'hard',
      turnTimeoutSec: 20,
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      version: 1,
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostCatBomber',
          avatarId: 'bomber',
          isHost: true,
          isAi: false,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          seatIndex: 1,
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestNinjaCat',
          avatarId: 'ninja',
          isHost: false,
          isAi: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const html = renderToStaticMarkup(
      React.createElement(KittensWaitingLobby, {
        room: mockKittensRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('EK4821'));
    assert.ok(html.includes('HostCatBomber'));
    assert.ok(html.includes('GuestNinjaCat'));
    assert.ok(html.includes('Bắt Đầu Trận Đấu'));
    assert.ok(html.includes('/minigames/kittens/table_bomb_bunker.webp'));
    assert.ok(html.includes('10 ghế (Party x2)'));

    const partyRoom: KittensRoomSnapshot = {
      ...mockKittensRoom,
      maxPlayers: 10,
    };
    const partyLobbyHtml = renderToStaticMarkup(
      React.createElement(KittensWaitingLobby, {
        room: partyRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(partyLobbyHtml.includes('Party Pack x2 (180 lá)'));
    assert.ok(partyLobbyHtml.includes('lg:grid-cols-4'));
    assert.equal(MINIGAME_BY_SLUG.kittens.playerRangeVi, '2-10 người');

    const kittensHubHtml = renderToStaticMarkup(
      React.createElement(KittensHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'bomber',
        selectedTheme: 'cat_cafe',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(kittensHubHtml.includes('10P'));
    assert.ok(kittensHubHtml.includes('2-10 Người'));

    const partyMatch = createKittensMatch({
      mode: 'chaos',
      playerCount: 10,
      aiDifficulty: 'medium',
      tableTheme: 'bomb_bunker',
      avatarId: 'bomber',
      playerName: 'HostCat',
      seed: 1010,
    });
    const tableHtml = renderToStaticMarkup(
      React.createElement(KittensTableStage, {
        state: partyMatch,
        myActorId: 'p1',
        playableSingleIds: new Set<string>(),
        selectedCardIds: [],
        detectedCombo: null,
        canPlayNope: false,
        canPassNope: false,
        hasPassedNope: false,
        nopeRemainingMs: 0,
        handSorted: true,
        turnRemainingSec: 20,
        turnLimitSec: 20,
        busy: false,
        onToggleCardSelect: () => undefined,
        onQuickPlayCard: () => undefined,
        onPlaySelectedSingle: () => undefined,
        onPlaySelectedCombo: () => undefined,
        onClearSelection: () => undefined,
        onDrawCard: () => undefined,
        onPlayNope: () => undefined,
        onPassNope: () => undefined,
        onOpenDiscardHistory: () => undefined,
        onToggleSort: () => undefined,
        onSendEmote: () => undefined,
      }),
    );
    assert.ok(tableHtml.includes('ek-opponents-grid--party'));
    assert.ok(tableHtml.includes('ek-opponents-grid--mega'));
    assert.equal(
      (tableHtml.match(/ek-seat--compact/g) ?? []).length,
      9,
      '10P Party table should render 9 compact opponent seats',
    );

    const targetModalHtml = renderToStaticMarkup(
      React.createElement(KittensTargetPickerModal, {
        open: true,
        title: 'Chọn Mục Tiêu',
        subtitle: 'Chọn 1 đối thủ',
        targets: partyMatch.players.slice(1),
        onSelectTarget: () => undefined,
        onCancel: () => undefined,
      }),
    );
    assert.ok(targetModalHtml.includes('sm:grid-cols-2'));
    assert.ok(targetModalHtml.includes('max-h-[52vh]'));
  });

  it('renders KittensLeaderboardPanel with mode filters, bomb emblem, rank card, and match history', () => {
    const html = renderToStaticMarkup(
      React.createElement(KittensLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );

    assert.ok(html.includes('/minigames/kittens/art_exploding_kitten.webp'));
    assert.ok(html.includes('Mọi chế độ'));
    assert.ok(html.includes('Classic'));
    assert.ok(html.includes('Imploding'));
    assert.ok(html.includes('Chaos Pro'));
    assert.ok(html.includes('Thứ hạng Mèo Nổ của bạn'));
    assert.ok(html.includes('Lịch Sử Trận Đấu Gần Đây'));
  });

  it('renders UnoWaitingLobby with room code, seats, AI-fill indicator, and host start CTA', () => {
    const mockUnoRoom: UnoRoomSnapshot = {
      id: 'uno-room-1',
      roomCode: 'UN7788',
      status: 'waiting',
      mode: 'party',
      rules: getDefaultUnoRules('party'),
      tableTheme: 'arcade',
      maxPlayers: 4,
      aiDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      version: 1,
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostCardMaster',
          avatarId: 'fox',
          isHost: true,
          isAi: false,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          seatIndex: 1,
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestShiba',
          avatarId: 'shiba',
          isHost: false,
          isAi: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const html = renderToStaticMarkup(
      React.createElement(UnoWaitingLobby, {
        room: mockUnoRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('UN7788'));
    assert.ok(html.includes('HostCardMaster'));
    assert.ok(html.includes('GuestShiba'));
    assert.ok(html.includes('Chia Bài Bắt Đầu'));
    assert.ok(html.includes('/minigames/uno/felt_party_arcade.webp'));
  });

  it('renders UnoLeaderboardPanel with mode filters, crown emblem, rank card, and match history', () => {
    const html = renderToStaticMarkup(
      React.createElement(UnoLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );

    assert.ok(html.includes('/minigames/uno/emblem_uno_crown_callout.webp'));
    assert.ok(html.includes('Mọi chế độ'));
    assert.ok(html.includes('Classic'));
    assert.ok(html.includes('Party'));
    assert.ok(html.includes('No Mercy'));
    assert.ok(html.includes('Thứ hạng UNO của bạn'));
    assert.ok(html.includes('Lịch Sử Trận Đấu Gần Đây'));
  });

  it('renders GunnyLeaderboardPanel with filters, sort tabs, trophy art, and non-overlapping rank summary', () => {
    const html = renderToStaticMarkup(
      React.createElement(GunnyLeaderboardPanel, {
        isAuthenticated: true,
        username: 'hieulm',
        guestProfile: null,
      }),
    );

    assert.ok(html.includes('/minigames/gunny/trophy.webp'));
    assert.ok(html.includes('Tất cả'));
    assert.ok(html.includes('Thành viên'));
    assert.ok(html.includes('Khách'));
    assert.ok(html.includes('ELO'));
    assert.ok(html.includes('Diệt Boss'));
    assert.ok(html.includes('Đào Hố KO'));
    assert.ok(html.includes('Thứ hạng Gunny của bạn'));
  });

  it('renders GunnyWaitingLobby with team slots, room code, loadout controls, and host start CTA', () => {
    const mockRoom: GunnyRoomSnapshot = {
      id: 'room-1',
      roomCode: 'GN7788',
      status: 'waiting',
      mode: 'online_pvp',
      mapId: 'bridge',
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      players: [
        {
          id: 'p1',
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostGunner',
          team: 1,
          weaponId: 'lugach',
          avatarId: 'knight',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestSniper',
          team: 2,
          weaponId: 'samset',
          avatarId: 'cyber',
          isHost: false,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const html = renderToStaticMarkup(
      React.createElement(GunnyWaitingLobby, {
        room: mockRoom,
        myActorId: 'p1',
        starting: false,
        updatingLoadout: false,
        onUpdateLoadout: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('GN7788'));
    assert.ok(html.includes('HostGunner'));
    assert.ok(html.includes('GuestSniper'));
    assert.ok(html.includes('Đội Xanh (Team 1)'));
    assert.ok(html.includes('Đội Đỏ (Team 2)'));
    assert.ok(html.includes('Bắt Đầu Bắn Ngay'));

    // Also render 4P FFA & 4P Boss Co-op Waiting Lobby cleanly
    const ffaHtml = renderToStaticMarkup(
      React.createElement(GunnyWaitingLobby, {
        room: { ...mockRoom, pvpFormat: 'ffa', maxPlayers: 4 },
        myActorId: 'p1',
        starting: false,
        updatingLoadout: false,
        onUpdateLoadout: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(ffaHtml.includes('Hỗn Chiến FFA'));
    assert.ok(ffaHtml.includes('Bù Bot AI'));

    const bossCoopHtml = renderToStaticMarkup(
      React.createElement(GunnyWaitingLobby, {
        room: {
          ...mockRoom,
          mode: 'boss_raid',
          bossId: 'sky_dragon',
          pveMode: 'nightmare',
          maxPlayers: 4,
          players: [mockRoom.players[0]],
        },
        myActorId: 'p1',
        starting: false,
        updatingLoadout: false,
        onUpdateLoadout: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(bossCoopHtml.includes('Hắc Long Hủy Diệt'));
    assert.ok(bossCoopHtml.includes('Ác Mộng'));

    // Regression: GunnyTopBar picks living Wave-2 boss (not dead Wave-1) and shows 1-indexed Đợt 2/3
    const rushState = createGunnyMatch({
      mode: 'boss_raid',
      pveMode: 'boss_rush',
      bossRushCount: 3,
      mapId: 'antcave',
      playerName: 'Hero',
      weaponId: 'phao',
      avatarId: 'knight',
      seed: 991,
    });
    const wave1 = rushState.actors.find((a) => a.playerType === 'boss');
    assert.ok(wave1);
    const deadWave1 = { ...wave1, id: 'boss_ant_queen', alive: false, hp: 0 };
    const aliveWave2 = {
      ...wave1,
      id: 'boss_gulu_king',
      bossId: 'gulu_king' as const,
      displayName: 'Vua Gà Gulu',
      alive: true,
      hp: 4500,
      maxHp: 6000,
    };
    const topBarHtml = renderToStaticMarkup(
      React.createElement(GunnyTopBar, {
        gameState: {
          ...rushState,
          bossId: 'gulu_king',
          bossWaveIndex: 2,
          bossWaveTotal: 3,
          actors: [rushState.actors[0], deadWave1, aliveWave2],
        },
        turnStartedAtMs: Date.now(),
        timerPaused: true,
        isOffline: false,
        muted: true,
        overviewMode: false,
        windChangedPulse: false,
        onToggleMute: () => undefined,
        onToggleOverview: () => undefined,
        onOpenArmory: () => undefined,
        onOpenRules: () => undefined,
        onExit: () => undefined,
      }),
    );
    assert.ok(topBarHtml.includes('BOSS: Vua Gà Gulu'));
    assert.ok(topBarHtml.includes('Đợt 2/3'));
    assert.equal(topBarHtml.includes('BOSS: Kiến Chúa'), false);
  });

  it('renders Monopoly 40-Tile Rules, Gunny II Field Manual, and UNO Studio-HD Rules Encyclopedia', () => {
    const monopolyHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'monopoly' }),
    );
    assert.ok(monopolyHtml.includes('15 Điều Luật Chuẩn Xếp Hạng'));
    assert.ok(monopolyHtml.includes('Bản Đồ 40 Ô Danh Thắng Việt Nam'));
    assert.ok(monopolyHtml.includes('Nâng Cấp Khi Quay Lại Ô'));
    assert.ok(monopolyHtml.includes('350K / 700K / 1.400K / 2.800K'));
    assert.ok(monopolyHtml.includes('750K'));

    const gunnyHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'gunny' }),
    );
    assert.ok(gunnyHtml.includes('Cẩm Nang Gunny II HD'));
    assert.ok(gunnyHtml.includes('Thứ Tự Lượt CTB Delay'));
    assert.ok(gunnyHtml.includes('Kỹ Thuật Đào Hố'));
    for (const item of GUNNY_ITEM_LIST) {
      assert.ok(gunnyHtml.includes(item.nameVi), `missing item ${item.nameVi}`);
    }
    for (const boss of GUNNY_BOSS_LIST) {
      assert.ok(gunnyHtml.includes(boss.nameVi), `missing boss ${boss.nameVi}`);
    }

    const unoHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'uno' }),
    );
    assert.ok(unoHtml.includes('Cẩm Nang UNO Studio-HD'));
    assert.ok(unoHtml.includes('1. Classic Chuẩn Mattel (108 Lá)'));
    assert.ok(unoHtml.includes('2. Party Luật Nhà (7 Công Tắc Tùy Biến)'));
    assert.ok(unoHtml.includes('3. No Mercy Hỗn Chiến'));
    assert.ok(unoHtml.includes('4. Luật Thách Thức Wild +4 (+4 vs +6)'));
    assert.ok(unoHtml.includes('7. Hệ Thống Xếp Hạng ELO Đa Người Chơi'));

    const kittensHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'kittens' }),
    );
    assert.ok(kittensHtml.includes('Cẩm Nang Mèo Nổ Đại Chiến HD'));
    assert.ok(kittensHtml.includes('Bách Khoa Toàn Thư 25 Lá Bài Mèo Nổ'));
    assert.ok(kittensHtml.includes('Chuỗi Chặn NOPE'));
    assert.ok(kittensHtml.includes('Ba Combo Đặc Biệt'));

    const bomberHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'bomber' }),
    );
    assert.ok(bomberHtml.includes('Cẩm Nang Đặt Boom Đại Chiến HD'));
    assert.ok(bomberHtml.includes('Hướng Dẫn Điều Khiển'));
    assert.ok(bomberHtml.includes('12 Bí Mật Ẩn'));

    const ludoHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'ludo' }),
    );
    assert.ok(ludoHtml.includes('Cẩm Nang Cờ Cá Ngựa HD'));
    assert.ok(ludoHtml.includes('Cổ Điển Việt Nam (2 Xúc Xắc)'));
    assert.ok(ludoHtml.includes('Siêu Tốc Turbo Arcade'));

    const baucuaHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'baucua' }),
    );
    assert.ok(baucuaHtml.includes('Cẩm Nang Bầu Cua Tôm Cá 3D'));
    assert.ok(baucuaHtml.includes('Tết Truyền Thống'));
    assert.ok(baucuaHtml.includes('Lễ Hội Nổ Hũ'));
    assert.ok(baucuaHtml.includes('Làm Cái Tranh Tài'));
  });

  it('keeps Monopoly MiniGameHub rendering cleanly without regressions', () => {
    const html = renderToStaticMarkup(
      React.createElement(MiniGameHub, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        onStartSoloBot: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(html.includes('Ai Là Tỷ Phú?'));
    assert.ok(html.includes('Chơi Ngay với Bot AI'));
    assert.ok(html.includes('Phòng Online (Bạn Bè &amp; Khách)'));
    assert.ok(html.includes('Nâng cấp khi quay lại ô'));

    const lobbyRoom = {
      id: 'r-vu',
      code: 'VU1234',
      name: 'Phòng ZingPlay',
      mode: 'online_mixed' as const,
      ruleMode: 'house' as const,
      rules: {
        freeParkingPot: false,
        doubleGoSalary: true,
        turnLimit: 35 as const,
        vietnamQuickWin: true,
        visitUpgrade: true,
      },
      botDifficulty: 'medium' as const,
      maxPlayers: 4,
      hostPlayerId: 'p1',
      isHost: true,
      status: 'waiting' as const,
      version: 1,
      players: [
        {
          id: 'p1',
          playerType: 'user' as const,
          displayName: 'Host',
          tokenId: 'nonla' as const,
          isHost: true,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const lobbyHtml = renderToStaticMarkup(
      React.createElement(MonopolyWaitingLobby, {
        room: lobbyRoom,
        localPlayerId: 'p1',
        starting: false,
        onUpdateConfig: () => undefined,
        onStartGame: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(lobbyHtml.includes('Nâng cấp khi quay lại ô'));

    const guestLobbyHtml = renderToStaticMarkup(
      React.createElement(MonopolyWaitingLobby, {
        room: { ...lobbyRoom, isHost: false },
        localPlayerId: 'p2',
        starting: false,
        onStartGame: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(guestLobbyHtml.includes('Lên +1 cấp khi quay lại ô'));
  });
});

describe('Vietnamese-Only Locale & Code Quality Invariants', () => {
  it('enforces Vietnamese-only (vi) locale bundle, zero en/ja files, and complete minigame/auth keys', () => {
    const viPath = path.resolve(process.cwd(), 'src/locales/vi.json');
    const enPath = path.resolve(process.cwd(), 'src/locales/en.json');
    const jaPath = path.resolve(process.cwd(), 'src/locales/ja.json');

    assert.equal(fs.existsSync(viPath), true, 'src/locales/vi.json must exist');
    assert.equal(
      fs.existsSync(enPath),
      false,
      'src/locales/en.json must be removed (Vietnamese-only)',
    );
    assert.equal(
      fs.existsSync(jaPath),
      false,
      'src/locales/ja.json must be removed (Vietnamese-only)',
    );

    const vi = JSON.parse(fs.readFileSync(viPath, 'utf8')) as {
      auth: Record<string, unknown>;
      minigame: Record<string, unknown>;
    };

    const viKeys = flattenKeys(vi.minigame);
    const authKeys = flattenKeys(vi.auth);

    assert.ok(authKeys.includes('title'));
    assert.ok(authKeys.includes('ssoButton'));
    assert.ok(authKeys.includes('submitBtn'));
    assert.ok(viKeys.some((k) => k.startsWith('hub.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.armory.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.lobby.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('gunny.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.rulesToggles.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.modals.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('uno.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.cards.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.modals.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('kittens.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('bomber.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('bomber.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('bomber.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('bomber.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('ludo.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('ludo.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('ludo.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('ludo.rules.')));
    assert.ok(viKeys.some((k) => k.startsWith('baucua.modes.')));
    assert.ok(viKeys.some((k) => k.startsWith('baucua.hud.')));
    assert.ok(viKeys.some((k) => k.startsWith('baucua.leaderboard.')));
    assert.ok(viKeys.some((k) => k.startsWith('baucua.rules.')));

    for (const legacyKey of [
      'title',
      'subtitle',
      'tabs.lobby',
      'modes.soloTitle',
      'hud.rollDice',
      'modals.titleDeed',
      'leaderboard.title',
    ]) {
      assert.ok(viKeys.includes(legacyKey), `legacy key missing: ${legacyKey}`);
    }

    const shellSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ArcadeShellLayout.tsx'),
      'utf8',
    );
    assert.equal(
      shellSrc.includes('LANG_OPTIONS') ||
        shellSrc.includes('changeAppLanguage'),
      false,
      'ArcadeShellLayout must not render a multi-language switcher',
    );

    const rootSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/routes/__root.tsx'),
      'utf8',
    );
    assert.equal(
      rootSrc.includes('<html lang="vi"'),
      true,
      '__root.tsx must lock html lang strictly to vi',
    );
  });

  it('enforces <= 900 lines per owned non-test file, lazy shells, and zero em/en-dashes', () => {
    for (const rel of OWNED_NON_TEST_FILES) {
      const fullPath = path.resolve(process.cwd(), rel);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const lineCount = raw.split(/\r?\n/).length;
      assert.ok(
        lineCount <= 900,
        `${rel} has ${lineCount} lines (must be <= 900)`,
      );
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `${rel} must not contain Unicode em-dash or en-dash`,
      );
    }

    const viRaw = fs.readFileSync(
      path.resolve(process.cwd(), 'src/locales/vi.json'),
      'utf8',
    );
    assert.equal(
      viRaw.includes('\u2014') || viRaw.includes('\u2013'),
      false,
      'src/locales/vi.json must not contain Unicode em-dash or en-dash',
    );

    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/minigame/MiniGamePage.tsx'),
      'utf8',
    );
    assert.ok(
      pageSrc.includes("import('@/components/minigame/gunny/GunnyGameShell')"),
      'MiniGamePage must lazy-load GunnyGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/monopoly/MonopolyGameShell')",
      ),
      'MiniGamePage must lazy-load MonopolyGameShell',
    );
    assert.ok(
      pageSrc.includes("import('@/components/minigame/uno/UnoGameShell')"),
      'MiniGamePage must lazy-load UnoGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/kittens/KittensGameShell')",
      ),
      'MiniGamePage must lazy-load KittensGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/bomber/BomberGameShell')",
      ),
      'MiniGamePage must lazy-load BomberGameShell',
    );
    assert.ok(
      pageSrc.includes("import('@/components/minigame/ludo/LudoGameShell')"),
      'MiniGamePage must lazy-load LudoGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/baucua/BauCuaGameShell')",
      ),
      'MiniGamePage must lazy-load BauCuaGameShell',
    );
    assert.ok(
      pageSrc.includes(
        "import('@/components/minigame/skygarden/SkyGardenGameShell')",
      ),
      'MiniGamePage must lazy-load SkyGardenGameShell',
    );
    assert.ok(
      pageSrc.split(/\r?\n/).length <= 820,
      'MiniGamePage.tsx must stay <= 820 lines',
    );
    assert.equal(
      pageSrc.includes('minigame-baucua.css'),
      false,
      'minigame-baucua.css must be imported strictly inside lazy BauCuaGameShell',
    );
    assert.equal(
      pageSrc.includes('minigame-skygarden.css'),
      false,
      'minigame-skygarden.css must be imported strictly inside lazy SkyGardenGameShell',
    );
    assert.ok(
      pageSrc.includes('onExit={gunny.handleCloseGunnyShell}'),
      'LazyGunnyGameShell onExit must not duplicate leaveGunnyRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={uno.handleCloseUnoShell}'),
      'LazyUnoGameShell onExit must not duplicate leaveUnoRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={kittens.handleCloseKittensShell}'),
      'LazyKittensGameShell onExit must not duplicate leaveKittensRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={bomber.handleCloseBomberShell}'),
      'LazyBomberGameShell onExit must not duplicate leaveBomberRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={ludo.handleCloseLudoShell}'),
      'LazyLudoGameShell onExit must not duplicate leaveLudoRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={baucua.handleCloseBauCuaShell}'),
      'LazyBauCuaGameShell onExit must not duplicate leaveBauCuaRoom()',
    );
    assert.ok(
      pageSrc.includes('onExit={skygarden.handleCloseSkyGardenShell}'),
      'LazySkyGardenGameShell onExit must not duplicate leaveSkyGardenRoom()',
    );
    assert.ok(
      pageSrc.includes('await ensureGuestReady();'),
      'Deep-link & room join/create flows must bootstrap guest session first',
    );

    assert.ok(
      pageSrc.includes('urlInitializedRef.current'),
      'MiniGamePage URL initialization effect must run once without snapping back sub-tabs',
    );
    assert.ok(
      pageSrc.includes('closeActiveSessionsRef.current()'),
      'MiniGamePage must cleanly exit active arenas and waiting lobbies on Logo/Back route navigation',
    );

    const gunnyHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/gunny/useGunnySession.ts',
      ),
      'utf8',
    );
    assert.ok(
      gunnyHookSrc.includes('await ensureGuestReady();'),
      'useGunnySession must bootstrap guest session before join/create',
    );
    assert.ok(
      gunnyHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useGunnySession SSE handler must preserve local prev.myActorId',
    );

    const kittensHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/kittens/useKittensSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      kittensHookSrc.includes('await ensureGuestReady();'),
      'useKittensSession must bootstrap guest session before join/create',
    );
    assert.ok(
      kittensHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useKittensSession SSE handler must preserve local prev.myActorId',
    );

    const unoShellSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/uno/UnoGameShell.tsx',
      ),
      'utf8',
    );
    assert.ok(
      unoShellSrc.includes('matchState.currentPlayerId === myActorId'),
      'UnoGameShell must fall back to currentPlayerId when backend omits pendingWild on awaiting_color',
    );

    const unoHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/uno/useUnoSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      unoHookSrc.includes('await ensureGuestReady();'),
      'useUnoSession must bootstrap guest session before join/create',
    );
    assert.ok(
      unoHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useUnoSession SSE handler must preserve local prev.myActorId',
    );

    const bomberHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/bomber/useBomberSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      bomberHookSrc.includes('await ensureGuestReady();'),
      'useBomberSession must bootstrap guest session before join/create',
    );
    assert.ok(
      bomberHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useBomberSession SSE handler must preserve local prev.myActorId',
    );

    const ludoHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/ludo/useLudoSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      ludoHookSrc.includes('await ensureGuestReady();'),
      'useLudoSession must bootstrap guest session before join/create',
    );
    assert.ok(
      ludoHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useLudoSession SSE handler must preserve local prev.myActorId',
    );

    const bauCuaHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/baucua/useBauCuaSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      bauCuaHookSrc.includes('await ensureGuestReady();'),
      'useBauCuaSession must bootstrap guest session before join/create',
    );
    assert.ok(
      bauCuaHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useBauCuaSession SSE handler must preserve local prev.myActorId',
    );

    const skyGardenHookSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/skygarden/useSkyGardenSession.ts',
      ),
      'utf8',
    );
    assert.ok(
      skyGardenHookSrc.includes('await ensureGuestReady();'),
      'useSkyGardenSession must bootstrap guest session before join/create',
    );
    assert.ok(
      skyGardenHookSrc.includes('myActorId: prev.myActorId ?? updated.myActorId'),
      'useSkyGardenSession SSE handler must preserve local prev.myActorId',
    );

    const headerSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/minigame/ArcadeHeaderBar.tsx',
      ),
      'utf8',
    );
    assert.ok(
      headerSrc.includes('absolute inset-0 h-full w-full object-cover'),
      'ArcadeGameSwitcher banner must use absolute positioning for zero CLS',
    );
  });

  it('enforces Monopoly #270 perf, aspect-ratio, no-blur, no-offline-detach, and no-auto-trade UI invariants', () => {
    const root = process.cwd();
    const shellSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/monopoly/MonopolyGameShell.tsx'),
      'utf8',
    );
    assert.ok(
      shellSrc.includes("dataset.mgArena = 'on'"),
      'MonopolyGameShell must toggle data-mg-arena="on" to suppress header blur',
    );
    assert.ok(
      shellSrc.includes('className="mg-arena-grid"'),
      'MonopolyGameShell must use responsive .mg-arena-grid layout',
    );
    assert.equal(
      shellSrc.includes('aspect-square w-full max-w-[720px]'),
      false,
      'MonopolyGameShell must not wrap MonopolyBoard3D in an outer aspect-square container',
    );
    assert.equal(
      shellSrc.includes('setIsOfflineMode(true)'),
      false,
      'Online Monopoly matches must never silently detach into local offline mode',
    );
    assert.ok(
      shellSrc.includes('mergeMonotonicRoomSnapshot'),
      'MonopolyGameShell must merge room snapshots monotonically',
    );
    assert.ok(
      shellSrc.includes('openDialogs.trade ? (\n          <LazyTradeModal'),
      'TradeModal must open strictly on explicit user action, never auto-hijacking the screen',
    );

    // Walk every non-test source file under Monopoly components and lib
    const walkFiles = (dir: string, out: string[] = []): string[] => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkFiles(full, out);
        else if (!entry.name.includes('.test.')) out.push(full);
      }
      return out;
    };
    const monoFiles = [
      ...walkFiles(path.join(root, 'src/components/minigame/monopoly')),
      ...walkFiles(path.join(root, 'src/lib/minigame/monopoly')),
    ];
    for (const fullPath of monoFiles) {
      const rel = path.relative(root, fullPath);
      const src = fs.readFileSync(fullPath, 'utf8');
      assert.equal(
        /#f59e0b/i.test(src),
        false,
        `Found forbidden #f59e0b in ${rel}`,
      );
      assert.equal(
        /\bbackdrop-blur\b|backdrop-filter\s*:\s*blur\(/i.test(src),
        false,
        `Found GPU-heavy backdrop blur in ${rel}`,
      );
      assert.equal(
        /\banimate-(?:ping|pulse)\b/.test(src),
        false,
        `Found continuous animate-ping/animate-pulse in ${rel}`,
      );
    }

    // Gunny #273 terrain visual invariants: zero #f59e0b / legacy stripe bedrock
    for (const rel of [
      'src/components/minigame/gunny/GunnyTerrainSurface.ts',
      'src/components/minigame/gunny/gunnyTerrainThemes.ts',
      'src/components/minigame/gunny/gunnyTerrainArt.ts',
      'src/components/minigame/gunny/gunny-boss-hud.css',
      'src/lib/minigame/gunny/maps.ts',
    ]) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.equal(
        /#f59e0b|245,\s*158,\s*11/i.test(src),
        false,
        `Found forbidden amber in ${rel}`,
      );
    }
  });

  it('enforces #282 7-game responsive scaling, Focus/Fullscreen mode, centered landscape, and zero arena blur/amber', () => {
    const root = process.cwd();

    // 1. ArenaFullscreenButton renders accessible Vietnamese toggle
    const fsHtml = renderToStaticMarkup(
      React.createElement(ArenaFullscreenButton, { showLabel: true }),
    );
    assert.ok(fsHtml.includes('aria-pressed="false"'));
    assert.ok(fsHtml.includes('Toàn màn'));
    assert.equal(/[\u2013\u2014]/.test(fsHtml), false);

    // 2. Shared arcade-responsive.css suppresses chrome in focus & short landscape
    const sharedCss = fs.readFileSync(
      path.join(root, 'src/styles/arcade-responsive.css'),
      'utf8',
    );
    assert.ok(sharedCss.includes(":root[data-arcade-focus='on'] .cnc-arcade-hdr"));
    assert.ok(sharedCss.includes('orientation: landscape'));
    assert.ok(sharedCss.includes('env(safe-area-inset-left)'));

    // 3. Every one of the 8 games wires ArenaFullscreenButton in its arena HUD
    const arenaButtonHosts = [
      'src/components/minigame/monopoly/MonopolyArenaChrome.tsx',
      'src/components/minigame/gunny/GunnyHud.tsx',
      'src/components/minigame/uno/UnoGameShell.tsx',
      'src/components/minigame/kittens/KittensGameShell.tsx',
      'src/components/minigame/bomber/BomberGameShell.tsx',
      'src/components/minigame/ludo/LudoGameShell.tsx',
      'src/components/minigame/baucua/BauCuaGameShell.tsx',
      'src/components/minigame/skygarden/SkyGardenGameShell.tsx',
    ];
    for (const rel of arenaButtonHosts) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.ok(
        src.includes('<ArenaFullscreenButton'),
        `${rel} must render ArenaFullscreenButton`,
      );
    }

    // 4. Every game has explicit landscape rules & zero arena blur / legacy amber
    const responsiveCssFiles = [
      'src/components/minigame/monopoly/board/monopoly-responsive.css',
      'src/components/minigame/gunny/gunny-responsive.css',
      'src/components/minigame/uno/uno-responsive.css',
      'src/components/minigame/kittens/kittens-responsive.css',
      'src/styles/minigame-bomber.css',
      'src/styles/minigame-ludo.css',
      'src/components/minigame/baucua/baucua-responsive.css',
      'src/styles/minigame-skygarden.css',
      'src/styles/minigame-board.css',
    ];
    for (const rel of responsiveCssFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.ok(
        src.includes('orientation: landscape'),
        `${rel} must define mobile landscape responsive rules`,
      );
      assert.equal(
        /#f59e0b|245,\s*158,\s*11/i.test(src),
        false,
        `Found forbidden amber in ${rel}`,
      );
      assert.equal(
        /\bbackdrop-blur\b|backdrop-filter\s*:\s*blur\(/i.test(src),
        false,
        `Found backdrop blur in ${rel}`,
      );
    }

    // 5. All 7 live arena CSS & shell files have zero backdrop-blur & zero #f59e0b
    const arenaZeroBlurFiles = [
      'src/components/minigame/gunny/gunny-cockpit.css',
      'src/components/minigame/gunny/gunny-modals.css',
      'src/components/minigame/uno/uno-table.css',
      'src/components/minigame/uno/uno-cards.css',
      'src/components/minigame/uno/uno-modals.css',
      'src/components/minigame/kittens/kittens-table.css',
      'src/components/minigame/kittens/kittens-cards.css',
      'src/components/minigame/kittens/kittens-modals.css',
      'src/components/minigame/bomber/BomberGameShell.tsx',
      'src/components/minigame/bomber/BomberVictoryModal.tsx',
      'src/components/minigame/bomber/BomberEasterEggCodex.tsx',
      'src/components/minigame/ludo/LudoGameShell.tsx',
      'src/components/minigame/ludo/LudoVictoryModal.tsx',
      'src/components/minigame/baucua/BauCuaGameShell.tsx',
      'src/components/minigame/baucua/BauCuaBettingMat.tsx',
      'src/components/minigame/baucua/BauCuaSideWidgets.tsx',
      'src/components/minigame/baucua/BauCuaVictoryModal.tsx',
      'src/components/minigame/baucua/baucua-stage.css',
      'src/components/minigame/skygarden/SkyGardenGameShell.tsx',
      'src/components/minigame/skygarden/skyEffects.ts',
      'src/components/minigame/skygarden/skyScene.ts',
      'src/components/minigame/skygarden/skyLayout.ts',
      'src/components/minigame/skygarden/skyStage.ts',
      'src/components/minigame/skygarden/SkyGardenCanvas.tsx',
      'src/components/minigame/skygarden/SkyGardenSprite.tsx',
      'src/components/minigame/skygarden/SkyGardenVisualGuide.tsx',
      'src/components/minigame/skygarden/SkyGardenTopHud.tsx',
      'src/components/minigame/skygarden/SkyGardenActionBar.tsx',
      'src/components/minigame/skygarden/SkyGardenPlotTray.tsx',
      'src/components/minigame/skygarden/SkyGardenGardenSheet.tsx',
      'src/components/minigame/skygarden/SkyGardenCampaignSheet.tsx',
      'src/components/minigame/skygarden/SkyGardenOfflineModal.tsx',
      'src/components/minigame/skygarden/useSkyGardenArenaController.ts',
      'src/components/minigame/skygarden/skygarden-chrome.css',
      'src/components/minigame/skygarden/SkyGardenWorkshopHybridTabs.tsx',
      'src/components/minigame/skygarden/SkyGardenAirshipMarketTab.tsx',
      'src/components/minigame/skygarden/SkyGardenDrawers.tsx',
      'src/components/minigame/skygarden/SkyGardenSocialAlmanacTab.tsx',
      'src/components/minigame/skygarden/SkyGardenVictoryModal.tsx',
      'src/styles/minigame-skygarden.css',
      'src/components/minigame/board/BoardGameSalonBar.tsx',
      'src/components/minigame/board/BoardGameShell.tsx',
      'src/components/minigame/board/BoardGameHubView.tsx',
      'src/components/minigame/board/BoardGameWaitingLobby.tsx',
      'src/components/minigame/board/chess/ChessBoardCanvas.tsx',
      'src/components/minigame/board/xiangqi/XiangqiBoardCanvas.tsx',
      'src/components/minigame/board/domino/DominoBoardCanvas.tsx',
      'src/components/minigame/board/go/GoBoardCanvas.tsx',
      'src/styles/minigame-board.css',
    ];
    for (const rel of arenaZeroBlurFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.equal(
        /\bbackdrop-blur\b|backdrop-filter\s*:\s*blur\(/i.test(src),
        false,
        `Found backdrop blur in live arena file ${rel}`,
      );
      assert.equal(
        /#f59e0b|245,\s*158,\s*11/i.test(src),
        false,
        `Found forbidden amber in live arena file ${rel}`,
      );
    }

    // 6. #290/#294 Ludo CCW, 3D/2.5D/2D camera modes, Pass-Through Sweep Kick, and zero amber/blur
    const ludoShellSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/ludo/LudoGameShell.tsx'),
      'utf8',
    );
    assert.ok(ludoShellSrc.includes('3D Thực Tế'));
    assert.ok(ludoShellSrc.includes('2.5D Nghiêng'));
    assert.ok(ludoShellSrc.includes('2D Vuông Góc'));
    assert.ok(ludoShellSrc.includes('LUDO_CAMERA_STORAGE_KEY'));

    const ludoHubSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/ludo/LudoHubView.tsx'),
      'utf8',
    );
    assert.ok(ludoHubSrc.includes('3D Thực Tế'));
    assert.ok(ludoHubSrc.includes('2.5D Nghiêng'));
    assert.ok(ludoHubSrc.includes('2D Vuông Góc'));

    const ludoAllFiles = [
      'src/lib/minigame/ludo/types.ts',
      'src/lib/minigame/ludo/themes.ts',
      'src/lib/minigame/ludo/rules.ts',
      'src/lib/minigame/ludo/engine.ts',
      'src/components/minigame/ludo/LudoHorsePainter.ts',
      'src/components/minigame/ludo/ludoBoardGeometry25d.ts',
      'src/components/minigame/ludo/ludoBoardSurface25d.ts',
      'src/components/minigame/ludo/LudoBoardRenderer.ts',
      'src/components/minigame/ludo/LudoCanvas.tsx',
      'src/components/minigame/ludo/LudoRulesSection.tsx',
      'src/components/minigame/ludo/board3d/ludo3dTypes.ts',
      'src/components/minigame/ludo/board3d/ludo3dMeshes.ts',
      'src/components/minigame/ludo/board3d/ludo3dShaders.ts',
      'src/components/minigame/ludo/board3d/ludo3dAtlas.ts',
      'src/components/minigame/ludo/board3d/ludo3dGpu.ts',
      'src/components/minigame/ludo/board3d/ludo3dScene.ts',
      'src/components/minigame/ludo/board3d/LudoBoardWebGL3D.tsx',
    ];
    for (const rel of ludoAllFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.equal(
        /#f59e0b|245,\s*158,\s*11/i.test(src),
        false,
        `Found forbidden #f59e0b in Ludo file ${rel}`,
      );
      assert.equal(
        /\bbackdrop-blur\b|backdrop-filter\s*:\s*blur\(/i.test(src),
        false,
        `Found forbidden backdrop-blur in Ludo file ${rel}`,
      );
    }

    // 7. Sky Garden (Vuon May) SSR Hub, WaitingLobby, Leaderboard, Rules & WebP assets parity
    for (const assetUrl of Object.values(SKYGARDEN_ASSETS)) {
      const diskPath = path.join(root, 'public', assetUrl.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Missing SkyGarden asset ${assetUrl}`);
    }
    const sgHubHtml = renderToStaticMarkup(
      React.createElement(SkyGardenHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: false,
        guestProfile: null,
        busyAction: null,
        leaderboardRefreshKey: 0,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(sgHubHtml.includes('Vườn Mây'));
    for (const m of SKYGARDEN_MODE_LIST) {
      assert.ok(sgHubHtml.includes(m.nameVi), `SkyGardenHubView missing mode ${m.nameVi}`);
    }
    const sgRulesHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'skygarden' }),
    );
    assert.ok(sgRulesHtml.includes('CẨM NANG VƯỜN MÂY'));
    assert.ok(sgRulesHtml.includes('Bảng Vàng Tổng 8 Game'));
    const sgLbHtml = renderToStaticMarkup(
      React.createElement(SkyGardenLeaderboardPanel, {
        isAuthenticated: false,
        guestProfile: null,
      }),
    );
    assert.ok(sgLbHtml.includes('Bảng Vàng Nghệ Nhân Vườn Mây'));
    const sgRoom: SkyGardenRoomSnapshot = {
      id: 'sg-rm-1',
      roomCode: 'SG2026',
      mode: 'harvest_festival',
      status: 'waiting',
      maxPlayers: 4,
      isPrivate: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      isHost: true,
      players: [
        {
          id: 'p1',
          playerType: 'guest',
          displayName: 'Host May',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
    };
    const sgWaitHtml = renderToStaticMarkup(
      React.createElement(SkyGardenWaitingLobby, {
        room: sgRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(sgWaitHtml.includes('PHÒNG CHỜ VƯỜN MÂY'));
    assert.ok(sgWaitHtml.includes('SG2026'));

    const sgCss = fs.readFileSync(
      path.join(root, 'src/styles/minigame-skygarden.css'),
      'utf8',
    );
    assert.ok(
      sgCss.includes('flex-shrink: 0;') && sgCss.includes('min-height: 0;'),
      'minigame-skygarden.css must keep drawer tabs non-shrinking and body min-height: 0 in landscape',
    );

    // 8. Atelier 2027 Board Games Suite hero banners & Rules Encyclopedia SSR parity
    for (const slug of ['chess', 'xiangqi', 'domino', 'go'] as const) {
      const bannerPath = path.join(root, 'public', 'minigames', slug, 'hero-banner.webp');
      assert.equal(fs.existsSync(bannerPath), true, `Missing board hero banner for ${slug}`);
    }
    const chessRulesHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'chess' }),
    );
    assert.ok(chessRulesHtml.includes('Luật Chơi Cờ Vua Chuẩn FIDE'));
    const xqRulesHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'xiangqi' }),
    );
    assert.ok(xqRulesHtml.includes('Luật Chơi Cờ Tướng Chuẩn Quốc Tế'));
    const domRulesHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'domino' }),
    );
    assert.ok(domRulesHtml.includes('Domino'));
    const goRulesHtml = renderToStaticMarkup(
      React.createElement(RulesEncyclopedia, { game: 'go' }),
    );
    assert.ok(goRulesHtml.includes('Cờ Vây'));
  });
});
