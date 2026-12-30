import { BOMBER_CHARACTERS } from '@/lib/minigame/bomber/characters';
import { getLaserBeamCells } from '@/lib/minigame/bomber/engineHazards';
import { BOMBER_MAPS } from '@/lib/minigame/bomber/maps';
import {
  type BomberBombState,
  type BomberEnemyState,
  type BomberGameState,
  type BomberPlayerState,
  type BomberPowerUpItem,
  type BomberTileKind,
  BOMBER_COLS,
  BOMBER_ROWS,
  tileIndex,
} from '@/lib/minigame/bomber/types';

import type { BomberParticleSystem } from '@/components/minigame/bomber/BomberParticles';

const POWERUP_VISUALS: Record<
  BomberPowerUpItem['kind'],
  { bg: string; label: string; fg: string }
> = {
  bomb: { bg: '#f59e0b', label: '+B', fg: '#0f172a' },
  flame: { bg: '#ef4444', label: '+F', fg: '#ffffff' },
  speed: { bg: '#0ea5e9', label: 'SPD', fg: '#ffffff' },
  shield: { bg: '#06b6d4', label: 'SHD', fg: '#0f172a' },
  kick: { bg: '#3b82f6', label: 'KCK', fg: '#ffffff' },
  throw: { bg: '#8b5cf6', label: 'THR', fg: '#ffffff' },
  remote: { bg: '#e11d48', label: 'RMT', fg: '#ffffff' },
  pierce: { bg: '#ec4899', label: 'PRC', fg: '#ffffff' },
  ice_bomb: { bg: '#38bdf8', label: 'ICE', fg: '#0f172a' },
  star: { bg: '#facc15', label: 'STR', fg: '#0f172a' },
  skull: { bg: '#581c87', label: 'SKL', fg: '#f5d0fe' },
  bug_shard: { bg: '#10b981', label: '404', fg: '#022c22' },
  phin_coffee: { bg: '#92400e', label: 'CAF', fg: '#fef3c7' },
  rubber_duck: { bg: '#facc15', label: 'DCK', fg: '#422006' },
  kitten_bomb: { bg: '#f97316', label: 'CAT', fg: '#ffffff' },
  uno_reverse: { bg: '#be123c', label: 'UNO', fg: '#ffffff' },
  monopoly_box: { bg: '#059669', label: '200K', fg: '#ffffff' },
  gunny_chicken: { bg: '#0284c7', label: 'GUL', fg: '#ffffff' },
};

