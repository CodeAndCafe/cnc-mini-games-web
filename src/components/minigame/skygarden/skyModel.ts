import {
  GEM_BY_ID,
  getTierSkyTheme,
  growthStage,
  mutationLabelVi,
  PET_BY_ID,
  PLANT_BY_ID,
  POT_BY_ID,
  PROP_SPRITES,
  SKYGARDEN_ASSETS,
  SKYGARDEN_SHEET_URLS,
  SPECIAL_ICON_SPRITES,
  TOOL_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import { DECOR_BY_ID } from '@/lib/minigame/skygarden/catalogV2';
import { type SkyGardenState, PLOTS_PER_TIER, PROGRESS_MAX } from '@/lib/minigame/skygarden/types';

import type { SceneModel, SceneTheme } from './skyLayout';
import type { StageAssets } from './skyStage';

export const SKY_STAGE_ASSETS: StageAssets = {
  sheets: SKYGARDEN_SHEET_URLS,
  backdrops: {
    daylight: SKYGARDEN_ASSETS.backdrop,
    sunset: SKYGARDEN_ASSETS.backdropSunset,
    sakura: SKYGARDEN_ASSETS.backdropSakura,
    storm: SKYGARDEN_ASSETS.backdropStorm,
    aurora: SKYGARDEN_ASSETS.backdropAurora,
    starlight: SKYGARDEN_ASSETS.backdropCosmos,
  },
  props: SKYGARDEN_ASSETS.sceneProps,
  shelf: SKYGARDEN_ASSETS.shelf,
  wateringCan: TOOL_SPRITES.tool_water,
};

export function resolveActiveSkyTheme(garden: SkyGardenState, activeTier: number): SceneTheme {
  if (garden.weather.id === 'aurora_storm') return 'aurora';
  if (garden.weather.id === 'sakura_breeze') return 'sakura';
  if (garden.weather.id === 'meteor_shower') return 'starlight';
  return getTierSkyTheme(activeTier);
}

/** Crates the player can hand over right now. */
export function countReadyCrates(garden: SkyGardenState): number {
  return garden.airship.crates.filter((c) => {
    if (c.fulfilled) return false;
    const have =
      c.itemKind === 'product' ? (garden.products[c.itemId] ?? 0) : (garden.crops[c.itemId] ?? 0);
    return have >= c.quantity;
  }).length;
}

export function buildSceneModel(
  garden: SkyGardenState,
  tier: number,
  visitorName: string | null,
): SceneModel {
  const base = tier * PLOTS_PER_TIER;
  const pet = PET_BY_ID[garden.activePetId];
  const crates = garden.airship.crates;
  const readyCrates = countReadyCrates(garden);
  return {
    tier,
    theme: resolveActiveSkyTheme(garden, tier),
    weatherId: garden.weather.id,
    plots: garden.plots.slice(base, base + PLOTS_PER_TIER).map((p) => {
      const plant = p.plantId ? PLANT_BY_ID[p.plantId] : undefined;
      return {
        pot: (p.potId && POT_BY_ID[p.potId]?.sprite) || null,
        potLevel: p.potLevel,
        gemColor: (p.gemId && GEM_BY_ID[p.gemId]?.colorHex) || null,
        plant: plant?.sprite ?? null,
        stage: growthStage(p.progress),
        growth: Math.min(1, p.progress / PROGRESS_MAX),
        ripe: Boolean(plant) && p.progress >= PROGRESS_MAX,
        watered: p.watered,
        boosted: p.boostMut ? 'mut' : p.boostFert ? 'fert' : 'none',
        mutation: p.mutation,
        mutationLabel: p.mutation === 'none' ? '' : mutationLabelVi(p.mutation).replace(/\s*\(.*$/, ''),
        pest: p.pest,
      };
    }),
    decors: (garden.floorDecors?.[tier] ?? [null, null, null]).map(
      (id) => (id && DECOR_BY_ID[id]?.sprite) || null,
    ),
    pet: pet ? { sprite: pet.sprite, flies: pet.id === 'cloud_dragon' || pet.id === 'sky_owl' } : null,
    airship: visitorName
      ? {
          sprite: PROP_SPRITES.airship,
          label: readyCrates > 0 ? 'Giao hàng!' : `${crates.filter((c) => c.fulfilled).length}/${crates.length} kiện`,
          ready: readyCrates > 0,
        }
      : null,
    visitor: visitorName ? { sprite: SPECIAL_ICON_SPRITES.icon_visitor_balloon, label: visitorName } : null,
  };
}
