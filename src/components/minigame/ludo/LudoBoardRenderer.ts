import {
  LUDO_BOARD_THEMES,
  LUDO_COLOR_PALETTES,
  LUDO_HOME_GRID_COORDS,
  LUDO_PADDOCK_BOUNDS,
  LUDO_STABLE_SLOTS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  type LudoColor,
  type LudoGameState,
  type LudoHorseState,
  type LudoLegalMove,
  LUDO_BOOST_TILES,
  LUDO_COLOR_ORDER,
  LUDO_ENTRY_TRACK,
  LUDO_LUCKY_TILES,
  LUDO_SAFE_TILES,
  LUDO_START_TRACK,
} from '@/lib/minigame/ludo/types';

import {
  type LudoAnimationTimeline,
  stepToGridCenter,
} from '@/components/minigame/ludo/LudoAnimations';
import { drawLudoDiceOverlay } from '@/components/minigame/ludo/LudoDicePainter';
import { drawLudoHorse } from '@/components/minigame/ludo/LudoHorsePainter';
import type { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export interface LudoBoardHitResult {
  kind: 'horse' | 'move_target' | 'dice_tray';
  color: LudoColor;
  horseIndex?: number;
  moveId?: string;
}

function getBoardMetrics(width: number, height: number) {
  const size = Math.min(width, height);
  const pad = Math.max(8, size * 0.025);
  const innerSize = size - pad * 2;
  const cell = innerSize / 15;
  const ox = (width - innerSize) / 2;
  const oy = (height - innerSize) / 2;
  return { size, pad, innerSize, cell, ox, oy };
}

function drawStarShape(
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

function getHorseBaseGridCenter(horse: LudoHorseState): { x: number; y: number } {
  if (horse.location === 'stable') {
    const slot = LUDO_STABLE_SLOTS[horse.color][horse.horseIndex % 4];
    return { x: slot.col + 0.5, y: slot.row + 0.5 };
  }
  if (horse.location === 'home') {
    const idx = Math.max(0, Math.min(5, horse.homeRank - 1));
    const c = LUDO_HOME_GRID_COORDS[horse.color][idx];
    return { x: c.col + 0.5, y: c.row + 0.5 };
  }
  const c = LUDO_TRACK_GRID_COORDS[((horse.trackPos % 56) + 56) % 56];
  return { x: c.col + 0.5, y: c.row + 0.5 };
}

export function hitTestLudoBoard(
  px: number,
  py: number,
  width: number,
  height: number,
  state: LudoGameState,
  myActorId: string,
): LudoBoardHitResult | null {
  if (state.currentPlayerId !== myActorId) {
    return null;
  }
  const { cell, ox, oy } = getBoardMetrics(width, height);
  const gx = (px - ox) / cell;
  const gy = (py - oy) / cell;

  // 0. Center dice tray click during waiting_roll triggers dice roll directly
  if (state.phase === 'waiting_roll') {
    if (Math.hypot(gx - 7.5, gy - 7.5) <= 1.8) {
      return {
        kind: 'dice_tray',
        color: state.currentColor,
      };
    }
    return null;
  }

  if (state.phase !== 'waiting_move') {
    return null;
  }

  // 1. Check active player's movable horses first
  const activePlayer = state.players[state.currentTurnIndex];
  if (activePlayer) {
    const movableIndices = new Set(state.legalMoves.map((m) => m.horseIndex));
    for (const horse of activePlayer.horses) {
      if (!movableIndices.has(horse.horseIndex)) continue;
      const pt = getHorseBaseGridCenter(horse);
      if (Math.hypot(gx - pt.x, gy - pt.y) <= 0.65) {
        return {
          kind: 'horse',
          color: horse.color,
          horseIndex: horse.horseIndex,
        };
      }
    }
  }

  // 2. Check destination cells of legal moves so clicking target beacon executes directly
  for (const mv of state.legalMoves) {
    const lastStep = mv.path[mv.path.length - 1];
    if (!lastStep) continue;
    const pt = stepToGridCenter(lastStep, state.currentColor);
    if (Math.hypot(gx - pt.x, gy - pt.y) <= 0.58) {
      return {
        kind: 'move_target',
        color: state.currentColor,
        horseIndex: mv.horseIndex,
        moveId: mv.id,
      };
    }
  }

  return null;
}

export function renderLudoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: LudoGameState,
  timeline: LudoAnimationTimeline,
  fx: LudoParticleSystem,
  previewMove: LudoLegalMove | null,
  myActorId: string,
  hoveredHorseKey: string | null,
  timeSec: number,
): void {
  const theme = LUDO_BOARD_THEMES[state.boardTheme] ?? LUDO_BOARD_THEMES.royal_wood;
  const { pad, innerSize, cell, ox, oy } = getBoardMetrics(width, height);

  ctx.clearRect(0, 0, width, height);

  // Directional screen shake during capture/bust!
  ctx.save();
  if (fx.shakeTime > 0 && fx.shakeIntensity > 0) {
    const mag = fx.shakeIntensity * (fx.shakeTime / 0.32);
    const sx = (Math.random() - 0.5) * 2 * mag * (fx.shakeDirX || 1);
    const sy = (Math.random() - 0.5) * 2 * mag * (fx.shakeDirY || 1);
    ctx.translate(sx, sy);
  }

  // 1. Outer ornamental board frame
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    innerSize * 0.1,
    width * 0.5,
    height * 0.5,
    innerSize * 0.75,
  );
  bgGrad.addColorStop(0, theme.frameInner);
  bgGrad.addColorStop(1, theme.frameOuter);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Inner board bezel
  ctx.fillStyle = theme.boardBg;
  ctx.fillRect(ox - pad * 0.35, oy - pad * 0.35, innerSize + pad * 0.7, innerSize + pad * 0.7);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.frameAccent;
  ctx.strokeRect(ox - pad * 0.35, oy - pad * 0.35, innerSize + pad * 0.7, innerSize + pad * 0.7);

  // 2. Corner 6x6 Stable Paddocks (with active turn pulse & countdown ring!)
  for (const color of LUDO_COLOR_ORDER) {
    const bounds = LUDO_PADDOCK_BOUNDS[color];
    const pal = LUDO_COLOR_PALETTES[color];
    const player = state.players.find((p) => p.color === color);
    const isTurn = state.phase !== 'finished' && state.currentColor === color;

    const px = ox + bounds.col * cell;
    const py = oy + bounds.row * cell;
    const pSize = bounds.size * cell;

    ctx.save();
    const padGrad = ctx.createLinearGradient(px, py, px + pSize, py + pSize);
    padGrad.addColorStop(0, pal.paddockBg);
    padGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = padGrad;
    ctx.fillRect(px + 2, py + 2, pSize - 4, pSize - 4);

    // Pulsing turn highlight border + smooth countdown progress stroke
    if (isTurn) {
      const pulse = 0.55 + Math.sin(timeSec * 5.2) * 0.45;
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(px + 4, py + 4, pSize - 8, pSize - 8);

      // Smooth turn progress bar across top of active paddock
      const remRatio = Math.max(
        0,
        Math.min(1, (state.turnDeadlineMs - Date.now()) / 25_000),
      );
      ctx.fillStyle = '#fde047';
      ctx.fillRect(px + 6, py + 6, (pSize - 12) * remRatio, 4);
    } else {
      ctx.strokeStyle = pal.paddockBorder;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = player ? 0.65 : 0.25;
      ctx.strokeRect(px + 3, py + 3, pSize - 6, pSize - 6);
    }
    ctx.restore();

    // Inner stable yard panel & 4 circular horse pads
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(px + cell * 0.75, py + cell * 0.95, pSize - cell * 1.5, pSize - cell * 1.7);
    for (const slot of LUDO_STABLE_SLOTS[color]) {
      const sx = ox + (slot.col + 0.5) * cell;
      const sy = oy + (slot.row + 0.5) * cell;
      ctx.beginPath();
      ctx.arc(sx, sy, cell * 0.46, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = pal.light;
      ctx.stroke();
    }

    // Player nameplate + crown count inside paddock header
    ctx.fillStyle = player ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.font = `800 ${Math.max(10, Math.round(cell * 0.27))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = player
      ? `${player.displayName.slice(0, 12)} (${player.horsesFinished}/4)`
      : `${pal.shortVi} (Trống)`;
    ctx.fillText(label, px + pSize / 2, py + cell * 0.52);
    ctx.restore();
  }

  // 3. Draw all 56 outer perimeter track tiles
  const startSet = new Map<number, LudoColor>([
    [LUDO_START_TRACK.red, 'red'],
    [LUDO_START_TRACK.yellow, 'yellow'],
    [LUDO_START_TRACK.green, 'green'],
    [LUDO_START_TRACK.blue, 'blue'],
  ]);
  const entrySet = new Map<number, LudoColor>([
    [LUDO_ENTRY_TRACK.red, 'red'],
    [LUDO_ENTRY_TRACK.yellow, 'yellow'],
    [LUDO_ENTRY_TRACK.green, 'green'],
    [LUDO_ENTRY_TRACK.blue, 'blue'],
  ]);

  LUDO_TRACK_GRID_COORDS.forEach((coord, idx) => {
    const tx = ox + coord.col * cell;
    const ty = oy + coord.row * cell;
    const cx = tx + cell / 2;
    const cy = ty + cell / 2;

    const startColor = startSet.get(idx);
    const entryColor = entrySet.get(idx);
    const isSafe = LUDO_SAFE_TILES.includes(idx);
    const isBoost =
      state.mode === 'turbo_arcade' && LUDO_BOOST_TILES.includes(idx);
    const isLucky =
      state.mode === 'turbo_arcade' && LUDO_LUCKY_TILES.includes(idx);

    let fill = idx % 2 === 0 ? theme.tileLight : theme.tileAlt;
    if (startColor) fill = LUDO_COLOR_PALETTES[startColor].primary;
    else if (isSafe) fill = theme.safeTileBg;
    else if (isBoost) fill = theme.boostTileBg;
    else if (isLucky) fill = theme.luckyTileBg;

    ctx.fillStyle = fill;
    ctx.fillRect(tx + 1, ty + 1, cell - 2, cell - 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.tileBorder;
    ctx.strokeRect(tx + 1, ty + 1, cell - 2, cell - 2);

    // Shimmering Safe Star emblem
    if (isSafe) {
      const shimmer = 0.8 + Math.sin(timeSec * 3.8 + idx) * 0.2;
      ctx.save();
      ctx.globalAlpha = shimmer;
      drawStarShape(ctx, cx, cy, cell * 0.31, cell * 0.14, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    } else if (isBoost) {
      // Animated Turbo Boost pulse
      const pulse = 0.72 + Math.sin(timeSec * 6 + idx) * 0.28;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#0284c7';
      ctx.font = `900 ${Math.max(9, Math.round(cell * 0.3))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+3', cx, cy);
      ctx.restore();
    } else if (isLucky) {
      const pulse = 0.75 + Math.sin(timeSec * 5 + idx) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#9333ea';
      ctx.font = `900 ${Math.max(10, Math.round(cell * 0.38))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, cy);
      ctx.restore();
    } else if (startColor) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(8, Math.round(cell * 0.26))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GO', cx, cy);
    } else if (entryColor) {
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.19, 0, Math.PI * 2);
      ctx.fillStyle = LUDO_COLOR_PALETTES[entryColor].primary;
      ctx.fill();
    }
  });

  // 4. Draw 4 colored 6-stair Home Columns (with glowing piano-key pulse!)
  for (const color of LUDO_COLOR_ORDER) {
    const pal = LUDO_COLOR_PALETTES[color];
    LUDO_HOME_GRID_COORDS[color].forEach((coord, idx) => {
      const rank = idx + 1;
      const tx = ox + coord.col * cell;
      const ty = oy + coord.row * cell;
      const glow = fx.stairGlows.find(
        (g) => g.color === color && g.rank === rank,
      );

      ctx.fillStyle = glow ? '#fef08a' : pal.stairFill;
      ctx.globalAlpha = glow ? 1 : 0.78 + idx * 0.035;
      ctx.fillRect(tx + 1.5, ty + 1.5, cell - 3, cell - 3);
      ctx.globalAlpha = 1;
      ctx.lineWidth = glow ? 2.6 : 1.2;
      ctx.strokeStyle = glow ? '#ffffff' : rank >= 3 ? '#fde047' : pal.dark;
      ctx.strokeRect(tx + 1.5, ty + 1.5, cell - 3, cell - 3);

      ctx.fillStyle = glow ? '#78350f' : pal.stairText;
      ctx.font = `900 ${Math.max(9, Math.round(cell * 0.32))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rank), tx + cell / 2, ty + cell / 2);
    });
  }

  // 5. Center Victory Star Medallion at (7, 7)
  const centerPx = ox + 7.5 * cell;
  const centerPy = oy + 7.5 * cell;
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerPx, centerPy, cell * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = theme.centerBg;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.centerRing;
  ctx.stroke();
  drawStarShape(ctx, centerPx, centerPy, cell * 0.35, cell * 0.16, 8);
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.restore();

  // 6. Interactive Animated Move Preview (Marching-Ants Arc Path + Landing Beacon!)
  if (previewMove && previewMove.path.length > 0 && !timeline.isBusy) {
    const actorPlayer = state.players[state.currentTurnIndex];
    const actorHorse = actorPlayer?.horses[previewMove.horseIndex];
    const startPt = actorHorse ? getHorseBaseGridCenter(actorHorse) : null;
    const pts = [
      ...(startPt ? [startPt] : []),
      ...previewMove.path.map((st) => stepToGridCenter(st, state.currentColor)),
    ];

    if (pts.length >= 2) {
      const pathColor = previewMove.willCapture
        ? '#ef4444'
        : previewMove.willCrown
          ? '#facc15'
          : '#34d399';
      ctx.save();
      ctx.strokeStyle = pathColor;
      ctx.lineWidth = Math.max(3, cell * 0.1);
      ctx.lineCap = 'round';
      ctx.setLineDash([cell * 0.22, cell * 0.18]);
      ctx.lineDashOffset = -timeSec * cell * 2.2;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const px = ox + pt.x * cell;
        const py = oy + pt.y * cell;
        if (idx === 0) ctx.moveTo(px, py);
        else {
          const prev = pts[idx - 1];
          const midX = ox + ((prev.x + pt.x) / 2) * cell;
          const midY = oy + ((prev.y + pt.y) / 2) * cell - cell * 0.28;
          ctx.quadraticCurveTo(midX, midY, px, py);
        }
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // Target landing beacon
      const end = pts[pts.length - 1];
      const ex = ox + end.x * cell;
      const ey = oy + end.y * cell;
      const beaconPulse = 0.82 + Math.sin(timeSec * 7.5) * 0.18;

      ctx.beginPath();
      ctx.arc(ex, ey, cell * 0.44 * beaconPulse, 0, Math.PI * 2);
      ctx.fillStyle = previewMove.willCapture
        ? 'rgba(239, 68, 68, 0.32)'
        : previewMove.willCrown
          ? 'rgba(250, 204, 21, 0.35)'
          : 'rgba(16, 185, 129, 0.3)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pathColor;
      ctx.stroke();

      const tag = previewMove.willCapture
        ? 'ĐÁ!'
        : previewMove.willCrown
          ? 'VỀ ĐÍCH!'
          : `+${previewMove.dieValue}`;
      ctx.fillStyle = pathColor;
      ctx.fillRect(ex - cell * 0.65, ey - cell * 0.92, cell * 1.3, cell * 0.42);
      ctx.fillStyle = previewMove.willCrown ? '#1c1917' : '#ffffff';
      ctx.font = `900 ${Math.max(9, Math.round(cell * 0.26))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, ex, ey - cell * 0.71);
      ctx.restore();
    }
  }

  // 7. Shockwaves underneath horses
  for (const sw of fx.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.beginPath();
    ctx.arc(ox + sw.x * cell, oy + sw.y * cell, sw.radius * cell, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, 4 * alpha);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.restore();
  }

  // 8. Glowing colored trails for hopping horses
  timeline.horseOverrides.forEach((ov, key) => {
    if (ov.trail.length < 2) return;
    const color = key.split(':')[0] as LudoColor;
    const pal = LUDO_COLOR_PALETTES[color] ?? LUDO_COLOR_PALETTES.red;
    ctx.save();
    for (let i = 1; i < ov.trail.length; i += 1) {
      const a = ov.trail[i - 1];
      const b = ov.trail[i];
      ctx.beginPath();
      ctx.moveTo(ox + a.x * cell, oy + a.y * cell);
      ctx.lineTo(ox + b.x * cell, oy + b.y * cell);
      ctx.strokeStyle = pal.light;
      ctx.globalAlpha = b.alpha * 0.65;
      ctx.lineWidth = Math.max(3, cell * 0.16 * (i / ov.trail.length));
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  });

  // 9. Depth-sorted Horses (airborne horses always render cleanly on top!)
  const canSelectNow =
    !timeline.isBusy &&
    state.phase === 'waiting_move' &&
    state.currentPlayerId === myActorId;
  const movableHorseIds = new Set(
    canSelectNow ? state.legalMoves.map((m) => m.horseIndex) : [],
  );

  interface RenderHorseItem {
    horse: LudoHorseState;
    x: number;
    y: number;
    lift: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    isAirborne: boolean;
    selectable: boolean;
    highlighted: boolean;
  }

  // Group co-occupying track horses (e.g. Safe Star tiles) so both are clearly visible
  const trackGroups = new Map<number, string[]>();
  for (const p of state.players) {
    for (const h of p.horses) {
      if (h.location === 'track' && h.trackPos >= 0) {
        const list = trackGroups.get(h.trackPos) ?? [];
        list.push(`${h.color}:${h.horseIndex}`);
        trackGroups.set(h.trackPos, list);
      }
    }
  }

  const horseList: RenderHorseItem[] = [];
  for (const p of state.players) {
    for (const h of p.horses) {
      const key = `${h.color}:${h.horseIndex}`;
      const ov = timeline.horseOverrides.get(key);
      const base = getHorseBaseGridCenter(h);
      let offsetX = 0;
      let offsetY = 0;
      if (!ov && h.location === 'track' && h.trackPos >= 0) {
        const peers = trackGroups.get(h.trackPos);
        if (peers && peers.length > 1) {
          const slotIdx = peers.indexOf(key);
          const angle = (slotIdx / peers.length) * Math.PI * 2 - Math.PI / 4;
          offsetX = Math.cos(angle) * 0.17;
          offsetY = Math.sin(angle) * 0.17;
        }
      }
      const selectable =
        canSelectNow &&
        p.id === myActorId &&
        movableHorseIds.has(h.horseIndex);
      const highlighted =
        hoveredHorseKey === key ||
        (previewMove !== null &&
          p.color === state.currentColor &&
          previewMove.horseIndex === h.horseIndex);
      horseList.push({
        horse: h,
        x: ov ? ov.x : base.x + offsetX,
        y: ov ? ov.y : base.y + offsetY,
        lift: ov ? ov.lift : 0,
        scaleX: ov ? ov.scaleX : 1,
        scaleY: ov ? ov.scaleY : 1,
        rotation: ov ? ov.rotation : 0,
        isAirborne: ov ? ov.isAirborne : false,
        selectable,
        highlighted,
      });
    }
  }

  horseList.sort((a, b) => {
    if (a.isAirborne !== b.isAirborne) return a.isAirborne ? 1 : -1;
    return a.y - b.y;
  });

  for (const item of horseList) {
    drawLudoHorse({
      ctx,
      px: ox + item.x * cell,
      py: oy + item.y * cell,
      cellSize: cell,
      color: item.horse.color,
      horseIndex: item.horse.horseIndex,
      liftPx: item.lift * cell,
      scaleX: item.scaleX,
      scaleY: item.scaleY,
      rotation: item.rotation,
      locked: item.horse.locked,
      shielded: item.horse.shielded,
      selectable: item.selectable,
      highlighted: item.highlighted,
      timeSec,
    });
  }

  // 10. 3D-Shaded Tumbling Dice Tray Overlay
  drawLudoDiceOverlay(
    ctx,
    centerPx,
    centerPy,
    cell,
    timeline.diceVisual,
    theme,
    timeSec,
  );

  // 11. Particles (Dust, Confetti, Dizzy Stars, Fireworks!)
  for (const pt of fx.particles) {
    const px = ox + pt.x * cell;
    const py = oy + pt.y * cell;
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.translate(px, py);
    ctx.rotate(pt.rotation);
    if (pt.kind === 'star') {
      drawStarShape(ctx, 0, 0, pt.size * cell, pt.size * cell * 0.45, 5);
      ctx.fillStyle = pt.color;
      ctx.fill();
    } else if (pt.kind === 'confetti') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size * cell * 0.6, -pt.size * cell * 0.35, pt.size * cell * 1.2, pt.size * cell * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * cell, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.restore();
  }

  // 12. Floating Celebratory Ribbons & Comic Starbursts
  for (const rb of fx.ribbons) {
    const alpha = Math.min(1, (rb.life / rb.maxLife) * 2.2);
    const rx = ox + rb.x * cell;
    const ry = oy + rb.y * cell;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(rx, ry);
    ctx.scale(rb.scale, rb.scale);

    const fontPx = Math.max(11, Math.round(cell * (rb.comicBurst ? 0.36 : 0.31)));
    ctx.font = `900 ${fontPx}px system-ui, sans-serif`;
    const tw = ctx.measureText(rb.text).width;
    const bw = tw + 18;
    const bh = fontPx + 12;

    if (rb.comicBurst) {
      drawStarShape(ctx, 0, 0, bw * 0.68, bw * 0.48, 10);
      ctx.fillStyle = rb.bgHex;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
    } else {
      ctx.fillStyle = rb.bgHex;
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = rb.color;
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    }

    ctx.fillStyle = rb.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rb.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
