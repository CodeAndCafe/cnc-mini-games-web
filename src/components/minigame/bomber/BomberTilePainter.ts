import type { BomberMapPalette } from '@/lib/minigame/bomber/maps';
import {
  BOMBER_COLS,
  BOMBER_ROWS,
  type BomberGameState,
  type BomberTileKind,
  tileIndex,
} from '@/lib/minigame/bomber/types';

import { getBomberBackdropImage } from '@/components/minigame/bomber/BomberSpriteAtlas';

export function drawBomberArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  boardW: number,
  boardH: number,
  tile: number,
  state: BomberGameState,
  palette: BomberMapPalette,
  nowSec: number,
): void {
  const bgImg = getBomberBackdropImage(state.mapId);
  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0, boardW, boardH);
    // Subtle dark veil & rhythmic tile grid lines so gameplay cells pop with razor clarity
    ctx.fillStyle = 'rgba(2, 6, 23, 0.14)';
    ctx.fillRect(0, 0, boardW, boardH);

    for (let r = 0; r < BOMBER_ROWS; r += 1) {
      for (let c = 0; c < BOMBER_COLS; c += 1) {
        if ((c + r) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
          ctx.fillRect(c * tile, r * tile, tile, tile);
        }
      }
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    for (let c = 1; c < BOMBER_COLS; c += 1) {
      ctx.beginPath();
      ctx.moveTo(c * tile + 0.5, 0);
      ctx.lineTo(c * tile + 0.5, boardH);
      ctx.stroke();
    }
    for (let r = 1; r < BOMBER_ROWS; r += 1) {
      ctx.beginPath();
      ctx.moveTo(0, r * tile + 0.5);
      ctx.lineTo(boardW, r * tile + 0.5);
      ctx.stroke();
    }
  } else {
    // Rich textured procedural fallback while backdrop decodes
    for (let r = 0; r < BOMBER_ROWS; r += 1) {
      for (let c = 0; c < BOMBER_COLS; c += 1) {
        const x = c * tile;
        const y = r * tile;
        ctx.fillStyle = (c + r) % 2 === 0 ? palette.floorA : palette.floorB;
        ctx.fillRect(x, y, tile + 0.5, tile + 0.5);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
      }
    }
  }

  // Subtle ambient rim glow around arena perimeter
  const rimPulse = 0.08 + 0.04 * Math.sin(nowSec * 2.2);
  const rimGrad = ctx.createRadialGradient(
    boardW * 0.5,
    boardH * 0.5,
    Math.min(boardW, boardH) * 0.35,
    boardW * 0.5,
    boardH * 0.5,
    Math.max(boardW, boardH) * 0.65,
  );
  rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(1, `rgba(2, 6, 23, ${0.34 + rimPulse})`);
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, boardW, boardH);
}

export function drawBomberFloorShadows(
  ctx: CanvasRenderingContext2D,
  tile: number,
  state: BomberGameState,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
  const shadowDrop = tile * 0.16;
  const shadowShift = tile * 0.1;
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      const kind = state.grid[tileIndex(c, r)];
      if (
        kind === 'wall' ||
        kind === 'crush' ||
        kind === 'brick' ||
        kind === 'barrel'
      ) {
        ctx.fillRect(
          c * tile + shadowShift,
          r * tile + shadowDrop,
          tile * 0.94,
          tile * 0.92,
        );
      }
    }
  }
  ctx.restore();
}

