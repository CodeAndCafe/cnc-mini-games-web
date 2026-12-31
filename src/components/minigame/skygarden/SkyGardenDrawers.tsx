'use client';

import { ChevronDown, ChevronUp, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  ACHIEVEMENT_CATALOG,
  CAMPAIGN_PROP_SPRITES,
  CHAPTER_CHESTS,
  DAILY_CHESTS,
  GARDEN_PASS_TIERS,
  GUIDE_STEP_SPRITES,
  MACHINE_BY_ID,
  PET_BY_ID,
  PROP_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  achievementProgress,
  countCompletedDailyQuests,
  floorDiv,
  totalCampaignStars,
} from '@/lib/minigame/skygarden/engine';
import type {
  GardenActionPayload,
  NeighborSummary,
  SkyGardenState,
  SpriteCell,
} from '@/lib/minigame/skygarden/types';

import {
  type AirshipSubTab,
  SkyGardenAirshipMarketTab,
} from '@/components/minigame/skygarden/SkyGardenAirshipMarketTab';
import {
  type CampaignSubTab,
  SkyGardenCampaignSheet,
} from '@/components/minigame/skygarden/SkyGardenCampaignSheet';
import {
  type GardenShopSubTab,
  SkyGardenGardenSheet,
} from '@/components/minigame/skygarden/SkyGardenGardenSheet';
import {
  type CommunitySubTab,
  SkyGardenCommunitySheet,
} from '@/components/minigame/skygarden/SkyGardenSocialAlmanacTab';
import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';
import { SkyGardenWorkshopSheet } from '@/components/minigame/skygarden/SkyGardenWorkshopHybridTabs';

export type { GardenShopSubTab };

export type SkyGardenPillarTab =
  | 'garden'
  | 'campaign'
  | 'workshop'
  | 'airship'
  | 'community';

/** Supports both the 5 v2.0 tactile dock pillars and legacy v1 tab aliases. */
export type SkyGardenDrawerTab =
  | SkyGardenPillarTab
  | 'shop'
  | 'hybrid'
  | 'machines'
  | 'social'
  | 'almanac';

export interface SkyGardenDrawersProps {
  /** Tier switcher and one-press jobs, shown right above the dock. */
  actionBar?: React.ReactNode;
  activeTab: SkyGardenDrawerTab | null;
  onTabChange: (tab: SkyGardenDrawerTab | null) => void;
  gardenSubTab?: GardenShopSubTab;
  onGardenSubTabChange?: (sub: GardenShopSubTab) => void;
  airshipSubTab?: AirshipSubTab;
  campaignSubTab?: CampaignSubTab;
  communitySubTab?: CommunitySubTab;
  selectedSeedId?: string;
  onSelectSeed?: (plantId: string) => void;
  selectedDecorSlot?: number;
  onSelectDecorSlot?: (slot: number) => void;
  activeTier?: number;
  garden: SkyGardenState;
  nowSec?: number;
  selectedPlotIndex: number;
  neighbors: NeighborSummary[];
  visitingNeighbor: SkyGardenState | null;
  busy: boolean;
  canPlayCampaign?: boolean;
  canSubmitZenScore: boolean;
  submittingZenScore: boolean;
  onAction: (payload: GardenActionPayload) => void;
  onStartCampaignStage?: (stageId: string) => void;
  onVisitNeighbor: (targetId: string) => void;
  onLeaveNeighbor: () => void;
  onInteractNeighbor: (
    targetId: string,
    action: 'water' | 'clear_pest' | 'steal',
    plotIndex: number,
  ) => void;
  onSubmitZenScore: () => void;
}

const PILLARS: ReadonlyArray<{
  id: SkyGardenPillarTab;
  label: string;
  titleVi: string;
  sprite: SpriteCell;
}> = [
  { id: 'garden', label: 'Vườn', titleVi: 'Cửa hàng & kho', sprite: GUIDE_STEP_SPRITES.guide_plant },
  { id: 'campaign', label: 'Hành Trình', titleVi: 'Hành trình', sprite: CAMPAIGN_PROP_SPRITES.campaign_flag },
  { id: 'workshop', label: 'Xưởng', titleVi: 'Xưởng & lai giống', sprite: MACHINE_BY_ID.juice_press.sprite },
  { id: 'airship', label: 'Khí Cầu', titleVi: 'Khí cầu & chợ', sprite: PROP_SPRITES.airship },
  { id: 'community', label: 'Cộng Đồng', titleVi: 'Linh thú & hàng xóm', sprite: PET_BY_ID.cloud_puppy.sprite },
];

