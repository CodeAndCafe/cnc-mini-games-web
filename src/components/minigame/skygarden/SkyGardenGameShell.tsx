'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import '@/styles/minigame-skygarden.css';
import '@/components/minigame/skygarden/skygarden-chrome.css';

import {
  activeVisitorAt,
  createCampaignStageRun,
} from '@/lib/minigame/skygarden/engine';
import {
  isSkyGardenSfxMuted,
  playSkyGardenSfx,
  toggleSkyGardenSfxMuted,
} from '@/lib/minigame/skygarden/soundFx';
import {
  type CampaignRunState,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  type SkyGardenLocalLaunchConfig,
  type SkyGardenRoomGameState,
  type SkyGardenRoomSnapshot,
} from '@/lib/minigame/skygarden/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';
import type { HudTargetKey, HudTargetRectMap } from '@/components/minigame/skygarden/skyEffects';
import { SkyGardenActionBar } from '@/components/minigame/skygarden/SkyGardenActionBar';
import type { AirshipSubTab } from '@/components/minigame/skygarden/SkyGardenAirshipMarketTab';
import {
  type PlotTapAnchor,
  SkyGardenCanvas,
} from '@/components/minigame/skygarden/SkyGardenCanvas';
import {
  type GardenShopSubTab,
  SkyGardenDrawers,
  type SkyGardenDrawerTab,
} from '@/components/minigame/skygarden/SkyGardenDrawers';
import {
  SkyGardenCampaignVictoryModal,
  SkyGardenOfflineModal,
} from '@/components/minigame/skygarden/SkyGardenOfflineModal';
import { SkyGardenPlotTray } from '@/components/minigame/skygarden/SkyGardenPlotTray';
import { SkyGardenTopHud } from '@/components/minigame/skygarden/SkyGardenTopHud';
import { SkyGardenVictoryModal } from '@/components/minigame/skygarden/SkyGardenVictoryModal';
import {
  computeSkyGardenNextHint,
  type SkyGardenGuidedHint,
} from '@/components/minigame/skygarden/SkyGardenVisualGuide';
import { resolveActiveSkyTheme } from '@/components/minigame/skygarden/skyModel';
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
  const [trayPlot, setTrayPlot] = useState<number | null>(null);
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

  // The scene keeps clear of whatever the interface really covers on this screen.
  const [insets, setInsets] = useState({ top: 96, bottom: 126 });
  useEffect(() => {
    const stage = stageViewportRef.current;
    if (!stage) return;
    const measure = () => {
      const area = stage.getBoundingClientRect();
      const bottomOf = (sel: string) => {
        const el = stage.querySelector(sel);
        return el ? el.getBoundingClientRect().bottom - area.top : 0;
      };
      const tools = stage.querySelector('.sg-bottom-stack');
      const top = Math.round(Math.max(48, bottomOf('.sg-hud-bar'), bottomOf('.sg-top-strip')) + 4);
      const bottom = Math.round((tools ? area.bottom - tools.getBoundingClientRect().top : 120) + 4);
      setInsets((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(stage);
    stage.querySelectorAll('.sg-hud-layer, .sg-bottom-stack').forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);

  const selectTier = useCallback((tier: number) => {
    playSkyGardenSfx('ui_click');
    setTrayPlot(null);
    setActiveTier(tier);
    setSelectedPlotIndex(tier * PLOTS_PER_TIER);
  }, []);

  const nextHint = useMemo(
    () =>
      ctrl.visitingNeighbor || ctrl.campaignRun || ctrl.roomGame
        ? undefined
        : computeSkyGardenNextHint(ctrl.myGarden, activeTier),
    [activeTier, ctrl.campaignRun, ctrl.myGarden, ctrl.roomGame, ctrl.visitingNeighbor],
  );

  const handlePlotTap = useCallback(
    (anchor: PlotTapAnchor) => {
      setSelectedPlotIndex(anchor.plotIndex);
      if (ctrl.visitingNeighbor) {
        setTrayPlot(null);
        setDrawerTab('community');
        return;
      }
      const pl = ctrl.myGarden.plots[anchor.plotIndex];
      if (!pl) return;
      if (pl.pest !== 'none') {
        setTrayPlot(null);
        ctrl.handleAction({ type: 'clear_pest', plotIndex: anchor.plotIndex });
        return;
      }
      if (pl.plantId && pl.progress >= PROGRESS_MAX) {
        setTrayPlot(null);
        ctrl.handleAction({ type: 'harvest', plotIndex: anchor.plotIndex });
        return;
      }
      if (pl.plantId && !pl.watered) {
        setTrayPlot(null);
        ctrl.handleAction({ type: 'water', plotIndex: anchor.plotIndex });
        return;
      }
      playSkyGardenSfx('radial_pop');
      setTrayPlot(anchor.plotIndex);
    },
    [ctrl],
  );

  const handlePlotHold = useCallback(
    (anchor: PlotTapAnchor) => {
      if (ctrl.visitingNeighbor) return;
      setSelectedPlotIndex(anchor.plotIndex);
      playSkyGardenSfx('radial_pop');
      setTrayPlot(anchor.plotIndex);
    },
    [ctrl.visitingNeighbor],
  );

  const handleFollowHint = useCallback(
    (hint: SkyGardenGuidedHint) => {
      setTrayPlot(null);
      if (hint.action) {
        ctrl.handleAction(hint.action);
        return;
      }
      if (hint.targetTier !== undefined) selectTier(hint.targetTier);
      if (hint.targetTab) setDrawerTab(hint.targetTab);
      if (hint.targetSubTab) setGardenSubTab(hint.targetSubTab);
    },
    [ctrl, selectTier],
  );

  const handleSwipeBatch = useCallback(
    (swipeMode: 'harvest' | 'water' | 'plant', plotIndices: number[]) => {
      setTrayPlot(null);
      if (swipeMode === 'harvest') {
        ctrl.handleAction({ type: 'batch_harvest', plotIndices });
      } else if (swipeMode === 'water') {
        ctrl.handleAction({ type: 'batch_water', plotIndices });
      } else {
        ctrl.handleAction({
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
      setTrayPlot(null);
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
      data-tray={trayPlot !== null}
      style={{ '--sg-tools-h': `${insets.bottom}px` } as React.CSSProperties}
      aria-label="Đấu trường Vườn Mây 2.0"
    >
      <div ref={stageViewportRef} className="sg-stage-viewport">
        <SkyGardenCanvas
          garden={canvasGarden}
          activeTier={activeTier}
          selectedPlotIndex={selectedPlotIndex}
          visitorName={ctrl.visitingNeighbor ? null : visitorInfo.visitor.nameVi}
          canSwipe={!ctrl.visitingNeighbor}
          sheetOpen={Boolean(drawerTab) || (trayPlot !== null && trayPlot % PLOTS_PER_TIER >= PLOTS_PER_TIER / 2)}
          insets={insets}
          burstSignal={ctrl.burst}
          getHudTargets={getHudTargets}
          onHudOrbArrive={handleHudOrbArrive}
          onPlotTap={handlePlotTap}
          onPlotHold={handlePlotHold}
          onTierSwipe={(dir) => {
            const next = activeTier + dir;
            if (next >= 0 && next < canvasGarden.unlockedTiers) selectTier(next);
          }}
          onSwipeBatch={handleSwipeBatch}
          onDecorPadClick={(slot) => {
            if (ctrl.visitingNeighbor) return;
            setSelectedDecorSlot(slot);
            setGardenSubTab('decors');
            setDrawerTab('garden');
          }}
          onAirshipClick={() => {
            setTrayPlot(null);
            setAirshipSubTab('airship');
            setDrawerTab('airship');
          }}
          onVisitorClick={() => {
            playSkyGardenSfx('visitor_bell');
            setTrayPlot(null);
            setAirshipSubTab('visitor');
            setDrawerTab('airship');
          }}
          onPetClick={() => {
            ctrl.showToast('Linh thú hộ vườn vui vẻ vẫy chào bạn!', 'ok');
          }}
          onSkyClick={() => setTrayPlot(null)}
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
          onAction={(payload) => ctrl.handleAction(payload)}
          nextHint={nextHint}
          onFollowHint={handleFollowHint}
          visitingName={ctrl.visitingNeighbor?.ownerName ?? null}
          onLeaveVisit={() => {
            ctrl.setVisitingNeighbor(null);
            setDrawerTab(null);
          }}
          fullscreenButton={<ArenaFullscreenButton />}
        />

        {trayPlot !== null && !ctrl.visitingNeighbor && !drawerTab ? (
          <SkyGardenPlotTray
            key={trayPlot}
            plotIndex={trayPlot}
            garden={ctrl.myGarden}
            selectedSeedId={selectedSeedId}
            busy={ctrl.busy}
            onSelectSeed={setSelectedSeedId}
            onAction={(payload) => ctrl.handleAction(payload)}
            onOpenShopSubTab={(sub) => {
              setGardenSubTab(sub);
              setDrawerTab('garden');
            }}
            onClose={() => setTrayPlot(null)}
          />
        ) : null}

        <SkyGardenDrawers
          actionBar={
            <SkyGardenActionBar
              garden={canvasGarden}
              activeTier={activeTier}
              isVisiting={Boolean(ctrl.visitingNeighbor)}
              selectedSeedId={selectedSeedId}
              onSelectTier={selectTier}
              onUnlockTier={(tierIndex) => {
                if (ctrl.handleAction({ type: 'unlock_tier', tierIndex })) selectTier(tierIndex);
              }}
              onAction={ctrl.handleAction}
              onPickSeed={() => {
                setGardenSubTab('seeds');
                setDrawerTab('garden');
              }}
            />
          }
          activeTab={drawerTab}
          onTabChange={(next) => {
            setTrayPlot(null);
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
          onAction={(payload) => ctrl.handleAction(payload)}
          onStartCampaignStage={handleStartCampaignStage}
          onVisitNeighbor={(id) => {
            void ctrl.handleVisitNeighbor(id).then((ok) => {
              if (ok) {
                setActiveTier(0);
                setTrayPlot(null);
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
            ctrl.handleAction({ type: 'batch_harvest', plotIndices: indices });
          }
        }}
      />

      <SkyGardenCampaignVictoryModal
        open={Boolean(ctrl.campaignRun && ctrl.campaignRun.phase === 'finished')}
        run={ctrl.campaignRun}
        previousStars={ctrl.campaignPrevStars}
        busy={ctrl.busy}
        onClaimAndExit={() => {
          if (ctrl.campaignRun) {
            ctrl.setCampaignRun(null);
            setActiveTier(0);
          }
        }}
        onReplay={() => {
          if (!ctrl.campaignRun) return;
          const sid = ctrl.campaignRun.stageId;
          handleStartCampaignStage(sid);
        }}
        onNextStage={(nextId) => {
          if (!ctrl.campaignRun) return;
          handleStartCampaignStage(nextId);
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
