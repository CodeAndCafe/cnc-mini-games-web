'use client';

import React from 'react';

import {
  GEM_BY_ID,
  growthStage,
  PLANT_BY_ID,
  POT_BY_ID,
  SKYGARDEN_SHEET_URLS,
} from '@/lib/minigame/skygarden/catalog';
import type { PlotState, SpriteCell } from '@/lib/minigame/skygarden/types';

export interface SkyGardenSpriteProps {
  cell: SpriteCell;
  size?: number;
  alt?: string;
  className?: string;
  dimmed?: boolean;
  silhouette?: boolean;
}

/**
 * Renders one cropped sprite cell from any of the 7 Sky Garden sprite sheets
 * using exact CSS percentage background positioning (zero layout shift).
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
 * enhancement level badge for the Selected Plot Inspector.
 */
export function SkyGardenPlotBadge({ plot, size = 72 }: SkyGardenPlotBadgeProps) {
  const pot = plot.potId ? POT_BY_ID[plot.potId] : undefined;
  const plant = plot.plantId ? PLANT_BY_ID[plot.plantId] : undefined;
  const gem = plot.gemId ? GEM_BY_ID[plot.gemId] : undefined;
  const stage = growthStage(plot.progress);

  const mutBorder =
    plot.mutation === 'nebula'
      ? 'border-purple-400 bg-purple-500/15'
      : plot.mutation === 'crystal'
        ? 'border-sky-400 bg-sky-500/15'
        : plot.mutation === 'golden'
          ? 'border-yellow-400 bg-yellow-500/15'
          : 'border-emerald-500/35 bg-[var(--surface-card)]';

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
        <span className="text-xs font-black text-[var(--ink-muted)]">
          +{plot.plotIndex + 1}
        </span>
      )}

      {plant ? (
        <div
          className="absolute flex items-center justify-center"
          style={{
            top: stage === 0 ? size * 0.24 : size * 0.04,
          }}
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
          className="absolute right-0.5 top-0.5 rounded-full border border-white/70 bg-slate-900/80 p-0.5 shadow"
        >
          <SkyGardenSprite cell={gem.sprite} size={18} alt={gem.nameVi} />
        </span>
      ) : null}

      {plot.potLevel > 0 ? (
        <span className="absolute bottom-0.5 left-1 rounded-md bg-slate-950/90 px-1 py-0.5 font-mono text-[9px] font-black text-yellow-300">
          +{plot.potLevel}
        </span>
      ) : null}
    </div>
  );
}
