import {
  type LudoBoardThemeSpec,
  getTrackQuadrantColor,
  LUDO_COLOR_PALETTES,
  LUDO_HOME_GRID_COORDS,
  LUDO_PADDOCK_BOUNDS,
  LUDO_STABLE_SLOTS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  type LudoColor,
  type LudoGameState,
  LUDO_BOOST_TILES,
  LUDO_COLOR_ORDER,
  LUDO_ENTRY_TRACK,
  LUDO_LUCKY_TILES,
  LUDO_SAFE_TILES,
  LUDO_START_TRACK,
} from '@/lib/minigame/ludo/types';

import {
  type Ludo2DStageMode,
  getLudo25DPlinthThickness,
  projectLudoGrid,
} from '@/components/minigame/ludo/ludoBoardGeometry25d';
import type { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function traceProjectedQuad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  height: number,
  mode: Ludo2DStageMode,
  yOffset = 0,
): void {
  const p0 = projectLudoGrid(x0, y0, width, height, mode);
  const p1 = projectLudoGrid(x1, y0, width, height, mode);
  const p2 = projectLudoGrid(x1, y1, width, height, mode);
  const p3 = projectLudoGrid(x0, y1, width, height, mode);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y + yOffset);
  ctx.lineTo(p1.x, p1.y + yOffset);
  ctx.lineTo(p2.x, p2.y + yOffset);
  ctx.lineTo(p3.x, p3.y + yOffset);
  ctx.closePath();
}

export function traceProjectedCircle(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  radiusGrid: number,
  width: number,
  height: number,
  mode: Ludo2DStageMode,
  segments = 24,
  yOffset = 0,
): void {
  ctx.beginPath();
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const pt = projectLudoGrid(
      gx + Math.cos(a) * radiusGrid,
      gy + Math.sin(a) * radiusGrid,
      width,
      height,
      mode,
    );
    if (i === 0) ctx.moveTo(pt.x, pt.y + yOffset);
    else ctx.lineTo(pt.x, pt.y + yOffset);
  }
  ctx.closePath();
}

function drawEntryChevron(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: LudoColor,
): void {
  const pal = LUDO_COLOR_PALETTES[color];
  const angle =
    color === 'red'
      ? Math.PI
      : color === 'blue'
        ? Math.PI / 2
        : color === 'yellow'
          ? 0
          : -Math.PI / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size * 0.45, 0);
  ctx.lineTo(-size * 0.25, -size * 0.36);
  ctx.lineTo(-size * 0.1, 0);
  ctx.lineTo(-size * 0.25, size * 0.36);
  ctx.closePath();
  ctx.fillStyle = pal.primary;
  ctx.fill();
  ctx.restore();
}

