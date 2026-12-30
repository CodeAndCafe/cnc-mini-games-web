import {
  LUDO_BOARD_THEMES,
  LUDO_COLOR_PALETTES,
} from '@/lib/minigame/ludo/themes';
import type {
  LudoColor,
  LudoGameState,
  LudoHorseState,
  LudoLegalMove,
} from '@/lib/minigame/ludo/types';

import {
  type LudoAnimationTimeline,
  stepToGridCenter,
} from '@/components/minigame/ludo/LudoAnimations';
import {
  type Ludo2DStageMode,
  computeHorseFacingX,
  getHorseBaseGridCenter,
  projectLudoGrid,
  unprojectLudoPoint,
} from '@/components/minigame/ludo/ludoBoardGeometry25d';
import {
  drawLudoBoardSurface,
  drawStarShape,
  traceProjectedCircle,
} from '@/components/minigame/ludo/ludoBoardSurface25d';
import { drawLudoDiceOverlay } from '@/components/minigame/ludo/LudoDicePainter';
import { drawLudoHorse } from '@/components/minigame/ludo/LudoHorsePainter';
import type { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export interface LudoBoardHitResult {
  kind: 'horse' | 'move_target' | 'dice_tray';
  color: LudoColor;
  horseIndex?: number;
  moveId?: string;
}

export function hitTestLudoBoard(
  px: number,
  py: number,
  width: number,
  height: number,
  state: LudoGameState,
  myActorId: string,
  mode: Ludo2DStageMode = '2d',
): LudoBoardHitResult | null {
  if (state.currentPlayerId !== myActorId) {
    return null;
  }
  const { gx, gy } = unprojectLudoPoint(px, py, width, height, mode);

  // 0. Center dice tray click during waiting_roll triggers dice roll directly
  if (state.phase === 'waiting_roll') {
    if (Math.hypot(gx - 7.5, gy - 7.5) <= 1.9) {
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

  // 1. Check active player's movable horses (upright hitbox in 2.5D)
  const activePlayer = state.players[state.currentTurnIndex];
  if (activePlayer) {
    const movableIndices = new Set(state.legalMoves.map((m) => m.horseIndex));
    for (const horse of activePlayer.horses) {
      if (!movableIndices.has(horse.horseIndex)) continue;
      const pt = getHorseBaseGridCenter(horse);
      if (mode === '2.5d') {
        const scr = projectLudoGrid(pt.x, pt.y, width, height, mode);
        const dx = px - scr.x;
        const dy = py - (scr.y - scr.scale * 0.34);
        if (Math.hypot(dx / (scr.scale * 0.72), dy / (scr.scale * 0.92)) <= 1) {
          return {
            kind: 'horse',
            color: horse.color,
            horseIndex: horse.horseIndex,
          };
        }
      } else if (Math.hypot(gx - pt.x, gy - pt.y) <= 0.68) {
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
    if (Math.hypot(gx - pt.x, gy - pt.y) <= 0.64) {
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
  mode: Ludo2DStageMode = '2d',
): void {
  const theme =
    LUDO_BOARD_THEMES[state.boardTheme] ?? LUDO_BOARD_THEMES.royal_wood;
  const is25D = mode === '2.5d';

  ctx.clearRect(0, 0, width, height);

  ctx.save();
  if (fx.shakeTime > 0 && fx.shakeIntensity > 0) {
    const mag = fx.shakeIntensity * (fx.shakeTime / 0.32);
    const sx = (Math.random() - 0.5) * 2 * mag * (fx.shakeDirX || 1);
    const sy = (Math.random() - 0.5) * 2 * mag * (fx.shakeDirY || 1);
    ctx.translate(sx, sy);
  }

  // 1-5. Static & animated board surface (plinth, stables, 56 CCW track pips, 1..6 stairs, courtyard)
  drawLudoBoardSurface(ctx, width, height, state, theme, fx, timeSec, mode);

  const centerPt = projectLudoGrid(7.5, 7.5, width, height, mode);
  const centerLift = is25D ? 5 : 0;

  // 6. Interactive Move Preview (Marching-Ants Path + Multi-Sweep Kick Badges + Landing Beacon)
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
          : '#10b981';
      ctx.save();
      ctx.strokeStyle = pathColor;
      ctx.lineWidth = Math.max(3, centerPt.scale * 0.11);
      ctx.lineCap = 'round';
      ctx.setLineDash([centerPt.scale * 0.24, centerPt.scale * 0.18]);
      ctx.lineDashOffset = -timeSec * centerPt.scale * 2.3;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const sp = projectLudoGrid(pt.x, pt.y, width, height, mode);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else {
          const prev = projectLudoGrid(
            pts[idx - 1].x,
            pts[idx - 1].y,
            width,
            height,
            mode,
          );
          const midX = (prev.x + sp.x) / 2;
          const midY = (prev.y + sp.y) / 2 - sp.scale * 0.34;
          ctx.quadraticCurveTo(midX, midY, sp.x, sp.y);
        }
      });
      ctx.stroke();
      ctx.setLineDash([]);

      const end = pts[pts.length - 1];
      const endProj = projectLudoGrid(end.x, end.y, width, height, mode);
      const beaconPulse = 0.84 + Math.sin(timeSec * 7.5) * 0.16;

      // Highlight EVERY opponent along the pass-through sweep path that will be kicked!
      const sweepTargets = previewMove.captureTargets ?? [];
      const seenCapTracks = new Set<number>();
      for (const cap of sweepTargets) {
        if (cap.trackPos < 0 || seenCapTracks.has(cap.trackPos)) continue;
        seenCapTracks.add(cap.trackPos);
        const capPt = stepToGridCenter(
          { zone: 'track', index: cap.trackPos },
          cap.seatColor,
        );
        const capProj = projectLudoGrid(capPt.x, capPt.y, width, height, mode);
        traceProjectedCircle(
          ctx,
          capPt.x,
          capPt.y,
          0.52 * beaconPulse,
          width,
          height,
          mode,
          24,
        );
        ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
        ctx.fill();
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = '#ef4444';
        ctx.stroke();

        if (cap.trackPos !== previewMove.targetTrack) {
          const mw = capProj.scale * 1.05;
          const mh = capProj.scale * 0.42;
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.roundRect(
            capProj.x - mw / 2,
            capProj.y - capProj.scale * 1.02,
            mw,
            mh,
            6,
          );
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.font = `900 ${Math.max(8, Math.round(capProj.scale * 0.24))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('ĐÁ!', capProj.x, capProj.y - capProj.scale * 0.81);
        }
      }

      traceProjectedCircle(
        ctx,
        end.x,
        end.y,
        0.48 * beaconPulse,
        width,
        height,
        mode,
        24,
      );
      ctx.fillStyle = previewMove.willCapture
        ? 'rgba(239, 68, 68, 0.34)'
        : previewMove.willCrown
          ? 'rgba(250, 204, 21, 0.36)'
          : 'rgba(16, 185, 129, 0.32)';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = pathColor;
      ctx.stroke();

      const tag = previewMove.willCapture
        ? sweepTargets.length > 1
          ? `ĐÁ x${sweepTargets.length}!`
          : 'ĐÁ!'
        : previewMove.willCrown
          ? 'VỀ ĐÍCH!'
          : `+${previewMove.dieValue}`;
      const badgeW = endProj.scale * 1.4;
      const badgeH = endProj.scale * 0.48;
      ctx.fillStyle = pathColor;
      ctx.beginPath();
      ctx.roundRect(
        endProj.x - badgeW / 2,
        endProj.y - endProj.scale * 1.04,
        badgeW,
        badgeH,
        6,
      );
      ctx.fill();
      ctx.fillStyle = previewMove.willCrown ? '#1c1917' : '#ffffff';
      ctx.font = `900 ${Math.max(9, Math.round(endProj.scale * 0.27))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, endProj.x, endProj.y - endProj.scale * 0.8);
      ctx.restore();
    }
  }

  // 7. Shockwaves projected flat on the board plane
  for (const sw of fx.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    traceProjectedCircle(ctx, sw.x, sw.y, sw.radius, width, height, mode, 28);
    ctx.lineWidth = Math.max(2, 4 * alpha);
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.restore();
  }

  // 8. Glowing colored gallop trails
  timeline.horseOverrides.forEach((ov, key) => {
    if (ov.trail.length < 2) return;
    const color = key.split(':')[0] as LudoColor;
    const pal = LUDO_COLOR_PALETTES[color] ?? LUDO_COLOR_PALETTES.red;
    ctx.save();
    for (let i = 1; i < ov.trail.length; i += 1) {
      const a = projectLudoGrid(
        ov.trail[i - 1].x,
        ov.trail[i - 1].y,
        width,
        height,
        mode,
      );
      const b = projectLudoGrid(
        ov.trail[i].x,
        ov.trail[i].y,
        width,
        height,
        mode,
      );
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = pal.light;
      ctx.globalAlpha = ov.trail[i].alpha * 0.68;
      ctx.lineWidth = Math.max(3, b.scale * 0.16 * (i / ov.trail.length));
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  });

  // 9. Depth-Sorted Sculpted Horse Figurines (upright off tilted board in 2.5D!)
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
    stairLiftPx: number;
    scaleX: number;
    scaleY: number;
    rotation: number;
    isAirborne: boolean;
    selectable: boolean;
    highlighted: boolean;
    facingX: 1 | -1;
  }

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
        stairLiftPx: !ov && is25D && h.location === 'home' ? h.homeRank * 1.65 : 0,
        scaleX: ov ? ov.scaleX : 1,
        scaleY: ov ? ov.scaleY : 1,
        rotation: ov ? ov.rotation : 0,
        isAirborne: ov ? ov.isAirborne : false,
        selectable,
        highlighted,
        facingX: computeHorseFacingX(h),
      });
    }
  }

  horseList.sort((a, b) => {
    if (a.isAirborne !== b.isAirborne) return a.isAirborne ? 1 : -1;
    return a.y - b.y;
  });

  for (const item of horseList) {
    const scr = projectLudoGrid(item.x, item.y, width, height, mode);
    drawLudoHorse({
      ctx,
      px: scr.x,
      py: scr.y - item.stairLiftPx,
      cellSize: scr.scale,
      color: item.horse.color,
      horseIndex: item.horse.horseIndex,
      liftPx: item.lift * scr.scale,
      scaleX: item.scaleX,
      scaleY: item.scaleY,
      rotation: item.rotation,
      locked: item.horse.locked,
      shielded: item.horse.shielded,
      selectable: item.selectable,
      highlighted: item.highlighted,
      timeSec,
      facingX: item.facingX,
      perspective25d: is25D,
    });
  }

  // 10. 3D-Shaded Tumbling Dice Tray Overlay
  drawLudoDiceOverlay(
    ctx,
    centerPt.x,
    centerPt.y - centerLift,
    centerPt.scale,
    timeline.diceVisual,
    theme,
    timeSec,
  );

  // 11. Particles (Dust, Confetti, Dizzy Stars, Fireworks)
  for (const pt of fx.particles) {
    const scr = projectLudoGrid(pt.x, pt.y, width, height, mode);
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.translate(scr.x, scr.y);
    ctx.rotate(pt.rotation);
    if (pt.kind === 'star') {
      drawStarShape(ctx, 0, 0, pt.size * scr.scale, pt.size * scr.scale * 0.45, 5);
      ctx.fillStyle = pt.color;
      ctx.fill();
    } else if (pt.kind === 'confetti') {
      ctx.fillStyle = pt.color;
      ctx.fillRect(
        -pt.size * scr.scale * 0.6,
        -pt.size * scr.scale * 0.35,
        pt.size * scr.scale * 1.2,
        pt.size * scr.scale * 0.7,
      );
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * scr.scale, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.restore();
  }

  // 12. Floating Celebratory Ribbons & Comic Starbursts
  for (const rb of fx.ribbons) {
    const alpha = Math.min(1, (rb.life / rb.maxLife) * 2.2);
    const scr = projectLudoGrid(rb.x, rb.y, width, height, mode);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(scr.x, scr.y);
    ctx.scale(rb.scale, rb.scale);

    const fontPx = Math.max(
      11,
      Math.round(scr.scale * (rb.comicBurst ? 0.38 : 0.32)),
    );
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
