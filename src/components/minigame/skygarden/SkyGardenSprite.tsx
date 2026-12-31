'use client';

import React from 'react';

import {
  GEM_BY_ID,
  growthStage,
  PLANT_BY_ID,
  POT_BY_ID,
  SKYGARDEN_SHEET_URLS,
} from '@/lib/minigame/skygarden/catalog';
import type {
  PlantRarity,
  PlotState,
  SpriteCell,
} from '@/lib/minigame/skygarden/types';

export interface SkyGardenSpriteProps {
  cell: SpriteCell;
  size?: number;
  alt?: string;
  className?: string;
  dimmed?: boolean;
  silhouette?: boolean;
}

export const RARITY_META_VI: Record<
  PlantRarity,
  { labelVi: string; badgeCls: string; borderCls: string }
> = {
  common: {
    labelVi: 'Thường',
    badgeCls: 'bg-slate-600/85 text-white',
    borderCls: 'border-slate-400/45',
  },
  uncommon: {
    labelVi: 'Tốt',
    badgeCls: 'bg-emerald-600 text-white',
    borderCls: 'border-emerald-400/60',
  },
  rare: {
    labelVi: 'Hiếm',
    badgeCls: 'bg-sky-600 text-white',
    borderCls: 'border-sky-400/70',
  },
  epic: {
    labelVi: 'Sử Thi',
    badgeCls: 'bg-violet-600 text-white',
    borderCls: 'border-violet-400/75',
  },
  legendary: {
    labelVi: 'Huyền Thoại',
    badgeCls: 'bg-yellow-400 text-slate-950',
    borderCls: 'border-yellow-400/85',
  },
  mythic: {
    labelVi: 'Thần Thoại',
    badgeCls: 'bg-gradient-to-r from-pink-500 via-violet-500 to-cyan-400 text-white',
    borderCls: 'border-pink-400/85',
  },
};

/**
 * Renders one cropped sprite cell from any of the 13 Sky Garden 2.0 sprite sheets
 * (151 sprites) using exact CSS percentage background positioning (zero CLS).
 */
export function SkyGardenSprite({
  cell,
  size = 44,
  alt,
  className = '',
  dimmed = false,
  silhouette = false,
}: SkyGardenSpriteProps) {
  const url = SKYGARDEN_SHEET_URLS[cell.sheet];
  const xPct = cell.cols > 1 ? (cell.col / (cell.cols - 1)) * 100 : 0;
  const yPct = cell.rows > 1 ? (cell.row / (cell.rows - 1)) * 100 : 0;

  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
      className={`sg-sprite ${dimmed ? 'sg-sprite--dimmed' : ''} ${
        silhouette ? 'sg-sprite--silhouette' : ''
      } ${className}`.trim()}
      style={{
        width: size,
        height: size,
        backgroundImage: `url("${url}")`,
        backgroundSize: `${cell.cols * 100}% ${cell.rows * 100}%`,
        backgroundPosition: `${xPct}% ${yPct}%`,
      }}
    />
  );
}

export interface SkyGardenPlotBadgeProps {
  plot: PlotState;
  size?: number;
}

/**
 * Composite illustrated plot preview stacking Magic Pot + Plant + Gem inlay +
 * progressive metallic enhancement jewel pill for Inspectors and Radial Details.
 */
export function SkyGardenPlotBadge({ plot, size = 68 }: SkyGardenPlotBadgeProps) {
  const pot = plot.potId ? POT_BY_ID[plot.potId] : undefined;
  const plant = plot.plantId ? PLANT_BY_ID[plot.plantId] : undefined;
  const gem = plot.gemId ? GEM_BY_ID[plot.gemId] : undefined;
  const stage = growthStage(plot.progress);

  const mutBorder =
    plot.mutation === 'prism'
      ? 'border-pink-400 bg-gradient-to-br from-pink-500/20 via-violet-500/20 to-cyan-400/20'
      : plot.mutation === 'nebula'
        ? 'border-purple-400 bg-purple-500/15'
        : plot.mutation === 'crystal'
          ? 'border-sky-400 bg-sky-500/15'
          : plot.mutation === 'golden'
            ? 'border-yellow-400 bg-yellow-400/15'
            : 'border-emerald-500/40 bg-[var(--sg-sheet-elevated,var(--surface-card))]';

  const levelPillCls =
    plot.potLevel >= 10
      ? 'bg-gradient-to-r from-yellow-300 via-pink-400 to-cyan-300 text-slate-950 border-white'
      : plot.potLevel >= 7
        ? 'bg-gradient-to-b from-violet-400 to-purple-700 text-white border-violet-200'
        : plot.potLevel >= 4
          ? 'bg-gradient-to-b from-sky-400 to-blue-700 text-white border-sky-200'
          : 'bg-gradient-to-b from-yellow-300 to-yellow-600 text-slate-950 border-yellow-100';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 shadow-sm ${mutBorder}`}
      style={{ width: size, height: size }}
    >
      {pot ? (
        <div
          className="absolute bottom-0.5 flex items-end justify-center"
          style={{ width: size * 0.72, height: size * 0.54 }}
        >
          <SkyGardenSprite
            cell={pot.sprite}
            size={Math.round(size * 0.62)}
            alt={pot.nameVi}
          />
        </div>
      ) : (
        <span className="text-xs font-black opacity-70">+{plot.plotIndex + 1}</span>
      )}

      {plant ? (
        <div
          className="absolute flex items-center justify-center"
          style={{ top: stage === 0 ? size * 0.24 : size * 0.04 }}
        >
          <SkyGardenSprite
            cell={plant.sprite}
            size={Math.round(size * (stage === 0 ? 0.36 : stage === 1 ? 0.5 : 0.64))}
            alt={plant.nameVi}
          />
        </div>
      ) : null}

      {gem ? (
        <span
          title={gem.nameVi}
          className="absolute right-0.5 top-0.5 rounded-full border border-white/80 bg-slate-900/80 p-0.5 shadow"
        >
          <SkyGardenSprite cell={gem.sprite} size={16} alt={gem.nameVi} />
        </span>
      ) : null}

      {plot.potLevel > 0 ? (
        <span
          className={`absolute bottom-0.5 left-1 rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-black leading-none shadow-sm ${levelPillCls}`}
        >
          +{plot.potLevel}
        </span>
      ) : null}
    </div>
  );
}
