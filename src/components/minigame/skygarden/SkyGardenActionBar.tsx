'use client';

import { ChevronUp, Lock } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { PLANT_BY_ID, TIER_CATALOG, TOOL_SPRITES } from '@/lib/minigame/skygarden/catalog';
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

export interface TierJobs {
  ripe: number[];
  dry: number[];
  pests: number[];
  empty: number[];
}

/** Everything that can be done on one tier with a single press. */
export function tierJobs(garden: SkyGardenState, tier: number): TierJobs {
  const jobs: TierJobs = { ripe: [], dry: [], pests: [], empty: [] };
  const base = tier * PLOTS_PER_TIER;
  for (let i = base; i < base + PLOTS_PER_TIER; i += 1) {
    const p = garden.plots[i];
    if (!p?.potId) continue;
    if (!p.plantId) jobs.empty.push(i);
    else if (p.pest !== 'none') jobs.pests.push(i);
    else if (p.progress >= PROGRESS_MAX) jobs.ripe.push(i);
    else if (!p.watered) jobs.dry.push(i);
  }
  return jobs;
}

export interface SkyGardenActionBarProps {
  garden: SkyGardenState;
  activeTier: number;
  isVisiting: boolean;
  selectedSeedId: string;
  onSelectTier: (tierIndex: number) => void;
  onUnlockTier: (tierIndex: number) => void;
  onAction: (payload: GardenActionPayload) => void;
  onPickSeed: () => void;
}

export function SkyGardenActionBar({
  garden,
  activeTier,
  isVisiting,
  selectedSeedId,
  onSelectTier,
  onUnlockTier,
  onAction,
  onPickSeed,
}: SkyGardenActionBarProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const jobs = useMemo(() => tierJobs(garden, activeTier), [garden, activeTier]);
  const otherTierNeedsYou = useMemo(() => {
    for (let t = 0; t < garden.unlockedTiers; t += 1) {
      if (t === activeTier) continue;
      const j = tierJobs(garden, t);
      if (j.ripe.length > 0 || j.pests.length > 0) return true;
    }
    return false;
  }, [garden, activeTier]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const seed = PLANT_BY_ID[selectedSeedId] ?? PLANT_BY_ID.sunflower;
  const owned = garden.seeds[seed.id] ?? 0;
  const affordable = owned + Math.floor(garden.gold / Math.max(1, seed.seedCost));
  const plantable = jobs.empty.slice(0, affordable);
  const stars = totalCampaignStars(garden);

  const quick: Array<{ id: string; label: string; count: number; sprite: SpriteCell; tone: string; run: () => void }> =
    isVisiting
      ? []
      : [
          {
            id: 'pests',
            label: 'Đuổi sâu',
            count: jobs.pests.length,
            sprite: TOOL_SPRITES.tool_pest_net,
            tone: 'rose',
            run: () => jobs.pests.forEach((plotIndex) => onAction({ type: 'clear_pest', plotIndex })),
          },
          {
            id: 'harvest',
            label: 'Thu hoạch',
            count: jobs.ripe.length,
            sprite: TOOL_SPRITES.tool_harvest,
            tone: 'gold',
            run: () => onAction({ type: 'batch_harvest', plotIndices: jobs.ripe }),
          },
          {
            id: 'water',
            label: 'Tưới',
            count: jobs.dry.length,
            sprite: TOOL_SPRITES.tool_water,
            tone: 'sky',
            run: () => onAction({ type: 'batch_water', plotIndices: jobs.dry }),
          },
          {
            id: 'plant',
            label: 'Gieo',
            count: plantable.length,
            sprite: seed.sprite,
            tone: 'emerald',
            run: () => onAction({ type: 'batch_plant', plotIndices: plantable, plantId: seed.id }),
          },
        ];

  return (
    <div className="sg-action-bar" ref={rootRef}>
      <div className="relative shrink-0">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Tầng ${activeTier + 1}: ${TIER_CATALOG[activeTier].nameVi}. Đổi tầng`}
          onClick={() => setOpen((v) => !v)}
          className="sg-tier-btn"
        >
          <span>Tầng {activeTier + 1}</span>
          <ChevronUp className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          {otherTierNeedsYou ? <span className="sg-floor-dot bg-emerald-400" /> : null}
        </button>
        {open ? (
          <ul className="sg-tier-menu">
            {Array.from({ length: Math.min(NUM_TIERS, garden.unlockedTiers + (isVisiting ? 0 : 1)) }, (_, t) => {
              const spec = TIER_CATALOG[t];
              const locked = t >= garden.unlockedTiers;
              const free = garden.level >= spec.unlockLevel || (spec.unlockStars > 0 && stars >= spec.unlockStars);
              const j = locked ? null : tierJobs(garden, t);
              return (
                <li key={t}>
                  <button
                    type="button"
                    data-active={t === activeTier}
                    disabled={locked && !free && garden.gold < spec.unlockGold}
                    onClick={() => {
                      setOpen(false);
                      if (locked) onUnlockTier(t);
                      else onSelectTier(t);
                    }}
                    className="sg-tier-item"
                  >
                    <span className="sg-tier-num">{locked ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : t + 1}</span>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate font-black">{spec.nameVi}</span>
                      <span className="sg-muted block truncate text-[11px]">
                        {locked
                          ? free
                            ? 'Mở miễn phí ngay!'
                            : `Mở bằng ${spec.unlockGold.toLocaleString('vi-VN')} vàng, hoặc cấp ${spec.unlockLevel}${spec.unlockStars > 0 ? `, hoặc ${spec.unlockStars} sao` : ''}`
                          : spec.passiveDescVi}
                      </span>
                    </span>
                    {j?.pests.length ? (
                      <span className="sg-tier-tag bg-rose-600">{j.pests.length} sâu</span>
                    ) : j?.ripe.length ? (
                      <span className="sg-tier-tag bg-emerald-600">{j.ripe.length} chín</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <div className="sg-quick-row">
        {quick
          .filter((q) => q.count > 0)
          .map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={q.run}
              className={`sg-btn-3d sg-btn-3d--${q.tone} sg-quick-btn`}
              aria-label={`${q.label} ${q.count} ô`}
            >
              <SkyGardenSprite cell={q.sprite} size={22} />
              <span>{q.label}</span>
              <span className="sg-quick-count">{q.count}</span>
            </button>
          ))}
        {!isVisiting && jobs.empty.length > 0 ? (
          <button type="button" onClick={onPickSeed} className="sg-btn-3d sg-btn-3d--parchment sg-quick-btn">
            Đổi hạt
          </button>
        ) : null}
      </div>
    </div>
  );
}
