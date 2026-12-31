'use client';

import { Lock } from 'lucide-react';
import React from 'react';

import {
  CAMPAIGN_PROP_SPRITES,
  TIER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import { totalCampaignStars } from '@/lib/minigame/skygarden/engine';
import {
  type SkyGardenState,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenBeanstalkRailProps {
  garden: SkyGardenState;
  activeTier: number;
  sheetOpen: boolean;
  isVisiting: boolean;
  busy: boolean;
  onSelectTier: (tierIndex: number) => void;
  onUnlockNextTier: (tierIndex: number) => void;
}

/**
 * Right-edge Vertical Beanstalk Floor Elevator (T10 down to T1) with ripe-crop
 * pulse dots, pest warnings, and a glowing top "Mo Tang Moi!" unlock blossom.
 */
export function SkyGardenBeanstalkRail({
  garden,
  activeTier,
  sheetOpen,
  isVisiting,
  busy,
  onSelectTier,
  onUnlockNextTier,
}: SkyGardenBeanstalkRailProps) {
  const nextTierIdx = garden.unlockedTiers;
  const nextSpec =
    !isVisiting && nextTierIdx < NUM_TIERS ? TIER_CATALOG[nextTierIdx] : null;
  const stars = totalCampaignStars(garden);
  const canUnlockFree = Boolean(
    nextSpec &&
      (garden.level >= nextSpec.unlockLevel ||
        (nextSpec.unlockStars > 0 && stars >= nextSpec.unlockStars)),
  );
  const canAffordNext = Boolean(
    nextSpec && (canUnlockFree || garden.gold >= nextSpec.unlockGold),
  );

  // Render floors top-to-bottom (highest tier at top -> T1 at bottom)
  const visibleTiers = Array.from({ length: NUM_TIERS }, (_, i) => NUM_TIERS - 1 - i);

  return (
    <nav
      aria-label="Thang mây các tầng vườn"
      className="sg-beanstalk-rail"
      data-sheet-open={sheetOpen}
    >
      {nextSpec ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => onUnlockNextTier(nextSpec.index)}
          title={
            canUnlockFree
              ? `Mở miễn phí ${nextSpec.nameVi} (đủ Lv.${nextSpec.unlockLevel} hoặc ${nextSpec.unlockStars} Sao)!`
              : `Mở ${nextSpec.nameVi}: ${nextSpec.unlockGold.toLocaleString('vi-VN')}V (hoặc miễn phí tại Lv.${nextSpec.unlockLevel} / ${nextSpec.unlockStars}★)`
          }
          className={`sg-floor-unlock-btn ${canAffordNext ? '' : 'opacity-75'}`}
        >
          <SkyGardenSprite cell={CAMPAIGN_PROP_SPRITES.beanstalk_node} size={18} />
          <span>+T{nextSpec.index + 1}</span>
        </button>
      ) : null}

      {visibleTiers.map((tierIdx) => {
        const unlocked = tierIdx < garden.unlockedTiers;
        const spec = TIER_CATALOG[tierIdx];
        let hasRipe = false;
        let hasPest = false;
        if (unlocked) {
          const base = tierIdx * PLOTS_PER_TIER;
          for (let s = 0; s < PLOTS_PER_TIER; s += 1) {
            const pl = garden.plots[base + s];
            if (!pl) continue;
            if (pl.plantId && pl.progress >= PROGRESS_MAX) hasRipe = true;
            if (pl.pest !== 'none') hasPest = true;
          }
        }

        // Keep rail slim on compact screens: show all unlocked + next 1 locked
        if (!unlocked && tierIdx > garden.unlockedTiers) {
          return null;
        }

        return (
          <button
            key={tierIdx}
            type="button"
            disabled={!unlocked && (isVisiting || tierIdx !== garden.unlockedTiers)}
            data-active={activeTier === tierIdx}
            data-locked={!unlocked}
            onClick={() => {
              if (unlocked) onSelectTier(tierIdx);
              else if (!isVisiting && tierIdx === garden.unlockedTiers) {
                onUnlockNextTier(tierIdx);
              }
            }}
            title={
              unlocked
                ? `Tầng ${tierIdx + 1}: ${spec.nameVi} (${spec.passiveDescVi})`
                : `Khóa · Tầng ${tierIdx + 1}: ${spec.nameVi} (Lv.${spec.unlockLevel} / ${spec.unlockStars}★ / ${spec.unlockGold.toLocaleString('vi-VN')}V)`
            }
            className="sg-floor-node"
          >
            {unlocked ? (
              <span>T{tierIdx + 1}</span>
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            {hasPest ? (
              <span
                className="sg-floor-dot bg-rose-500"
                aria-label="Có sâu hại"
              />
            ) : hasRipe ? (
              <span
                className="sg-floor-dot bg-emerald-400"
                aria-label="Có cây chín"
              />
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
