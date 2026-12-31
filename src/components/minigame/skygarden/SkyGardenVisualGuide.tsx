'use client';

import React from 'react';

import {
  CAMPAIGN_PROP_SPRITES,
  GUIDE_STEP_SPRITES,
  GUIDE_STEPS_VI,
  POT_BY_ID,
  PROP_SPRITES,
  TIER_CATALOG,
  TOOL_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import { totalCampaignStars } from '@/lib/minigame/skygarden/engine';
import {
  type GardenActionPayload,
  type SkyGardenState,
  type SpriteCell,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenGuidedHint {
  id: string;
  sprite: SpriteCell;
  titleVi: string;
  ctaLabelVi: string;
  /** Done at once when the button is pressed. */
  action?: GardenActionPayload;
  targetTier?: number;
  targetTab?: 'garden' | 'campaign' | 'workshop' | 'hybrid' | 'airship' | 'community';
  targetSubTab?: 'seeds' | 'pots';
}

/** Picks the single most useful thing to do next, other tiers included. */
export function computeSkyGardenNextHint(
  garden: SkyGardenState,
  activeTier: number,
): SkyGardenGuidedHint {
  const others = Array.from({ length: garden.unlockedTiers }, (_, t) => t).filter((t) => t !== activeTier);
  const plotsOn = (tier: number) => garden.plots.slice(tier * PLOTS_PER_TIER, (tier + 1) * PLOTS_PER_TIER);

  const busyTier = others.find((t) =>
    plotsOn(t).some((p) => p.plantId && (p.pest !== 'none' || p.progress >= PROGRESS_MAX)),
  );
  if (busyTier !== undefined) {
    const pest = plotsOn(busyTier).some((p) => p.pest !== 'none');
    return {
      id: `tier-${busyTier}`,
      sprite: pest ? TOOL_SPRITES.tool_pest_net : TOOL_SPRITES.tool_harvest,
      titleVi: pest ? `Tầng ${busyTier + 1} đang bị sâu phá` : `Tầng ${busyTier + 1} có cây chín`,
      ctaLabelVi: 'Tới đó',
      targetTier: busyTier,
    };
  }

  const crate = garden.airship.crates.find((c) => {
    if (c.fulfilled) return false;
    const have = c.itemKind === 'product' ? garden.products[c.itemId] : garden.crops[c.itemId];
    return (have ?? 0) >= c.quantity;
  });
  if (crate) {
    return {
      id: 'airship',
      sprite: PROP_SPRITES.airship,
      titleVi: 'Đủ hàng cho một kiện trên khí cầu',
      ctaLabelVi: 'Giao ngay',
      action: { type: 'fulfill_airship', crateIndex: crate.crateIndex },
    };
  }

  const quest = garden.dailyQuests.find((q) => !q.claimed && q.progress >= q.target);
  if (quest) {
    return {
      id: `quest-${quest.id}`,
      sprite: GUIDE_STEP_SPRITES.guide_care,
      titleVi: 'Nhiệm vụ hôm nay đã xong',
      ctaLabelVi: 'Nhận quà',
      action: { type: 'claim_quest', questId: quest.id },
    };
  }

  if (garden.hybridBench.readyHybridId) {
    return {
      id: 'hybrid',
      sprite: PROP_SPRITES.hybrid_bench,
      titleVi: 'Giống lai mới đã nảy mầm',
      ctaLabelVi: 'Nhận giống',
      action: { type: 'collect_hybrid' },
    };
  }

  const machine = Object.entries(garden.machines).find(([, m]) => m.owned && m.readyOutputId);
  if (machine) {
    return {
      id: `machine-${machine[0]}`,
      sprite: PROP_SPRITES.hybrid_bench,
      titleVi: 'Xưởng đã làm xong một món',
      ctaLabelVi: 'Lấy hàng',
      action: { type: 'collect_craft', machineId: machine[0] },
    };
  }

  const next = garden.unlockedTiers < NUM_TIERS ? TIER_CATALOG[garden.unlockedTiers] : null;
  if (next) {
    const stars = totalCampaignStars(garden);
    const free = garden.level >= next.unlockLevel || (next.unlockStars > 0 && stars >= next.unlockStars);
    if (free) {
      return {
        id: `unlock-${next.index}`,
        sprite: CAMPAIGN_PROP_SPRITES.beanstalk_node,
        titleVi: `Mở miễn phí tầng ${next.index + 1}: ${next.nameVi}`,
        ctaLabelVi: 'Mở tầng',
        action: { type: 'unlock_tier', tierIndex: next.index },
        targetTier: next.index,
      };
    }
  }

  const bare = plotsOn(activeTier).find((p) => !p.potId);
  if (bare && (garden.gold >= POT_BY_ID.terracotta.cost || (garden.sparePots.terracotta ?? 0) > 0)) {
    return {
      id: `pot-${bare.plotIndex}`,
      sprite: POT_BY_ID.terracotta.sprite,
      titleVi: 'Đặt thêm chậu để trồng nhiều hơn',
      ctaLabelVi: 'Đặt chậu',
      action: { type: 'place_pot', plotIndex: bare.plotIndex, potId: 'terracotta' },
    };
  }

  return {
    id: 'journey',
    sprite: CAMPAIGN_PROP_SPRITES.campaign_flag,
    titleVi: next
      ? `Lên cấp ${next.unlockLevel} để mở ${next.nameVi} (đang cấp ${garden.level})`
      : 'Thử một ải Hành Trình trong lúc chờ cây lớn',
    ctaLabelVi: 'Hành trình',
    targetTab: 'campaign',
  };
}

export function SkyGardenGuidedHintBar({
  hint,
  onFollowHint,
}: {
  hint: SkyGardenGuidedHint;
  onFollowHint: (hint: SkyGardenGuidedHint) => void;
}) {
  return (
    <div className="sg-objective-ribbon sg-top-strip sg-hint-strip">
      <SkyGardenSprite cell={hint.sprite} size={26} />
      <span className="min-w-0 flex-1 leading-tight">{hint.titleVi}</span>
      <button
        type="button"
        onClick={() => onFollowHint(hint)}
        className="sg-btn-3d sg-btn-3d--emerald min-h-[32px] shrink-0 px-3 py-1"
      >
        {hint.ctaLabelVi}
      </button>
    </div>
  );
}

export function SkyGardenFourStepGuide({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-1 gap-2.5 ${
        compact ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-4'
      }`}
    >
      {GUIDE_STEPS_VI.map((step) => (
        <div
          key={step.id}
          className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 shadow-sm"
        >
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-[var(--surface-card)] shadow-sm">
            <SkyGardenSprite cell={step.sprite} size={48} alt={step.titleVi} />
            <span className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 font-mono text-[10px] font-black text-white">
              {step.stepNumber}
            </span>
          </span>
          <div className="min-w-0">
            <p className="text-xs font-black text-[var(--ink-primary)]">
              {step.titleVi}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
              {step.descVi}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
