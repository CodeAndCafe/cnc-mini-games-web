'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import '@/styles/minigame-gunny.css';

import {
  getGunnyRoom,
  leaveGunnyRoom,
  openGunnyRoomStream,
  stepGunnyAI,
  submitGunnyAction,
} from '@/lib/minigame/gunny/api';
import {
  computeGunnyMatchSummary,
  createGunnyMatch,
} from '@/lib/minigame/gunny/engine';
import {
  type GunnyTransport,
  GunnyMatchController,
} from '@/lib/minigame/gunny/matchController';
import {
  isGunnySfxMuted,
  playGunnySfx,
  prewarmGunnySfx,
  toggleGunnySfxMuted,
} from '@/lib/minigame/gunny/soundFx';
import type {
  AvatarId,
  BossId,
  GunnyGameState,
  GunnyMatchFinishSummary,
  GunnyPveMode,
  GunnyPvpFormat,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

import { GunnyArmoryModal } from '@/components/minigame/gunny/GunnyArmoryModal';
import { GunnyCanvas } from '@/components/minigame/gunny/GunnyCanvas';
import {
  GunnyBottomConsole,
  GunnyTopBar,
} from '@/components/minigame/gunny/GunnyHud';
import { GunnyRulesModal } from '@/components/minigame/gunny/GunnyRulesModal';
import { GunnyVictoryModal } from '@/components/minigame/gunny/GunnyVictoryModal';
import { useGunnyKeyboard } from '@/components/minigame/gunny/useGunnyKeyboard';

export interface GunnyGameShellProps {
  mode: 'solo_pvp' | 'boss_raid' | 'online_pvp';
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  maxPlayers?: 1 | 2 | 3 | 4;
  allyBotCount?: 0 | 1 | 2 | 3;
  initialState?: GunnyGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  roomId?: string;
  roomCode?: string;
  myPlayerId?: string;
  authToken?: string;
  mapId: MapId;
  bossId?: BossId;
  weaponId: WeaponId;
  avatarId: AvatarId;
  teamSize?: 1 | 2 | 3 | 4;
  botDifficulty?: 'easy' | 'medium' | 'hard';
  playerName: string;
  isGuest: boolean;
  replaying?: boolean;
  onExit: () => void;
  onRematch?: () => void;
  onFollowRematch?: (rematchRoomId: string) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: (summary: GunnyMatchFinishSummary) => void;
}

function createRoomTransport(
  roomId: string,
  authToken?: string,
): GunnyTransport {
  return {
    submit: (action) => submitGunnyAction(roomId, action, { authToken }),
    stepAI: () => stepGunnyAI(roomId, { authToken }),
    refetch: () => getGunnyRoom(roomId, { authToken }),
    subscribe: (handlers) =>
      openGunnyRoomStream(roomId, { ...handlers, authToken }),
  };
}

/** Keeps a click from moving keyboard focus onto a HUD button. */
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

export function GunnyGameShell(props: GunnyGameShellProps) {
  const {
    mode,
    pvpFormat,
    pveMode,
    bossRushCount,
    maxPlayers,
    allyBotCount,
    initialState,
    initialVerifiedResult = null,
    roomId,
    roomCode,
    myPlayerId,
    authToken,
    mapId,
    bossId,
    weaponId,
    avatarId,
    teamSize = 1,
    botDifficulty = 'medium',
    playerName,
    isGuest,
    replaying = false,
    onExit,
    onRematch,
    onFollowRematch,
    onRoomClosed,
    onMatchFinished,
  } = props;

  const shellRef = useRef<HTMLDivElement>(null);
  const onFollowRematchRef = useRef(onFollowRematch);
  onFollowRematchRef.current = onFollowRematch;
  const onRoomClosedRef = useRef(onRoomClosed);
  onRoomClosedRef.current = onRoomClosed;
  const exitingRef = useRef(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const createLocalMatch = useCallback(
    () =>
      createGunnyMatch({
        mode: mode === 'online_pvp' ? 'solo_pvp' : mode,
        pvpFormat,
        pveMode,
        bossRushCount,
        maxPlayers,
        allyBotCount,
        mapId,
        bossId,
        playerName,
        playerId: myPlayerId || 'player_1',
        isGuest,
        weaponId,
        avatarId,
        teamSize,
        botDifficulty,
      }),
    [
      allyBotCount,
      avatarId,
      bossId,
      bossRushCount,
      botDifficulty,
      isGuest,
      mapId,
      maxPlayers,
      mode,
      myPlayerId,
      playerName,
      pveMode,
      pvpFormat,
      teamSize,
      weaponId,
    ],
  );

  const [controller] = useState(
    () =>
      new GunnyMatchController({
        initialState: initialState ?? createLocalMatch(),
        initialVerifiedResult,
        myActorId: myPlayerId,
        transport: roomId ? createRoomTransport(roomId, authToken) : null,
        allowOfflineFallback: mode !== 'online_pvp',
        onToast: setToastMsg,
        onRematch: (rematchRoomId) =>
          onFollowRematchRef.current?.(rematchRoomId),
        onRoomClosed: (reason) => {
          if (!exitingRef.current) onRoomClosedRef.current?.(reason);
        },
        playSfx: playGunnySfx,
      }),
  );
  const {
    state,
    myActorId,
    verifiedResult,
    isOffline,
    isReplayPlaying,
    isMyTurn,
    canAct,
    turnStartedAtMs,
  } = useSyncExternalStore(
    controller.subscribe,
    controller.getView,
    controller.getView,
  );

  const myActor = useMemo(
    () => state.actors.find((a) => a.id === myActorId) ?? null,
    [myActorId, state.actors],
  );
  const activeActor = useMemo(
    () => state.actors.find((a) => a.id === state.activeActorId) ?? null,
    [state.activeActorId, state.actors],
  );

  const [muted, setMuted] = useState<boolean>(() => isGunnySfxMuted());
  const [overviewMode, setOverviewMode] = useState<boolean>(false);
  const [armoryOpen, setArmoryOpen] = useState<boolean>(false);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [windPulse, setWindPulse] = useState<boolean>(false);
  const [victorySummary, setVictorySummary] =
    useState<GunnyMatchFinishSummary | null>(null);

  const finishedReportedRef = useRef<string | null>(null);
  const prevWindRef = useRef<number>(state.windTenths);

  useEffect(() => {
    controller.start();
    return () => controller.stop();
  }, [controller]);

  // Opening the audio device takes tens of milliseconds: not on the first shot.
  useEffect(() => {
    const timer = setTimeout(prewarmGunnySfx, 250);
    return () => clearTimeout(timer);
  }, []);

  // The site header blurs whatever scrolls beneath it. Over an animating
  // arena that means re-blurring on every single frame.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.gnArena = 'on';
    return () => {
      delete root.dataset.gnArena;
    };
  }, []);

  // Keys must reach the arena, not the button that launched the match.
  const focusArena = useCallback(() => {
    shellRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(focusArena, [focusArena]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (state.windTenths === prevWindRef.current) return undefined;
    prevWindRef.current = state.windTenths;
    setWindPulse(true);
    playGunnySfx('wind_shift');
    const t = setTimeout(() => setWindPulse(false), 900);
    return () => clearTimeout(t);
  }, [state.windTenths]);

  const handleToggleMute = useCallback(
    () => setMuted(toggleGunnySfxMuted()),
    [],
  );
  const handleToggleOverview = useCallback(
    () => setOverviewMode((v) => !v),
    [],
  );
  const handleOpenArmory = useCallback(() => setArmoryOpen(true), []);
  const handleOpenRules = useCallback(() => setRulesOpen(true), []);
  const handleCloseArmory = useCallback(() => {
    setArmoryOpen(false);
    focusArena();
  }, [focusArena]);
  const handleCloseRules = useCallback(() => {
    setRulesOpen(false);
    focusArena();
  }, [focusArena]);

  useGunnyKeyboard(controller, shellRef, {
    paused: armoryOpen || rulesOpen || victorySummary !== null,
    onToggleMute: handleToggleMute,
  });

  // Show Victory Modal & report match summary once final replay completes
  useEffect(() => {
    if (state.phase !== 'finished' || isReplayPlaying) return;
    const summary = computeGunnyMatchSummary(
      state,
      myActorId,
      isOffline,
      verifiedResult,
    );
    setVictorySummary(summary);
    if (finishedReportedRef.current === state.matchId) return;
    finishedReportedRef.current = state.matchId;

    playGunnySfx(
      summary.isDraw
        ? 'wind_shift'
        : summary.won
          ? 'victory_fanfare'
          : 'defeat_horn',
    );
    onMatchFinished?.(summary);
  }, [
    isOffline,
    isReplayPlaying,
    myActorId,
    onMatchFinished,
    state,
    verifiedResult,
  ]);

  const handlePlayAgain = useCallback(() => {
    if (replaying) return;
    if (onRematch && roomId && !isOffline) {
      onRematch();
      return;
    }
    const nextMatch = createLocalMatch();
    finishedReportedRef.current = null;
    prevWindRef.current = nextMatch.windTenths;
    setVictorySummary(null);
    controller.restartLocally(nextMatch, myPlayerId || 'player_1');
    focusArena();
  }, [
    controller,
    createLocalMatch,
    focusArena,
    isOffline,
    myPlayerId,
    onRematch,
    replaying,
    roomId,
  ]);

  const handleExit = useCallback(() => {
    exitingRef.current = true;
    if (roomId && !isOffline && state.phase !== 'finished') {
      void leaveGunnyRoom(roomId, { authToken });
    }
    onExit();
  }, [authToken, isOffline, onExit, roomId, state.phase]);

  return (
    <div
      ref={shellRef}
      className="gn-shell"
      tabIndex={-1}
      onPointerDown={focusArena}
    >
      <div onMouseDown={keepFocus}>
        <GunnyTopBar
          gameState={state}
          turnStartedAtMs={turnStartedAtMs}
          timerPaused={isReplayPlaying || state.phase !== 'aiming'}
          isOffline={isOffline}
          roomCode={roomCode}
          muted={muted}
          overviewMode={overviewMode}
          windChangedPulse={windPulse}
          onToggleMute={handleToggleMute}
          onToggleOverview={handleToggleOverview}
          onOpenArmory={handleOpenArmory}
          onOpenRules={handleOpenRules}
          onExit={handleExit}
        />
      </div>

      <div className="gn-stage-wrap">
        <GunnyCanvas controller={controller} overviewMode={overviewMode} />
        {toastMsg ? (
          <div className="gn-toast" role="status">
            {toastMsg}
          </div>
        ) : null}
      </div>

      <div onMouseDown={keepFocus}>
        <GunnyBottomConsole
          controller={controller}
          gameState={state}
          myActor={myActor}
          activeActor={activeActor}
          isMyTurn={isMyTurn}
          isReplayPlaying={isReplayPlaying}
          canAct={canAct}
        />
      </div>

      <GunnyArmoryModal
        open={armoryOpen}
        equippedWeaponId={myActor?.weaponId ?? weaponId}
        onClose={handleCloseArmory}
      />

      <GunnyRulesModal open={rulesOpen} onClose={handleCloseRules} />

      <GunnyVictoryModal
        open={Boolean(victorySummary)}
        summary={victorySummary}
        replaying={replaying}
        onPlayAgain={handlePlayAgain}
        onBackToHub={handleExit}
      />
    </div>
  );
}

export default GunnyGameShell;
