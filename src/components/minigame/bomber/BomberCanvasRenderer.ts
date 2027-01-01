import { BOMBER_CHARACTERS } from '@/lib/minigame/bomber/characters';
import { getLaserBeamCells } from '@/lib/minigame/bomber/engineHazards';
import { BOMBER_MAPS } from '@/lib/minigame/bomber/maps';
import {
  BOMBER_COLS,
  BOMBER_ROWS,
  type BomberBombState,
  type BomberEnemyState,
  type BomberGameState,
  type BomberPlayerState,
  type BomberPowerUpItem,
  tileIndex,
} from '@/lib/minigame/bomber/types';

import type { BomberParticleSystem } from '@/components/minigame/bomber/BomberParticles';
import {
  getBomberCharacterSprite,
  getBomberEnemySprite,
} from '@/components/minigame/bomber/BomberSpriteAtlas';
import {
  drawBomberArenaBackdrop,
  drawBomberBushCanopy,
  drawBomberFloorShadows,
  drawBomberTile25D,
} from '@/components/minigame/bomber/BomberTilePainter';

const POWERUP_VISUALS: Record<
  BomberPowerUpItem['kind'],
  { bg: string; glow: string; label: string; fg: string }
> = {
  bomb: { bg: '#d97706', glow: '#fef08a', label: '+B', fg: '#0f172a' },
  flame: { bg: '#ef4444', glow: '#fca5a5', label: '+F', fg: '#ffffff' },
  speed: { bg: '#0ea5e9', glow: '#7dd3fc', label: 'SPD', fg: '#ffffff' },
  shield: { bg: '#06b6d4', glow: '#a5f3fc', label: 'SHD', fg: '#0f172a' },
  kick: { bg: '#3b82f6', glow: '#93c5fd', label: 'KCK', fg: '#ffffff' },
  throw: { bg: '#8b5cf6', glow: '#ddd6fe', label: 'THR', fg: '#ffffff' },
  remote: { bg: '#e11d48', glow: '#fda4af', label: 'RMT', fg: '#ffffff' },
  pierce: { bg: '#ec4899', glow: '#f9a8d4', label: 'PRC', fg: '#ffffff' },
  ice_bomb: { bg: '#38bdf8', glow: '#e0f2fe', label: 'ICE', fg: '#0f172a' },
  star: { bg: '#facc15', glow: '#fef9c3', label: 'STR', fg: '#0f172a' },
  skull: { bg: '#6b21a8', glow: '#e879f9', label: 'SKL', fg: '#f5d0fe' },
  bug_shard: { bg: '#10b981', glow: '#6ee7b7', label: '404', fg: '#022c22' },
  phin_coffee: { bg: '#92400e', glow: '#fcd34d', label: 'CAF', fg: '#fef3c7' },
  rubber_duck: { bg: '#facc15', glow: '#fef08a', label: 'DCK', fg: '#422006' },
  kitten_bomb: { bg: '#f97316', glow: '#fed7aa', label: 'CAT', fg: '#ffffff' },
  uno_reverse: { bg: '#be123c', glow: '#fda4af', label: 'UNO', fg: '#ffffff' },
  monopoly_box: { bg: '#059669', glow: '#6ee7b7', label: '200K', fg: '#ffffff' },
  gunny_chicken: { bg: '#0284c7', glow: '#7dd3fc', label: 'GUL', fg: '#ffffff' },
};

