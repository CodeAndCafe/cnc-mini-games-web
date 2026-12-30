'use client';

import {
  Cloud,
  Coins,
  Gem,
  Lock,
  LogOut,
  Sparkles,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import '@/styles/minigame-skygarden.css';

import {
  fetchNeighborGarden,
  fetchPersistentGarden,
  fetchSkyGardenNeighbors,
  leaveSkyGardenRoom,
  postNeighborInteract,
  postPersistentGardenAction,
  submitSkyGardenRoomAction,
  submitSkyGardenSoloMatch,
  subscribeSkyGardenRoomStream,
} from '@/lib/minigame/skygarden/api';
import {
  NPC_NEIGHBORS,
  SKYGARDEN_MODE_CONFIGS,
  TIER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  advanceGarden,
  applyGardenAction,
  applySkyGardenRoomAction,
  buildNpcGarden,
  cloneGardenState,
  createSkyGardenRoomGame,
  finishSkyGardenRoomGame,
  interactNeighbor,
  loadOfflineGardenState,
  saveOfflineGardenState,
  summarizeNeighbor,
  tickSkyGardenRoomGame,
} from '@/lib/minigame/skygarden/engine';
import {
  isSkyGardenSfxMuted,
  playSkyGardenSfx,
  prewarmSkyGardenSfx,
  toggleSkyGardenSfxMuted,
} from '@/lib/minigame/skygarden/soundFx';
import {
  type GardenActionPayload,
  type NeighborSummary,
  type SkyGardenLocalLaunchConfig,
  type SkyGardenRoomGameState,
  type SkyGardenRoomSnapshot,
  type SkyGardenState,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { verifySkyGardenResult } from '@/lib/minigame/verifier/verifySkyGarden';

import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';
import {
  type SkyGardenBurstSignal,
  SkyGardenCanvas,
} from '@/components/minigame/skygarden/SkyGardenCanvas';
import {
  type SkyGardenDrawerTab,
  SkyGardenDrawers,
} from '@/components/minigame/skygarden/SkyGardenDrawers';
import { SkyGardenVictoryModal } from '@/components/minigame/skygarden/SkyGardenVictoryModal';

export interface SkyGardenGameShellProps {
  initialState?: SkyGardenRoomGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: SkyGardenLocalLaunchConfig;
  roomId?: string;
  roomCode?: string;
  myPlayerId?: string;
  authToken?: string;
  replaying?: boolean;
  onExit: () => void;
  onRematch: () => void;
  onFollowRematch?: (rematchRoomId: string, room?: SkyGardenRoomSnapshot) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

function makeActionId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function SkyGardenGameShell({
  initialState,
  initialVerifiedResult = null,
  localConfig,
  roomId,
  roomCode,
  myPlayerId,
  authToken,
  replaying = false,
  onExit,
  onRematch,
  onFollowRematch,
  onRoomClosed,
  onMatchFinished,
}: SkyGardenGameShellProps) {
  const isOnlineRoom = Boolean(roomId && initialState);
  const mode = initialState?.mode ?? localConfig?.mode ?? 'zen_garden';
  const isZenMode = !isOnlineRoom && mode === 'zen_garden';
  const resolvedActorId = myPlayerId || localConfig?.playerId || 'local-human';
  const resolvedName = localConfig?.playerName || 'Nông Dân Mây';

  const [zenGarden, setZenGarden] = useState<SkyGardenState>(() =>
    loadOfflineGardenState(resolvedActorId, resolvedName),
  );
  const [zenBackendOnline, setZenBackendOnline] = useState(false);

  const [roomGame, setRoomGame] = useState<SkyGardenRoomGameState | null>(() => {
    if (initialState) return initialState;
    if (!isZenMode) {
      return createSkyGardenRoomGame({
        matchId: `sg-solo-${Date.now()}`,
        mode,
        playerName: resolvedName,
        playerId: resolvedActorId,
        playerType: localConfig?.isGuest === false ? 'user' : 'guest',
        playerCount: localConfig?.playerCount ?? 3,
        difficulty: localConfig?.difficulty ?? 'medium',
        durationSec: localConfig?.durationSec ?? 180,
      });
    }
    return null;
  });

  const [serverVerified, setServerVerified] = useState<GameResultEnvelope | null>(
    initialVerifiedResult,
  );
  const [activeTier, setActiveTier] = useState(0);
  const [selectedPlotIndex, setSelectedPlotIndex] = useState(0);
  const [drawerTab, setDrawerTab] = useState<SkyGardenDrawerTab>('shop');
  const [busy, setBusy] = useState(false);
  const [submittingZen, setSubmittingZen] = useState(false);
  const [muted, setMuted] = useState(() => isSkyGardenSfxMuted());
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [burst, setBurst] = useState<SkyGardenBurstSignal | null>(null);
  const [neighbors, setNeighbors] = useState<NeighborSummary[]>(() =>
    NPC_NEIGHBORS.map((n) => {
      const g = buildNpcGarden(n.targetId);
      return g ? summarizeNeighbor(g, true, n.avatarSeed) : null;
    }).filter((x): x is NeighborSummary => x !== null),
  );
  const [visitingNeighbor, setVisitingNeighbor] = useState<SkyGardenState | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const soloReportedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const burstSeqRef = useRef(0);

  const showToast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const triggerBurst = useCallback(
    (kind: SkyGardenBurstSignal['kind'], plotIndex?: number, label?: string) => {
      burstSeqRef.current += 1;
      setBurst({ seq: burstSeqRef.current, kind, plotIndex, label });
    },
    [],
  );

  // Prewarm shared WebAudio context on mount
  useEffect(() => {
    prewarmSkyGardenSfx();
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Load persistent Zen Garden + Neighbors from API when online (falls back cleanly to offline localStorage)
  useEffect(() => {
    if (!isZenMode) return;
    let alive = true;
    void (async () => {
      const [gRes, nbRes] = await Promise.all([
        fetchPersistentGarden({ authToken }),
        fetchSkyGardenNeighbors({ authToken }),
      ]);
      if (!alive) return;
      if (gRes.garden && !gRes.offline) {
        setZenGarden(gRes.garden);
        setZenBackendOnline(true);
        saveOfflineGardenState(gRes.garden);
      }
      if (nbRes.neighbors.length > 0 && !nbRes.offline) {
        setNeighbors(nbRes.neighbors);
      }
    })();
    return () => {
      alive = false;
    };
  }, [authToken, isZenMode]);

  // Subscribe to SSE updates when playing an Online Room match
  useEffect(() => {
    if (!isOnlineRoom || !roomId) return;
    return subscribeSkyGardenRoomStream(roomId, {
      authToken,
      onRoomUpdate: (snapshot) => {
        if (snapshot.gameState) setRoomGame(snapshot.gameState);
        if (snapshot.verifiedResult) setServerVerified(snapshot.verifiedResult);
      },
      onRematch: (rematchRoomId, snapshot) => {
        onFollowRematch?.(rematchRoomId, snapshot ?? undefined);
      },
      onRoomClosed: (reason) => {
        onRoomClosed?.(reason);
      },
    });
  }, [authToken, isOnlineRoom, onFollowRematch, onRoomClosed, roomId]);

  // 1-second simulation heartbeat (keeps crops, machines, hybrid bench, bots, and timer alive!)
  useEffect(() => {
    const id = window.setInterval(() => {
      const sec = Math.floor(Date.now() / 1000);
      setNowSec(sec);
      if (isZenMode) {
        setZenGarden((prev) => {
          const next = cloneGardenState(prev);
          advanceGarden(next, next.lastTickSec, sec);
          return next;
        });
      } else if (!isOnlineRoom) {
        setRoomGame((prev) => {
          if (!prev || prev.phase === 'finished') return prev;
          const next: SkyGardenRoomGameState = {
            ...prev,
            players: prev.players.map((p) => ({
              ...p,
              garden: cloneGardenState(p.garden),
            })),
          };
          const ended = tickSkyGardenRoomGame(next, sec);
          if (ended) playSkyGardenSfx('victory_fanfare');
          return next;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOnlineRoom, isZenMode]);

  // Auto-submit completed Solo Harvest Festival / Co-op Beanstalk match to /solo verifier
  useEffect(() => {
    if (
      isZenMode ||
      isOnlineRoom ||
      !roomGame ||
      roomGame.phase !== 'finished' ||
      soloReportedRef.current
    ) {
      return;
    }
    soloReportedRef.current = true;
    const mySeat =
      roomGame.players.find((p) => p.id === resolvedActorId) ?? roomGame.players[0];
    if (!mySeat) return;
    const g = mySeat.garden;
    const won =
      roomGame.mode === 'coop_beanstalk'
        ? Boolean(roomGame.coopCleared)
        : roomGame.winnerId === mySeat.id;
    void submitSkyGardenSoloMatch(
      {
        matchId: roomGame.matchId,
        mode: roomGame.mode,
        durationSec: Math.max(1, roomGame.lastTickSec - roomGame.startedAtSec),
        prosperityScore: g.prosperityScore,
        gold: g.gold,
        level: g.level,
        totalHarvests: g.stats.totalHarvests,
        rareHarvests: g.stats.rareHarvests,
        hybridsBred: g.stats.hybridsBred,
        productsCrafted: g.stats.productsCrafted,
        airshipsLaunched: g.stats.airshipsLaunched,
        peakPotLevel: g.stats.peakPotLevel,
        won,
      },
      { authToken },
    ).then((res) => {
      if (res.result?.verifiedResult) {
        setServerVerified(res.result.verifiedResult);
      }
      onMatchFinished?.();
    });
  }, [authToken, isOnlineRoom, isZenMode, onMatchFinished, resolvedActorId, roomGame]);

  const myGarden: SkyGardenState = useMemo(() => {
    if (isZenMode || !roomGame) return zenGarden;
    const seat =
      roomGame.players.find((p) => p.id === resolvedActorId) ?? roomGame.players[0];
    return seat?.garden ?? zenGarden;
  }, [isZenMode, resolvedActorId, roomGame, zenGarden]);

  const canvasGarden = visitingNeighbor ?? myGarden;

  const playSfxForAction = useCallback(
    (payload: GardenActionPayload, msg: string, ok: boolean) => {
      if (payload.type === 'harvest') {
        const isRare = msg.includes('đột biến');
        playSkyGardenSfx(isRare ? 'rare_mutation' : 'harvest_sparkle');
        triggerBurst(isRare ? 'rare' : 'harvest', payload.plotIndex, isRare ? 'ĐỘT BIẾN!' : '+THU HOẠCH');
      } else if (payload.type === 'water') {
        playSkyGardenSfx('water_splash');
        triggerBurst('water', payload.plotIndex, '+20% Tốc');
      } else if (payload.type === 'clear_pest') {
        playSkyGardenSfx('clear_pest');
        triggerBurst('pest', payload.plotIndex, 'Sạch sâu!');
      } else if (payload.type === 'enhance_pot') {
        playSkyGardenSfx(ok ? 'enhance_ok' : 'enhance_fail');
        if (ok) triggerBurst('enhance', payload.plotIndex, 'LÊN CẤP!');
      } else if (payload.type === 'fulfill_airship') {
        playSkyGardenSfx('airship_launch');
        triggerBurst('airship', undefined, 'KHINH KHÍ CẦU!');
      } else if (payload.type === 'sell_market') {
        playSkyGardenSfx('coin_chime');
      } else if (payload.type === 'plant') {
        playSkyGardenSfx('plant_seed');
      } else {
        playSkyGardenSfx('ui_click');
      }
    },
    [triggerBurst],
  );

  const handleAction = useCallback(
    async (rawPayload: GardenActionPayload) => {
      if (busy) return;
      const payload: GardenActionPayload = {
        ...rawPayload,
        actionId: rawPayload.actionId || makeActionId(rawPayload.type),
      };
      setBusy(true);
      try {
        if (isOnlineRoom && roomId) {
          const res = await submitSkyGardenRoomAction(roomId, payload, { authToken });
          if (res.room?.gameState) {
            setRoomGame(res.room.gameState);
            if (res.room.verifiedResult) setServerVerified(res.room.verifiedResult);
            playSfxForAction(payload, '', true);
          } else if (res.error) {
            showToast(res.error, 'error');
          }
          return;
        }

        if (isZenMode) {
          if (zenBackendOnline) {
            const res = await postPersistentGardenAction(payload, { authToken });
            if (res.garden && !res.offline) {
              setZenGarden(res.garden);
              saveOfflineGardenState(res.garden);
              const msg = res.result?.messageVi || 'Đã cập nhật Vườn Mây';
              playSfxForAction(payload, msg, res.result?.success !== false);
              showToast(msg, res.result?.success === false ? 'error' : 'ok');
              return;
            }
            if (res.error && !res.offline) {
              showToast(res.error, 'error');
              return;
            }
            setZenBackendOnline(false);
          }
          const copy = cloneGardenState(zenGarden);
          const localRes = applyGardenAction(copy, payload, Math.floor(Date.now() / 1000));
          if (!localRes.ok) {
            showToast(localRes.error, 'error');
            return;
          }
          setZenGarden(copy);
          saveOfflineGardenState(copy);
          playSfxForAction(payload, localRes.result.messageVi, localRes.result.success);
          showToast(localRes.result.messageVi, localRes.result.success ? 'ok' : 'error');
          return;
        }

        if (roomGame) {
          const next: SkyGardenRoomGameState = {
            ...roomGame,
            players: roomGame.players.map((p) => ({
              ...p,
              garden: cloneGardenState(p.garden),
            })),
          };
          const res = applySkyGardenRoomAction(
            next,
            resolvedActorId,
            payload,
            Math.floor(Date.now() / 1000),
          );
          if (!res.ok) {
            showToast(res.error, 'error');
            return;
          }
          setRoomGame(next);
          playSfxForAction(payload, res.result.messageVi, res.result.success);
          showToast(res.result.messageVi, res.result.success ? 'ok' : 'error');
        }
      } finally {
        setBusy(false);
      }
    },
    [
      authToken,
      busy,
      isOnlineRoom,
      isZenMode,
      playSfxForAction,
      resolvedActorId,
      roomGame,
      roomId,
      showToast,
      zenBackendOnline,
      zenGarden,
    ],
  );

  // Smart plot click: select plot, and if already selected execute its obvious primary action!
  const handleSelectPlot = useCallback(
    (plotIndex: number) => {
      if (visitingNeighbor) {
        setSelectedPlotIndex(plotIndex);
        return;
      }
      const pl = myGarden.plots[plotIndex];
      if (plotIndex === selectedPlotIndex && pl) {
        if (pl.plantId && pl.progress >= PROGRESS_MAX) {
          void handleAction({ type: 'harvest', plotIndex });
          return;
        }
        if (pl.pest !== 'none') {
          void handleAction({ type: 'clear_pest', plotIndex });
          return;
        }
        if (pl.plantId && !pl.watered && pl.progress < PROGRESS_MAX) {
          void handleAction({ type: 'water', plotIndex });
          return;
        }
      }
      playSkyGardenSfx('ui_click');
      setSelectedPlotIndex(plotIndex);
    },
    [handleAction, myGarden.plots, selectedPlotIndex, visitingNeighbor],
  );

  const handleVisitNeighbor = useCallback(
    async (targetId: string) => {
      setBusy(true);
      try {
        if (zenBackendOnline) {
          const res = await fetchNeighborGarden(targetId, { authToken });
          if (res.garden && !res.offline) {
            setVisitingNeighbor(res.garden);
            setActiveTier(0);
            setDrawerTab('social');
            return;
          }
        }
        const localNpc = buildNpcGarden(targetId, Math.floor(Date.now() / 1000));
        if (localNpc) {
          setVisitingNeighbor(localNpc);
          setActiveTier(0);
          setDrawerTab('social');
        }
      } finally {
        setBusy(false);
      }
    },
    [authToken, zenBackendOnline],
  );

  const handleInteractNeighbor = useCallback(
    async (
      targetId: string,
      action: 'water' | 'clear_pest' | 'steal',
      plotIndex: number,
    ) => {
      if (!visitingNeighbor || busy) return;
      const actionId = makeActionId(`nb-${action}`);
      setBusy(true);
      try {
        if (zenBackendOnline) {
          const res = await postNeighborInteract(
            targetId,
            { actionId, action, plotIndex },
            { authToken },
          );
          if (!res.offline && res.result) {
            if (res.visitorGarden) {
              setZenGarden(res.visitorGarden);
              saveOfflineGardenState(res.visitorGarden);
            }
            if (res.targetGarden) setVisitingNeighbor(res.targetGarden);
            playSkyGardenSfx(res.result.success ? 'coin_chime' : 'enhance_fail');
            showToast(res.result.messageVi, res.result.success ? 'ok' : 'error');
            return;
          }
        }
        const visitorCopy = cloneGardenState(zenGarden);
        const targetCopy = cloneGardenState(visitingNeighbor);
        const localRes = interactNeighbor(
          visitorCopy,
          targetCopy,
          { actionId, action, plotIndex },
          Math.floor(Date.now() / 1000),
        );
        if (!localRes.ok) {
          showToast(localRes.error, 'error');
          return;
        }
        setZenGarden(visitorCopy);
        saveOfflineGardenState(visitorCopy);
        setVisitingNeighbor(targetCopy);
        playSkyGardenSfx(localRes.result.success ? 'coin_chime' : 'enhance_fail');
        showToast(localRes.result.messageVi, localRes.result.success ? 'ok' : 'error');
      } finally {
        setBusy(false);
      }
    },
    [authToken, busy, showToast, visitingNeighbor, zenBackendOnline, zenGarden],
  );

  const handleSubmitZenScore = useCallback(async () => {
    if (submittingZen) return;
    setSubmittingZen(true);
    try {
      const res = await submitSkyGardenSoloMatch(
        {
          matchId: `sg-zen-${Date.now()}`,
          mode: 'zen_garden',
          durationSec: Math.max(10, zenGarden.actionSeq * 6),
          prosperityScore: zenGarden.prosperityScore,
          gold: zenGarden.gold,
          level: zenGarden.level,
          totalHarvests: zenGarden.stats.totalHarvests,
          rareHarvests: zenGarden.stats.rareHarvests,
          hybridsBred: zenGarden.stats.hybridsBred,
          productsCrafted: zenGarden.stats.productsCrafted,
          airshipsLaunched: zenGarden.stats.airshipsLaunched,
          peakPotLevel: zenGarden.stats.peakPotLevel,
          won: zenGarden.prosperityScore >= 1200,
        },
        { authToken },
      );
      if (res.result) {
        showToast(
          `Đã lưu điểm Thịnh Vượng ${zenGarden.prosperityScore.toLocaleString('vi-VN')} lên Bảng Vàng (ELO ${res.result.eloDelta >= 0 ? '+' : ''}${res.result.eloDelta})!`,
          'ok',
        );
        onMatchFinished?.();
      } else {
        showToast('Đang chơi ngoại tuyến, tiến độ Vườn Mây đã lưu trên máy!', 'ok');
      }
    } finally {
      setSubmittingZen(false);
    }
  }, [authToken, onMatchFinished, showToast, submittingZen, zenGarden]);

  const handleExitClick = useCallback(() => {
    if (isOnlineRoom && roomId) {
      void leaveSkyGardenRoom(roomId, { authToken });
    }
    onExit();
  }, [authToken, isOnlineRoom, onExit, roomId]);

  const verifiedEnvelope = useMemo(() => {
    if (!roomGame || roomGame.phase !== 'finished') return null;
    return verifySkyGardenResult(roomGame, {
      myActorId: resolvedActorId,
      isOffline: !isOnlineRoom,
      serverVerified,
    });
  }, [isOnlineRoom, resolvedActorId, roomGame, serverVerified]);

  const modeCfg = SKYGARDEN_MODE_CONFIGS[mode];
  const remainingSec = roomGame ? Math.max(0, roomGame.endsAtSec - nowSec) : 0;

  return (
    <section className="sg-shell" aria-label="Đấu trường Vườn Mây">
      {/* Top HUD Bar */}
      <div className="sg-topbar">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white">
            <Cloud className="h-4 w-4" aria-hidden="true" />
            <span>{modeCfg.nameVi}</span>
          </span>
          {roomCode ? (
            <span className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-black text-sky-700 dark:text-sky-300">
              Phòng {roomCode}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-black text-[var(--ink-primary)]">
            <Coins className="h-3.5 w-3.5 text-yellow-500" aria-hidden="true" />
            {myGarden.gold.toLocaleString('vi-VN')}
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-black text-sky-600 dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {myGarden.starDust} Bụi
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-black text-violet-600 dark:text-violet-300">
            <Gem className="h-3.5 w-3.5" aria-hidden="true" />
            {myGarden.gems}
          </span>
          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            Lv.{myGarden.level} · {myGarden.prosperityScore.toLocaleString('vi-VN')} TV
          </span>
          {roomGame ? (
            <span className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1 font-mono text-xs font-black text-white">
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              {formatClock(remainingSec)}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {roomGame && roomGame.phase === 'playing' && !isOnlineRoom ? (
            <button
              type="button"
              onClick={() => {
                const next: SkyGardenRoomGameState = {
                  ...roomGame,
                  players: roomGame.players.map((p) => ({
                    ...p,
                    garden: cloneGardenState(p.garden),
                  })),
                };
                finishSkyGardenRoomGame(next, 'player_finished', Math.floor(Date.now() / 1000));
                setRoomGame(next);
                playSkyGardenSfx('victory_fanfare');
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-black text-emerald-700 dark:text-emerald-300"
            >
              Chốt điểm
            </button>
          ) : null}
          <button
            type="button"
            aria-label={muted ? 'Bật âm thanh Vườn Mây' : 'Tắt âm thanh Vườn Mây'}
            onClick={() => setMuted(toggleSkyGardenSfxMuted())}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <ArenaFullscreenButton />
          <button
            type="button"
            onClick={handleExitClick}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3 text-xs font-black text-rose-700 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Rời vườn</span>
          </button>
        </div>
      </div>

      {/* Co-op Beanstalk Goal or Live Harvest Festival Standings Strip */}
      {roomGame ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2 text-xs">
          {roomGame.mode === 'coop_beanstalk' ? (
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <span className="font-black text-emerald-700 dark:text-emerald-300">
                Mục tiêu Cây Đậu Co-op:{' '}
                {(roomGame.coopTotalScore ?? 0).toLocaleString('vi-VN')} /{' '}
                {(roomGame.coopGoalScore ?? 0).toLocaleString('vi-VN')} TV
              </span>
              <div className="h-2.5 min-w-[140px] flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        ((roomGame.coopTotalScore ?? 0) * 100) /
                          Math.max(1, roomGame.coopGoalScore ?? 1),
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {[...roomGame.players]
                .sort((a, b) => b.garden.prosperityScore - a.garden.prosperityScore)
                .map((p, idx) => (
                  <span
                    key={p.id}
                    className={`rounded-lg border px-2.5 py-1 font-bold ${
                      p.id === resolvedActorId
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]'
                    }`}
                  >
                    #{idx + 1} {p.displayName}: {p.garden.prosperityScore.toLocaleString('vi-VN')}
                  </span>
                ))}
            </div>
          )}
        </div>
      ) : null}

      {toast ? (
        <div className="sg-toast-banner" data-tone={toast.tone} role="status">
          {toast.text}
        </div>
      ) : null}

      {/* Main Split: 60fps Animated Canvas + Interactive Dock */}
      <div className="sg-arena-grid">
        <div className="sg-stage-card">
          <SkyGardenCanvas
            garden={canvasGarden}
            activeTier={activeTier}
            selectedPlotIndex={selectedPlotIndex}
            visitingName={visitingNeighbor?.ownerName ?? null}
            burstSignal={burst}
            onSelectPlot={handleSelectPlot}
            onAirshipClick={() => setDrawerTab('airship')}
          />

          {/* Beanstalk Tier Elevator (Tầng 1..6) */}
          <div className="sg-tier-elevator">
            <div className="flex flex-wrap items-center gap-1.5">
              {TIER_CATALOG.map((t) => {
                const unlocked = t.index < canvasGarden.unlockedTiers;
                const isNextUnlock =
                  !visitingNeighbor && t.index === myGarden.unlockedTiers;
                return (
                  <button
                    key={t.index}
                    type="button"
                    data-active={activeTier === t.index}
                    data-locked={!unlocked}
                    disabled={!unlocked && !isNextUnlock}
                    onClick={() => {
                      if (unlocked) {
                        setActiveTier(t.index);
                        setSelectedPlotIndex(t.index * PLOTS_PER_TIER);
                      } else if (isNextUnlock) {
                        void handleAction({ type: 'unlock_tier', tierIndex: t.index });
                      }
                    }}
                    className="sg-tier-btn"
                  >
                    {!unlocked ? <Lock className="h-3 w-3" aria-hidden="true" /> : null}
                    <span>
                      T{t.index + 1}
                      {isNextUnlock
                        ? ` (${myGarden.level >= t.unlockLevel ? 'Mở Free' : `${t.unlockGold}V`})`
                        : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-bold text-sky-200">
              Nhấp 2 lần vào ô để thu hoạch / tưới / bắt sâu nhanh
            </span>
          </div>
        </div>

        <SkyGardenDrawers
          activeTab={drawerTab}
          onTabChange={setDrawerTab}
          garden={myGarden}
          selectedPlotIndex={selectedPlotIndex}
          neighbors={neighbors}
          visitingNeighbor={visitingNeighbor}
          busy={busy}
          canSubmitZenScore={isZenMode}
          submittingZenScore={submittingZen}
          onAction={(payload) => void handleAction(payload)}
          onVisitNeighbor={(id) => void handleVisitNeighbor(id)}
          onLeaveNeighbor={() => setVisitingNeighbor(null)}
          onInteractNeighbor={(id, act, idx) =>
            void handleInteractNeighbor(id, act, idx)
          }
          onSubmitZenScore={() => void handleSubmitZenScore()}
        />
      </div>

      {roomGame && roomGame.phase === 'finished' ? (
        <SkyGardenVictoryModal
          open={roomGame.phase === 'finished'}
          state={roomGame}
          myActorId={resolvedActorId}
          isOffline={!isOnlineRoom}
          verifiedEnvelope={verifiedEnvelope}
          replaying={replaying}
          onRematch={onRematch}
          onBackToLobby={handleExitClick}
        />
      ) : null}
    </section>
  );
}

export default SkyGardenGameShell;
