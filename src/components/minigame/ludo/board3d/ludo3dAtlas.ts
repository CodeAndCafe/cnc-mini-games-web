import {
  getTrackQuadrantColor,
  LUDO_BOARD_THEMES,
  LUDO_COLOR_PALETTES,
  LUDO_HOME_GRID_COORDS,
  LUDO_PADDOCK_BOUNDS,
  LUDO_STABLE_SLOTS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  LUDO_BOOST_TILES,
  LUDO_COLOR_ORDER,
  LUDO_ENTRY_TRACK,
  LUDO_LUCKY_TILES,
  LUDO_SAFE_TILES,
  LUDO_START_TRACK,
  type LudoColor,
  type LudoGameState,
} from '@/lib/minigame/ludo/types';

function drawStar(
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

function drawEntryArrow(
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

export function computeLudoAtlasSignature(
  state: LudoGameState,
  resolution: number,
): string {
  const rosterSig = state.players
    .map((p) => `${p.color}:${p.displayName}:${p.horsesFinished}`)
    .join('|');
  return `${state.boardTheme}|${state.mode}|${state.currentColor}|${state.phase}|${resolution}|${rosterSig}`;
}

/**
 * Bakes a crisp high-resolution (1024px / 2048px) canonical Vietnamese
 * Counter-Clockwise (CCW) Co Ca Ngua tabletop texture atlas for WebGL2.
 */
export function bakeLudoBoardAtlasCanvas(
  canvas: HTMLCanvasElement,
  state: LudoGameState,
  resolution: number,
): void {
  if (canvas.width !== resolution || canvas.height !== resolution) {
    canvas.width = resolution;
    canvas.height = resolution;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const theme =
    LUDO_BOARD_THEMES[state.boardTheme] ?? LUDO_BOARD_THEMES.royal_wood;
  const isDarkSurface = theme.id === 'neon_arcade';
  const cell = resolution / 15;

  // 1. Inlaid ivory/parchment (or deep cyber slate for neon) playing surface
  const bgGrad = ctx.createRadialGradient(
    resolution * 0.5,
    resolution * 0.5,
    resolution * 0.08,
    resolution * 0.5,
    resolution * 0.5,
    resolution * 0.72,
  );
  if (isDarkSurface) {
    bgGrad.addColorStop(0, '#111827');
    bgGrad.addColorStop(1, '#090d1b');
  } else {
    bgGrad.addColorStop(0, '#fffdf7');
    bgGrad.addColorStop(0.75, '#f8f2e4');
    bgGrad.addColorStop(1, '#eee3cc');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, resolution, resolution);

  // Subtle decorative gold hairlines framing the 15x15 playing field
  ctx.strokeStyle = isDarkSurface
    ? 'rgba(56, 189, 248, 0.3)'
    : 'rgba(180, 83, 9, 0.25)';
  ctx.lineWidth = Math.max(2, resolution * 0.003);
  ctx.strokeRect(cell * 0.08, cell * 0.08, resolution - cell * 0.16, resolution - cell * 0.16);

  // 2. Four Canonical 6x6 Corner Stables (Blue TL, Yellow BL, Green BR, Red TR)
  for (const color of LUDO_COLOR_ORDER) {
    const b = LUDO_PADDOCK_BOUNDS[color];
    const pal = LUDO_COLOR_PALETTES[color];
    const player = state.players.find((p) => p.color === color);
    const isTurn = state.phase !== 'finished' && state.currentColor === color;

    const px = b.col * cell;
    const py = b.row * cell;
    const pSize = b.size * cell;

    // Soft quadrant panel tint
    ctx.fillStyle = isDarkSurface ? `${pal.paddockBg}bb` : `${pal.primary}12`;
    ctx.fillRect(px + cell * 0.12, py + cell * 0.12, pSize - cell * 0.24, pSize - cell * 0.24);
    ctx.strokeStyle = isTurn ? '#eab308' : `${pal.primary}55`;
    ctx.lineWidth = isTurn ? cell * 0.075 : cell * 0.032;
    ctx.strokeRect(px + cell * 0.12, py + cell * 0.12, pSize - cell * 0.24, pSize - cell * 0.24);

    // Canonical bold circular stable arena ring
    const ringCx = (b.col + 3.0) * cell;
    const ringCy = (b.row + 3.16) * cell;
    const ringR = 2.38 * cell;
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
    ctx.fillStyle = isDarkSurface ? `${pal.paddockBg}ee` : `${pal.primary}1c`;
    ctx.fill();
    ctx.lineWidth = cell * (isTurn ? 0.12 : 0.095);
    ctx.strokeStyle = isTurn ? '#facc15' : pal.primary;
    ctx.stroke();

    // Inner filigree accent ring
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR - cell * 0.16, 0, Math.PI * 2);
    ctx.lineWidth = cell * 0.025;
    ctx.strokeStyle = isDarkSurface ? `${pal.light}55` : `${pal.primary}44`;
    ctx.stroke();

    // 4 circular recessed launch pads
    for (const slot of LUDO_STABLE_SLOTS[color]) {
      const sx = (slot.col + 0.5) * cell;
      const sy = (slot.row + 0.5) * cell;
      ctx.beginPath();
      ctx.arc(sx, sy, cell * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = isDarkSurface ? '#0f172a' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = cell * 0.065;
      ctx.strokeStyle = pal.primary;
      ctx.stroke();
    }

    // Crisp player nameplate pill
    const nameY = (b.row + 0.52) * cell;
    const label = player
      ? `${player.displayName.slice(0, 12)} (${player.horsesFinished}/4)`
      : `${pal.shortVi} (Trống)`;
    const fontPx = Math.round(cell * 0.31);
    ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
    const tw = ctx.measureText(label).width;
    const pillW = tw + cell * 0.5;
    const pillH = fontPx + cell * 0.22;
    ctx.save();
    ctx.fillStyle = isTurn ? '#1c1917' : pal.dark;
    ctx.globalAlpha = player ? 0.92 : 0.5;
    ctx.beginPath();
    ctx.roundRect(ringCx - pillW / 2, nameY - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.lineWidth = cell * 0.04;
    ctx.strokeStyle = isTurn ? '#fde047' : pal.light;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ringCx, nameY + 1);
    ctx.restore();
  }

  // 3. 56 CCW Outer Perimeter Circular Track Pips & Bold Spawn Pads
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
    const cx = (coord.col + 0.5) * cell;
    const cy = (coord.row + 0.5) * cell;
    const quadColor = getTrackQuadrantColor(idx);
    const quadPal = LUDO_COLOR_PALETTES[quadColor];

    const startColor = startSet.get(idx);
    const entryColor = entrySet.get(idx);
    const isSafe = LUDO_SAFE_TILES.includes(idx);
    const isBoost =
      state.mode === 'turbo_arcade' && LUDO_BOOST_TILES.includes(idx);
    const isLucky =
      state.mode === 'turbo_arcade' && LUDO_LUCKY_TILES.includes(idx);

    const pipR = cell * (startColor ? 0.44 : isSafe || isBoost || isLucky ? 0.42 : 0.37);

    // Subtle inlaid recess shadow
    ctx.beginPath();
    ctx.arc(cx, cy + cell * 0.03, pipR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, pipR, 0, Math.PI * 2);
    if (startColor) {
      const sp = LUDO_COLOR_PALETTES[startColor];
      ctx.fillStyle = sp.primary;
      ctx.fill();
      ctx.lineWidth = cell * 0.085;
      ctx.strokeStyle = sp.dark;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.25, 0, Math.PI * 2);
      ctx.lineWidth = cell * 0.06;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    } else if (isSafe) {
      ctx.fillStyle = theme.safeTileBg;
      ctx.fill();
      ctx.lineWidth = cell * 0.07;
      ctx.strokeStyle = '#b45309';
      ctx.stroke();
    } else if (isBoost) {
      ctx.fillStyle = theme.boostTileBg;
      ctx.fill();
      ctx.lineWidth = cell * 0.065;
      ctx.strokeStyle = '#0284c7';
      ctx.stroke();
    } else if (isLucky) {
      ctx.fillStyle = theme.luckyTileBg;
      ctx.fill();
      ctx.lineWidth = cell * 0.065;
      ctx.strokeStyle = '#9333ea';
      ctx.stroke();
    } else {
      ctx.fillStyle = isDarkSurface ? '#1e293b' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = cell * 0.075;
      ctx.strokeStyle = quadPal.primary;
      ctx.stroke();
    }

    if (isSafe) {
      drawStar(ctx, cx, cy, cell * 0.28, cell * 0.125, 5);
      ctx.fillStyle = '#d97706';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = cell * 0.028;
      ctx.stroke();
    } else if (isBoost) {
      ctx.fillStyle = '#0369a1';
      ctx.font = `900 ${Math.round(cell * 0.31)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+3', cx, cy + 1);
    } else if (isLucky) {
      ctx.fillStyle = '#7e22ce';
      ctx.font = `900 ${Math.round(cell * 0.38)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, cy + 1);
    } else if (entryColor) {
      drawEntryArrow(ctx, cx, cy, cell * 0.48, entryColor);
    }
  });

  // 4. Home Staircase Base Footprints (3D steps rise cleanly above these!)
  for (const color of LUDO_COLOR_ORDER) {
    const pal = LUDO_COLOR_PALETTES[color];
    LUDO_HOME_GRID_COORDS[color].forEach((coord) => {
      const tx = coord.col * cell;
      const ty = coord.row * cell;
      ctx.fillStyle = `${pal.primary}38`;
      ctx.fillRect(tx + cell * 0.04, ty + cell * 0.04, cell * 0.92, cell * 0.92);
    });
  }

  // 5. Ornate Central Courtyard Lotus Crest at (7, 7)
  const centerPx = 7.5 * cell;
  const centerPy = 7.5 * cell;
  ctx.beginPath();
  ctx.arc(centerPx, centerPy, cell * 0.86, 0, Math.PI * 2);
  ctx.fillStyle = theme.centerBg;
  ctx.fill();

  const petals: ReadonlyArray<{ color: LudoColor; start: number }> = [
    { color: 'red', start: -Math.PI / 4 },
    { color: 'green', start: Math.PI / 4 },
    { color: 'yellow', start: (3 * Math.PI) / 4 },
    { color: 'blue', start: (-3 * Math.PI) / 4 },
  ];
  for (const p of petals) {
    ctx.beginPath();
    ctx.moveTo(centerPx, centerPy);
    ctx.arc(centerPx, centerPy, cell * 0.62, p.start, p.start + Math.PI / 2);
    ctx.closePath();
    ctx.fillStyle = `${LUDO_COLOR_PALETTES[p.color].primary}cc`;
    ctx.fill();
  }
  drawStar(ctx, centerPx, centerPy, cell * 0.42, cell * 0.19, 8);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = cell * 0.03;
  ctx.stroke();
}