function resolvePillar(tab: SkyGardenDrawerTab | null): SkyGardenPillarTab | null {
  if (!tab) return null;
  if (tab === 'shop') return 'garden';
  if (tab === 'hybrid' || tab === 'machines') return 'workshop';
  if (tab === 'social' || tab === 'almanac') return 'community';
  return tab;
}

export function SkyGardenDrawers({
  actionBar,
  activeTab,
  onTabChange,
  gardenSubTab,
  onGardenSubTabChange,
  airshipSubTab,
  campaignSubTab,
  communitySubTab,
  selectedSeedId,
  onSelectSeed,
  selectedDecorSlot,
  onSelectDecorSlot,
  activeTier = 0,
  garden,
  nowSec = Math.floor(Date.now() / 1000),
  selectedPlotIndex,
  neighbors,
  visitingNeighbor,
  busy,
  canPlayCampaign = false,
  canSubmitZenScore,
  submittingZenScore,
  onAction,
  onStartCampaignStage,
  onVisitNeighbor,
  onLeaveNeighbor,
  onInteractNeighbor,
  onSubmitZenScore,
}: SkyGardenDrawersProps) {
  const [expandedMobile, setExpandedMobile] = useState(false);
  const [localGardenSub, setLocalGardenSub] = useState<GardenShopSubTab>('seeds');
  const [localSeedId, setLocalSeedId] = useState('sunflower');
  const [localDecorSlot, setLocalDecorSlot] = useState(0);

  const effGardenSub = gardenSubTab ?? localGardenSub;
  const setEffGardenSub = onGardenSubTabChange ?? setLocalGardenSub;
  const effSeedId = selectedSeedId ?? localSeedId;
  const setEffSeedId = onSelectSeed ?? setLocalSeedId;
  const effDecorSlot = selectedDecorSlot ?? localDecorSlot;
  const setEffDecorSlot = onSelectDecorSlot ?? setLocalDecorSlot;

  const activePillar = resolvePillar(activeTab);
  const resolvedWorkshopInitial: 'machines' | 'hybrid' =
    activeTab === 'hybrid' ? 'hybrid' : 'machines';
  const resolvedCommunityInitial: CommunitySubTab =
    activeTab === 'almanac'
      ? 'almanac'
      : activeTab === 'social'
        ? 'neighbors'
        : communitySubTab ?? 'pets';

  const pips = useMemo<Record<SkyGardenPillarTab, number>>(() => {
    const readyMachines = Object.values(garden.machines).filter(
      (m) => m.owned && Boolean(m.readyOutputId),
    ).length;
    const workshopPip = readyMachines + (garden.hybridBench.readyHybridId ? 1 : 0);

    const airshipPip = garden.airship.crates.filter((c) => {
      if (c.fulfilled) return false;
      const have =
        c.itemKind === 'product'
          ? (garden.products[c.itemId] ?? 0)
          : (garden.crops[c.itemId] ?? 0);
      return have >= c.quantity;
    }).length;

    const claimableQuests = garden.dailyQuests.filter(
      (q) => !q.claimed && q.progress >= q.target,
    ).length;
    const completedDaily = countCompletedDailyQuests(garden);
    const claimableDailyChests = DAILY_CHESTS.filter(
      (ch) => !garden.dailyChestsClaimed?.[ch.id] && completedDaily >= ch.requiredCount,
    ).length;
    const todayKey = floorDiv(nowSec, 86400);
    const canStreak = (garden.streak?.lastClaimDayKey ?? 0) !== todayKey ? 1 : 0;
    const totalStars = totalCampaignStars(garden);
    const claimableChapterChests = CHAPTER_CHESTS.filter(
      (ch) => !garden.campaign?.claimedChapterChests?.[ch.id] && totalStars >= ch.starsRequired,
    ).length;
    const passPts = garden.gardenPass?.points ?? 0;
    const claimablePass = GARDEN_PASS_TIERS.filter(
      (pt) => !garden.gardenPass?.claimedTiers?.[pt.tier] && passPts >= pt.pointsRequired,
    ).length;

    const communityPip = ACHIEVEMENT_CATALOG.filter((a) => {
      const done = Boolean(
        garden.achievementsClaimed?.[a.id] || garden.claimedAlmanacMilestones[a.id],
      );
      return !done && achievementProgress(garden, a) >= a.target;
    }).length;

    const boosterTotal = Object.values(garden.boostersBag ?? {}).reduce((a, b) => a + b, 0);
    return {
      garden: boosterTotal,
      campaign:
        claimableQuests +
        claimableDailyChests +
        canStreak +
        claimableChapterChests +
        claimablePass,
      workshop: workshopPip,
      airship: airshipPip,
      community: communityPip,
    };
  }, [garden, nowSec]);

  const activePillarMeta = PILLARS.find((p) => p.id === activePillar) ?? null;

  return (
    <>
      {activePillar && activePillarMeta ? (
        <aside
          className="sg-sheet-panel"
          data-expanded={expandedMobile}
          aria-label={activePillarMeta.titleVi}
        >
          <div className="sg-sheet-header">
            <div className="flex min-w-0 items-center gap-2">
              <SkyGardenSprite cell={activePillarMeta.sprite} size={24} />
              <p className="truncate text-xs font-black">{activePillarMeta.titleVi}</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpandedMobile((v) => !v)}
                aria-label={expandedMobile ? 'Thu gọn bảng' : 'Mở rộng bảng'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)] md:hidden"
              >
                {expandedMobile ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onTabChange(null)}
                aria-label="Đóng bảng"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="sg-dock-body space-y-3 text-xs">
            {activePillar === 'garden' ? (
              <SkyGardenGardenSheet
                garden={garden}
                activeTier={activeTier}
                selectedPlotIndex={selectedPlotIndex}
                subTab={effGardenSub}
                onSubTabChange={setEffGardenSub}
                selectedSeedId={effSeedId}
                onSelectSeed={setEffSeedId}
                selectedDecorSlot={effDecorSlot}
                onSelectDecorSlot={setEffDecorSlot}
                busy={busy}
                onAction={onAction}
              />
            ) : null}

            {activePillar === 'campaign' ? (
              <SkyGardenCampaignSheet
                garden={garden}
                nowSec={nowSec}
                busy={busy}
                canPlayCampaign={canPlayCampaign}
                initialSubTab={campaignSubTab}
                onAction={onAction}
                onStartCampaignStage={(sid) => onStartCampaignStage?.(sid)}
              />
            ) : null}

            {activePillar === 'workshop' ? (
              <SkyGardenWorkshopSheet
                garden={garden}
                busy={busy}
                initialSubTab={resolvedWorkshopInitial}
                onAction={onAction}
              />
            ) : null}

            {activePillar === 'airship' ? (
              <SkyGardenAirshipMarketTab
                garden={garden}
                nowSec={nowSec}
                busy={busy}
                initialSubTab={airshipSubTab}
                onAction={onAction}
              />
            ) : null}

            {activePillar === 'community' ? (
              <SkyGardenCommunitySheet
                garden={garden}
                neighbors={neighbors}
                visitingNeighbor={visitingNeighbor}
                busy={busy}
                canSubmitZenScore={canSubmitZenScore}
                submittingZenScore={submittingZenScore}
                initialSubTab={resolvedCommunityInitial}
                onAction={onAction}
                onVisitNeighbor={onVisitNeighbor}
                onLeaveNeighbor={onLeaveNeighbor}
                onInteractNeighbor={onInteractNeighbor}
                onSubmitZenScore={onSubmitZenScore}
              />
            ) : null}
          </div>
        </aside>
      ) : null}

      {/* 5-Button Floating Bottom Tactile Dock */}
      <div className="sg-bottom-dock-wrap sg-bottom-stack" data-sheet-open={Boolean(activePillar)}>
        {actionBar}
        <nav className="sg-bottom-dock" aria-label="Thanh công cụ Vườn Mây">
          {PILLARS.map((pillar) => {
            const active = activePillar === pillar.id;
            const pipCount = pips[pillar.id];
            return (
              <button
                key={pillar.id}
                type="button"
                aria-pressed={active}
                data-active={active}
                onClick={() => onTabChange(active ? null : pillar.id)}
                className="sg-dock-pillar"
              >
                <SkyGardenSprite cell={pillar.sprite} size={26} />
                <span className="truncate">{pillar.label}</span>
                {pipCount > 0 ? (
                  <span className="sg-dock-pip">{pipCount > 9 ? '9+' : pipCount}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
