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
  facingX?: 1 | -1;
  perspective25d?: boolean;
}

/**
 * Draws a Studio-HD sculpted lacquered Vietnamese Co Ca Ngua (Chess-Knight)
 * figurine with turned pedestal base, antique-gold collar ring, flowing
 * multi-crest mane, pointed ears, glossy enamel rim highlights, saddle crest,
 * soft elliptical AO ground shadow, and floating royal crown for finishers.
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
    facingX = 1,
    perspective25d = false,
  } = params;

  const pal = LUDO_COLOR_PALETTES[color];
  const r = cellSize * (perspective25d ? 0.48 : 0.44);
  const standRatio = perspective25d ? 1.16 : 1.02;

  const idleBob =
    liftPx < 1
      ? Math.sin(timeSec * (selectable ? 5.8 : 2.4) + horseIndex * 1.45) *
        (selectable ? cellSize * 0.068 : cellSize * 0.018)
      : 0;
  const totalLift = liftPx + Math.max(0, idleBob);

  // 1. Pulsing ground selection halo beneath movable / hovered horses
  if (selectable || highlighted) {
    const pulse = 0.72 + Math.sin(timeSec * 6.4) * 0.28;
    const haloRx = r * (highlighted ? 1.32 : 1.1 + pulse * 0.16);
    const haloRy = haloRx * (perspective25d ? 0.56 : 0.72);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.22, haloRx, haloRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = highlighted
      ? 'rgba(250, 204, 21, 0.34)'
      : 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.lineWidth = highlighted ? 2.8 : 1.9;
    ctx.strokeStyle = highlighted ? '#fde047' : '#ffffff';
    ctx.stroke();
    ctx.restore();
  }

  // 2. Soft elliptical ambient-occlusion ground shadow (shrinks when leaping)
  const shadowScale = Math.max(0.42, 1 - totalLift / (cellSize * 3.4));
  ctx.save();
  const shX = px + (perspective25d ? r * 0.14 : r * 0.06);
  const shY = py + r * (perspective25d ? 0.34 : 0.38);
  const shRx = r * 0.9 * shadowScale;
  const shRy = r * (perspective25d ? 0.4 : 0.44) * shadowScale;
  const shGrad = ctx.createRadialGradient(shX, shY, shRx * 0.12, shX, shY, shRx);
  shGrad.addColorStop(0, `rgba(10, 8, 6, ${0.52 * shadowScale})`);
  shGrad.addColorStop(0.65, `rgba(10, 8, 6, ${0.24 * shadowScale})`);
  shGrad.addColorStop(1, 'rgba(10, 8, 6, 0)');
  ctx.beginPath();
  ctx.ellipse(shX, shY, shRx, shRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = shGrad;
  ctx.fill();
  ctx.restore();

  // 3. Figurine body (lifted vertically off ground plane, upright in 2.5D!)
  ctx.save();
  ctx.translate(px, py - totalLift);
  ctx.rotate(rotation);
  ctx.scale(scaleX, scaleY);

  // 3a. Turned cylindrical wooden/enamel pedestal base (bottom skirt + top bevel)
  const baseRx = r * 0.8;
  const baseRy = r * (perspective25d ? 0.34 : 0.38);
  const baseDepth = r * (perspective25d ? 0.28 : 0.2);
  const baseY = r * 0.24;

  // Pedestal side cylinder extrusion
  const skirtGrad = ctx.createLinearGradient(-baseRx, 0, baseRx, 0);
  skirtGrad.addColorStop(0, pal.dark);
  skirtGrad.addColorStop(0.32, pal.primary);
  skirtGrad.addColorStop(0.55, pal.light);
  skirtGrad.addColorStop(1, pal.dark);

  ctx.beginPath();
  ctx.ellipse(0, baseY, baseRx, baseRy, 0, 0, Math.PI);
  ctx.lineTo(-baseRx, baseY - baseDepth);
  ctx.ellipse(0, baseY - baseDepth, baseRx, baseRy, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = skirtGrad;
  ctx.fill();

  // Pedestal top lacquered disc
  const topDiscGrad = ctx.createRadialGradient(
    -baseRx * 0.25,
    baseY - baseDepth - baseRy * 0.25,
    r * 0.06,
    0,
    baseY - baseDepth,
    baseRx,
  );
  topDiscGrad.addColorStop(0, '#ffffff');
  topDiscGrad.addColorStop(0.22, pal.light);
  topDiscGrad.addColorStop(0.68, pal.primary);
  topDiscGrad.addColorStop(1, pal.dark);

  ctx.beginPath();
  ctx.ellipse(0, baseY - baseDepth, baseRx, baseRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = topDiscGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, cellSize * 0.032);
  ctx.strokeStyle = highlighted ? '#fef08a' : 'rgba(255, 255, 255, 0.78)';
  ctx.stroke();

  // Metallic antique-gold collar torus separating pedestal from sculpted horse
  const collarY = baseY - baseDepth - r * 0.05;
  const collarGrad = ctx.createLinearGradient(-baseRx * 0.65, 0, baseRx * 0.65, 0);
  collarGrad.addColorStop(0, '#92400e');
  collarGrad.addColorStop(0.32, '#fde047');
  collarGrad.addColorStop(0.55, '#fef9c3');
  collarGrad.addColorStop(0.78, '#d97706');
  collarGrad.addColorStop(1, '#78350f');

  ctx.beginPath();
  ctx.ellipse(0, collarY, baseRx * 0.64, baseRy * 0.66, 0, 0, Math.PI * 2);
  ctx.fillStyle = collarGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(0.9, cellSize * 0.022);
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.7)';
  ctx.stroke();

  // 3b. Sculpted Royal Chess-Knight Horse Head & Arched Neck (oriented via facingX)
  ctx.save();
  ctx.translate(0, collarY);
  ctx.scale(facingX, standRatio);

  // Far ear (subtle shadow depth behind near ear)
  ctx.beginPath();
  ctx.moveTo(-r * 0.02, -r * 0.86);
  ctx.lineTo(r * 0.12, -r * 1.18);
  ctx.lineTo(r * 0.2, -r * 0.86);
  ctx.closePath();
  ctx.fillStyle = pal.dark;
  ctx.fill();

  // Flowing sculpted crested mane along rear arch
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, -r * 0.04);
  ctx.quadraticCurveTo(-r * 0.62, -r * 0.26, -r * 0.48, -r * 0.46);
  ctx.quadraticCurveTo(-r * 0.58, -r * 0.68, -r * 0.36, -r * 0.88);
  ctx.quadraticCurveTo(-r * 0.26, -r * 1.02, -r * 0.1, -r * 1.04);
  ctx.lineTo(-r * 0.02, -r * 0.84);
  ctx.quadraticCurveTo(-r * 0.28, -r * 0.52, -r * 0.22, -r * 0.02);
  ctx.closePath();
  const maneGrad = ctx.createLinearGradient(-r * 0.58, -r * 1.0, -r * 0.1, 0);
  maneGrad.addColorStop(0, '#ffffff');
  maneGrad.addColorStop(0.28, pal.light);
  maneGrad.addColorStop(0.72, pal.primary);
  maneGrad.addColorStop(1, pal.dark);
  ctx.fillStyle = maneGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.1, cellSize * 0.028);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.stroke();

  // Main muscular horse neck, proud chest, sculpted brow, tapered muzzle & jaw
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, 0); // back base
  ctx.quadraticCurveTo(-r * 0.44, -r * 0.48, -r * 0.16, -r * 0.94); // nape arch
  ctx.lineTo(-r * 0.08, -r * 1.22); // near pointed ear tip
  ctx.lineTo(r * 0.08, -r * 0.96); // crown / brow
  ctx.quadraticCurveTo(r * 0.34, -r * 0.86, r * 0.56, -r * 0.56); // bridge of nose
  ctx.quadraticCurveTo(r * 0.66, -r * 0.42, r * 0.56, -r * 0.3); // rounded muzzle tip
  ctx.quadraticCurveTo(r * 0.42, -r * 0.22, r * 0.24, -r * 0.32); // mouth & chin notch
  ctx.quadraticCurveTo(r * 0.14, -r * 0.38, r * 0.1, -r * 0.28); // throat latch
  ctx.quadraticCurveTo(r * 0.34, -r * 0.18, r * 0.42, 0); // proud arched chest
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-r * 0.42, -r * 1.1, r * 0.55, r * 0.06);
  bodyGrad.addColorStop(0, pal.light);
  bodyGrad.addColorStop(0.45, pal.primary);
  bodyGrad.addColorStop(0.85, pal.dark);
  bodyGrad.addColorStop(1, '#140c0a');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.25, cellSize * 0.032);
  ctx.strokeStyle = highlighted ? '#fef08a' : 'rgba(255, 255, 255, 0.92)';
  ctx.stroke();

  // Golden ornamental saddle / neck crest stripe
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.16);
  ctx.quadraticCurveTo(r * 0.08, -r * 0.22, r * 0.34, -r * 0.06);
  ctx.lineWidth = Math.max(1.5, cellSize * 0.044);
  ctx.strokeStyle = '#fde047';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Glossy porcelain/lacquer specular sheen ribbon along neck & nose bridge
  ctx.beginPath();
  ctx.moveTo(-r * 0.22, -r * 0.24);
  ctx.quadraticCurveTo(-r * 0.22, -r * 0.62, -r * 0.02, -r * 0.86);
  ctx.lineWidth = Math.max(1.2, cellSize * 0.042);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r * 0.14, -r * 0.82);
  ctx.quadraticCurveTo(r * 0.34, -r * 0.72, r * 0.48, -r * 0.52);
  ctx.lineWidth = Math.max(1.0, cellSize * 0.032);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.stroke();

  // Defined nostril accent on muzzle
  ctx.beginPath();
  ctx.arc(r * 0.5, -r * 0.41, Math.max(1.0, r * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.fill();

  // Expressive noble knight eye with white catchlight
  ctx.beginPath();
  ctx.ellipse(
    r * 0.16,
    -r * 0.68,
    Math.max(1.7, r * 0.11),
    Math.max(1.4, r * 0.088),
    -0.2,
    0,
    Math.PI * 2,
  );
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.18, -r * 0.68, Math.max(1.0, r * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.15, -r * 0.71, Math.max(0.6, r * 0.028), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();

  // 3c. Crisp gold-rimmed horse index medallion (1..4) on pedestal front
  const badgeR = Math.max(5.5, r * 0.34);
  const badgeY = baseY - baseDepth * 0.38;
  ctx.beginPath();
  ctx.arc(0, badgeY, badgeR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = '#fde047';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(8, Math.round(badgeR * 1.28))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(horseIndex + 1), 0, badgeY + 0.5);

  // 4. Translucent Shield Dome (Turbo Lucky Shield)
  if (shielded) {
    ctx.beginPath();
    ctx.arc(0, -r * 0.42, r * 1.24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
  }

  // 5. Floating Gleaming Royal Mini Crown for locked finishers (6 -> 5 -> 4 -> 3)
  if (locked) {
    const crownFloat =
      collarY - r * 1.38 * standRatio + Math.sin(timeSec * 4.5 + horseIndex) * r * 0.09;
    const cw = r * 0.54;
    const ch = r * 0.38;
    ctx.save();
    ctx.translate(0, crownFloat);
    ctx.beginPath();
    ctx.moveTo(-cw, ch * 0.5);
    ctx.lineTo(-cw * 1.12, -ch * 0.5);
    ctx.lineTo(-cw * 0.4, 0);
    ctx.lineTo(0, -ch * 0.9);
    ctx.lineTo(cw * 0.4, 0);
    ctx.lineTo(cw * 1.12, -ch * 0.5);
    ctx.lineTo(cw, ch * 0.5);
    ctx.closePath();
    const crownGrad = ctx.createLinearGradient(0, -ch, 0, ch * 0.5);
    crownGrad.addColorStop(0, '#fef9c3');
    crownGrad.addColorStop(0.55, '#facc15');
    crownGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = crownGrad;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#78350f';
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
