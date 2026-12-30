import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type { CraterRecord, MapId } from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

import {
  type ContourPoint,
  type GunnyTerrainTheme,
  type TerrainContours,
  GUNNY_TERRAIN_THEMES,
  hash2d,
  makeOffscreen,
  traceSmoothLine,
} from '@/components/minigame/gunny/gunnyTerrainThemes';

export {
  type ContourPoint,
  type GunnyTerrainTheme,
  type TerrainContours,
  extractTerrainContours,
  GUNNY_TERRAIN_THEMES,
} from '@/components/minigame/gunny/gunnyTerrainThemes';

/**
 * Paints the full-resolution 1600x900 hand-painted geological strata canvas
 * (soil layers, sandstone/obsidian/ice facets, pebbles, cracks, magma veins,
 * and suspension bridge timber decking).
 */
function paintSoilTextureCanvas(
  terrain: GunnyTerrain,
  theme: GunnyTerrainTheme,
): HTMLCanvasElement {
  const w = GUNNY_WORLD.WORLD_WIDTH;
  const h = GUNNY_WORLD.WORLD_HEIGHT;
  const { canvas, ctx } = makeOffscreen(w, h);
  if (!ctx) return canvas;

  const seed = theme.id.charCodeAt(0) * 131 + theme.id.charCodeAt(1) * 17;
  const [c0, c1, c2, c3] = theme.strataColors;

  // 1. Base rich vertical geological gradient
  const baseGrad = ctx.createLinearGradient(0, 420, 0, h);
  baseGrad.addColorStop(0, c0);
  baseGrad.addColorStop(0.32, c1);
  baseGrad.addColorStop(0.68, c2);
  baseGrad.addColorStop(1, c3);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. Undulating sedimentary / geological strata ribbons
  const bandCount = theme.id === 'antcave' ? 14 : 10;
  for (let b = 0; b < bandCount; b += 1) {
    const baseY = 430 + b * 36;
    const thick = 12 + hash2d(b, 3, seed) * 20;
    const amp = 8 + hash2d(b, 7, seed) * 12;
    const freq = 0.0045 + hash2d(b, 11, seed) * 0.0045;
    const phase = hash2d(b, 19, seed) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= w; x += 28) {
      const y =
        baseY +
        Math.sin(x * freq + phase) * amp +
        Math.cos(x * freq * 2.3 - phase) * (amp * 0.35);
      ctx.lineTo(x, y);
    }
    for (let x = w; x >= 0; x -= 28) {
      const y =
        baseY +
        thick +
        Math.sin(x * freq + phase + 0.5) * amp * 0.9 +
        Math.cos(x * freq * 2.1 - phase) * (amp * 0.3);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle =
      b % 3 === 0
        ? 'rgba(255, 245, 225, 0.08)'
        : b % 2 === 0
          ? 'rgba(15, 8, 4, 0.16)'
          : 'rgba(255, 220, 170, 0.05)';
    ctx.fill();
  }

  // 3. Theme-specific mineral/rock/ice/magma craftsmanship
  if (theme.id === 'icepeak') {
    // Faceted glacial sapphire crystal planes
    for (let i = 0; i < 42; i += 1) {
      const cx = hash2d(i, 1, seed) * w;
      const cy = 440 + hash2d(i, 2, seed) * 340;
      const rx = 28 + hash2d(i, 3, seed) * 65;
      const ry = 18 + hash2d(i, 4, seed) * 44;
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy + ry * 0.3);
      ctx.lineTo(cx - rx * 0.25, cy - ry);
      ctx.lineTo(cx + rx * 0.85, cy - ry * 0.2);
      ctx.lineTo(cx + rx * 0.3, cy + ry * 0.95);
      ctx.closePath();
      ctx.fillStyle =
        i % 2 === 0
          ? 'rgba(224, 242, 254, 0.18)'
          : 'rgba(8, 47, 73, 0.24)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.26)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  } else if (theme.id === 'volcano') {
    // Angular dark obsidian rock facets + glowing molten magma veins
    for (let i = 0; i < 38; i += 1) {
      const cx = hash2d(i, 5, seed) * w;
      const cy = 460 + hash2d(i, 6, seed) * 330;
      const rx = 22 + hash2d(i, 7, seed) * 52;
      const ry = 16 + hash2d(i, 8, seed) * 34;
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy);
      ctx.lineTo(cx - rx * 0.3, cy - ry);
      ctx.lineTo(cx + rx * 0.9, cy - ry * 0.3);
      ctx.lineTo(cx + rx * 0.4, cy + ry * 0.85);
      ctx.closePath();
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.28)';
      ctx.fill();
    }
    // Glowing magma fissures snaking through deep basalt
    for (let v = 0; v < 16; v += 1) {
      let px = 60 + hash2d(v, 31, seed) * (w - 120);
      let py = 500 + hash2d(v, 32, seed) * 260;
      const pts: ContourPoint[] = [{ x: px, y: py }];
      for (let s = 0; s < 7; s += 1) {
        px += (hash2d(v * 11 + s, 33, seed) - 0.42) * 36;
        py += (hash2d(v * 11 + s, 34, seed) - 0.35) * 26;
        pts.push({ x: px, y: py });
      }
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((pt, idx) =>
        idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
      );
      ctx.strokeStyle = 'rgba(234, 88, 12, 0.36)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else {
    // Embedded smooth river stones, boulders, pebbles & fossil accents
    const stoneCount = theme.id === 'antcave' ? 140 : 120;
    for (let i = 0; i < stoneCount; i += 1) {
      const sx = hash2d(i, 41, seed) * w;
      const sy = 450 + hash2d(i, 42, seed) * 350;
      const rx = 5 + hash2d(i, 43, seed) * 16;
      const ry = rx * (0.48 + hash2d(i, 44, seed) * 0.34);
      const rot = (hash2d(i, 45, seed) - 0.5) * 0.7;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      // Cast underside shadow
      ctx.fillStyle = 'rgba(15, 8, 4, 0.36)';
      ctx.beginPath();
      ctx.ellipse(1.5, 2.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // Stone body
      ctx.fillStyle = i % 3 === 0 ? theme.pebbleLight : theme.pebbleDark;
      ctx.globalAlpha = 0.56 + hash2d(i, 46, seed) * 0.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // Top-left sunlit specular crescent
      ctx.fillStyle = 'rgba(255, 248, 232, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.24, -ry * 0.24, rx * 0.55, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle carved sandstone blocks / fossils on Ant Cave & Gulu
    if (theme.id === 'antcave') {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.2)';
      ctx.lineWidth = 1.6;
      for (let f = 0; f < 14; f += 1) {
        const fx = 120 + hash2d(f, 71, seed) * (w - 240);
        const fy = 490 + hash2d(f, 72, seed) * 260;
        ctx.beginPath();
        for (let a = 0; a < 16; a += 1) {
          const theta = a * 0.55;
          const r = 1.5 + a * 0.72;
          const px = fx + Math.cos(theta) * r;
          const py = fy + Math.sin(theta) * r;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    // Natural rock fissures / cracks
    ctx.strokeStyle = theme.crackColor;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let c = 0; c < 34; c += 1) {
      let cx = 50 + hash2d(c, 81, seed) * (w - 100);
      let cy = 465 + hash2d(c, 82, seed) * 300;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s += 1) {
        cx += (hash2d(c * 7 + s, 83, seed) - 0.5) * 28;
        cy += 6 + hash2d(c * 7 + s, 84, seed) * 16;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }

  // 4. Special hand-crafted wooden plank bridge deck on Jungle Bridge map
  if (theme.id === 'bridge') {
    paintBridgeTimberDeck(ctx, terrain);
  }

  return canvas;
}

/**
 * Paints rich horizontal oak timber stringers, vertical plank seams, braided
 * hemp rope lashings, and forged iron bolts across the thin suspension bridge.
 */
function paintBridgeTimberDeck(
  ctx: CanvasRenderingContext2D,
  terrain: GunnyTerrain,
): void {
  const xStart = 372;
  const xEnd = 1228;
  const plankStep = 34;

  for (let x = xStart; x < xEnd; x += plankStep) {
    const gx = Math.floor((x + plankStep * 0.5) / terrain.cellSize);
    let topY = -1;
    let botY = -1;
    for (let gy = 220; gy < 340; gy += 1) {
      if (terrain.isForeCell(gx, gy)) {
        if (topY < 0) topY = gy * terrain.cellSize;
        botY = (gy + 1) * terrain.cellSize;
      }
    }
    if (topY < 0) continue;
    // Keep decorative stone arch above deck mossy rock; deck is the lower 72px span
    const deckTop = Math.max(topY, botY - 72);
    const h = botY - deckTop;
    if (h < 28) continue;
    const idx = Math.floor((x - xStart) / plankStep);
    const shade = (idx & 1) === 0 ? 0 : 1;

    // Warm timber plank cross-section body
    const woodGrad = ctx.createLinearGradient(x, deckTop, x, botY);
    woodGrad.addColorStop(0, shade ? '#a8652c' : '#965824');
    woodGrad.addColorStop(0.45, shade ? '#80461a' : '#733e16');
    woodGrad.addColorStop(1, '#43200b');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(x, deckTop, plankStep - 1, h);

    // Top & bottom horizontal timber stringer rails
    ctx.fillStyle = 'rgba(254, 226, 178, 0.16)';
    ctx.fillRect(x, deckTop + 16, plankStep - 1, 5);
    ctx.fillStyle = 'rgba(30, 14, 6, 0.35)';
    ctx.fillRect(x, deckTop + 21, plankStep - 1, 2.5);
    ctx.fillRect(x, botY - 12, plankStep - 1, 4);

    // Subtle horizontal wood grain streaks
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.15)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g += 1) {
      const gy = deckTop + (h * g) / 4;
      ctx.beginPath();
      ctx.moveTo(x + 2, gy);
      ctx.lineTo(x + plankStep - 3, gy + (g % 2 === 0 ? 1.5 : -1));
      ctx.stroke();
    }

    // Dark vertical plank seam & forged iron carriage bolts
    ctx.fillStyle = 'rgba(24, 11, 5, 0.66)';
    ctx.fillRect(x + plankStep - 2, deckTop, 2, h);

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(x + 7, deckTop + 26, 2.4, 0, Math.PI * 2);
    ctx.arc(x + plankStep - 8, botY - 14, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.58)';
    ctx.beginPath();
    ctx.arc(x + 6.3, deckTop + 25.3, 0.9, 0, Math.PI * 2);
    ctx.arc(x + plankStep - 8.7, botY - 14.7, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Braided hemp rope lashing every 3rd plank
    if (idx % 3 === 1) {
      ctx.strokeStyle = '#d6b47c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x + plankStep * 0.5 - 3, deckTop + 14);
      ctx.lineTo(x + plankStep * 0.5 + 3, botY - 4);
      ctx.stroke();
      ctx.strokeStyle = '#78562a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + plankStep * 0.5 + 2, deckTop + 14);
      ctx.lineTo(x + plankStep * 0.5 - 3, botY - 4);
      ctx.stroke();
    }
  }
}

function buildSmoothMaskCanvas(
  terrain: GunnyTerrain,
  contours: TerrainContours,
  layer: 'fore' | 'bedrock',
): HTMLCanvasElement {
  const w = GUNNY_WORLD.WORLD_WIDTH;
  const h = GUNNY_WORLD.WORLD_HEIGHT;
  const { canvas, ctx } = makeOffscreen(w, h);
  if (!ctx) return canvas;

  const { gridW, gridH, cellSize } = terrain;
  ctx.fillStyle = '#ffffff';
  for (let gx = 0; gx < gridW; gx += 1) {
    let runStart = -1;
    for (let gy = 0; gy <= gridH; gy += 1) {
      const solid =
        gy < gridH &&
        (layer === 'fore'
          ? terrain.isForeCell(gx, gy)
          : terrain.isBedrockCell(gx, gy));
      if (solid && runStart < 0) {
        runStart = gy;
      } else if (!solid && runStart >= 0) {
        ctx.fillRect(
          gx * cellSize,
          runStart * cellSize,
          cellSize,
          (gy - runStart) * cellSize,
        );
        runStart = -1;
      }
    }
  }

  if (layer === 'fore') {
    // Feather 2px cell stair-steps along top & bottom edges into smooth curves
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (const run of contours.topRuns) {
      ctx.beginPath();
      traceSmoothLine(ctx, run, 1);
      ctx.stroke();
    }
    for (const run of contours.bottomRuns) {
      ctx.beginPath();
      traceSmoothLine(ctx, run, -1);
      ctx.stroke();
    }
  }

  return canvas;
}

/**
 * Paints the complete full-resolution 1600x900 destructible foreground terrain
 * bitmap: masked geological strata, cliff underside rim & overhangs, top crust
 * cast lip shadow, dangling roots/icicles, and lush organic surface crust.
 */
export function paintGunnyForegroundSurface(
  ctx: CanvasRenderingContext2D,
  terrain: GunnyTerrain,
  theme: GunnyTerrainTheme,
  contours: TerrainContours,
): void {
  const w = GUNNY_WORLD.WORLD_WIDTH;
  const h = GUNNY_WORLD.WORLD_HEIGHT;
  const seed = theme.id.charCodeAt(0) * 53 + 19;

  ctx.clearRect(0, 0, w, h);

  // 1. Lay down smoothed silhouette mask, then composite rich soil strata inside
  const maskCanvas = buildSmoothMaskCanvas(terrain, contours, 'fore');
  const soilCanvas = paintSoilTextureCanvas(terrain, theme);
  ctx.drawImage(maskCanvas, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(soilCanvas, 0, 0);

  // 2. Internal top-left sunlit ambient sheen, vertical cliff flanks & deep underside bevel
  ctx.globalCompositeOperation = 'source-atop';
  const { gridW, gridH, cellSize } = terrain;
  ctx.fillStyle = theme.undersideBorder;
  for (let gx = 0; gx < gridW; gx += 1) {
    for (let gy = 0; gy < gridH; gy += 1) {
      if (!terrain.isForeCell(gx, gy)) continue;
      if (!terrain.isForeCell(gx - 1, gy) || !terrain.isForeCell(gx + 1, gy)) {
        ctx.fillRect(gx * cellSize, gy * cellSize, cellSize + 1, cellSize);
      }
    }
  }

  for (const run of contours.bottomRuns) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothLine(ctx, run, -10);
    ctx.strokeStyle = theme.undersideShadow;
    ctx.lineWidth = 22;
    ctx.stroke();

    ctx.beginPath();
    traceSmoothLine(ctx, run, -1.5);
    ctx.strokeStyle = theme.undersideBorder;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // 3. Cast lip shadow beneath top crust + dangling organic earth roots
  for (let rIdx = 0; rIdx < contours.topRuns.length; rIdx += 1) {
    const run = contours.topRuns[rIdx];
    ctx.beginPath();
    traceSmoothLine(ctx, run, theme.crustThickness + 3);
    ctx.strokeStyle = theme.crustShadow;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle roots dangling into upper soil on forest/meadow maps
    if (theme.crustKind === 'grass') {
      ctx.strokeStyle = 'rgba(69, 34, 15, 0.56)';
      ctx.lineWidth = 1.6;
      for (let i = 6; i < run.length - 6; i += 14) {
        if (hash2d(rIdx * 97 + i, 5, seed) > 0.58) continue;
        const pt = run[i];
        const len = 10 + hash2d(i, 9, seed) * 18;
        const sway = (hash2d(i, 12, seed) - 0.5) * 10;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y + theme.crustThickness - 2);
        ctx.quadraticCurveTo(
          pt.x + sway,
          pt.y + theme.crustThickness + len * 0.55,
          pt.x + sway * 0.4,
          pt.y + theme.crustThickness + len,
        );
        ctx.stroke();
      }
    }

    // 4. Multi-tone thick organic surface crust (16-20px)
    paintSurfaceCrustRibbon(ctx, run, theme, rIdx, seed);
  }
  ctx.restore();

  // 5. Delicate external surface details (grass blades, flowers, hanging icicles)
  paintSurfaceSilhouettes(ctx, contours, theme, seed);
}

function paintSurfaceCrustRibbon(
  ctx: CanvasRenderingContext2D,
  run: readonly ContourPoint[],
  theme: GunnyTerrainTheme,
  runIdx: number,
  seed: number,
): void {
  if (run.length < 2) return;
  const thick = theme.crustThickness;

  // Build scalloped bottom edge for organic turf/snow/sand overhang
  ctx.beginPath();
  traceSmoothLine(ctx, run, -1, 2);
  for (let i = run.length - 1; i >= 0; i -= 4) {
    const pt = run[i];
    const wave =
      Math.sin(pt.x * 0.095 + runIdx * 1.7) * 3.5 +
      Math.cos(pt.x * 0.21 + seed) * 2.2;
    ctx.lineTo(pt.x, pt.y + thick + wave);
  }
  ctx.closePath();

  const minY = run.reduce((m, p) => Math.min(m, p.y), run[0].y);
  const maxY = run.reduce((m, p) => Math.max(m, p.y), run[0].y);
  const crustGrad = ctx.createLinearGradient(0, minY, 0, maxY + thick + 6);
  crustGrad.addColorStop(0, theme.crustTop);
  crustGrad.addColorStop(0.55, theme.crustMid);
  crustGrad.addColorStop(1, theme.crustEdge);
  ctx.fillStyle = crustGrad;
  ctx.fill();

  // Sunlit top specular rim highlight (2.5px)
  ctx.beginPath();
  traceSmoothLine(ctx, run, 1.4, 2);
  ctx.strokeStyle = theme.crustRim;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function paintSurfaceSilhouettes(
  ctx: CanvasRenderingContext2D,
  contours: TerrainContours,
  theme: GunnyTerrainTheme,
  seed: number,
): void {
  ctx.save();
  // Lush grass blades, wildflower dots, snow tufts, or ash embers on top edges
  for (let rIdx = 0; rIdx < contours.topRuns.length; rIdx += 1) {
    const run = contours.topRuns[rIdx];
    for (let i = 3; i < run.length - 3; i += 5) {
      const pt = run[i];
      const rnd = hash2d(rIdx * 131 + i, 21, seed);
      if (theme.crustKind === 'grass') {
        if (rnd < 0.72) {
          const bladeH = 4 + rnd * 6;
          const lean = (hash2d(i, 22, seed) - 0.5) * 5;
          ctx.strokeStyle = rnd > 0.36 ? theme.crustRim : theme.crustTop;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y + 1);
          ctx.quadraticCurveTo(
            pt.x + lean * 0.5,
            pt.y - bladeH * 0.6,
            pt.x + lean,
            pt.y - bladeH,
          );
          ctx.stroke();
        }
        // Occasional tiny wildflower blossom
        if (rnd > 0.88 && theme.accentDetail) {
          ctx.fillStyle = theme.accentDetail;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y - 2.5, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme.crustKind === 'snow' && rnd > 0.65) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y + 1, 5 + rnd * 4, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme.crustKind === 'ash' && rnd > 0.82 && theme.accentDetail) {
        ctx.fillStyle = theme.accentDetail;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y + 4, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hanging icicles (icepeak) or sculpted rocky cliff underside crags (other maps)
  for (let rIdx = 0; rIdx < contours.bottomRuns.length; rIdx += 1) {
    const run = contours.bottomRuns[rIdx];
    const step = theme.id === 'icepeak' ? 11 : 18;
    for (let i = 5; i < run.length - 5; i += step) {
      const rnd = hash2d(rIdx * 79 + i, 61, seed);
      if (rnd < 0.42) continue;
      const pt = run[i];
      if (theme.id === 'icepeak') {
        const icicleLen = 8 + rnd * 14;
        const halfW = 2.2 + rnd * 2.4;
        ctx.beginPath();
        ctx.moveTo(pt.x - halfW, pt.y - 1);
        ctx.lineTo(pt.x + halfW, pt.y - 1);
        ctx.lineTo(pt.x, pt.y + icicleLen);
        ctx.closePath();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      } else {
        const cragDepth = 4 + rnd * 6;
        const halfW = 7 + rnd * 8;
        ctx.beginPath();
        ctx.moveTo(pt.x - halfW, pt.y - 2);
        ctx.lineTo(pt.x - halfW * 0.35, pt.y + cragDepth);
        ctx.lineTo(pt.x + halfW * 0.3, pt.y + cragDepth * 0.72);
        ctx.lineTo(pt.x + halfW, pt.y - 2);
        ctx.closePath();
        ctx.fillStyle = theme.strataColors[3];
        ctx.fill();
        ctx.strokeStyle = theme.undersideBorder;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/**
 * Replaces the old blue-gray diagonal-striped bedrock rectangle with carved
 * ancient fortress granite / iron-clad foundation ashlar masonry, recessed
 * mortar joints, forged corner rivets, and a beveled stone cap cornice.
 */
export function paintGunnyBedrockSurface(
  ctx: CanvasRenderingContext2D,
  terrain: GunnyTerrain,
  theme: GunnyTerrainTheme,
  contours: TerrainContours,
): void {
  const w = GUNNY_WORLD.WORLD_WIDTH;
  const h = GUNNY_WORLD.WORLD_HEIGHT;
  const seed = theme.id.charCodeAt(0) * 89 + 41;
  ctx.clearRect(0, 0, w, h);

  const maskCanvas = buildSmoothMaskCanvas(terrain, contours, 'bedrock');
  const stone = makeOffscreen(w, h);
  const sCtx = stone.ctx;
  if (!sCtx) return;

  // 1. Dark recessed mortar backing
  sCtx.fillStyle = theme.bedrockMortar;
  sCtx.fillRect(0, 0, w, h);

  // 2. Running-bond dressed granite ashlar stone blocks
  const blockW = 46;
  const blockH = 22;
  const mortar = 2;
  const rows = Math.ceil(h / blockH);
  const cols = Math.ceil(w / blockW) + 1;

  for (let row = 20; row < rows; row += 1) {
    const offsetX = row % 2 === 0 ? 0 : -blockW * 0.5;
    const by = row * blockH;
    for (let col = 0; col < cols; col += 1) {
      const bx = Math.round(col * blockW + offsetX);
      const rnd = hash2d(col, row, seed);
      const color =
        theme.bedrockBlocks[
          Math.floor(rnd * theme.bedrockBlocks.length) %
            theme.bedrockBlocks.length
        ];
      const iw = blockW - mortar;
      const ih = blockH - mortar;

      sCtx.fillStyle = color;
      sCtx.fillRect(bx + 1, by + 1, iw, ih);

      // Chiselled top & left bevel highlight
      sCtx.fillStyle = theme.bedrockHighlight;
      sCtx.fillRect(bx + 1, by + 1, iw, 2);
      sCtx.fillRect(bx + 1, by + 1, 2, ih);

      // Deep bottom & right stone shadow
      sCtx.fillStyle = theme.bedrockShadow;
      sCtx.fillRect(bx + 1, by + ih - 1, iw, 2);
      sCtx.fillRect(bx + iw - 1, by + 1, 2, ih);

      // Subtle weathered hairline crack on select stones
      if (rnd > 0.78) {
        sCtx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        sCtx.lineWidth = 1;
        sCtx.beginPath();
        sCtx.moveTo(bx + iw * 0.35, by + 2);
        sCtx.lineTo(bx + iw * 0.48, by + ih * 0.55);
        sCtx.lineTo(bx + iw * 0.42, by + ih - 2);
        sCtx.stroke();
      }

      // Forged iron rivets on reinforced alternate blocks
      if ((col + row) % 3 === 0) {
        sCtx.fillStyle = theme.bedrockMortar;
        sCtx.beginPath();
        sCtx.arc(bx + 7, by + ih * 0.5 + 1, 2.2, 0, Math.PI * 2);
        sCtx.arc(bx + iw - 5, by + ih * 0.5 + 1, 2.2, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.fillStyle = theme.rivetColor;
        sCtx.beginPath();
        sCtx.arc(bx + 6.5, by + ih * 0.5 + 0.5, 1.5, 0, Math.PI * 2);
        sCtx.arc(bx + iw - 5.5, by + ih * 0.5 + 0.5, 1.5, 0, Math.PI * 2);
        sCtx.fill();
      }
    }
  }

  // 3. Mask masonry strictly to bedrock collision cells
  ctx.drawImage(maskCanvas, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(stone.canvas, 0, 0);

  // 4. Stepped beveled granite cornice cap trim along top & exposed side edges
  ctx.globalCompositeOperation = 'source-atop';
  const { gridW, gridH, cellSize } = terrain;
  for (let gx = 0; gx < gridW; gx += 1) {
    const wx = gx * cellSize;
    for (let gy = 0; gy < gridH; gy += 1) {
      if (!terrain.isBedrockCell(gx, gy)) continue;
      const wy = gy * cellSize;
      // Top cornice cap + organic earth/stone seam shadow where cliff rests on bedrock
      if (!terrain.isBedrockCell(gx, gy - 1)) {
        const soilAbove = terrain.isForeCell(gx, gy - 1);
        ctx.fillStyle = theme.bedrockCapEdge;
        ctx.fillRect(wx, wy, cellSize, 10);
        ctx.fillStyle = theme.bedrockCapTop;
        ctx.fillRect(wx, wy + 1, cellSize, 5);
        ctx.fillStyle = theme.bedrockHighlight;
        ctx.fillRect(wx, wy + 1, cellSize, 1.5);
        ctx.fillStyle = soilAbove
          ? 'rgba(18, 10, 6, 0.56)'
          : 'rgba(10, 12, 16, 0.42)';
        ctx.fillRect(wx, wy + 10, cellSize, 4);
      }
      // Exposed left/right beveled granite quoins with stone seam shadow
      const openLeft = !terrain.isBedrockCell(gx - 1, gy);
      const openRight = !terrain.isBedrockCell(gx + 1, gy);
      if (openLeft || openRight) {
        ctx.fillStyle = theme.bedrockCapEdge;
        ctx.fillRect(wx, wy, cellSize + 1, cellSize);
        if (openLeft) {
          ctx.fillStyle = theme.bedrockHighlight;
          ctx.fillRect(wx + 2, wy, 1.5, cellSize);
        }
      }
      // Bottom foundation bevel
      if (!terrain.isBedrockCell(gx, gy + 1)) {
        ctx.fillStyle = theme.bedrockMortar;
        ctx.fillRect(wx, wy - 2, cellSize, 4);
      }
    }
  }
  ctx.restore();
}

/**
 * Carves a dynamic crater with realistic multi-ring blast scorch, freshly
 * chipped rocky inner rim, and organic jagged blast silhouette.
 */
export function paintGunnyCrater(
  ctx: CanvasRenderingContext2D,
  crater: CraterRecord,
  mapId: MapId,
): void {
  const { x: cx, y: cy, radius } = crater;
  if (radius <= 0) return;
  const theme = GUNNY_TERRAIN_THEMES[mapId];
  const segs = 28;

  const traceCraterPoly = (pad: number, offsetY = 0) => {
    ctx.beginPath();
    for (let i = 0; i <= segs; i += 1) {
      const ang = (i / segs) * Math.PI * 2;
      const jitter =
        Math.sin(ang * 5 + cx * 0.13 + cy * 0.07) *
          Math.min(4.2, radius * 0.095) +
        Math.cos(ang * 9 - cx * 0.05) * Math.min(2.2, radius * 0.05);
      const r = Math.max(2, radius + pad + jitter);
      const px = cx + Math.cos(ang) * r;
      const py = cy + offsetY + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  // 1. Soft outer blast soot halo
  ctx.globalCompositeOperation = 'source-atop';
  const rimGrad = ctx.createRadialGradient(
    cx,
    cy,
    Math.max(2, radius * 0.58),
    cx,
    cy,
    radius + 20,
  );
  rimGrad.addColorStop(0, theme.scorchInner);
  rimGrad.addColorStop(0.55, theme.scorchOuter);
  rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 20, 0, Math.PI * 2);
  ctx.fill();

  // 2. Freshly chipped inner mineral/rock rim + subtle directional lip bevel
  traceCraterPoly(3.5, 1.5);
  ctx.strokeStyle = theme.scorchChip;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  traceCraterPoly(1.5, -1);
  ctx.strokeStyle = theme.scorchInner;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 3. Carve organic jagged cavity cleanly out of destructible terrain
  ctx.globalCompositeOperation = 'destination-out';
  traceCraterPoly(0, 0);
  ctx.fill();
  ctx.restore();
}
