import type { LudoBoardThemeSpec } from '@/lib/minigame/ludo/themes';

import type { LudoDiceVisualState } from '@/components/minigame/ludo/LudoAnimations';

const PIP_LAYOUTS: Record<number, ReadonlyArray<[number, number]>> = {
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
    [-0.27, -0.29],
    [0.27, -0.29],
    [-0.27, 0],
    [0.27, 0],
    [-0.27, 0.29],
    [0.27, 0.29],
  ],
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSingle3DDie(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  value: number,
  liftPx: number,
  rotation: number,
  theme: LudoBoardThemeSpec,
  golden: boolean,
): void {
  const shadowScale = Math.max(0.45, 1 - liftPx / (size * 2.8));

  // Soft ground shadow
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + size * 0.44,
    size * 0.56 * shadowScale,
    size * 0.24 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shadowScale})`;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy - liftPx);
  ctx.rotate(rotation);

  const half = size / 2;
  const depth = size * 0.14;

  // Pseudo-3D bottom/side extrusion block
  drawRoundedRectPath(
    ctx,
    -half + depth * 0.25,
    -half + depth,
    size,
    size,
    size * 0.22,
  );
  ctx.fillStyle = golden ? '#d97706' : theme.diceSide;
  ctx.fill();

  // Front glossy ivory/gold cube face
  const faceGrad = ctx.createLinearGradient(-half, -half, half, half);
  faceGrad.addColorStop(0, '#ffffff');
  faceGrad.addColorStop(0.55, golden ? '#fef3c7' : theme.diceBody);
  faceGrad.addColorStop(1, golden ? '#fde68a' : theme.diceSide);

  drawRoundedRectPath(ctx, -half, -half, size, size, size * 0.22);
  ctx.fillStyle = faceGrad;
  ctx.fill();
  ctx.lineWidth = golden ? 2.4 : 1.5;
  ctx.strokeStyle = golden ? '#f59e0b' : 'rgba(15, 23, 42, 0.35)';
  ctx.stroke();

  // Glossy top-left sheen
  drawRoundedRectPath(
    ctx,
    -half + size * 0.08,
    -half + size * 0.08,
    size * 0.84,
    size * 0.32,
    size * 0.14,
  );
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();

  // Recessed pips
  const clamped = Math.max(1, Math.min(6, Math.round(value)));
  const pips = PIP_LAYOUTS[clamped] ?? PIP_LAYOUTS[1];
  for (const [ox, oy] of pips) {
    const pipR = clamped === 1 ? size * 0.135 : size * 0.088;
    ctx.beginPath();
    ctx.arc(ox * size, oy * size, pipR, 0, Math.PI * 2);
    ctx.fillStyle = clamped === 1 ? theme.diceOnePip : theme.dicePip;
    ctx.fill();
  }

  ctx.restore();
}

export function drawLudoDiceOverlay(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  cellSize: number,
  diceVisual: LudoDiceVisualState,
  theme: LudoBoardThemeSpec,
  timeSec: number,
): void {
  if (!diceVisual.active || diceVisual.displayValues.length === 0) return;

  const isRolling = diceVisual.progress < 1;
  const dieSize = cellSize * (isRolling ? 1.15 : 0.78);

  // Golden radiating aura rays on Double or 1-6!
  if (diceVisual.goldenAura) {
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(timeSec * 0.8);
    for (let i = 0; i < 12; i += 1) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-cellSize * 0.22, -cellSize * 1.9);
      ctx.lineTo(cellSize * 0.22, -cellSize * 1.9);
      ctx.closePath();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
      ctx.fill();
    }
    ctx.restore();
  }

  // Translucent center dice tray glow during active roll
  if (isRolling) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, cellSize * 1.85, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = diceVisual.goldenAura ? '#facc15' : theme.centerRing;
    ctx.stroke();
    ctx.restore();
  }

  diceVisual.displayValues.forEach((val, idx) => {
    const spreadScale = isRolling ? 1 : 0.68;
    const ox = (diceVisual.offsetsX[idx] ?? 0) * cellSize * spreadScale;
    const oy = (diceVisual.offsetsY[idx] ?? 0) * cellSize * spreadScale;
    drawSingle3DDie(
      ctx,
      centerX + ox,
      centerY + oy,
      dieSize,
      val,
      diceVisual.lift * cellSize,
      diceVisual.rotations[idx] ?? 0,
      theme,
      diceVisual.goldenAura,
    );
  });
}
