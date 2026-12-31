'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
  mutationLabelVi,
  NPC_NEIGHBORS,
  PLANT_BY_ID,
} from '@/lib/minigame/skygarden/catalog';
import {
  advanceGarden,
  applyCampaignStageAction,
  applyGardenAction,
  applySkyGardenRoomAction,
  buildNpcGarden,
  cloneGardenState,
  computeOfflineSummary,
  createCampaignStageRun,
  createGardenState,
  createSkyGardenRoomGame,
  finishSkyGardenRoomGame,
  interactNeighbor,
  loadGardenQueue,
  readSavedGarden,
  saveGardenQueue,
  saveOfflineGardenState,
  summarizeNeighbor,
  tickCampaignStageRun,
  tickSkyGardenRoomGame,
} from '@/lib/minigame/skygarden/engine';
import { GardenSync } from '@/lib/minigame/skygarden/gardenSync';
import {
  playSkyGardenHarvestCombo,
  playSkyGardenSfx,
  prewarmSkyGardenSfx,
} from '@/lib/minigame/skygarden/soundFx';
import type {
  CampaignRunState,
  GardenActionPayload,
  GardenActionResult,
  NeighborSummary,
  OfflineCatchupSummary,
  SkyGardenLocalLaunchConfig,
  SkyGardenRoomGameState,
  SkyGardenRoomSnapshot,
  SkyGardenState,
} from '@/lib/minigame/skygarden/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';
import { verifySkyGardenResult } from '@/lib/minigame/verifier/verifySkyGarden';

import type {
  SkyGardenBurstKind,
  SkyGardenBurstSignal,
} from '@/components/minigame/skygarden/SkyGardenCanvas';

function makeActionId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function localizeToastMessage(text: string): string {
  return text.replace(
    /đột biến\s+(golden|crystal|nebula|prism)\b/gi,
    (_m, tier: string) =>
      `đột biến ${mutationLabelVi(tier.toLowerCase() as 'golden' | 'crystal' | 'nebula' | 'prism')}`,
  );
}

/** Problems that go away by themselves: no network, a restart, or too many requests. */
function isTemporary(offline: boolean, status: number): boolean {
  return offline || status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;
}