const ENEMY_FALLBACK_COLORS: Record<BomberEnemyState['kind'], string> = {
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

export function renderBomberFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: BomberGameState,
  fx: BomberParticleSystem,
  nowSec: number,
): void {
  const palette =
    BOMBER_MAPS[state.mapId]?.palette ?? BOMBER_MAPS.cafe_plaza.palette;
  const tile = Math.min(width / BOMBER_COLS, height / BOMBER_ROWS);
  const boardW = tile * BOMBER_COLS;
  const boardH = tile * BOMBER_ROWS;
  const offsetX = (width - boardW) / 2;
  const offsetY = (height - boardH) / 2;

  ctx.save();
  ctx.fillStyle = palette.bgHex;
  ctx.fillRect(0, 0, width, height);

  if (fx.shakeTime > 0 && fx.shakeIntensity > 0) {
    const mag = fx.shakeIntensity * (fx.shakeTime > 0.1 ? 1 : fx.shakeTime * 10);
    ctx.translate(
      Math.sin(nowSec * 90) * mag * 0.5,
      Math.cos(nowSec * 110) * mag * 0.5,
    );
  }
  ctx.translate(offsetX, offsetY);

  // 1. Lush Illustrated Arena Backdrop + Subtle Grid Depth
  drawBomberArenaBackdrop(ctx, boardW, boardH, tile, state, palette, nowSec);

  // 2. Fading Scorch Floor Decals from previous blasts
  for (const sc of fx.scorches) {
    const alpha = Math.min(0.42, (sc.life / sc.maxLife) * 0.55);
    const sx = sc.x * tile;
    const sy = sc.y * tile;
    const r = sc.radius * tile;
    const g = ctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
    g.addColorStop(0, `rgba(15, 23, 42, ${alpha})`);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Directional Cast Shadows + 2.5D Terrain & Solid Blocks
  drawBomberFloorShadows(ctx, tile, state);
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      const kind = state.grid[tileIndex(c, r)] ?? 'empty';
      if (kind !== 'empty' && kind !== 'bush') {
        drawBomberTile25D(
          ctx,
          c * tile,
          r * tile,
          tile,
          kind,
          state,
          c,
          r,
          palette,
          nowSec,
        );
      }
    }
  }

  // 4. Danger Telegraphs (Lasers & Boss Attacks)
  if (state.laserTelegraph) {
    const pulse = 0.25 + 0.34 * Math.abs(Math.sin(nowSec * 14));
    ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
    for (const cell of getLaserBeamCells(state)) {
      ctx.fillRect(cell.col * tile + 2, cell.row * tile + 2, tile - 4, tile - 4);
    }
  }

  for (const enemy of state.enemies) {
    if (!enemy.alive || !enemy.bossTelegraph) continue;
    const pulse = 0.3 + 0.36 * Math.abs(Math.sin(nowSec * 16));
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    for (const cell of enemy.bossTelegraph.cells) {
      ctx.fillRect(cell.col * tile + 2, cell.row * tile + 2, tile - 4, tile - 4);
      ctx.strokeRect(
        cell.col * tile + 3,
        cell.row * tile + 3,
        tile - 6,
        tile - 6,
      );
    }
  }

  // 5. Gleaming Animated Power-Up Orbs
  for (const item of state.visibleItems) {
    drawPowerUp(ctx, item, tile, nowSec);
  }

  // 6. Volumetric Bombs with Floor Danger Glow & Sparking Fuses
  for (const bomb of state.bombs) {
    drawBomb(ctx, bomb, tile, nowSec);
  }

  // 7. Multi-Layer Plasma & Elemental Explosion Beams
  drawBlasts(ctx, state, tile, nowSec);

  // 8. Expanding Shockwave Rings
  for (const sw of fx.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.82;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(2, tile * 0.1 * alpha);
    ctx.beginPath();
    ctx.arc(sw.x * tile, sw.y * tile, sw.radius * tile, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Depth-Sorted 2D Illustrated Actors (Enemies, Bosses & Human Bomber Heroes)
  interface DepthActor {
    y: number;
    draw: () => void;
  }
  const actors: DepthActor[] = [];

  for (const enemy of state.enemies) {
    if (enemy.alive) {
      actors.push({
        y: enemy.y,
        draw: () => drawEnemy(ctx, enemy, tile, nowSec),
      });
    }
  }

  for (const player of state.players) {
    if (player.alive) {
      actors.push({
        y: player.y,
        draw: () => drawPlayer(ctx, player, tile, nowSec),
      });
    } else if (
      player.selfKills >= 3 ||
      state.easterEggsTriggered.includes('self_deploy_friday')
    ) {
      actors.push({
        y: player.y,
        draw: () => drawFridayTombstone(ctx, player, tile),
      });
    }
  }

  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) {
    actor.draw();
  }

  // 10. Stealth Bush Canopies Drawn OVER Actors
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      if (state.grid[tileIndex(c, r)] === 'bush') {
        drawBomberBushCanopy(ctx, c * tile, r * tile, tile, nowSec, c * 11 + r);
      }
    }
  }

  // 11. Subtle Biome Ambient Atmosphere Particles
  for (const m of fx.ambient) {
    const twinkle = 0.55 + 0.45 * Math.sin(m.phase);
    ctx.globalAlpha = m.alpha * twinkle;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(m.x * tile, m.y * tile, m.size * tile, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 12. Stage 7 Atmospheric Torchlight Vignette
  if (state.torchlightRadius > 0) {
    const hero =
      state.players.find((p) => !p.isBot && p.alive) ?? state.players[0];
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
      grad.addColorStop(0.68, 'rgba(15,23,42,0.44)');
      grad.addColorStop(1, 'rgba(2,6,23,0.82)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, boardW, boardH);
    }
  }

  // 13. Impact Particles (Sparks, Debris Splinters, Confetti) & Floating Callouts
  for (const p of fx.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x * tile, p.y * tile);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    const sz = p.size * tile;
    if (p.shape === 'confetti' || p.shape === 'debris') {
      ctx.fillRect(-sz * 0.65, -sz * 0.4, sz * 1.3, sz * 0.8);
    } else if (p.shape === 'spark') {
      ctx.fillRect(-sz * 0.9, -sz * 0.25, sz * 1.8, sz * 0.5);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const txt of fx.texts) {
    const alpha = Math.max(0, Math.min(1, txt.life / (txt.maxLife * 0.5)));
    ctx.globalAlpha = alpha;
    const fontSize = Math.max(11, Math.round(tile * 0.34 * txt.scale));
    ctx.font = `900 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.strokeText(txt.text, txt.x * tile, txt.y * tile);
    ctx.fillStyle = txt.color;
    ctx.fillText(txt.text, txt.x * tile, txt.y * tile);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawBlasts(
  ctx: CanvasRenderingContext2D,
  state: BomberGameState,
  tile: number,
  nowSec: number,
): void {
  for (const blast of state.blasts) {
    const alpha = Math.max(0.18, Math.min(1, blast.timer / blast.maxTimer));
    const cx = blast.col * tile + tile / 2;
    const cy = blast.row * tile + tile / 2;

    let glowHex = `rgba(249, 115, 22, ${alpha * 0.45})`;
    let outerHex = `rgba(239, 68, 68, ${alpha * 0.92})`;
    let midHex = `rgba(251, 191, 36, ${alpha * 0.96})`;
    const coreHex = `rgba(255, 255, 255, ${alpha * 0.95})`;

    if (blast.kind === 'ice') {
      glowHex = `rgba(56, 189, 248, ${alpha * 0.5})`;
      outerHex = `rgba(2, 132, 199, ${alpha * 0.92})`;
      midHex = `rgba(125, 211, 252, ${alpha * 0.95})`;
    } else if (blast.kind === 'rainbow') {
      const hue = (nowSec * 360 + (blast.col + blast.row) * 35) % 360;
      glowHex = `hsla(${hue}, 95%, 60%, ${alpha * 0.48})`;
      outerHex = `hsla(${hue}, 92%, 52%, ${alpha * 0.92})`;
      midHex = `hsla(${(hue + 40) % 360}, 95%, 72%, ${alpha * 0.95})`;
    } else if (blast.kind === 'laser') {
      glowHex = `rgba(244, 63, 94, ${alpha * 0.5})`;
      outerHex = `rgba(225, 29, 72, ${alpha * 0.92})`;
      midHex = `rgba(251, 113, 133, ${alpha * 0.96})`;
    } else if (blast.kind === 'pierce') {
      glowHex = `rgba(236, 72, 153, ${alpha * 0.48})`;
      outerHex = `rgba(190, 24, 93, ${alpha * 0.92})`;
      midHex = `rgba(244, 114, 182, ${alpha * 0.96})`;
    } else if (blast.kind === 'lava') {
      glowHex = `rgba(220, 38, 38, ${alpha * 0.5})`;
      outerHex = `rgba(185, 28, 28, ${alpha * 0.92})`;
      midHex = `rgba(249, 115, 22, ${alpha * 0.95})`;
    }

    // Volumetric outer radial glow
    const rad = ctx.createRadialGradient(cx, cy, tile * 0.08, cx, cy, tile * 0.72);
    rad.addColorStop(0, glowHex);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Multi-layered plasma flame block
    const pad = tile * (0.06 + (1 - alpha) * 0.12);
    ctx.fillStyle = outerHex;
    ctx.beginPath();
    ctx.roundRect(
      blast.col * tile + pad,
      blast.row * tile + pad,
      tile - pad * 2,
      tile - pad * 2,
      tile * 0.24,
    );
    ctx.fill();

    const midPad = pad + tile * 0.1;
    ctx.fillStyle = midHex;
    ctx.beginPath();
    ctx.roundRect(
      blast.col * tile + midPad,
      blast.row * tile + midPad,
      tile - midPad * 2,
      tile - midPad * 2,
      tile * 0.2,
    );
    ctx.fill();

    const corePad = midPad + tile * 0.11;
    if (tile - corePad * 2 > 2) {
      ctx.fillStyle = coreHex;
      ctx.beginPath();
      ctx.roundRect(
        blast.col * tile + corePad,
        blast.row * tile + corePad,
        tile - corePad * 2,
        tile - corePad * 2,
        tile * 0.14,
      );
      ctx.fill();
    }
  }
}

function drawPowerUp(
  ctx: CanvasRenderingContext2D,
  item: BomberPowerUpItem,
  tile: number,
  nowSec: number,
): void {
  const vis = POWERUP_VISUALS[item.kind] ?? POWERUP_VISUALS.bomb;
  const bob = Math.sin(nowSec * 5.2 + item.col * 1.3 + item.row) * tile * 0.07;
  const cx = item.col * tile + tile * 0.5;
  const cy = item.row * tile + tile * 0.5 + bob;
  const sz = tile * 0.66;

  // Soft pulsing floor glow
  const glow = ctx.createRadialGradient(
    cx,
    item.row * tile + tile * 0.55,
    tile * 0.05,
    cx,
    item.row * tile + tile * 0.55,
    tile * 0.46,
  );
  glow.addColorStop(0, vis.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = 0.55 + 0.2 * Math.sin(nowSec * 6);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, item.row * tile + tile * 0.55, tile * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glossy badge container
  ctx.fillStyle = vis.bg;
  ctx.beginPath();
  ctx.roundRect(cx - sz / 2, cy - sz / 2, sz, sz, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.roundRect(cx - sz / 2 + 2, cy - sz / 2 + 2, sz - 4, sz * 0.36, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(cx - sz / 2, cy - sz / 2, sz, sz, 9);
  ctx.stroke();

  ctx.fillStyle = vis.fg;
  ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.22))}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(vis.label, cx, cy + 1);
  ctx.textBaseline = 'alphabetic';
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
  const groundY = bomb.y * tile;
  const cy = groundY - arcLift;
  const urgent = bomb.fuse < 0.85;
  const pulse = 1 + (urgent ? 0.13 : 0.08) * Math.sin(nowSec * (urgent ? 24 : 9));
  const r = tile * 0.35 * pulse;

  // Ground shadow + pulsing warning danger halo
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    groundY + tile * 0.25,
    tile * 0.32,
    tile * 0.14,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  const dangerColor =
    bomb.kind === 'ice'
      ? 'rgba(56, 189, 248, 0.45)'
      : urgent
        ? 'rgba(239, 68, 68, 0.55)'
        : 'rgba(251, 146, 60, 0.32)';
  ctx.strokeStyle = dangerColor;
  ctx.lineWidth = urgent ? 2.4 : 1.6;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    groundY + tile * 0.22,
    tile * (0.38 + 0.07 * Math.sin(nowSec * 12)),
    tile * 0.18,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  if (bomb.thrown?.isChicken) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx - 3, cy - r - 4, 6, 5);
    return;
  }

  // 3D Glossy Bomb Sphere
  const baseDark =
    bomb.kind === 'ice'
      ? '#0369a1'
      : bomb.kind === 'kitten'
        ? '#c2410c'
        : bomb.kind === 'remote'
          ? '#9f1239'
          : bomb.kind === 'pierce'
            ? '#86198f'
            : '#0f172a';
  const baseLight =
    bomb.kind === 'ice'
      ? '#7dd3fc'
      : bomb.kind === 'kitten'
        ? '#fb923c'
        : bomb.kind === 'remote'
          ? '#fb7185'
          : bomb.kind === 'pierce'
            ? '#e879f9'
            : '#475569';

  const sphere = ctx.createRadialGradient(
    cx - r * 0.32,
    cy - r * 0.32,
    r * 0.1,
    cx,
    cy,
    r,
  );
  sphere.addColorStop(0, baseLight);
  sphere.addColorStop(0.55, baseDark);
  sphere.addColorStop(1, '#020617');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = urgent ? '#fde047' : 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = urgent ? 2 : 1.4;
  ctx.stroke();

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

  // Fuse cord + sizzling bright spark star
  const sparkX = cx + r * 0.48;
  const sparkY = cy - r * 0.92;
  ctx.strokeStyle = '#d6d3d1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.12, cy - r * 0.85);
  ctx.quadraticCurveTo(cx + r * 0.35, cy - r * 1.2, sparkX, sparkY);
  ctx.stroke();

  const sparkR = tile * (0.11 + 0.05 * Math.abs(Math.sin(nowSec * 28)));
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(sparkX, sparkY, sparkR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(sparkX, sparkY, sparkR * 0.55, 0, Math.PI * 2);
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

  // Rubber Duck familiar waddling beside player
  if (player.duckFamiliar) {
    const dx = cx - tile * 0.42;
    const dy = cy + tile * 0.24 + Math.sin(nowSec * 9) * 2.5;
    ctx.fillStyle = 'rgba(2,6,23,0.4)';
    ctx.beginPath();
    ctx.ellipse(dx, dy + tile * 0.12, tile * 0.14, tile * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(dx, dy, tile * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(dx + tile * 0.09, dy - 1, tile * 0.1, tile * 0.07);
  }

  // Soft elliptical contact shadow + focus aura ring under hero
  ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + tile * 0.34,
    tile * 0.36,
    tile * 0.15,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.strokeStyle = player.isBot ? 'rgba(56, 189, 248, 0.65)' : '#facc15';
  ctx.lineWidth = player.isBot ? 1.6 : 2.2;
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + tile * 0.32,
    tile * 0.4,
    tile * 0.17,
    0,
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  // Animated stride bounce & squash-stretch tied smoothly to movement
  const stride = (player.x + player.y) * Math.PI * 2.1;
  const moveBob = Math.abs(Math.sin(stride)) * tile * 0.11;
  const breathe = 1 + Math.sin(nowSec * 3.8 + cx) * 0.02;
  const squashX = 1 + Math.sin(stride * 2) * 0.04;
  const squashY = (1 / squashX) * breathe;
  const flipX = player.facing === 'left' ? -1 : 1;

  const sprite = getBomberCharacterSprite(player.characterId);
  if (sprite) {
    const drawSize = tile * 1.28;
    ctx.save();
    ctx.translate(cx, cy + tile * 0.32 - moveBob);
    ctx.scale(flipX * squashX, squashY);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize * 0.9, drawSize, drawSize);
    ctx.restore();
  } else {
    // Graceful procedural fallback while sprite loads
    ctx.fillStyle = spec.bodyHex;
    ctx.beginPath();
    ctx.roundRect(cx - tile * 0.28, cy - tile * 0.06, tile * 0.56, tile * 0.42, 7);
    ctx.fill();
    ctx.fillStyle = spec.helmetHex;
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.14, tile * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = spec.visorHex;
    ctx.fillRect(cx - tile * 0.16, cy - tile * 0.2, tile * 0.32, tile * 0.13);
  }

  // Animated protective bubble shield dome
  if (player.hasShield) {
    const shieldPulse = 0.52 + 0.04 * Math.sin(nowSec * 7);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy - tile * 0.06, tile * shieldPulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Caffeine speed trail aura
  if (player.caffeineTimer > 0) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(
      cx,
      cy - tile * 0.05,
      tile * (0.46 + 0.06 * Math.sin(nowSec * 14)),
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  // AFK Coffee Nap
  if (player.afkNapTriggered && player.afkTimer >= 15) {
    ctx.fillStyle = '#e0e7ff';
    ctx.font = `900 ${Math.max(10, Math.floor(tile * 0.28))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Zzz...', cx, cy - tile * 0.72 - Math.sin(nowSec * 3) * 3);
  }

  // Clean pill name tag for bots & rivals
  if (player.isBot) {
    const tag = player.displayName.slice(0, 9);
    const tagW = tile * 0.96;
    const tagH = tile * 0.24;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
    ctx.beginPath();
    ctx.roundRect(cx - tagW / 2, cy - tile * 0.95, tagW, tagH, 5);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = `800 ${Math.max(8, Math.floor(tile * 0.16))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, cx, cy - tile * 0.95 + tagH / 2 + 0.5);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.globalAlpha = 1;
}

function drawFridayTombstone(
  ctx: CanvasRenderingContext2D,
  player: BomberPlayerState,
  tile: number,
): void {
  const px = player.x * tile;
  const py = player.y * tile;
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(px - tile * 0.28, py - tile * 0.3, tile * 0.56, tile * 0.6, 8);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${Math.max(8, Math.floor(tile * 0.18))}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('FRI', px, py + 4);
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: BomberEnemyState,
  tile: number,
  nowSec: number,
): void {
  const cx = enemy.x * tile;
  const cy = enemy.y * tile;
  const isFloat = enemy.kind === 'ghost' || enemy.kind === 'drone';
  const isSlime = enemy.kind === 'slime' || enemy.kind === 'frost_slime';
  const stride = (enemy.x + enemy.y) * Math.PI * 1.9;
  const bob = isFloat
    ? Math.sin(nowSec * 5.2 + cx) * tile * 0.09
    : Math.abs(Math.sin(stride)) * tile * (enemy.isBoss ? 0.07 : 0.09);
  const scaleX = isSlime ? 1 + Math.sin(nowSec * 7 + cx) * 0.07 : 1;
  const scaleY = isSlime ? 1 / scaleX : 1 + Math.sin(nowSec * 3.5 + cy) * 0.025;
  const flipX = enemy.facing === 'left' ? -1 : 1;

  ctx.save();

  // Ground shadow + Boss menacing rage aura ring
  ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + tile * (enemy.isBoss ? 0.42 : 0.32),
    tile * (enemy.isBoss ? 0.54 : 0.34),
    tile * (enemy.isBoss ? 0.2 : 0.14),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  if (enemy.isBoss) {
    const ragePulse = 0.56 + 0.08 * Math.sin(nowSec * 8);
    ctx.strokeStyle = enemy.bossPhase >= 2 ? '#ef4444' : '#facc15';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy + tile * 0.4,
      tile * ragePulse,
      tile * 0.24,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  if (enemy.kind === 'ghost') {
    ctx.globalAlpha = 0.86;
  }
  if (enemy.invulnTimer > 0 && Math.floor(nowSec * 16) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  const sprite = getBomberEnemySprite(enemy.kind);
  if (sprite) {
    const drawSize = tile * (enemy.isBoss ? 1.64 : 1.18);
    ctx.save();
    ctx.translate(cx, cy + tile * (enemy.isBoss ? 0.42 : 0.32) - bob);
    ctx.scale(flipX * scaleX, scaleY);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize * 0.88, drawSize, drawSize);
    ctx.restore();
  } else {
    const radius = enemy.isBoss ? tile * 0.46 : tile * 0.33;
    ctx.fillStyle =
      enemy.freezeTimer > 0
        ? '#7dd3fc'
        : (ENEMY_FALLBACK_COLORS[enemy.kind] ?? '#ef4444');
    ctx.beginPath();
    ctx.arc(cx, cy - bob, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = enemy.isBoss ? '#fde047' : '#0f172a';
    ctx.lineWidth = enemy.isBoss ? 3 : 1.6;
    ctx.stroke();
  }

  ctx.globalAlpha = 1;

  // Frost crystal overlay when frozen by Ice Bomb
  if (enemy.freezeTimer > 0) {
    const sz = tile * (enemy.isBoss ? 0.96 : 0.72);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - sz / 2, cy - sz * 0.65, sz, sz, 8);
    ctx.fill();
    ctx.stroke();
  }

  // UNO Reverse Panic "!" bounce
  if (enemy.panicTimer > 0) {
    ctx.fillStyle = '#f43f5e';
    ctx.font = `900 ${Math.max(13, Math.floor(tile * 0.42))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      '!',
      cx,
      cy - tile * (enemy.isBoss ? 0.95 : 0.65) - Math.abs(Math.sin(nowSec * 10)) * 5,
    );
  }

  // Boss or Multi-HP Segmented Health Bar
  if (enemy.maxHp > 1) {
    const bw = tile * (enemy.isBoss ? 1.24 : 0.76);
    const bh = enemy.isBoss ? 7 : 5;
    const bx = cx - bw / 2;
    const by = cy - tile * (enemy.isBoss ? 1.1 : 0.76);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, bw + 2, bh + 2, 4);
    ctx.fill();
    const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
    ctx.fillStyle = enemy.isBoss ? '#ef4444' : '#d97706';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw * ratio, bh, 3);
    ctx.fill();
  }
  ctx.restore();
}
