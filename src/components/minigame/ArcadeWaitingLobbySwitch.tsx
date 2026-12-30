'use client';

import React from 'react';

import { BauCuaWaitingLobby } from '@/components/minigame/baucua/BauCuaWaitingLobby';
import type { useBauCuaSession } from '@/components/minigame/baucua/useBauCuaSession';
import { BoardGameWaitingLobby } from '@/components/minigame/board/BoardGameWaitingLobby';
import type { useBoardGameSession } from '@/components/minigame/board/useBoardGameSession';
import { BomberWaitingLobby } from '@/components/minigame/bomber/BomberWaitingLobby';
import type { useBomberSession } from '@/components/minigame/bomber/useBomberSession';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import type { useGunnySession } from '@/components/minigame/gunny/useGunnySession';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import type { useKittensSession } from '@/components/minigame/kittens/useKittensSession';
import { LudoWaitingLobby } from '@/components/minigame/ludo/LudoWaitingLobby';
import type { useLudoSession } from '@/components/minigame/ludo/useLudoSession';
import { SkyGardenWaitingLobby } from '@/components/minigame/skygarden/SkyGardenWaitingLobby';
import type { useSkyGardenSession } from '@/components/minigame/skygarden/useSkyGardenSession';
import { UnoWaitingLobby } from '@/components/minigame/uno/UnoWaitingLobby';
import type { useUnoSession } from '@/components/minigame/uno/useUnoSession';

export interface ArcadeWaitingLobbySwitchProps {
  busyAction: string | null;
  errorMessage: string | null;
  onDismissError: () => void;
  gunny: ReturnType<typeof useGunnySession>;
  uno: ReturnType<typeof useUnoSession>;
  kittens: ReturnType<typeof useKittensSession>;
  bomber: ReturnType<typeof useBomberSession>;
  ludo: ReturnType<typeof useLudoSession>;
  baucua: ReturnType<typeof useBauCuaSession>;
  skygarden: ReturnType<typeof useSkyGardenSession>;
  board: ReturnType<typeof useBoardGameSession>;
}

/**
 * Renders the active non-Monopoly waiting room (Gunny, UNO, Kittens, Bomber,
 * Ludo, Bau Cua, Sky Garden) with unified error banner, ready toggle, host kick,
 * and delete room wiring while keeping MiniGamePage.tsx concise.
 */