/**
 * Generates a 3x2 ivory die face texture atlas (faces 1..6) for 3D tumbling dice.
 */
export function createLudoDiceAtlasCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cellW = 256;
  const cellH = 256;
  const pipMap: Record<number, ReadonlyArray<[number, number]>> = {
    1: [[0, 0]],
    2: [
      [-0.27, -0.27],
      [0.27, 0.27],
    ],
    3: [
      [-0.27, -0.27],
      [0, 0],
      [0.27, 0.27],
    ],
    4: [
      [-0.27, -0.27],
      [0.27, -0.27],
      [-0.27, 0.27],
      [0.27, 0.27],
    ],
    5: [
      [-0.27, -0.27],
      [0.27, -0.27],
      [0, 0],
      [-0.27, 0.27],
      [0.27, 0.27],
    ],
    6: [
      [-0.27, -0.28],
      [0.27, -0.28],
      [-0.27, 0],
      [0.27, 0],
      [-0.27, 0.28],
      [0.27, 0.28],
    ],
  };

  for (let val = 1; val <= 6; val += 1) {
    const idx = val - 1;
    const ox = (idx % 3) * cellW;
    const oy = Math.floor(idx / 3) * cellH;

    const grad = ctx.createRadialGradient(
      ox + cellW * 0.38,
      oy + cellH * 0.35,
      12,
      ox + cellW * 0.5,
      oy + cellH * 0.5,
      cellW * 0.72,
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.75, '#fdf6e3');
    grad.addColorStop(1, '#e5d3b3');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, cellW, cellH);

    ctx.strokeStyle = 'rgba(120, 83, 38, 0.28)';
    ctx.lineWidth = 8;
    ctx.strokeRect(ox + 10, oy + 10, cellW - 20, cellH - 20);

    for (const [px, py] of pipMap[val]) {
      const r = val === 1 ? 34 : 21;
      const cx = ox + cellW * 0.5 + px * cellW;
      const cy = oy + cellH * 0.5 + py * cellH;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = val === 1 ? '#dc2626' : '#1e293b';
      ctx.fill();
    }
  }
  return canvas;
}

/**
 * Generates a crisp 6x1 strip texture for numbered 3D Home Staircase top caps (1..6).
 */
export function createLudoStairNumberCanvas(
  rank: number,
  bgHex: string,
  textHex: string,
  goldBorder: boolean,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = goldBorder ? '#fde047' : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = goldBorder ? 10 : 6;
  ctx.strokeRect(6, 6, 116, 116);

  ctx.fillStyle = textHex;
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(rank), 64, 68);
  return canvas;
}
