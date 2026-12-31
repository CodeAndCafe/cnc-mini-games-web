'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';

import '@/styles/minigame-skygarden.css';
import '@/components/minigame/skygarden/skygarden-chrome.css';

import { TIER_CATALOG } from '@/lib/minigame/skygarden/catalog';
import {
  activeVisitorAt,
  createCampaignStageRun,
  totalCampaignStars,
} from '@/lib/minigame/skygarden/engine';
import {
  isSkyGardenSfxMuted,
  playSkyGardenSfx,
  toggleSkyGardenSfxMuted,
} from '@/lib/minigame/skygarden/soundFx';
import {
  type CampaignRunState,
  type SkyGardenLocalLaunchConfig,
  type SkyGardenRoomGameState,
  type SkyGardenRoomSnapshot,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';
import type { AirshipSubTab } from '@/components/minigame/skygarden/SkyGardenAirshipMarketTab';
import { SkyGardenBeanstalkRail } from '@/components/minigame/skygarden/SkyGardenBeanstalkRail';
import {
  type PlotTapAnchor,
  SkyGardenCanvas,
} from '@/components/minigame/skygarden/SkyGardenCanvas';
import { resolveActiveSkyTheme } from '@/components/minigame/skygarden/SkyGardenCanvasLayers';
import {
  type GardenShopSubTab,
  type SkyGardenDrawerTab,
  SkyGardenDrawers,
} from '@/components/minigame/skygarden/SkyGardenDrawers';
import {
  SkyGardenCampaignVictoryModal,
  SkyGardenOfflineModal,
} from '@/components/minigame/skygarden/SkyGardenOfflineModal';
import { SkyGardenRadialWheel } from '@/components/minigame/skygarden/SkyGardenRadialWheel';
import { SkyGardenTopHud } from '@/components/minigame/skygarden/SkyGardenTopHud';
import type {
  HudTargetKey,
  HudTargetRectMap,
} from '@/components/minigame/skygarden/SkyGardenVfxPool';
import { SkyGardenVictoryModal } from '@/components/minigame/skygarden/SkyGardenVictoryModal';
import { useSkyGardenArenaController } from '@/components/minigame/skygarden/useSkyGardenArenaController';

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
  const ctrl = useSkyGardenArenaController({
    initialState,
    initialVerifiedResult,
    localConfig,
    roomId,
    myPlayerId,
    authToken,
    onExit,
    onFollowRematch,
    onRoomClosed,
    onMatchFinished,
  });

  const [activeTier, setActiveTier] = useState(0);
  const [selectedPlotIndex, setSelectedPlotIndex] = useState(0);
  const [selectedSeedId, setSelectedSeedId] = useState('sunflower');
  const [selectedDecorSlot, setSelectedDecorSlot] = useState(0);
  const [drawerTab, setDrawerTab] = useState<SkyGardenDrawerTab | null>(null);
  const [gardenSubTab, setGardenSubTab] = useState<GardenShopSubTab>('seeds');
  const [airshipSubTab, setAirshipSubTab] = useState<AirshipSubTab>('airship');
  const [radialAnchor, setRadialAnchor] = useState<PlotTapAnchor | null>(null);
  const [muted, setMuted] = useState(() => isSkyGardenSfxMuted());
  const [showGuide, setShowGuide] = useState(false);
  const [hudBounces, setHudBounces] = useState<Record<HudTargetKey, number>>({
    gold: 0,
    dust: 0,
    gem: 0,
    level: 0,
  });

  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const hudNodesRef = useRef<Record<HudTargetKey, HTMLSpanElement | null>>({
    gold: null,
    dust: null,
    gem: null,
    level: null,
  });

  const handleHudTargetNode = useCallback(
    (key: HudTargetKey, el: HTMLSpanElement | null) => {
      hudNodesRef.current[key] = el;
    },
    [],
  );

  const getHudTargets = useCallback((): HudTargetRectMap => {
    const stage = stageViewportRef.current;
    if (!stage) return {};
    const sRect = stage.getBoundingClientRect();
    const mapRect = (el: HTMLSpanElement | null) => {
      if (!el) return undefined;
      const r = el.getBoundingClientRect();
      return {
        x: r.left - sRect.left + r.width * 0.5,
        y: r.top - sRect.top + r.height * 0.5,
      };
    };
    return {
      gold: mapRect(hudNodesRef.current.gold),
      dust: mapRect(hudNodesRef.current.dust),
      gem: mapRect(hudNodesRef.current.gem),
      level: mapRect(hudNodesRef.current.level),
    };
  }, []);

  const handleHudOrbArrive = useCallback((key: HudTargetKey) => {
    setHudBounces((prev) => ({ ...prev, [key]: prev[key] + 1 }));
  }, []);

  const canvasGarden = ctrl.visitingNeighbor ?? ctrl.myGarden;
  const activeSkyTheme = resolveActiveSkyTheme(canvasGarden, activeTier);
  const visitorInfo = useMemo(
    () => activeVisitorAt(ctrl.myGarden.gardenSeed, ctrl.nowSec),
    [ctrl.myGarden.gardenSeed, ctrl.nowSec],
  );

  const canUnlockNextTier = useMemo(() => {
    if (ctrl.visitingNeighbor || ctrl.myGarden.unlockedTiers >= NUM_TIERS) return false;
    const spec = TIER_CATALOG[ctrl.myGarden.unlockedTiers];
    if (!spec) return false;
    const free =
      ctrl.myGarden.level >= spec.unlockLevel ||
      (spec.unlockStars > 0 && totalCampaignStars(ctrl.myGarden) >= spec.unlockStars);
    return free || ctrl.myGarden.gold >= spec.unlockGold;
  }, [ctrl.myGarden, ctrl.visitingNeighbor]);

  const handlePlotTap = useCallback(
    (anchor: PlotTapAnchor) => {
      setSelectedPlotIndex(anchor.plotIndex);
      if (ctrl.visitingNeighbor) {
        setRadialAnchor(null);
        setDrawerTab('community');
        return;
      }
      const pl = ctrl.myGarden.plots[anchor.plotIndex];
      if (!pl) return;
      if (pl.pest !== 'none') {
        setRadialAnchor(null);
        void ctrl.handleAction({ type: 'clear_pest', plotIndex: anchor.plotIndex });
        return;
      }
      if (pl.plantId && pl.progress >= PROGRESS_MAX) {
        setRadialAnchor(null);
        void ctrl.handleAction({ type: 'harvest', plotIndex: anchor.plotIndex });
        return;
      }
      playSkyGardenSfx('radial_pop');
      setRadialAnchor(anchor);
    },
    [ctrl],
  );

  const handleSwipeBatch = useCallback(
    (swipeMode: 'harvest' | 'water' | 'plant', plotIndices: number[]) => {
      setRadialAnchor(null);
      if (swipeMode === 'harvest') {
        void ctrl.handleAction({ type: 'batch_harvest', plotIndices });
      } else if (swipeMode === 'water') {
        void ctrl.handleAction({ type: 'batch_water', plotIndices });
      } else {
        void ctrl.handleAction({
          type: 'batch_plant',
          plotIndices,
          plantId: selectedSeedId,
        });
      }
    },
    [ctrl, selectedSeedId],
  );

  const handleStartCampaignStage = useCallback(
    (stageId: string) => {
      const run = createCampaignStageRun(stageId, ctrl.zenGarden);
      if (!run) return;
      playSkyGardenSfx('stage_star');
      ctrl.setVisitingNeighbor(null);
      setRadialAnchor(null);
      setDrawerTab(null);
      setActiveTier(0);
      setSelectedPlotIndex(0);
      ctrl.setCampaignRun(run);
      ctrl.showToast(`Bắt đầu Ải ${run.stage.id}: ${run.stage.titleVi}!`, 'ok');
    },
    [ctrl],
  );

  const remainingSec = ctrl.campaignRun
    ? Math.max(0, ctrl.campaignRun.endsAtSec - ctrl.nowSec)
    : ctrl.roomGame
      ? Math.max(0, ctrl.roomGame.endsAtSec - ctrl.nowSec)
      : null;

  return (
    <section
      className="sg-shell"
      data-sky-theme={activeSkyTheme}
      aria-label="Đấu trường Vườn Mây 2.0"
    >
      <div ref={stageViewportRef} className="sg-stage-viewport">
        <SkyGardenCanvas
          garden={canvasGarden}
          activeTier={activeTier}
          selectedPlotIndex={selectedPlotIndex}
          visitingName={ctrl.visitingNeighbor?.ownerName ?? null}
          visitorName={visitorInfo.visitor.nameVi}
          canUnlockNextTier={canUnlockNextTier}
          hasObjectiveRibbon={Boolean(ctrl.campaignRun || ctrl.roomGame)}
          mobileSheetOpen={Boolean(drawerTab)}
          burstSignal={ctrl.burst}
          getHudTargets={getHudTargets}
          onHudOrbArrive={handleHudOrbArrive}
          onPlotTap={handlePlotTap}
          onSwipeBatch={handleSwipeBatch}
          onDecorPadClick={(slot) => {
            if (ctrl.visitingNeighbor) return;
            setSelectedDecorSlot(slot);
            setGardenSubTab('decors');
            setDrawerTab('garden');
          }}
          onAirshipClick={() => {
            setRadialAnchor(null);
            setAirshipSubTab('airship');
            setDrawerTab('airship');
          }}
          onVisitorClick={() => {
            playSkyGardenSfx('visitor_bell');
            setRadialAnchor(null);
            setAirshipSubTab('visitor');
            setDrawerTab('airship');
          }}
          onUnlockBlossomClick={() => {
            void ctrl.handleAction({
              type: 'unlock_tier',
              tierIndex: ctrl.myGarden.unlockedTiers,
            });
          }}
          onPetClick={() => {
            ctrl.showToast('Linh thú hộ vườn vui vẻ vẫy chào bạn!', 'ok');
          }}
          onSkyClick={() => setRadialAnchor(null)}
        />

        <SkyGardenTopHud
          mode={ctrl.mode}
          roomCode={roomCode}
          myGarden={ctrl.myGarden}
          nowSec={ctrl.nowSec}
          remainingSec={remainingSec}
          campaignRun={ctrl.campaignRun}
          roomGame={ctrl.roomGame}
          resolvedActorId={ctrl.resolvedActorId}
          toast={ctrl.toast}
          canFinishSoloEarly={Boolean(
            ctrl.roomGame && ctrl.roomGame.phase === 'playing' && !ctrl.isOnlineRoom,
          )}
          muted={muted}
          showGuide={showGuide}
          busy={ctrl.busy}
          hudBounces={hudBounces}
          onHudTargetNode={handleHudTargetNode}
          onToggleGuide={() => setShowGuide((v) => !v)}
          onToggleMute={() => setMuted(toggleSkyGardenSfxMuted())}
          onFinishSoloEarly={ctrl.finishSoloEarly}
          onFinishCampaignEarly={() => {
            if (!ctrl.campaignRun) return;
            if (ctrl.campaignRun.earnedStars >= 1) {
              const next: CampaignRunState = {
                ...ctrl.campaignRun,
                phase: 'finished',
              };
              ctrl.setCampaignRun(next);
              playSkyGardenSfx('stage_star');
            } else {
              ctrl.setCampaignRun(null);
              setActiveTier(0);
            }
          }}
          onExit={() => {
            if (ctrl.campaignRun) setActiveTier(0);
            ctrl.handleExitClick();
          }}
          onOpenPetTab={() => setDrawerTab('community')}
          onAction={(payload) => void ctrl.handleAction(payload)}
          fullscreenButton={<ArenaFullscreenButton />}
        />

        <SkyGardenBeanstalkRail
          garden={canvasGarden}
          activeTier={activeTier}
          sheetOpen={Boolean(drawerTab)}
          isVisiting={Boolean(ctrl.visitingNeighbor)}
          busy={ctrl.busy}
          onSelectTier={(tierIdx) => {
            playSkyGardenSfx('ui_click');
            setRadialAnchor(null);
            setActiveTier(tierIdx);
            setSelectedPlotIndex(tierIdx * PLOTS_PER_TIER);
          }}
          onUnlockNextTier={(tierIdx) => {
            void ctrl.handleAction({ type: 'unlock_tier', tierIndex: tierIdx });
          }}
        />

        {radialAnchor && !ctrl.visitingNeighbor ? (
          <SkyGardenRadialWheel
            anchor={radialAnchor}
            garden={ctrl.myGarden}
            selectedSeedId={selectedSeedId}
            busy={ctrl.busy}
            onSelectSeed={setSelectedSeedId}
            onAction={(payload) => void ctrl.handleAction(payload)}
            onOpenShopSubTab={(sub) => {
              setGardenSubTab(sub);
              setDrawerTab('garden');
            }}
            onClose={() => setRadialAnchor(null)}
          />
        ) : null}

        <SkyGardenDrawers
          activeTab={drawerTab}
          onTabChange={(next) => {
            setRadialAnchor(null);
            setDrawerTab(next);
          }}
          gardenSubTab={gardenSubTab}
          onGardenSubTabChange={setGardenSubTab}
          airshipSubTab={airshipSubTab}
          selectedSeedId={selectedSeedId}
          onSelectSeed={setSelectedSeedId}
          selectedDecorSlot={selectedDecorSlot}
          onSelectDecorSlot={setSelectedDecorSlot}
          activeTier={activeTier}
          garden={ctrl.myGarden}
          nowSec={ctrl.nowSec}
          selectedPlotIndex={selectedPlotIndex}
          neighbors={ctrl.neighbors}
          visitingNeighbor={ctrl.visitingNeighbor}
          busy={ctrl.busy}
          canPlayCampaign={ctrl.isZenMode && !ctrl.campaignRun}
          canSubmitZenScore={ctrl.isZenMode && !ctrl.campaignRun}
          submittingZenScore={ctrl.submittingZen}
          onAction={(payload) => void ctrl.handleAction(payload)}
          onStartCampaignStage={handleStartCampaignStage}
          onVisitNeighbor={(id) => {
            void ctrl.handleVisitNeighbor(id).then((ok) => {
              if (ok) {
                setActiveTier(0);
                setRadialAnchor(null);
                setDrawerTab('community');
              }
            });
          }}
          onLeaveNeighbor={() => ctrl.setVisitingNeighbor(null)}
          onInteractNeighbor={(id, act, idx) =>
            void ctrl.handleInteractNeighbor(id, act, idx)
          }
          onSubmitZenScore={() => void ctrl.handleSubmitZenScore()}
        />
      </div>

      <SkyGardenOfflineModal
        open={Boolean(ctrl.offlineSummary) && !ctrl.campaignRun}
        summary={ctrl.offlineSummary}
        busy={ctrl.busy}
        onClose={() => ctrl.setOfflineSummary(null)}
        onCollectAll={() => {
          const indices = ctrl.offlineSummary?.ripePlotIndices ?? [];
          ctrl.setOfflineSummary(null);
          if (indices.length > 0) {
            void ctrl.handleAction({ type: 'batch_harvest', plotIndices: indices });
          }
        }}
      />

      <SkyGardenCampaignVictoryModal
        open={Boolean(ctrl.campaignRun && ctrl.campaignRun.phase === 'finished')}
        run={ctrl.campaignRun}
        busy={ctrl.busy}
        onClaimAndExit={() => {
          if (ctrl.campaignRun) {
            void ctrl.commitCampaignResult(ctrl.campaignRun).finally(() => {
              ctrl.setCampaignRun(null);
              setActiveTier(0);
            });
          }
        }}
        onReplay={() => {
          if (!ctrl.campaignRun) return;
          const sid = ctrl.campaignRun.stageId;
          void ctrl.commitCampaignResult(ctrl.campaignRun).finally(() => {
            handleStartCampaignStage(sid);
          });
        }}
        onNextStage={(nextId) => {
          if (!ctrl.campaignRun) return;
          void ctrl.commitCampaignResult(ctrl.campaignRun).finally(() => {
            handleStartCampaignStage(nextId);
          });
        }}
      />

      {ctrl.roomGame && ctrl.roomGame.phase === 'finished' ? (
        <SkyGardenVictoryModal
          open={ctrl.roomGame.phase === 'finished'}
          state={ctrl.roomGame}
          myActorId={ctrl.resolvedActorId}
          isOffline={!ctrl.isOnlineRoom}
          verifiedEnvelope={ctrl.verifiedEnvelope}
          replaying={replaying}
          onRematch={onRematch}
          onBackToLobby={ctrl.handleExitClick}
        />
      ) : null}
    </section>
  );
}

export default SkyGardenGameShell;
