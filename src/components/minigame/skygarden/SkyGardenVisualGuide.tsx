'use client';

import { ArrowRight } from 'lucide-react';
import React from 'react';

import {
  GUIDE_STEP_SPRITES,
  GUIDE_STEPS_VI,
  PLANT_BY_ID,
  PROP_SPRITES,
  TOOL_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  type SkyGardenState,
  type SpriteCell,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenGuidedHint {
  id: string;
  sprite: SpriteCell;
  titleVi: string;
  ctaLabelVi: string;
  targetPlotIndex?: number;
  targetTab?: 'shop' | 'hybrid' | 'machines' | 'airship' | 'social' | 'almanac';
  tone: 'emerald' | 'sky' | 'rose' | 'violet';
}

/**
 * Computes a context-aware, actionable guided next step so new and returning
 * players always immediately understand the best thing to do next.
 */
export function computeSkyGardenNextHint(
  garden: SkyGardenState,
  selectedPlotIndex: number,
): SkyGardenGuidedHint {
  const unlockedSlots = Math.min(
    garden.plots.length,
    garden.unlockedTiers * PLOTS_PER_TIER,
  );

  // 1. Any ripe plot ready to harvest
  for (let i = 0; i < unlockedSlots; i += 1) {
    const pl = garden.plots[i];
    if (pl.plantId && pl.progress >= PROGRESS_MAX) {
      const pName = PLANT_BY_ID[pl.plantId]?.nameVi ?? 'Cây';
      return {
        id: `harvest-${i}`,
        sprite: TOOL_SPRITES.tool_harvest,
        titleVi: `${pName} đã nở rộ ở ô #${i + 1}! Nhấn để thu hoạch nhận nông sản & XP.`,
        ctaLabelVi: `Tới ô #${i + 1}`,
        targetPlotIndex: i,
        targetTab: 'shop',
        tone: 'emerald',
      };
    }
  }

  // 2. Any pest needing clearing
  for (let i = 0; i < unlockedSlots; i += 1) {
    const pl = garden.plots[i];
    if (pl.pest !== 'none') {
      return {
        id: `pest-${i}`,
        sprite: TOOL_SPRITES.tool_pest_net,
        titleVi: `Có ${pl.pest === 'crow' ? 'quạ' : 'sâu mây'} phá ở ô #${i + 1}! Nhấn để bắt sâu nhận Vàng & Bụi Sao.`,
        ctaLabelVi: `Bắt sâu #${i + 1}`,
        targetPlotIndex: i,
        targetTab: 'shop',
        tone: 'rose',
      };
    }
  }

  // 3. Any ready Airship crate
  const deliverableCrate = garden.airship.crates.find((c) => {
    if (c.fulfilled) return false;
    const have =
      c.itemKind === 'product'
        ? (garden.products[c.itemId] ?? 0)
        : (garden.crops[c.itemId] ?? 0);
    return have >= c.quantity;
  });
  if (deliverableCrate) {
    return {
      id: `airship-${deliverableCrate.crateIndex}`,
      sprite: PROP_SPRITES.airship,
      titleVi: `Đủ hàng giao Kiện #${deliverableCrate.crateIndex + 1} lên Khinh Khí Cầu nhận Rương Lớn!`,
      ctaLabelVi: 'Mở Khí Cầu',
      targetTab: 'airship',
      tone: 'sky',
    };
  }

  // 4. Ready hybrid or machine output
  if (garden.hybridBench.readyHybridId) {
    return {
      id: 'collect-hybrid',
      sprite: PROP_SPRITES.hybrid_bench,
      titleVi: 'Giống lai bí mật đã hoàn thành! Mở tab Lai Tạo để nhận 2 hạt giống mới.',
      ctaLabelVi: 'Nhận Giống Lai',
      targetTab: 'hybrid',
      tone: 'violet',
    };
  }
  const readyMachine = Object.values(garden.machines).find(
    (m) => m.owned && Boolean(m.readyOutputId),
  );
  if (readyMachine) {
    return {
      id: `collect-machine-${readyMachine.machineId}`,
      sprite: GUIDE_STEP_SPRITES.guide_craft,
      titleVi: 'Đặc sản tại Xưởng Máy đã chế biến xong! Mở Xưởng để thu hoạch.',
      ctaLabelVi: 'Nhận Đặc Sản',
      targetTab: 'machines',
      tone: 'emerald',
    };
  }

  // 5. Empty potted slot ready to plant
  const selectedPlot = garden.plots[selectedPlotIndex];
  if (selectedPlot && selectedPlot.potId && !selectedPlot.plantId) {
    return {
      id: `plant-${selectedPlot.plotIndex}`,
      sprite: GUIDE_STEP_SPRITES.guide_plant,
      titleVi: `Ô #${selectedPlot.plotIndex + 1} đang trống! Chọn hình hạt giống bên dưới để gieo trồng ngay.`,
      ctaLabelVi: 'Chọn Hạt',
      targetPlotIndex: selectedPlot.plotIndex,
      targetTab: 'shop',
      tone: 'emerald',
    };
  }
  for (let i = 0; i < unlockedSlots; i += 1) {
    const pl = garden.plots[i];
    if (pl.potId && !pl.plantId) {
      return {
        id: `plant-${i}`,
        sprite: GUIDE_STEP_SPRITES.guide_plant,
        titleVi: `Ô #${i + 1} đã có chậu! Chọn hạt giống có hình bên dưới để gieo trồng.`,
        ctaLabelVi: `Gieo ô #${i + 1}`,
        targetPlotIndex: i,
        targetTab: 'shop',
        tone: 'emerald',
      };
    }
  }

  // 6. Unwatered growing plot
  for (let i = 0; i < unlockedSlots; i += 1) {
    const pl = garden.plots[i];
    if (pl.plantId && !pl.watered && pl.progress < PROGRESS_MAX) {
      return {
        id: `water-${i}`,
        sprite: TOOL_SPRITES.tool_water,
        titleVi: `Tưới nước cho ô #${i + 1} để tăng +20% tốc độ lớn & cộng XP!`,
        ctaLabelVi: `Tưới ô #${i + 1}`,
        targetPlotIndex: i,
        targetTab: 'shop',
        tone: 'sky',
      };
    }
  }

  // 7. Inspiration tip
  return {
    id: 'explore-next',
    sprite: GUIDE_STEP_SPRITES.guide_airship,
    titleVi: 'Cường hóa chậu +1..+10, lai 8 giống bí mật, chế đặc sản hoặc thăm vườn Hàng Xóm!',
    ctaLabelVi: 'Khám Phá',
    targetTab: 'hybrid',
    tone: 'violet',
  };
}

export interface SkyGardenGuidedHintBarProps {
  hint: SkyGardenGuidedHint;
  onFollowHint: (hint: SkyGardenGuidedHint) => void;
}

export function SkyGardenGuidedHintBar({
  hint,
  onFollowHint,
}: SkyGardenGuidedHintBarProps) {
  const toneCls =
    hint.tone === 'rose'
      ? 'border-rose-500/45 bg-rose-500/12 text-rose-900 dark:text-rose-100'
      : hint.tone === 'sky'
        ? 'border-sky-500/45 bg-sky-500/12 text-sky-900 dark:text-sky-100'
        : hint.tone === 'violet'
          ? 'border-violet-500/45 bg-violet-500/12 text-violet-900 dark:text-violet-100'
          : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-900 dark:text-emerald-100';

  return (
    <div className={`sg-hint-bar ${toneCls}`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/40 bg-[var(--surface-card)] shadow-sm">
          <SkyGardenSprite cell={hint.sprite} size={34} alt={hint.ctaLabelVi} />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-wider opacity-75">
            Gợi ý bước tiếp theo
          </p>
          <p className="truncate text-xs font-extrabold">{hint.titleVi}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onFollowHint(hint)}
        className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-[11px] font-black text-white shadow-sm hover:bg-emerald-500"
      >
        <span>{hint.ctaLabelVi}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