export interface UseSkyGardenArenaParams {
  initialState?: SkyGardenRoomGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: SkyGardenLocalLaunchConfig;
  roomId?: string;
  myPlayerId?: string;
  authToken?: string;
  onExit: () => void;
  onFollowRematch?: (rematchRoomId: string, room?: SkyGardenRoomSnapshot) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

export function useSkyGardenArenaController({
  initialState,
  initialVerifiedResult = null,
  localConfig,
  roomId,
  myPlayerId,
  authToken,
  onExit,
  onFollowRematch,
  onRoomClosed,
  onMatchFinished,
}: UseSkyGardenArenaParams) {
  const isOnlineRoom = Boolean(roomId && initialState);
  const mode = initialState?.mode ?? localConfig?.mode ?? 'zen_garden';
  const isZenMode = !isOnlineRoom && mode === 'zen_garden';
  const resolvedActorId = myPlayerId || localConfig?.playerId || 'local-human';
  const resolvedName = localConfig?.playerName || 'Nông Dân Mây';

  const [initZenBundle] = useState(() => {
    const now = Math.floor(Date.now() / 1000);
    const before = readSavedGarden(resolvedActorId, resolvedName);
    if (!before) {
      return {
        garden: createGardenState(resolvedActorId, resolvedName, 'zen_garden', 0, now),
        summary: null,
      };
    }
    const elapsed = Math.max(0, now - before.lastTickSec);
    const garden = cloneGardenState(before);
    advanceGarden(garden, garden.lastTickSec, now);
    return { garden, summary: computeOfflineSummary(before, garden, elapsed) };
  });

  const [zenGarden, setZenGarden] = useState<SkyGardenState>(() => initZenBundle.garden);
  const [offlineSummary, setOfflineSummary] = useState<OfflineCatchupSummary | null>(
    () => (isZenMode ? initZenBundle.summary : null),
  );
  const [campaignRun, setCampaignRun] = useState<CampaignRunState | null>(() =>
    isZenMode && localConfig?.campaignStageId
      ? createCampaignStageRun(localConfig.campaignStageId, initZenBundle.garden)
      : null,
  );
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
  const [busy, setBusy] = useState(false);
  const [submittingZen, setSubmittingZen] = useState(false);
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
  const harvestComboRef = useRef({ count: 0, lastAtMs: 0 });

  const showToast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text: localizeToastMessage(text), tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const triggerBurst = useCallback(
    (
      kind: SkyGardenBurstKind,
      opts?: {
        plotIndex?: number;
        plotIndices?: number[];
        decorSlot?: number;
        label?: string;
        plantId?: string;
      },
    ) => {
      burstSeqRef.current += 1;
      setBurst({
        seq: burstSeqRef.current,
        kind,
        plotIndex: opts?.plotIndex,
        plotIndices: opts?.plotIndices,
        decorSlot: opts?.decorSlot,
        label: opts?.label,
        cropSprite: opts?.plantId ? PLANT_BY_ID[opts.plantId]?.sprite : undefined,
      });
    },
    [],
  );

  useEffect(() => {
    prewarmSkyGardenSfx();
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const zenGardenRef = useRef(zenGarden);
  zenGardenRef.current = zenGarden;
  const authRef = useRef(authToken);
  authRef.current = authToken;

  const explainRejection = useCallback(
    (_action: GardenActionPayload, error: string) => showToast(error, 'error'),
    [showToast],
  );
  const explainCorrection = useCallback(
    (_action: GardenActionPayload, result: GardenActionResult) =>
      showToast(result.messageVi, result.success ? 'ok' : 'error'),
    [showToast],
  );

  const zenSyncRef = useRef<GardenSync<
    SkyGardenState,
    GardenActionPayload,
    GardenActionResult
  > | null>(null);
  if (isZenMode && !zenSyncRef.current) {
    zenSyncRef.current = new GardenSync(initZenBundle.garden, {
      clone: cloneGardenState,
      apply: applyGardenAction,
      advance: (g, now) => advanceGarden(g, g.lastTickSec, Math.max(now, g.lastTickSec)),
      seq: (g) => g.actionSeq,
      send: async (action) => {
        const res = await postPersistentGardenAction(action, { authToken: authRef.current });
        if (res.garden) return { status: 'ok', garden: res.garden, result: res.result };
        if (isTemporary(res.offline, res.status)) return { status: 'offline' };
        return { status: 'rejected', error: res.error || 'Máy chủ không nhận thao tác này' };
      },
      fetch: async () => {
        const res = await fetchPersistentGarden({ authToken: authRef.current });
        return res.garden ? { status: 'ok', garden: res.garden } : { status: 'offline' };
      },
      onChange: setZenGarden,
      onRejected: explainRejection,
      onCorrected: explainCorrection,
      loadQueue: () => loadGardenQueue(resolvedActorId),
      saveQueue: (queue) => saveGardenQueue(resolvedActorId, queue),
    });
  }

  useEffect(() => {
    const sync = zenSyncRef.current;
    if (!isZenMode || !sync) return;
    sync.start();
    const wake = () => sync.wake();
    const save = () => {
      if (document.hidden) saveOfflineGardenState(zenGardenRef.current, resolvedActorId);
      else sync.wake();
    };
    const leave = () => saveOfflineGardenState(zenGardenRef.current, resolvedActorId);
    window.addEventListener('online', wake);
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', save);
    return () => {
      sync.stop();
      leave();
      window.removeEventListener('online', wake);
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', save);
    };
  }, [authToken, isZenMode, resolvedActorId]);

  useEffect(() => {
    if (!isZenMode) return;
    let alive = true;
    void fetchSkyGardenNeighbors({ authToken }).then((res) => {
      if (alive && !res.offline && res.neighbors.length > 0) setNeighbors(res.neighbors);
    });
    return () => {
      alive = false;
    };
  }, [authToken, isZenMode]);

  // Online rooms use the same queue. Only the player's own garden is predicted; scores of the
  // others and the end of the match always come from the server.
  const roomSyncRef = useRef<GardenSync<
    SkyGardenRoomGameState,
    GardenActionPayload,
    GardenActionResult
  > | null>(null);
  if (isOnlineRoom && roomId && initialState && !roomSyncRef.current) {
    const mine = (rg: SkyGardenRoomGameState) => rg.players.find((p) => p.id === resolvedActorId);
    let latest = initialState;
    roomSyncRef.current = new GardenSync(initialState, {
      clone: (rg) => ({
        ...rg,
        players: rg.players.map((p) =>
          p.id === resolvedActorId ? { ...p, garden: cloneGardenState(p.garden) } : p,
        ),
      }),
      apply: (rg, action, now) => {
        const seat = mine(rg);
        if (rg.phase === 'finished' || !seat) return { ok: false, error: 'Ván đấu Vườn Mây đã kết thúc' };
        return applyGardenAction(seat.garden, action, now);
      },
      advance: (rg, now) => {
        const g = mine(rg)?.garden;
        const until = Math.min(now, rg.endsAtSec);
        if (g && rg.phase !== 'finished' && until > g.lastTickSec) advanceGarden(g, g.lastTickSec, until);
      },
      seq: (rg) => (rg.phase === 'finished' ? Number.MAX_SAFE_INTEGER : (mine(rg)?.garden.actionSeq ?? 0)),
      send: async (action) => {
        const res = await submitSkyGardenRoomAction(roomId, action, { authToken: authRef.current });
        if (res.room?.verifiedResult) setServerVerified(res.room.verifiedResult);
        if (res.room?.gameState) {
          latest = res.room.gameState;
          return { status: 'ok', garden: latest, result: res.result };
        }
        if (isTemporary(res.offline, res.status)) return { status: 'offline' };
        return { status: 'rejected', error: res.error || 'Máy chủ không nhận thao tác này' };
      },
      fetch: async () => ({ status: 'ok', garden: latest }),
      onChange: setRoomGame,
      onRejected: explainRejection,
      onCorrected: explainCorrection,
      loadQueue: () => [],
      saveQueue: () => undefined,
    });
  }

  useEffect(() => {
    if (!isOnlineRoom || !roomId) return;
    const sync = roomSyncRef.current;
    sync?.start();
    const unsubscribe = subscribeSkyGardenRoomStream(roomId, {
      authToken,
      onRoomUpdate: (snapshot) => {
        if (snapshot.gameState) sync?.adopt(snapshot.gameState);
        if (snapshot.verifiedResult) setServerVerified(snapshot.verifiedResult);
      },
      onRematch: (rematchRoomId, snapshot) => {
        onFollowRematch?.(rematchRoomId, snapshot ?? undefined);
      },
      onRoomClosed: (reason) => onRoomClosed?.(reason),
    });
    return () => {
      unsubscribe();
      sync?.stop();
    };
  }, [authToken, isOnlineRoom, onFollowRematch, onRoomClosed, roomId]);

  const campaignActive = Boolean(campaignRun);
  useEffect(() => {
    const id = window.setInterval(() => {
      const sec = Math.floor(Date.now() / 1000);
      setNowSec(sec);
      if (campaignActive) {
        setCampaignRun((prev) => {
          if (!prev || prev.phase === 'finished') return prev;
          const next: CampaignRunState = {
            ...prev,
            garden: cloneGardenState(prev.garden),
            metrics: { ...prev.metrics },
          };
          const ended = tickCampaignStageRun(next, sec);
          if (ended) playSkyGardenSfx('stage_star');
          return next;
        });
        return;
      }
      if (isZenMode) {
        zenSyncRef.current?.tick();
      } else if (isOnlineRoom) {
        roomSyncRef.current?.tick();
      } else {
        setRoomGame((prev) => {
          if (!prev || prev.phase === 'finished') return prev;
          const next: SkyGardenRoomGameState = {
            ...prev,
            players: prev.players.map((p) => ({ ...p, garden: cloneGardenState(p.garden) })),
          };
          const ended = tickSkyGardenRoomGame(next, sec);
          if (ended) playSkyGardenSfx('victory_fanfare');
          return next;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [campaignActive, isOnlineRoom, isZenMode]);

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
      if (res.result?.verifiedResult) setServerVerified(res.result.verifiedResult);
      onMatchFinished?.();
    });
  }, [authToken, isOnlineRoom, isZenMode, onMatchFinished, resolvedActorId, roomGame]);

  const myGarden: SkyGardenState = useMemo(() => {
    if (campaignRun) return campaignRun.garden;
    if (isZenMode || !roomGame) return zenGarden;
    const seat =
      roomGame.players.find((p) => p.id === resolvedActorId) ?? roomGame.players[0];
    return seat?.garden ?? zenGarden;
  }, [campaignRun, isZenMode, resolvedActorId, roomGame, zenGarden]);

  const playSfxAndVfx = useCallback(
    (
      payload: GardenActionPayload,
      msg: string,
      ok: boolean,
      affectedPlots?: number[],
      plantIdHint?: string,
    ) => {
      const t = payload.type;
      if (t === 'harvest' || t === 'batch_harvest') {
        const now = Date.now();
        const c = harvestComboRef.current;
        const delta = affectedPlots?.length ?? 1;
        c.count = now - c.lastAtMs < 2400 ? c.count + delta : delta;
        c.lastAtMs = now;
        const isPrism = msg.includes('prism') || msg.includes('Lăng Kính');
        const isRare = isPrism || msg.includes('đột biến');
        if (isRare) playSkyGardenSfx('rare_mutation');
        else playSkyGardenHarvestCombo(Math.min(8, c.count - 1));
        triggerBurst(isPrism ? 'prism' : isRare ? 'rare' : 'harvest', {
          plotIndex: payload.plotIndex,
          plotIndices: affectedPlots,
          plantId: plantIdHint,
          label: isPrism
            ? 'ĐỘT BIẾN LĂNG KÍNH!'
            : c.count >= 2
              ? `COMBO x${c.count}!`
              : '+THU HOẠCH',
        });
      } else if (t === 'water' || t === 'batch_water') {
        playSkyGardenSfx('water_splash');
        triggerBurst('water', { plotIndex: payload.plotIndex, plotIndices: affectedPlots, label: '+20% Tốc!' });
      } else if (t === 'plant' || t === 'batch_plant') {
        playSkyGardenSfx('plant_seed');
        triggerBurst('plant', { plotIndex: payload.plotIndex, plotIndices: affectedPlots, label: 'Gieo hạt!' });
      } else if (t === 'clear_pest') {
        playSkyGardenSfx('clear_pest');
        triggerBurst('pest', { plotIndex: payload.plotIndex, label: '+Vàng +2B' });
      } else if (t === 'enhance_pot') {
        playSkyGardenSfx(ok ? 'enhance_ok' : 'enhance_fail');
        triggerBurst(ok ? 'enhance' : 'enhance_fail', {
          plotIndex: payload.plotIndex,
          label: ok ? 'THÀNH CÔNG!' : 'Bảo hiểm +20%',
        });
      } else if (t === 'fulfill_airship') {
        playSkyGardenSfx('airship_launch');
        triggerBurst('airship', { label: 'KHINH KHÍ CẦU!' });
      } else if (t === 'place_decor') {
        playSkyGardenSfx('decor_chime');
        triggerBurst('decor', { decorSlot: payload.decorSlot, label: '+Buff Tầng!' });
      } else if (t === 'use_booster') {
        playSkyGardenSfx('booster_magic');
        triggerBurst('booster', { plotIndex: payload.plotIndex, plotIndices: affectedPlots, label: 'KÍCH HOẠT!' });
      } else if (t === 'trade_visitor') {
        playSkyGardenSfx('visitor_bell');
      } else if (
        t === 'claim_chapter_chest' ||
        t === 'claim_daily_chest' ||
        t === 'claim_streak' ||
        t === 'claim_garden_pass' ||
        t === 'claim_achievement'
      ) {
        playSkyGardenSfx('chest_open');
      } else if (t === 'sell_market') {
        playSkyGardenSfx('coin_chime');
      } else if (t === 'unlock_tier') {
        playSkyGardenSfx('level_up');
      } else {
        playSkyGardenSfx('ui_click');
      }
    },
    [triggerBurst],
  );

  const handleAction = useCallback(
    (rawPayload: GardenActionPayload) => {
      const payload: GardenActionPayload = {
        ...rawPayload,
        actionId: rawPayload.actionId || makeActionId(rawPayload.type),
      };
      const firstPlot = payload.plotIndex ?? payload.plotIndices?.[0];
      const plantIdHint =
        payload.plantId ??
        (typeof firstPlot === 'number' ? myGarden.plots[firstPlot]?.plantId : undefined);
      const now = Math.floor(Date.now() / 1000);

      let res: { ok: true; result: GardenActionResult } | { ok: false; error: string } | null = null;
      if (campaignRun) {
        const nextRun: CampaignRunState = {
          ...campaignRun,
          garden: cloneGardenState(campaignRun.garden),
          metrics: { ...campaignRun.metrics },
        };
        res = applyCampaignStageAction(nextRun, payload, now);
        if (res.ok) setCampaignRun(nextRun);
      } else if (isOnlineRoom) {
        res = roomSyncRef.current?.act(payload) ?? null;
      } else if (isZenMode) {
        res = zenSyncRef.current?.act(payload) ?? null;
        if (res?.ok && zenSyncRef.current) {
          saveOfflineGardenState(zenSyncRef.current.garden, resolvedActorId);
        }
      } else if (roomGame) {
        const next: SkyGardenRoomGameState = {
          ...roomGame,
          players: roomGame.players.map((p) => ({ ...p, garden: cloneGardenState(p.garden) })),
        };
        res = applySkyGardenRoomAction(next, resolvedActorId, payload, now);
        if (res.ok) setRoomGame(next);
      }
      if (!res) return false;
      if (!res.ok) {
        showToast(res.error, 'error');
        return false;
      }
      playSfxAndVfx(
        payload,
        res.result.messageVi,
        res.result.success,
        res.result.affectedPlots ?? payload.plotIndices,
        plantIdHint,
      );
      showToast(res.result.messageVi, res.result.success ? 'ok' : 'error');
      return true;
    },
    [campaignRun, isOnlineRoom, isZenMode, myGarden.plots, playSfxAndVfx, resolvedActorId, roomGame, showToast],
  );

  const commitCampaignResult = useCallback(
    (run: CampaignRunState) => {
      const sync = zenSyncRef.current;
      if (!sync || run.committed || run.earnedStars < 1) return;
      const res = sync.act({
        actionId: makeActionId(`camp-${run.stageId}`),
        type: 'complete_campaign_stage',
        stageId: run.stageId,
        stars: run.earnedStars,
        score: run.metrics.prosperityScore,
      });
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      run.committed = true;
      saveOfflineGardenState(sync.garden, resolvedActorId);
      playSkyGardenSfx('chest_open');
      showToast(res.result.messageVi, 'ok');
    },
    [resolvedActorId, showToast],
  );

  // The result is saved the moment the stage ends, so closing the page cannot lose it.
  const [campaignPrevStars, setCampaignPrevStars] = useState(0);
  useEffect(() => {
    if (!campaignRun || campaignRun.phase !== 'finished' || campaignRun.committed) return;
    const saved = zenSyncRef.current?.garden.campaign?.starsByStage[campaignRun.stageId] ?? 0;
    setCampaignPrevStars(saved);
    commitCampaignResult(campaignRun);
  }, [campaignRun, commitCampaignResult]);

  const handleVisitNeighbor = useCallback(
    async (targetId: string) => {
      setBusy(true);
      try {
        if (zenSyncRef.current?.online) {
          const res = await fetchNeighborGarden(targetId, { authToken });
          if (res.garden && !res.offline) {
            setVisitingNeighbor(res.garden);
            return true;
          }
        }
        const localNpc = buildNpcGarden(targetId, Math.floor(Date.now() / 1000));
        if (localNpc) {
          setVisitingNeighbor(localNpc);
          return true;
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [authToken],
  );

  const handleInteractNeighbor = useCallback(
    async (targetId: string, action: 'water' | 'clear_pest' | 'steal', plotIndex: number) => {
      if (!visitingNeighbor || busy) return;
      const actionId = makeActionId(`nb-${action}`);
      setBusy(true);
      try {
        if (zenSyncRef.current?.online) {
          const res = await postNeighborInteract(targetId, { actionId, action, plotIndex }, { authToken });
          if (!res.offline && res.result) {
            if (res.visitorGarden) {
              zenSyncRef.current?.adopt(res.visitorGarden);
            }
            if (res.targetGarden) setVisitingNeighbor(res.targetGarden);
            playSkyGardenSfx(res.result.success ? 'coin_chime' : 'enhance_fail');
            showToast(res.result.messageVi, res.result.success ? 'ok' : 'error');
            return;
          }
        }
        const visitorCopy = cloneGardenState(zenGarden);
        const targetCopy = cloneGardenState(visitingNeighbor);
        const localRes = interactNeighbor(visitorCopy, targetCopy, { actionId, action, plotIndex }, Math.floor(Date.now() / 1000));
        if (!localRes.ok) {
          showToast(localRes.error, 'error');
          return;
        }
        zenSyncRef.current?.replaceLocal(visitorCopy);
        saveOfflineGardenState(visitorCopy, resolvedActorId);
        setVisitingNeighbor(targetCopy);
        playSkyGardenSfx(localRes.result.success ? 'coin_chime' : 'enhance_fail');
        showToast(localRes.result.messageVi, localRes.result.success ? 'ok' : 'error');
      } finally {
        setBusy(false);
      }
    },
    [authToken, busy, resolvedActorId, showToast, visitingNeighbor, zenGarden],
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
          `Đã lưu ${zenGarden.prosperityScore.toLocaleString('vi-VN')} TV lên Bảng Vàng (ELO ${res.result.eloDelta >= 0 ? '+' : ''}${res.result.eloDelta})!`,
          'ok',
        );
        onMatchFinished?.();
      } else {
        showToast('Đang chơi ngoại tuyến, tiến độ đã lưu trên máy!', 'ok');
      }
    } finally {
      setSubmittingZen(false);
    }
  }, [authToken, onMatchFinished, showToast, submittingZen, zenGarden]);

  const finishSoloEarly = useCallback(() => {
    if (!roomGame) return;
    const next: SkyGardenRoomGameState = {
      ...roomGame,
      players: roomGame.players.map((p) => ({ ...p, garden: cloneGardenState(p.garden) })),
    };
    finishSkyGardenRoomGame(next, 'player_finished', Math.floor(Date.now() / 1000));
    setRoomGame(next);
    playSkyGardenSfx('victory_fanfare');
  }, [roomGame]);

  const handleExitClick = useCallback(() => {
    if (campaignRun) {
      setCampaignRun(null);
      return;
    }
    if (isOnlineRoom && roomId) void leaveSkyGardenRoom(roomId, { authToken });
    onExit();
  }, [authToken, campaignRun, isOnlineRoom, onExit, roomId]);

  const verifiedEnvelope = useMemo(() => {
    if (!roomGame || roomGame.phase !== 'finished') return null;
    return verifySkyGardenResult(roomGame, {
      myActorId: resolvedActorId,
      isOffline: !isOnlineRoom,
      serverVerified,
    });
  }, [isOnlineRoom, resolvedActorId, roomGame, serverVerified]);

  return {
    isOnlineRoom,
    isZenMode,
    mode,
    resolvedActorId,
    zenGarden,
    roomGame,
    campaignRun,
    setCampaignRun,
    offlineSummary,
    setOfflineSummary,
    myGarden,
    neighbors,
    visitingNeighbor,
    setVisitingNeighbor,
    nowSec,
    busy,
    submittingZen,
    toast,
    burst,
    verifiedEnvelope,
    showToast,
    handleAction,
    campaignPrevStars,
    handleVisitNeighbor,
    handleInteractNeighbor,
    handleSubmitZenScore,
    finishSoloEarly,
    handleExitClick,
  };
}
