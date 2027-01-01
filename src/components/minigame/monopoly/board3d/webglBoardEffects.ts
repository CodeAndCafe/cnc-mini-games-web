import type { Vec3 } from '@/lib/about/math3d';

import { getSpotlightColors, getSpotlightDeckPos } from './board3dCardFx';
import { type Board3DSimulation, DIE_HALF_SIZE } from './board3dSimulation';
import {
  type Board3DSyncSnapshot,
  getTileBuildingSlots,
  getTileWorldRect,
  type PickResult,
} from './board3dTypes';
import {
  BUILDING_INSTANCE_STRIDE,
  MAX_HOTELS,
  MAX_HOUSES,
} from './webglBoardGpu';
import type { Board3DVfxController } from './webglBoardParticles';

export function populateBuildingInstanceBuffers(
  snap: Board3DSyncSnapshot,
  vfx: Board3DVfxController,
  houseInstData: Float32Array,
  hotelInstData: Float32Array,
): { houseCount: number; hotelCount: number } {
  let houseCount = 0;
  let hotelCount = 0;

  for (let tileIdx = 0; tileIdx < 40; tileIdx += 1) {
    const prop = snap.gameState.properties[tileIdx];
    if (!prop || (!prop.hotel && prop.houses <= 0)) continue;

    if (prop.hotel && hotelCount < MAX_HOTELS) {
      const slots = getTileBuildingSlots(tileIdx, 1, true);
      if (slots[0]) {
        const drop = vfx.evaluateBuildingDrop(`${tileIdx}:hotel`);
        const base = hotelCount * BUILDING_INSTANCE_STRIDE;
        hotelInstData[base] = slots[0].x;
        hotelInstData[base + 1] = 0.006 + drop.yOffset;
        hotelInstData[base + 2] = slots[0].z;
        hotelInstData[base + 3] = slots[0].yaw;
        hotelInstData[base + 4] = drop.scaleXZ;
        hotelInstData[base + 5] = drop.scaleY;
        hotelInstData[base + 6] = drop.glow;
        hotelInstData[base + 7] = 1;
        hotelInstData[base + 8] = 1;
        hotelInstData[base + 9] = 1;
        hotelCount += 1;
      }
    } else if (prop.houses > 0) {
      const slots = getTileBuildingSlots(tileIdx, prop.houses, false);
      for (let h = 0; h < slots.length && houseCount < MAX_HOUSES; h += 1) {
        const drop = vfx.evaluateBuildingDrop(`${tileIdx}:h${h}`);
        const base = houseCount * BUILDING_INSTANCE_STRIDE;
        houseInstData[base] = slots[h].x;
        houseInstData[base + 1] = 0.006 + drop.yOffset;
        houseInstData[base + 2] = slots[h].z;
        houseInstData[base + 3] = slots[h].yaw;
        houseInstData[base + 4] = drop.scaleXZ;
        houseInstData[base + 5] = drop.scaleY;
        houseInstData[base + 6] = drop.glow;
        houseInstData[base + 7] = 1;
        houseInstData[base + 8] = 1;
        houseInstData[base + 9] = 1;
        houseCount += 1;
      }
    }
  }

  return { houseCount, hotelCount };
}

export type DrawEffectQuadFn = (
  x: number,
  y: number,
  z: number,
  sx: number,
  sz: number,
  color: Vec3,
  opacity: number,
  mode: number,
) => void;