export function drawBomberTile25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  kind: BomberTileKind,
  state: BomberGameState,
  c: number,
  r: number,
  palette: BomberMapPalette,
  nowSec: number,
): void {
  const lipH = Math.max(4, tile * 0.2);

  switch (kind) {
    case 'wall':
    case 'crush': {
      const isCrush = kind === 'crush';
      // 3D front face lip
      ctx.fillStyle = isCrush ? '#991b1b' : palette.wallSide;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, tile - 2, tile - 2, 5);
      ctx.fill();

      // Top beveled stone/metal cap
      const topGrad = ctx.createLinearGradient(x, y, x, y + tile - lipH);
      topGrad.addColorStop(0, isCrush ? '#fca5a5' : palette.wallTop);
      topGrad.addColorStop(1, isCrush ? '#dc2626' : palette.wallSide);
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 1.5, tile - 4, tile - lipH - 1, 4);
      ctx.fill();

      // Crisp top highlight bevel
      ctx.strokeStyle = isCrush
        ? 'rgba(254, 226, 226, 0.7)'
        : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 3, y + 2.5, tile - 6, tile - lipH - 3);

      // Corner metallic rivets / hazard emblem
      const rivet = Math.max(1.5, tile * 0.045);
      ctx.fillStyle = isCrush ? '#fef08a' : 'rgba(15, 23, 42, 0.45)';
      const inset = tile * 0.18;
      ctx.beginPath();
      ctx.arc(x + inset, y + inset, rivet, 0, Math.PI * 2);
      ctx.arc(x + tile - inset, y + inset, rivet, 0, Math.PI * 2);
      ctx.arc(x + inset, y + tile - lipH - inset * 0.7, rivet, 0, Math.PI * 2);
      ctx.arc(
        x + tile - inset,
        y + tile - lipH - inset * 0.7,
        rivet,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      if (isCrush) {
        ctx.fillStyle = '#fef08a';
        ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.26))}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', x + tile / 2, y + (tile - lipH) * 0.54);
        ctx.textBaseline = 'alphabetic';
      }
      break;
    }

    case 'brick': {
      const tag = state.crateTags[`${c},${r}`];
      // 3D front lip
      ctx.fillStyle = palette.brickTrim;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, tile - 4, tile - 3, 5);
      ctx.fill();

      // Crate top face with warm gradient
      const crateGrad = ctx.createLinearGradient(x, y, x + tile, y + tile - lipH);
      crateGrad.addColorStop(0, palette.brickTop);
      crateGrad.addColorStop(1, palette.brickTrim);
      ctx.fillStyle = crateGrad;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 2, tile - 6, tile - lipH - 1, 4);
      ctx.fill();

      if (tag) {
        // Server 404 glowing terminal crate!
        ctx.fillStyle = '#022c22';
        ctx.fillRect(x + 5, y + 5, tile - 10, tile - lipH - 6);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 5, y + 5, tile - 10, tile - lipH - 6);
        ctx.fillStyle = '#6ee7b7';
        ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.25))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, x + tile / 2, y + (tile - lipH) * 0.52);
        ctx.textBaseline = 'alphabetic';
      } else {
        // Wooden crate planks + diagonal brace + brass corner studs
        const topH = tile - lipH - 2;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.34)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + 5, y + 4, tile - 10, topH - 4);
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 4);
        ctx.lineTo(x + tile - 5, y + topH);
        ctx.moveTo(x + tile - 5, y + 4);
        ctx.lineTo(x + 5, y + topH);
        ctx.stroke();

        // Top highlight strip
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(x + 4, y + 3, tile - 8, 2.5);
      }
      break;
    }

    case 'barrel': {
      const bx = x + tile * 0.14;
      const by = y + tile * 0.08;
      const bw = tile * 0.72;
      const bh = tile * 0.84;

      // Cylindrical metallic red barrel gradient
      const barrelGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
      barrelGrad.addColorStop(0, '#7f1d1d');
      barrelGrad.addColorStop(0.32, '#ef4444');
      barrelGrad.addColorStop(0.55, '#dc2626');
      barrelGrad.addColorStop(1, '#450a0a');
      ctx.fillStyle = barrelGrad;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();

      // Top lid rim
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.ellipse(
        x + tile * 0.5,
        by + tile * 0.11,
        bw * 0.44,
        tile * 0.08,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Steel hoops + yellow TNT warning band
      ctx.fillStyle = '#334155';
      ctx.fillRect(bx, by + bh * 0.24, bw, tile * 0.07);
      ctx.fillRect(bx, by + bh * 0.72, bw, tile * 0.07);

      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx + 1, by + bh * 0.38, bw - 2, bh * 0.24);
      ctx.fillStyle = '#111827';
      ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.21))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', x + tile / 2, by + bh * 0.51);
      ctx.textBaseline = 'alphabetic';
      break;
    }

    case 'ice': {
      const iceGrad = ctx.createLinearGradient(x, y, x + tile, y + tile);
      iceGrad.addColorStop(0, 'rgba(186, 230, 253, 0.45)');
      iceGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.3)');
      iceGrad.addColorStop(1, 'rgba(14, 165, 233, 0.42)');
      ctx.fillStyle = iceGrad;
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
      ctx.lineWidth = 1.4;
      const glint = 0.5 + 0.5 * Math.sin(nowSec * 3.5 + c + r);
      ctx.globalAlpha = 0.35 + glint * 0.45;
      ctx.beginPath();
      ctx.moveTo(x + tile * 0.16, y + tile * 0.42);
      ctx.lineTo(x + tile * 0.46, y + tile * 0.14);
      ctx.moveTo(x + tile * 0.52, y + tile * 0.84);
      ctx.lineTo(x + tile * 0.84, y + tile * 0.52);
      ctx.stroke();
      ctx.globalAlpha = 1;
      break;
    }

    case 'conveyor_u':
    case 'conveyor_d':
    case 'conveyor_l':
    case 'conveyor_r': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2.5, y + 2.5, tile - 5, tile - 5);

      // Animated scrolling chevrons
      const phase = (nowSec * 2.2) % 1;
      ctx.save();
      ctx.translate(x + tile / 2, y + tile / 2);
      const angle =
        kind === 'conveyor_r'
          ? 0
          : kind === 'conveyor_d'
            ? Math.PI / 2
            : kind === 'conveyor_l'
              ? Math.PI
              : -Math.PI / 2;
      ctx.rotate(angle);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i += 1) {
        const cx = ((i + phase) * tile) / 3.2;
        if (cx < -tile * 0.34 || cx > tile * 0.34) continue;
        ctx.beginPath();
        ctx.moveTo(cx - tile * 0.1, -tile * 0.18);
        ctx.lineTo(cx + tile * 0.08, 0);
        ctx.lineTo(cx - tile * 0.1, tile * 0.18);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'portal_a':
    case 'portal_b': {
      const cx = x + tile / 2;
      const cy = y + tile / 2;
      const isA = kind === 'portal_a';
      const primary = isA ? '#a855f7' : '#22d3ee';
      const core = isA ? '#f5d0fe' : '#cffafe';
      const pulse = 0.34 + 0.05 * Math.sin(nowSec * 6);

      const halo = ctx.createRadialGradient(cx, cy, tile * 0.05, cx, cy, tile * 0.48);
      halo.addColorStop(0, core);
      halo.addColorStop(0.55, primary);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(nowSec * (isA ? 3.2 : -3.2));
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([tile * 0.22, tile * 0.14]);
      ctx.beginPath();
      ctx.arc(0, 0, tile * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      break;
    }

    case 'cracked': {
      ctx.fillStyle = 'rgba(234, 88, 12, 0.18)';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + tile * 0.16, y + tile * 0.22);
      ctx.lineTo(x + tile * 0.48, y + tile * 0.46);
      ctx.lineTo(x + tile * 0.82, y + tile * 0.78);
      ctx.moveTo(x + tile * 0.48, y + tile * 0.46);
      ctx.lineTo(x + tile * 0.72, y + tile * 0.22);
      ctx.stroke();
      break;
    }

    case 'lava': {
      const lavaGrad = ctx.createRadialGradient(
        x + tile * 0.5,
        y + tile * 0.5,
        tile * 0.08,
        x + tile * 0.5,
        y + tile * 0.5,
        tile * 0.65,
      );
      lavaGrad.addColorStop(0, '#fde047');
      lavaGrad.addColorStop(0.45, '#f97316');
      lavaGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(x, y, tile, tile);
      const bubble = tile * (0.14 + 0.08 * Math.sin(nowSec * 5 + c * 1.7 + r));
      ctx.fillStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.beginPath();
      ctx.arc(x + tile * 0.5, y + tile * 0.5, bubble, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'lava_vent': {
      const cx = x + tile / 2;
      const cy = y + tile / 2;
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = state.lavaTelegraph
        ? '#fde047'
        : 'rgba(249, 115, 22, 0.85)';
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        tile * (state.lavaTelegraph ? 0.26 + 0.06 * Math.sin(nowSec * 16) : 0.2),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      break;
    }

    case 'switch': {
      const cx = x + tile / 2;
      const cy = y + tile / 2;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(x + tile * 0.14, y + tile * 0.14, tile * 0.72, tile * 0.72, 8);
      ctx.fill();
      ctx.fillStyle = state.gatesOpen ? '#10b981' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'gate': {
      if (!state.gatesOpen) {
        const pulse = 0.65 + 0.25 * Math.sin(nowSec * 10);
        ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
        ctx.fillRect(x + 3, y + 3, tile - 6, tile - 6);
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 4, tile - 8, tile - 8);
      } else {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(x + 4, y + 4, tile - 8, tile - 8);
        ctx.setLineDash([]);
      }
      break;
    }

    case 'mine': {
      const blink = Math.sin(nowSec * 6 + c) > 0.3;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = blink ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'oneway_u':
    case 'oneway_d':
    case 'oneway_l':
    case 'oneway_r': {
      ctx.fillStyle = 'rgba(79, 70, 229, 0.32)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, tile - 6, tile - 6, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#e0e7ff';
      ctx.font = `900 ${Math.max(11, Math.floor(tile * 0.42))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const arrow =
        kind === 'oneway_u'
          ? '↑'
          : kind === 'oneway_d'
            ? '↓'
            : kind === 'oneway_l'
              ? '←'
              : '→';
      ctx.fillText(arrow, x + tile / 2, y + tile * 0.52);
      ctx.textBaseline = 'alphabetic';
      break;
    }

    case 'laser_h':
    case 'laser_v': {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, tile - 6, tile - 6, 6);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const hot = state.laserActive || state.laserTelegraph;
      ctx.fillStyle = hot ? '#f43f5e' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * (hot ? 0.28 : 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    default:
      break;
  }
}

export function drawBomberBushCanopy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  nowSec: number,
  seed: number,
): void {
  const sway = Math.sin(nowSec * 2.4 + seed) * tile * 0.025;
  const cx = x + tile / 2 + sway;
  const cy = y + tile / 2;

  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, cy + tile * 0.12, tile * 0.42, tile * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(21, 128, 61, 0.92)';
  ctx.beginPath();
  ctx.arc(cx - tile * 0.14, cy + tile * 0.06, tile * 0.28, 0, Math.PI * 2);
  ctx.arc(cx + tile * 0.15, cy + tile * 0.04, tile * 0.27, 0, Math.PI * 2);
  ctx.arc(cx, cy - tile * 0.1, tile * 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(74, 222, 128, 0.55)';
  ctx.beginPath();
  ctx.arc(cx - tile * 0.08, cy - tile * 0.14, tile * 0.16, 0, Math.PI * 2);
  ctx.arc(cx + tile * 0.14, cy - tile * 0.05, tile * 0.12, 0, Math.PI * 2);
  ctx.fill();
}