export function drawLudoBoardSurface(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: LudoGameState,
  theme: LudoBoardThemeSpec,
  fx: LudoParticleSystem,
  timeSec: number,
  mode: Ludo2DStageMode,
): void {
  const is25D = mode === '2.5d';
  const isDarkSurface = theme.id === 'neon_arcade';

  // 1. Studio backdrop + extruded 2.5D wooden plinth + outer frame
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    Math.min(width, height) * 0.08,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72,
  );
  bgGrad.addColorStop(0, theme.frameInner);
  bgGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const rim = 0.52;
  if (is25D) {
    const thick = getLudo25DPlinthThickness(width, height);
    ctx.save();
    traceProjectedQuad(
      ctx,
      -rim - 0.18,
      -rim + 0.35,
      15 + rim + 0.18,
      15 + rim + 0.45,
      width,
      height,
      mode,
      thick + 10,
    );
    ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
    ctx.fill();
    ctx.restore();

    const fBL = projectLudoGrid(-rim, 15 + rim, width, height, mode);
    const fBR = projectLudoGrid(15 + rim, 15 + rim, width, height, mode);
    const fGrad = ctx.createLinearGradient(0, fBL.y, 0, fBL.y + thick);
    fGrad.addColorStop(0, theme.frameInner);
    fGrad.addColorStop(0.32, theme.frameOuter);
    fGrad.addColorStop(1, '#120804');

    ctx.beginPath();
    ctx.moveTo(fBL.x, fBL.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.lineTo(fBR.x - 4, fBR.y + thick);
    ctx.lineTo(fBL.x + 4, fBL.y + thick);
    ctx.closePath();
    ctx.fillStyle = fGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(fBL.x + 2, fBL.y + 2);
    ctx.lineTo(fBR.x - 2, fBR.y + 2);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = theme.frameAccent;
    ctx.stroke();
  }

  traceProjectedQuad(ctx, -rim, -rim, 15 + rim, 15 + rim, width, height, mode);
  const frameGrad = ctx.createLinearGradient(0, 0, width, height);
  frameGrad.addColorStop(0, theme.frameInner);
  frameGrad.addColorStop(0.5, theme.frameOuter);
  frameGrad.addColorStop(1, theme.frameInner);
  ctx.fillStyle = frameGrad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = theme.frameAccent;
  ctx.stroke();

  const rivets: ReadonlyArray<[number, number]> = [
    [-rim * 0.52, -rim * 0.52],
    [15 + rim * 0.52, -rim * 0.52],
    [15 + rim * 0.52, 15 + rim * 0.52],
    [-rim * 0.52, 15 + rim * 0.52],
  ];
  for (const [rx, ry] of rivets) {
    const rp = projectLudoGrid(rx, ry, width, height, mode);
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, Math.max(3, rp.scale * 0.14), 0, Math.PI * 2);
    ctx.fillStyle = theme.frameAccent;
    ctx.fill();
  }

  // Inlaid parchment / dark arena field
  traceProjectedQuad(ctx, 0, 0, 15, 15, width, height, mode);
  ctx.fillStyle = isDarkSurface ? '#0b1120' : '#faf6ee';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = theme.frameAccent;
  ctx.stroke();

  // 2. Corner 6x6 Circular Stables (Blue TL, Yellow BL, Green BR, Red TR)
  for (const color of LUDO_COLOR_ORDER) {
    const b = LUDO_PADDOCK_BOUNDS[color];
    const pal = LUDO_COLOR_PALETTES[color];
    const player = state.players.find((p) => p.color === color);
    const isTurn = state.phase !== 'finished' && state.currentColor === color;

    traceProjectedQuad(
      ctx,
      b.col + 0.14,
      b.row + 0.14,
      b.col + b.size - 0.14,
      b.row + b.size - 0.14,
      width,
      height,
      mode,
    );
    ctx.fillStyle = isDarkSurface ? `${pal.paddockBg}cc` : `${pal.primary}12`;
    ctx.fill();
    ctx.lineWidth = isTurn ? 2.6 : 1.25;
    ctx.strokeStyle = isTurn
      ? '#eab308'
      : isDarkSurface
        ? `${pal.light}55`
        : `${pal.primary}44`;
    ctx.stroke();

    const ringCx = b.col + 3.0;
    const ringCy = b.row + 3.16;
    traceProjectedCircle(ctx, ringCx, ringCy, 2.38, width, height, mode, 36);
    ctx.fillStyle = isDarkSurface ? `${pal.paddockBg}ee` : `${pal.primary}1a`;
    ctx.fill();
    ctx.lineWidth = isTurn ? 4.2 : 3.2;
    ctx.strokeStyle = isTurn ? '#facc15' : pal.primary;
    ctx.stroke();

    if (isTurn) {
      const remRatio = Math.max(
        0,
        Math.min(1, (state.turnDeadlineMs - Date.now()) / 25_000),
      );
      traceProjectedQuad(
        ctx,
        b.col + 0.4,
        b.row + 0.22,
        b.col + 0.4 + (b.size - 0.8) * remRatio,
        b.row + 0.38,
        width,
        height,
        mode,
      );
      ctx.fillStyle = '#eab308';
      ctx.fill();
    }

    for (const slot of LUDO_STABLE_SLOTS[color]) {
      traceProjectedCircle(
        ctx,
        slot.col + 0.5,
        slot.row + 0.5,
        0.52,
        width,
        height,
        mode,
        20,
      );
      ctx.fillStyle = isDarkSurface
        ? 'rgba(15, 23, 42, 0.78)'
        : 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
    }

    const namePt = projectLudoGrid(
      b.col + 3.0,
      b.row + 0.56,
      width,
      height,
      mode,
    );
    const fontPx = Math.max(9, Math.round(namePt.scale * 0.27));
    ctx.save();
    ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
    const label = player
      ? `${player.displayName.slice(0, 11)} (${player.horsesFinished}/4)`
      : `${pal.shortVi} (Trống)`;
    const tw = ctx.measureText(label).width;
    const pillW = tw + 14;
    const pillH = fontPx + 7;
    ctx.fillStyle = isTurn ? '#1c1917' : pal.dark;
    ctx.globalAlpha = player ? 0.9 : 0.48;
    ctx.beginPath();
    ctx.roundRect(
      namePt.x - pillW / 2,
      namePt.y - pillH / 2,
      pillW,
      pillH,
      pillH / 2,
    );
    ctx.fill();
    ctx.lineWidth = isTurn ? 1.8 : 1;
    ctx.strokeStyle = isTurn ? '#fde047' : pal.light;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, namePt.x, namePt.y + 0.5);
    ctx.restore();
  }

  // 3. Canonical 56-cell CCW Outer Perimeter Circular Track Pips & Bold Spawn Rings
  const startSet = new Map<number, LudoColor>([
    [LUDO_START_TRACK.red, 'red'],
    [LUDO_START_TRACK.blue, 'blue'],
    [LUDO_START_TRACK.yellow, 'yellow'],
    [LUDO_START_TRACK.green, 'green'],
  ]);
  const entrySet = new Map<number, LudoColor>([
    [LUDO_ENTRY_TRACK.red, 'red'],
    [LUDO_ENTRY_TRACK.blue, 'blue'],
    [LUDO_ENTRY_TRACK.yellow, 'yellow'],
    [LUDO_ENTRY_TRACK.green, 'green'],
  ]);

  LUDO_TRACK_GRID_COORDS.forEach((coord, idx) => {
    const gx = coord.col + 0.5;
    const gy = coord.row + 0.5;
    const pt = projectLudoGrid(gx, gy, width, height, mode);
    const quadPal = LUDO_COLOR_PALETTES[getTrackQuadrantColor(idx)];

    const startColor = startSet.get(idx);
    const entryColor = entrySet.get(idx);
    const isSafe = LUDO_SAFE_TILES.includes(idx);
    const isBoost =
      state.mode === 'turbo_arcade' && LUDO_BOOST_TILES.includes(idx);
    const isLucky =
      state.mode === 'turbo_arcade' && LUDO_LUCKY_TILES.includes(idx);

    const pipR = startColor ? 0.44 : isSafe || isBoost || isLucky ? 0.42 : 0.37;

    if (is25D) {
      traceProjectedCircle(ctx, gx, gy, pipR, width, height, mode, 18, 2.2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fill();
    }

    traceProjectedCircle(ctx, gx, gy, pipR, width, height, mode, 20);
    if (startColor) {
      const sp = LUDO_COLOR_PALETTES[startColor];
      ctx.fillStyle = sp.primary;
      ctx.fill();
      ctx.lineWidth = Math.max(2.2, pt.scale * 0.08);
      ctx.strokeStyle = sp.dark;
      ctx.stroke();

      traceProjectedCircle(ctx, gx, gy, 0.25, width, height, mode, 18);
      ctx.lineWidth = Math.max(1.6, pt.scale * 0.055);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else if (isSafe) {
      ctx.fillStyle = theme.safeTileBg;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#b45309';
      ctx.stroke();
    } else if (isBoost) {
      ctx.fillStyle = theme.boostTileBg;
      ctx.fill();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = '#0284c7';
      ctx.stroke();
    } else if (isLucky) {
      ctx.fillStyle = theme.luckyTileBg;
      ctx.fill();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = '#9333ea';
      ctx.stroke();
    } else {
      ctx.fillStyle = isDarkSurface ? '#1e293b' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = Math.max(2.0, pt.scale * 0.068);
      ctx.strokeStyle = quadPal.primary;
      ctx.stroke();
    }

    if (isSafe) {
      const shimmer = 0.84 + Math.sin(timeSec * 3.8 + idx) * 0.16;
      ctx.save();
      ctx.globalAlpha = shimmer;
      drawStarShape(ctx, pt.x, pt.y, pt.scale * 0.28, pt.scale * 0.125, 5);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    } else if (isBoost) {
      ctx.fillStyle = '#0369a1';
      ctx.font = `900 ${Math.max(8, Math.round(pt.scale * 0.29))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+3', pt.x, pt.y + 0.5);
    } else if (isLucky) {
      ctx.fillStyle = '#7e22ce';
      ctx.font = `900 ${Math.max(9, Math.round(pt.scale * 0.36))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', pt.x, pt.y + 0.5);
    } else if (entryColor) {
      drawEntryChevron(ctx, pt.x, pt.y, pt.scale * 0.48, entryColor);
    }
  });

  // 4. Numbered 1 -> 2 -> 3 -> 4 -> 5 -> 6 Home Staircases (Stepped 3D Risers in 2.5D!)
  for (const color of LUDO_COLOR_ORDER) {
    const pal = LUDO_COLOR_PALETTES[color];
    LUDO_HOME_GRID_COORDS[color].forEach((coord, idx) => {
      const rank = idx + 1;
      const glow = fx.stairGlows.find(
        (g) => g.color === color && g.rank === rank,
      );
      const liftPx = is25D ? rank * 1.65 : 0;

      if (is25D) {
        const bl = projectLudoGrid(
          coord.col + 0.08,
          coord.row + 0.92,
          width,
          height,
          mode,
        );
        const br = projectLudoGrid(
          coord.col + 0.92,
          coord.row + 0.92,
          width,
          height,
          mode,
        );
        ctx.beginPath();
        ctx.moveTo(bl.x, bl.y - liftPx);
        ctx.lineTo(br.x, br.y - liftPx);
        ctx.lineTo(br.x, br.y + 2);
        ctx.lineTo(bl.x, bl.y + 2);
        ctx.closePath();
        ctx.fillStyle = pal.dark;
        ctx.fill();
      }

      traceProjectedQuad(
        ctx,
        coord.col + 0.08,
        coord.row + 0.08,
        coord.col + 0.92,
        coord.row + 0.92,
        width,
        height,
        mode,
        -liftPx,
      );
      ctx.fillStyle = glow ? '#fef08a' : pal.stairFill;
      ctx.fill();
      ctx.lineWidth = glow ? 2.6 : rank >= 3 ? 1.8 : 1.25;
      ctx.strokeStyle = glow ? '#ffffff' : rank >= 3 ? '#fef08a' : pal.dark;
      ctx.stroke();

      const center = projectLudoGrid(
        coord.col + 0.5,
        coord.row + 0.5,
        width,
        height,
        mode,
      );
      ctx.fillStyle = glow ? '#78350f' : pal.stairText;
      ctx.font = `900 ${Math.max(10, Math.round(center.scale * 0.42))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rank), center.x, center.y - liftPx + 0.5);
    });
  }

  // 5. Ornate Central Victory Courtyard at (7, 7)
  const centerPt = projectLudoGrid(7.5, 7.5, width, height, mode);
  const centerLift = is25D ? 6 : 0;
  const centerRadius = is25D ? 0.56 : 0.66;
  ctx.save();
  traceProjectedCircle(
    ctx,
    7.5,
    7.5,
    centerRadius,
    width,
    height,
    mode,
    28,
    -centerLift,
  );
  ctx.fillStyle = theme.centerBg;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = theme.centerRing;
  ctx.stroke();

  const petalAngles: ReadonlyArray<{ color: LudoColor; start: number }> = [
    { color: 'red', start: -Math.PI / 4 },
    { color: 'green', start: Math.PI / 4 },
    { color: 'yellow', start: (3 * Math.PI) / 4 },
    { color: 'blue', start: (-3 * Math.PI) / 4 },
  ];
  for (const p of petalAngles) {
    ctx.beginPath();
    ctx.moveTo(centerPt.x, centerPt.y - centerLift);
    ctx.arc(
      centerPt.x,
      centerPt.y - centerLift,
      centerPt.scale * (is25D ? 0.42 : 0.46),
      p.start,
      p.start + Math.PI / 2,
    );
    ctx.closePath();
    ctx.fillStyle = `${LUDO_COLOR_PALETTES[p.color].primary}bb`;
    ctx.fill();
  }

  drawStarShape(
    ctx,
    centerPt.x,
    centerPt.y - centerLift,
    centerPt.scale * (is25D ? 0.31 : 0.34),
    centerPt.scale * 0.14,
    8,
  );
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}