export function renderBomberFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: BomberGameState,
  fx: BomberParticleSystem,
  nowSec: number,
): void {
  const palette = BOMBER_MAPS[state.mapId]?.palette ?? BOMBER_MAPS.cafe_plaza.palette;
  const tile = Math.min(width / BOMBER_COLS, height / BOMBER_ROWS);
  const offsetX = (width - tile * BOMBER_COLS) / 2;
  const offsetY = (height - tile * BOMBER_ROWS) / 2;

  ctx.save();
  ctx.fillStyle = palette.bgHex;
  ctx.fillRect(0, 0, width, height);

  if (fx.shakeTime > 0 && fx.shakeIntensity > 0) {
    const mag = fx.shakeIntensity * (fx.shakeTime > 0.1 ? 1 : fx.shakeTime * 10);
    ctx.translate(
      (Math.random() - 0.5) * mag,
      (Math.random() - 0.5) * mag,
    );
  }
  ctx.translate(offsetX, offsetY);

  // 1. Floor + Terrain Tiles
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      const kind = state.grid[tileIndex(c, r)] ?? 'empty';
      const x = c * tile;
      const y = r * tile;
      ctx.fillStyle = (c + r) % 2 === 0 ? palette.floorA : palette.floorB;
      ctx.fillRect(x, y, tile + 0.5, tile + 0.5);
      drawTileOverlay(ctx, x, y, tile, kind, state, c, r, palette, nowSec);
    }
  }

  // 2. Telegraphs (Laser beams, Boss attacks)
  if (state.laserTelegraph) {
    const pulse = 0.25 + 0.3 * Math.abs(Math.sin(nowSec * 14));
    ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
    for (const cell of getLaserBeamCells(state)) {
      ctx.fillRect(cell.col * tile + 2, cell.row * tile + 2, tile - 4, tile - 4);
    }
  }

  for (const enemy of state.enemies) {
    if (!enemy.alive || !enemy.bossTelegraph) continue;
    const pulse = 0.28 + 0.35 * Math.abs(Math.sin(nowSec * 16));
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    for (const cell of enemy.bossTelegraph.cells) {
      ctx.fillRect(cell.col * tile + 2, cell.row * tile + 2, tile - 4, tile - 4);
      ctx.strokeRect(cell.col * tile + 3, cell.row * tile + 3, tile - 6, tile - 6);
    }
  }

  // 3. Visible Power-Ups
  for (const item of state.visibleItems) {
    drawPowerUp(ctx, item, tile, nowSec);
  }

  // 4. Bombs
  for (const bomb of state.bombs) {
    drawBomb(ctx, bomb, tile, nowSec);
  }

  // 5. Blasts
  for (const blast of state.blasts) {
    const alpha = Math.max(0.15, Math.min(1, blast.timer / blast.maxTimer));
    const x = blast.col * tile;
    const y = blast.row * tile;
    let outer = `rgba(249, 115, 22, ${alpha})`;
    let inner = `rgba(254, 240, 138, ${alpha})`;
    if (blast.kind === 'ice') {
      outer = `rgba(56, 189, 248, ${alpha})`;
      inner = `rgba(224, 242, 254, ${alpha})`;
    } else if (blast.kind === 'rainbow') {
      const hue = (nowSec * 360 + (blast.col + blast.row) * 35) % 360;
      outer = `hsla(${hue}, 92%, 58%, ${alpha})`;
      inner = `rgba(255, 255, 255, ${alpha * 0.9})`;
    } else if (blast.kind === 'kitten') {
      outer = `rgba(249, 115, 22, ${alpha})`;
      inner = `rgba(253, 224, 71, ${alpha})`;
    } else if (blast.kind === 'laser') {
      outer = `rgba(244, 63, 94, ${alpha})`;
      inner = `rgba(255, 228, 230, ${alpha})`;
    } else if (blast.kind === 'lava') {
      outer = `rgba(220, 38, 38, ${alpha})`;
      inner = `rgba(251, 146, 60, ${alpha})`;
    } else if (blast.kind === 'pierce') {
      outer = `rgba(236, 72, 153, ${alpha})`;
      inner = `rgba(251, 207, 232, ${alpha})`;
    }
    const pad = tile * (0.1 + (1 - alpha) * 0.12);
    ctx.fillStyle = outer;
    ctx.fillRect(x + pad, y + pad, tile - pad * 2, tile - pad * 2);
    ctx.fillStyle = inner;
    ctx.fillRect(x + pad * 2, y + pad * 2, tile - pad * 4, tile - pad * 4);
  }

  // 6. Enemies & Bosses
  for (const enemy of state.enemies) {
    if (enemy.alive) {
      drawEnemy(ctx, enemy, tile, nowSec);
    }
  }

  // 7. Players (with shields, rubber duck familiar, AFK coffee nap)
  for (const player of state.players) {
    if (player.alive) {
      drawPlayer(ctx, player, tile, nowSec);
    } else if (
      player.selfKills >= 3 ||
      state.easterEggsTriggered.includes('self_deploy_friday')
    ) {
      // Funny "Deploy Thứ 6" tombstone
      const px = player.x * tile;
      const py = player.y * tile;
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(px - tile * 0.28, py - tile * 0.3, tile * 0.56, tile * 0.6, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${Math.max(8, Math.floor(tile * 0.18))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('FRI', px, py + 3);
    }
  }

  // 8. Bush stealth canopies drawn OVER players/enemies
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      if (state.grid[tileIndex(c, r)] === 'bush') {
        const x = c * tile + tile / 2;
        const y = r * tile + tile / 2;
        ctx.fillStyle = 'rgba(22, 163, 74, 0.88)';
        ctx.beginPath();
        ctx.arc(x, y, tile * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.45)';
        ctx.beginPath();
        ctx.arc(x - tile * 0.12, y - tile * 0.12, tile * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 9. Stage 7 atmospheric torchlight vignette
  if (state.torchlightRadius > 0) {
    const hero = state.players.find((p) => !p.isBot && p.alive) ?? state.players[0];
    if (hero) {
      const grad = ctx.createRadialGradient(
        hero.x * tile,
        hero.y * tile,
        tile * 1.4,
        hero.x * tile,
        hero.y * tile,
        tile * state.torchlightRadius,
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.7, 'rgba(15,23,42,0.42)');
      grad.addColorStop(1, 'rgba(2,6,23,0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, BOMBER_COLS * tile, BOMBER_ROWS * tile);
    }
  }

  // 10. Particles & Floating Callout Texts
  for (const p of fx.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    const px = p.x * tile;
    const py = p.y * tile;
    const sz = p.size * tile;
    if (p.shape === 'confetti') {
      ctx.fillRect(px - sz / 2, py - sz / 2, sz * 1.2, sz * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(px, py, sz * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  for (const txt of fx.texts) {
    const alpha = Math.max(0, Math.min(1, txt.life / (txt.maxLife * 0.5)));
    ctx.globalAlpha = alpha;
    const fontSize = Math.max(11, Math.round(tile * 0.34 * txt.scale));
    ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.strokeText(txt.text, txt.x * tile, txt.y * tile);
    ctx.fillStyle = txt.color;
    ctx.fillText(txt.text, txt.x * tile, txt.y * tile);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawTileOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  kind: BomberTileKind,
  state: BomberGameState,
  c: number,
  r: number,
  palette: (typeof BOMBER_MAPS)['cafe_plaza']['palette'],
  nowSec: number,
): void {
  switch (kind) {
    case 'wall':
    case 'crush': {
      ctx.fillStyle = kind === 'crush' ? '#dc2626' : palette.wallSide;
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = kind === 'crush' ? '#f87171' : palette.wallTop;
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 6);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, tile - 5, tile - 7);
      break;
    }
    case 'brick': {
      ctx.fillStyle = palette.brickTrim;
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      ctx.fillStyle = palette.brickTop;
      ctx.fillRect(x + 3, y + 3, tile - 6, tile - 8);
      const tag = state.crateTags[`${c},${r}`];
      if (tag) {
        ctx.fillStyle = '#ecfdf5';
        ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.26))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(tag, x + tile / 2, y + tile * 0.6);
      } else {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.moveTo(x + 3, y + tile * 0.48);
        ctx.lineTo(x + tile - 3, y + tile * 0.48);
        ctx.stroke();
      }
      break;
    }
    case 'barrel': {
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.roundRect(x + tile * 0.14, y + tile * 0.1, tile * 0.72, tile * 0.8, 6);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x + tile * 0.16, y + tile * 0.42, tile * 0.68, tile * 0.16);
      ctx.fillStyle = '#111827';
      ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.2))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('TNT', x + tile / 2, y + tile * 0.56);
      break;
    }
    case 'ice': {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.beginPath();
      ctx.moveTo(x + tile * 0.2, y + tile * 0.35);
      ctx.lineTo(x + tile * 0.5, y + tile * 0.2);
      ctx.stroke();
      break;
    }
    case 'conveyor_u':
    case 'conveyor_d':
    case 'conveyor_l':
    case 'conveyor_r': {
      ctx.fillStyle = 'rgba(234, 179, 8, 0.25)';
      ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      ctx.fillStyle = '#facc15';
      ctx.font = `900 ${Math.max(10, Math.floor(tile * 0.42))}px sans-serif`;
      ctx.textAlign = 'center';
      const arrow =
        kind === 'conveyor_u'
          ? '▲'
          : kind === 'conveyor_d'
            ? '▼'
            : kind === 'conveyor_l'
              ? '◀'
              : '▶';
      ctx.fillText(arrow, x + tile / 2, y + tile * 0.66);
      break;
    }
    case 'portal_a':
    case 'portal_b': {
      const colHex = kind === 'portal_a' ? '#a855f7' : '#22d3ee';
      const pulse = 0.28 + 0.08 * Math.sin(nowSec * 6);
      ctx.strokeStyle = colHex;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = kind === 'portal_a' ? 'rgba(168,85,247,0.32)' : 'rgba(34,211,238,0.32)';
      ctx.fill();
      break;
    }
    case 'cracked': {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + tile * 0.2, y + tile * 0.25);
      ctx.lineTo(x + tile * 0.55, y + tile * 0.5);
      ctx.lineTo(x + tile * 0.8, y + tile * 0.78);
      ctx.stroke();
      break;
    }
    case 'lava': {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y, tile, tile);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(
        x + tile * 0.5,
        y + tile * 0.5,
        tile * (0.22 + 0.08 * Math.sin(nowSec * 5 + c)),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      break;
    }
    case 'lava_vent': {
      ctx.fillStyle = state.lavaTelegraph
        ? 'rgba(251, 146, 60, 0.75)'
        : 'rgba(153, 27, 27, 0.75)';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'switch': {
      ctx.fillStyle = state.gatesOpen ? '#10b981' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    case 'gate': {
      if (!state.gatesOpen) {
        ctx.fillStyle = 'rgba(244, 63, 94, 0.72)';
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      } else {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
        ctx.strokeRect(x + 3, y + 3, tile - 6, tile - 6);
      }
      break;
    }
    case 'mine': {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'oneway_u':
    case 'oneway_d':
    case 'oneway_l':
    case 'oneway_r': {
      ctx.fillStyle = 'rgba(99, 102, 241, 0.28)';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.fillStyle = '#c7d2fe';
      ctx.font = `900 ${Math.max(10, Math.floor(tile * 0.38))}px sans-serif`;
      ctx.textAlign = 'center';
      const arrow =
        kind === 'oneway_u'
          ? '↑'
          : kind === 'oneway_d'
            ? '↓'
            : kind === 'oneway_l'
              ? '←'
              : '→';
      ctx.fillText(arrow, x + tile / 2, y + tile * 0.64);
      break;
    }
    case 'laser_h':
    case 'laser_v': {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.fillStyle = state.laserActive || state.laserTelegraph ? '#f43f5e' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(x + tile / 2, y + tile / 2, tile * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

function drawPowerUp(
  ctx: CanvasRenderingContext2D,
  item: BomberPowerUpItem,
  tile: number,
  nowSec: number,
): void {
  const vis = POWERUP_VISUALS[item.kind] ?? POWERUP_VISUALS.bomb;
  const bob = Math.sin(nowSec * 5 + item.col) * tile * 0.06;
  const x = item.col * tile + tile * 0.16;
  const y = item.row * tile + tile * 0.16 + bob;
  const sz = tile * 0.68;

  ctx.fillStyle = vis.bg;
  ctx.beginPath();
  ctx.roundRect(x, y, sz, sz, 7);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = vis.fg;
  ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.22))}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(vis.label, x + sz / 2, y + sz * 0.64);
}

function drawBomb(
  ctx: CanvasRenderingContext2D,
  bomb: BomberBombState,
  tile: number,
  nowSec: number,
): void {
  const arcLift = bomb.thrown
    ? Math.sin(bomb.thrown.progress * Math.PI) * tile * 1.15
    : 0;
  const cx = bomb.x * tile;
  const cy = bomb.y * tile - arcLift;
  const pulse = 1 + 0.09 * Math.sin(nowSec * (bomb.fuse < 0.8 ? 22 : 9));
  const r = tile * 0.34 * pulse;

  if (bomb.thrown?.isChicken) {
    // Angry Gunny Chicken Grenade!
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx - 3, cy - r - 4, 6, 5);
    return;
  }

  ctx.fillStyle =
    bomb.kind === 'ice'
      ? '#0284c7'
      : bomb.kind === 'kitten'
        ? '#f97316'
        : bomb.kind === 'remote'
          ? '#be123c'
          : bomb.kind === 'pierce'
            ? '#a21caf'
            : '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = bomb.kind === 'kitten' ? '#fef08a' : '#f8fafc';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Kitten ears on Exploding Kitten bomb
  if (bomb.kind === 'kitten') {
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7, cy - r * 0.4);
    ctx.lineTo(cx - r * 0.35, cy - r * 1.25);
    ctx.lineTo(cx - r * 0.05, cy - r * 0.7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.7, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.35, cy - r * 1.25);
    ctx.lineTo(cx + r * 0.05, cy - r * 0.7);
    ctx.fill();
  }

  // Glowing spark on fuse
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx + r * 0.45, cy - r * 0.78, tile * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: BomberPlayerState,
  tile: number,
  nowSec: number,
): void {
  if (player.invulnTimer > 0 && Math.floor(nowSec * 14) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }
  const spec = BOMBER_CHARACTERS[player.characterId] ?? BOMBER_CHARACTERS.classic;
  const cx = player.x * tile;
  const cy = player.y * tile;

  // Rubber Duck familiar trailing beside player!
  if (player.duckFamiliar) {
    const dx = cx - tile * 0.38;
    const dy = cy + tile * 0.22 + Math.sin(nowSec * 8) * 2;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(dx, dy, tile * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(dx + tile * 0.1, dy - 1, tile * 0.1, tile * 0.07);
  }

  // Shield aura
  if (player.hasShield) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body & Helmet
  ctx.fillStyle = spec.bodyHex;
  ctx.beginPath();
  ctx.roundRect(cx - tile * 0.28, cy - tile * 0.06, tile * 0.56, tile * 0.42, 7);
  ctx.fill();

  ctx.fillStyle = spec.helmetHex;
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.14, tile * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = spec.accentHex;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Visor / eyes
  ctx.fillStyle = spec.visorHex;
  ctx.fillRect(cx - tile * 0.16, cy - tile * 0.2, tile * 0.32, tile * 0.13);

  // AFK Coffee Nap animation (Zzz... + tiny trotting duck)
  if (player.afkNapTriggered && player.afkTimer >= 15) {
    ctx.fillStyle = '#c7d2fe';
    ctx.font = `900 ${Math.max(10, Math.floor(tile * 0.28))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Zzz...', cx, cy - tile * 0.5 - Math.sin(nowSec * 3) * 3);
  }

  // Name tag for bots / online rivals
  if (player.isBot) {
    ctx.fillStyle = 'rgba(2,6,23,0.75)';
    ctx.fillRect(cx - tile * 0.45, cy - tile * 0.62, tile * 0.9, tile * 0.22);
    ctx.fillStyle = '#fde68a';
    ctx.font = `700 ${Math.max(8, Math.floor(tile * 0.16))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(player.displayName.slice(0, 8), cx, cy - tile * 0.46);
  }
  ctx.globalAlpha = 1;
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: BomberEnemyState,
  tile: number,
  nowSec: number,
): void {
  const cx = enemy.x * tile;
  const cy = enemy.y * tile;
  const radius = enemy.isBoss ? tile * 0.46 : tile * 0.33;

  const colorMap: Record<BomberEnemyState['kind'], string> = {
    slime: '#84cc16',
    frost_slime: '#38bdf8',
    ghost: '#c084fc',
    gremlin: '#f97316',
    knight: '#94a3b8',
    drone: '#06b6d4',
    hunter: '#ec4899',
    bug_red: '#ef4444',
    mem_leak: '#10b981',
    boss_golem: '#ea580c',
    boss_king: '#dc2626',
    boss_friday: '#059669',
  };

  ctx.save();
  if (enemy.kind === 'ghost') {
    ctx.globalAlpha = 0.78;
  }
  ctx.fillStyle = enemy.freezeTimer > 0 ? '#7dd3fc' : colorMap[enemy.kind];
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = enemy.isBoss ? '#fde047' : '#0f172a';
  ctx.lineWidth = enemy.isBoss ? 3 : 1.6;
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - radius * 0.3, cy - radius * 0.15, radius * 0.2, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.3, cy - radius * 0.15, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx - radius * 0.3, cy - radius * 0.15, radius * 0.09, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.3, cy - radius * 0.15, radius * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // UNO Reverse Panic "!" icon
  if (enemy.panicTimer > 0) {
    ctx.fillStyle = '#f43f5e';
    ctx.font = `900 ${Math.max(12, Math.floor(tile * 0.38))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', cx, cy - radius - 4 - Math.abs(Math.sin(nowSec * 10)) * 4);
  }

  // Boss or multi-HP enemy health bar
  if (enemy.maxHp > 1) {
    const bw = tile * (enemy.isBoss ? 1.05 : 0.72);
    const bh = 5;
    const bx = cx - bw / 2;
    const by = cy - radius - 9;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = enemy.isBoss ? '#ef4444' : '#f59e0b';
    ctx.fillRect(bx + 1, by + 1, (bw - 2) * (enemy.hp / enemy.maxHp), bh - 2);
  }
  ctx.restore();
}
