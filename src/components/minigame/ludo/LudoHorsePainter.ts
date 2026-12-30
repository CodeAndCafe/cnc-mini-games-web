import { LUDO_COLOR_PALETTES } from '@/lib/minigame/ludo/themes';
import type { LudoColor } from '@/lib/minigame/ludo/types';

export interface DrawLudoHorseParams {
  ctx: CanvasRenderingContext2D;
  px: number;
  py: number;
  cellSize: number;
  color: LudoColor;
  horseIndex: number;
  liftPx: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  locked: boolean;
  shielded: boolean;
  selectable: boolean;
  highlighted: boolean;
  timeSec: number;
}

/**
 * Draws a sculpted, glossy Vietnamese Co Ca Ngua (Chess Knight) figurine with
 * ground shadow, pulsing selection halo, shield bubble, and floating mini crown.
 */
export function drawLudoHorse(params: DrawLudoHorseParams): void {
  const {
    ctx,
    px,
    py,
    cellSize,
    color,
    horseIndex,
    liftPx,
    scaleX,
    scaleY,
    rotation,
    locked,
    shielded,
    selectable,
    highlighted,
    timeSec,
  } = params;

  const pal = LUDO_COLOR_PALETTES[color];
  const r = cellSize * 0.42;

  // Idle gentle breathing bob when standing on board
  const idleBob =
    liftPx < 1
      ? Math.sin(timeSec * (selectable ? 6.2 : 2.6) + horseIndex * 1.4) *
        (selectable ? cellSize * 0.065 : cellSize * 0.025)
      : 0;
  const totalLift = liftPx + Math.max(0, idleBob);

  // 1. Pulsing selection halo beneath selectable horses
  if (selectable || highlighted) {
    const pulse = 0.72 + Math.sin(timeSec * 6.5) * 0.28;
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      px,
      py + r * 0.14,
      r * (highlighted ? 1.32 : 1.12 + pulse * 0.16),
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = highlighted
      ? 'rgba(250, 204, 21, 0.38)'
      : 'rgba(255, 255, 255, 0.24)';
    ctx.fill();
    ctx.lineWidth = highlighted ? 3 : 2;
    ctx.strokeStyle = highlighted ? '#fde047' : '#ffffff';
    ctx.stroke();
    ctx.restore();
  }

  // 2. Soft ground shadow (shrinks & softens as horse leaps higher!)
  const shadowScale = Math.max(0.45, 1 - totalLift / (cellSize * 3.5));
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(
    px,
    py + r * 0.36,
    r * 0.78 * shadowScale,
    r * 0.34 * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = `rgba(0, 0, 0, ${0.38 * shadowScale})`;
  ctx.fill();
  ctx.restore();

  // 3. Figurine body (transformed with lift, squash-stretch, and spin/tilt)
  ctx.save();
  ctx.translate(px, py - totalLift);
  ctx.rotate(rotation);
  ctx.scale(scaleX, scaleY);

  // Pedestal base ring
  const baseGrad = ctx.createRadialGradient(-r * 0.2, 0, r * 0.1, 0, 0, r * 0.85);
  baseGrad.addColorStop(0, pal.light);
  baseGrad.addColorStop(0.6, pal.primary);
  baseGrad.addColorStop(1, pal.dark);

  ctx.beginPath();
  ctx.ellipse(0, r * 0.2, r * 0.76, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = baseGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, cellSize * 0.04);
  ctx.strokeStyle = highlighted ? '#fef08a' : '#ffffff';
  ctx.stroke();

  // Sculpted Horse Knight silhouette rising from pedestal
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, r * 0.14);
  ctx.quadraticCurveTo(-r * 0.5, -r * 0.42, -r * 0.18, -r * 0.86); // arched mane back
  ctx.lineTo(-r * 0.08, -r * 1.05); // ear tip
  ctx.lineTo(r * 0.08, -r * 0.84); // forehead
  ctx.quadraticCurveTo(r * 0.54, -r * 0.7, r * 0.56, -r * 0.34); // snout
  ctx.quadraticCurveTo(r * 0.32, -r * 0.22, r * 0.18, -r * 0.32); // jaw
  ctx.quadraticCurveTo(r * 0.36, -r * 0.08, r * 0.44, r * 0.14); // chest
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-r * 0.45, -r, r * 0.5, r * 0.2);
  bodyGrad.addColorStop(0, pal.light);
  bodyGrad.addColorStop(0.5, pal.primary);
  bodyGrad.addColorStop(1, pal.dark);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.4, cellSize * 0.038);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.stroke();

  // Glossy specular streak along mane
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.1);
  ctx.quadraticCurveTo(-r * 0.26, -r * 0.48, -r * 0.06, -r * 0.74);
  ctx.lineWidth = Math.max(1.3, cellSize * 0.045);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Expressive knight eye
  ctx.beginPath();
  ctx.arc(r * 0.16, -r * 0.58, Math.max(1.6, r * 0.11), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.19, -r * 0.58, Math.max(1.0, r * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  // Pedestal horse index badge (1..4)
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(9, Math.round(cellSize * 0.23))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(horseIndex + 1), 0, r * 0.22);

  // 4. Shield aura bubble (Turbo Lucky Shield)
  if (shielded) {
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
  }

  // 5. Floating gleaming Golden Mini Crown for locked finishers (6 -> 5 -> 4 -> 3)
  if (locked) {
    const crownFloat = -r * 1.24 + Math.sin(timeSec * 4.5 + horseIndex) * r * 0.09;
    const cw = r * 0.52;
    const ch = r * 0.36;
    ctx.save();
    ctx.translate(0, crownFloat);
    ctx.beginPath();
    ctx.moveTo(-cw, ch * 0.5);
    ctx.lineTo(-cw * 1.1, -ch * 0.5);
    ctx.lineTo(-cw * 0.4, 0);
    ctx.lineTo(0, -ch * 0.85);
    ctx.lineTo(cw * 0.4, 0);
    ctx.lineTo(cw * 1.1, -ch * 0.5);
    ctx.lineTo(cw, ch * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#854d0e';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