export function renderGroundEffectsPass(params: {
  snap: Board3DSyncSnapshot;
  sim: Board3DSimulation;
  vfx: Board3DVfxController;
  isDark: boolean;
  hoveredPick: PickResult;
  drawEffectQuad: DrawEffectQuadFn;
}): void {
  const { snap, sim, vfx, isDark, hoveredPick, drawEffectQuad } = params;

  // Grounded soft studio shadow anchoring the sculpted mahogany plinth
  drawEffectQuad(
    0.16,
    -0.555,
    0.22,
    14.4,
    14.4,
    [0.02, 0.015, 0.01],
    isDark ? 0.62 : 0.34,
    0,
  );

  // Dice ground shadows responding to bounce elevation
  for (let i = 0; i < 2; i += 1) {
    const d = sim.dice[i];
    const lift = Math.max(0, d.y - DIE_HALF_SIZE);
    const sz = 0.85 * Math.max(0.55, 1 - lift * 0.22);
    const op = Math.max(0.14, 0.44 - lift * 0.14);
    drawEffectQuad(
      d.x + 0.06,
      0.012,
      d.z + 0.06,
      sz,
      sz,
      [0.02, 0.03, 0.02],
      op,
      0,
    );
  }

  // Active dice tray golden halo when user can roll
  if (snap.canRoll && !snap.isRollingDice) {
    drawEffectQuad(0, 0.015, 0, 3.18, 3.18, [0.98, 0.84, 0.34], 0.72, 3);
  }

  const drawTileBorder = (
    tileIdx: number,
    y: number,
    color: Vec3,
    op: number,
    scale = 0.99,
  ) => {
    const r = getTileWorldRect(tileIdx);
    drawEffectQuad(
      r.centerX,
      y,
      r.centerZ,
      r.width * scale,
      r.depth * scale,
      color,
      op,
      2,
    );
  };

  if (snap.selectedTileId !== null) {
    drawTileBorder(snap.selectedTileId, 0.016, [0.98, 0.84, 0.34], 0.92);
  }
  if (
    snap.gameState.pendingBuyTileIndex !== null &&
    snap.gameState.pendingBuyTileIndex !== snap.selectedTileId
  ) {
    drawTileBorder(
      snap.gameState.pendingBuyTileIndex,
      0.016,
      [0.16, 0.88, 0.56],
      0.88,
    );
  }
  if (
    hoveredPick?.kind === 'tile' &&
    hoveredPick.tileId !== snap.selectedTileId
  ) {
    drawTileBorder(hoveredPick.tileId, 0.017, [1.0, 0.92, 0.58], 0.78);
  }

  if (snap.cardSpotlight) {
    const spot = snap.cardSpotlight;
    const r = getTileWorldRect(spot.tileIndex);
    const deckPos = getSpotlightDeckPos(spot.deck);
    const { tileRgb, deckRgb } = getSpotlightColors(spot);
    const pulse = snap.reducedMotion
      ? 0.9
      : 0.72 + 0.28 * Math.sin(sim.elapsed * 5.8);
    const ringSize = Math.max(r.width, r.depth) * 1.48;
    drawTileBorder(spot.tileIndex, 0.019, tileRgb, 0.96 * pulse, 1.04);
    drawEffectQuad(
      r.centerX,
      0.021,
      r.centerZ,
      ringSize,
      ringSize,
      tileRgb,
      0.92 * pulse,
      3,
    );
    drawEffectQuad(
      deckPos[0],
      0.022,
      deckPos[2],
      2.28,
      2.28,
      deckRgb,
      0.95 * pulse,
      3,
    );
  }

  snap.gameState.players.forEach((player) => {
    if (player.bankrupt) return;
    const tok = sim.tokens.get(player.id);
    if (!tok) return;
    const shadowScale = Math.max(0.5, 0.62 - tok.y * 0.25);
    const shadowOp = Math.max(0.14, 0.42 - tok.y * 0.28);
    drawEffectQuad(
      tok.x,
      0.013,
      tok.z,
      shadowScale,
      shadowScale,
      [0.03, 0.02, 0.01],
      shadowOp,
      0,
    );

    if (player.id === snap.activePlayerId) {
      drawEffectQuad(
        tok.x,
        0.018,
        tok.z,
        0.86,
        0.86,
        [0.98, 0.83, 0.3],
        0.92,
        3,
      );
    }
  });

  for (let i = 0; i < vfx.rings.length; i += 1) {
    const ring = vfx.rings[i];
    if (!ring.active) continue;
    const prog = Math.min(1, ring.age / ring.life);
    const ease = 1 - Math.pow(1 - prog, 2.5);
    const diameter = (0.3 + ease * ring.maxRadius) * 2;
    const alpha = (1 - prog) * 0.88;
    drawEffectQuad(
      ring.x,
      0.02 + i * 0.0005,
      ring.z,
      diameter,
      diameter,
      [ring.r, ring.g, ring.b],
      alpha,
      1,
    );
  }
}