export function ArcadeWaitingLobbySwitch({
  busyAction,
  errorMessage,
  onDismissError,
  gunny,
  uno,
  kittens,
  bomber,
  ludo,
  baucua,
  skygarden,
  board,
}: ArcadeWaitingLobbySwitchProps) {
  if (gunny.inGunnyWaitingLobby && gunny.activeGunnyRoom) {
    return (
      <GunnyWaitingLobby
        room={gunny.activeGunnyRoom}
        myActorId={gunny.gunnyRoomMyActorId}
        starting={busyAction === 'gunny_start'}
        updatingLoadout={gunny.updatingGunnyLoadout}
        deletingRoom={gunny.deletingGunnyRoom}
        togglingReady={gunny.togglingGunnyReady}
        kickingActorId={gunny.kickingGunnyActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateLoadout={(patch) =>
          void gunny.handleUpdateGunnyLobbyLoadout(patch)
        }
        onToggleReady={(ready) => void gunny.handleToggleGunnyReady(ready)}
        onKickPlayer={(actorId) => void gunny.handleKickGunnyPlayer(actorId)}
        onStartMatch={(opts) => void gunny.handleStartGunnyLobbyMatch(opts)}
        onLeaveRoom={() => void gunny.handleLeaveGunnyLobby()}
        onDeleteRoom={() => void gunny.handleDeleteGunnyLobby()}
      />
    );
  }

  if (uno.inUnoWaitingLobby && uno.activeUnoRoom) {
    return (
      <UnoWaitingLobby
        room={uno.activeUnoRoom}
        myActorId={uno.unoRoomMyActorId}
        starting={busyAction === 'uno_start'}
        updatingConfig={uno.updatingUnoConfig}
        deletingRoom={uno.deletingUnoRoom}
        togglingReady={uno.togglingUnoReady}
        kickingActorId={uno.kickingUnoActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateConfig={(patch) => void uno.handleUpdateUnoLobbyConfig(patch)}
        onToggleReady={(ready) => void uno.handleToggleUnoReady(ready)}
        onKickPlayer={(actorId) => void uno.handleKickUnoPlayer(actorId)}
        onStartMatch={() => void uno.handleStartUnoLobbyMatch()}
        onLeaveRoom={() => void uno.handleLeaveUnoLobby()}
        onDeleteRoom={() => void uno.handleDeleteUnoLobby()}
      />
    );
  }

  if (kittens.inKittensWaitingLobby && kittens.activeKittensRoom) {
    return (
      <KittensWaitingLobby
        room={kittens.activeKittensRoom}
        myActorId={kittens.kittensRoomMyActorId}
        starting={busyAction === 'kittens_start'}
        updatingConfig={kittens.updatingKittensConfig}
        deletingRoom={kittens.deletingKittensRoom}
        togglingReady={kittens.togglingKittensReady}
        kickingActorId={kittens.kickingKittensActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateConfig={(patch) =>
          void kittens.handleUpdateKittensLobbyConfig(patch)
        }
        onToggleReady={(ready) => void kittens.handleToggleKittensReady(ready)}
        onKickPlayer={(actorId) =>
          void kittens.handleKickKittensPlayer(actorId)
        }
        onStartMatch={() => void kittens.handleStartKittensLobbyMatch()}
        onLeaveRoom={() => void kittens.handleLeaveKittensLobby()}
        onDeleteRoom={() => void kittens.handleDeleteKittensLobby()}
      />
    );
  }

  if (bomber.inBomberWaitingLobby && bomber.activeBomberRoom) {
    return (
      <BomberWaitingLobby
        room={bomber.activeBomberRoom}
        myActorId={bomber.bomberRoomMyActorId}
        starting={busyAction === 'bomber_start'}
        updatingConfig={bomber.updatingBomberConfig}
        deletingRoom={bomber.deletingBomberRoom}
        togglingReady={bomber.togglingBomberReady}
        kickingActorId={bomber.kickingBomberActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateConfig={(patch) =>
          void bomber.handleUpdateBomberLobbyConfig(patch)
        }
        onToggleReady={(ready) => void bomber.handleToggleBomberReady(ready)}
        onKickPlayer={(actorId) =>
          void bomber.handleKickBomberPlayer(actorId)
        }
        onStartMatch={() => void bomber.handleStartBomberLobbyMatch()}
        onLeaveRoom={() => void bomber.handleLeaveBomberLobby()}
        onDeleteRoom={() => void bomber.handleDeleteBomberLobby()}
      />
    );
  }

  if (ludo.inLudoWaitingLobby && ludo.activeLudoRoom) {
    return (
      <LudoWaitingLobby
        room={ludo.activeLudoRoom}
        myActorId={ludo.ludoMyActorId}
        starting={busyAction === 'ludo_start'}
        updatingConfig={ludo.updatingLudoConfig}
        deletingRoom={ludo.deletingLudoRoom}
        togglingReady={ludo.togglingLudoReady}
        kickingActorId={ludo.kickingLudoActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateConfig={(patch) =>
          void ludo.handleUpdateLudoLobbyConfig(patch)
        }
        onToggleReady={(ready) => void ludo.handleToggleLudoReady(ready)}
        onKickPlayer={(actorId) => void ludo.handleKickLudoPlayer(actorId)}
        onStartMatch={() => void ludo.handleStartLudoLobbyMatch()}
        onLeaveRoom={() => void ludo.handleLeaveLudoLobby()}
        onDeleteRoom={() => void ludo.handleDeleteLudoLobby()}
      />
    );
  }

  if (baucua.inBauCuaWaitingLobby && baucua.activeBauCuaRoom) {
    return (
      <BauCuaWaitingLobby
        room={baucua.activeBauCuaRoom}
        myActorId={baucua.bauCuaMyActorId}
        starting={busyAction === 'baucua_start'}
        updatingConfig={baucua.updatingBauCuaConfig}
        deletingRoom={baucua.deletingBauCuaRoom}
        togglingReady={baucua.togglingBauCuaReady}
        kickingActorId={baucua.kickingBauCuaActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateConfig={(patch) =>
          void baucua.handleUpdateBauCuaLobbyConfig(patch)
        }
        onToggleReady={(ready) => void baucua.handleToggleBauCuaReady(ready)}
        onKickPlayer={(actorId) =>
          void baucua.handleKickBauCuaPlayer(actorId)
        }
        onStartMatch={() => void baucua.handleStartBauCuaLobbyMatch()}
        onLeaveRoom={() => void baucua.handleLeaveBauCuaLobby()}
        onDeleteRoom={() => void baucua.handleDeleteBauCuaLobby()}
      />
    );
  }

  if (skygarden.inSkyGardenWaitingLobby && skygarden.activeSkyGardenRoom) {
    return (
      <SkyGardenWaitingLobby
        room={skygarden.activeSkyGardenRoom}
        myActorId={skygarden.skyGardenMyActorId}
        starting={busyAction === 'skygarden_start'}
        updatingConfig={skygarden.updatingSkyGardenConfig}
        deletingRoom={skygarden.deletingSkyGardenRoom}
        togglingReady={skygarden.togglingSkyGardenReady}
        kickingActorId={skygarden.kickingSkyGardenActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onUpdateConfig={(patch) =>
          void skygarden.handleUpdateSkyGardenLobbyConfig(patch)
        }
        onToggleReady={(ready) =>
          void skygarden.handleToggleSkyGardenReady(ready)
        }
        onKickPlayer={(actorId) =>
          void skygarden.handleKickSkyGardenPlayer(actorId)
        }
        onStartMatch={() => void skygarden.handleStartSkyGardenLobbyMatch()}
        onLeaveRoom={() => void skygarden.handleLeaveSkyGardenLobby()}
        onDeleteRoom={() => void skygarden.handleDeleteSkyGardenLobby()}
      />
    );
  }

  if (board.inBoardWaitingLobby && board.activeBoardRoom) {
    return (
      <BoardGameWaitingLobby
        room={board.activeBoardRoom}
        myActorId={board.boardMyActorId}
        starting={busyAction === 'board_start'}
        deletingRoom={board.deletingBoardRoom}
        togglingReady={board.togglingBoardReady}
        kickingActorId={board.kickingBoardActorId}
        errorMessage={errorMessage}
        onDismissError={onDismissError}
        onToggleReady={(ready) => void board.handleToggleBoardReady(ready)}
        onKickPlayer={(actorId) => void board.handleKickBoardPlayer(actorId)}
        onStartMatch={(fill) => void board.handleStartBoardLobbyMatch(fill)}
        onLeaveRoom={() => void board.handleLeaveBoardLobby()}
        onDeleteRoom={() => void board.handleDeleteBoardLobby()}
      />
    );
  }

  return null;
}
