import {
  placeBomb,
  tryKickBomb,
} from '@/lib/minigame/bomber/engineCombat';
import {
  allocEntityId,
  emitBomberEvent,
  getLaserBeamCells,
  getTileAt,
  isTileSolidForEntity,
  moveEntityWithCornerAssist,
  nextBomberRng,
} from '@/lib/minigame/bomber/engineHazards';
import {
  BOMBER_COLS,
  BOMBER_ROWS,
  type BomberDirection,
  type BomberEnemyState,
  type BomberGameState,
  type BomberInputState,
  type BomberPlayerState,
  directionDelta,
  inBounds,
  tileIndex,
} from '@/lib/minigame/bomber/types';

const ALL_DIRS: readonly BomberDirection[] = ['up', 'down', 'left', 'right'];

/**
 * Computes a boolean danger map over the 15x11 grid marking active blasts,
 * armed bomb blast rays, boss telegraphs, lava, and imminent lasers/vents.
 */
export function buildDangerGrid(state: BomberGameState): Uint8Array {
  const danger = new Uint8Array(BOMBER_COLS * BOMBER_ROWS);

  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      const t = getTileAt(state, c, r);
      if (
        t === 'lava' ||
        t === 'mine' ||
        (t === 'lava_vent' && (state.lavaTelegraph || state.lavaActive))
      ) {
        danger[tileIndex(c, r)] = 1;
      }
    }
  }

  if (state.laserTelegraph || state.laserActive) {
    for (const cell of getLaserBeamCells(state)) {
      danger[tileIndex(cell.col, cell.row)] = 1;
    }
  }

  for (const blast of state.blasts) {
    if (inBounds(blast.col, blast.row)) {
      danger[tileIndex(blast.col, blast.row)] = 1;
    }
  }

  for (const bomb of state.bombs) {
    if (bomb.thrown) continue;
    danger[tileIndex(bomb.col, bomb.row)] = 1;
    for (const dir of ALL_DIRS) {
      const { dx, dy } = directionDelta(dir);
      for (let d = 1; d <= bomb.range; d += 1) {
        const tc = bomb.col + dx * d;
        const tr = bomb.row + dy * d;
        if (!inBounds(tc, tr)) break;
        const t = getTileAt(state, tc, tr);
        if (t === 'wall' || t === 'crush') break;
        danger[tileIndex(tc, tr)] = 1;
        if (t === 'brick' && bomb.kind !== 'pierce') break;
      }
    }
  }

  for (const enemy of state.enemies) {
    if (enemy.alive && enemy.bossTelegraph) {
      for (const cell of enemy.bossTelegraph.cells) {
        if (inBounds(cell.col, cell.row)) {
          danger[tileIndex(cell.col, cell.row)] = 1;
        }
      }
    }
  }

  return danger;
}

function findSafeDirection(
  state: BomberGameState,
  startCol: number,
  startRow: number,
  danger: Uint8Array,
  entityId: string,
): BomberDirection | null {
  interface Node {
    col: number;
    row: number;
    firstDir: BomberDirection;
    dist: number;
  }
  const visited = new Set<number>([tileIndex(startCol, startRow)]);
  const queue: Node[] = [];

  for (const dir of ALL_DIRS) {
    const { dx, dy } = directionDelta(dir);
    const nc = startCol + dx;
    const nr = startRow + dy;
    if (
      !inBounds(nc, nr) ||
      isTileSolidForEntity(state, nc, nr, {
        moveDir: dir,
        entityId,
        currentCol: startCol,
        currentRow: startRow,
      })
    ) {
      continue;
    }
    const idx = tileIndex(nc, nr);
    visited.add(idx);
    if (danger[idx] === 0) return dir;
    queue.push({ col: nc, row: nr, firstDir: dir, dist: 1 });
  }

  while (queue.length > 0) {
    const cur = queue.shift();
    if (!cur || cur.dist >= 6) continue;
    for (const dir of ALL_DIRS) {
      const { dx, dy } = directionDelta(dir);
      const nc = cur.col + dx;
      const nr = cur.row + dy;
      if (!inBounds(nc, nr)) continue;
      const idx = tileIndex(nc, nr);
      if (visited.has(idx)) continue;
      if (
        isTileSolidForEntity(state, nc, nr, {
          moveDir: dir,
          entityId,
          currentCol: cur.col,
          currentRow: cur.row,
        })
      ) {
        continue;
      }
      visited.add(idx);
      if (danger[idx] === 0) return cur.firstDir;
      queue.push({
        col: nc,
        row: nr,
        firstDir: cur.firstDir,
        dist: cur.dist + 1,
      });
    }
  }
  return null;
}

export function hasEscapeAfterPlanting(
  state: BomberGameState,
  col: number,
  row: number,
  range: number,
  entityId: string,
): boolean {
  const simDanger = buildDangerGrid(state);
  simDanger[tileIndex(col, row)] = 1;
  for (const dir of ALL_DIRS) {
    const { dx, dy } = directionDelta(dir);
    for (let d = 1; d <= range; d += 1) {
      const tc = col + dx * d;
      const tr = row + dy * d;
      if (!inBounds(tc, tr)) break;
      const t = getTileAt(state, tc, tr);
      if (t === 'wall' || t === 'crush') break;
      simDanger[tileIndex(tc, tr)] = 1;
      if (t === 'brick') break;
    }
  }
  return findSafeDirection(state, col, row, simDanger, entityId) !== null;
}

export function computeBotPlayerInput(
  state: BomberGameState,
  bot: BomberPlayerState,
  danger: Uint8Array,
): BomberInputState {
  const input: BomberInputState = {
    moveDir: null,
    plantBomb: false,
    detonateRemote: false,
    throwBomb: false,
  };
  if (!bot.alive) return input;

  const curIdx = tileIndex(bot.col, bot.row);
  if (danger[curIdx] === 1) {
    input.moveDir = findSafeDirection(state, bot.col, bot.row, danger, bot.id);
    return input;
  }

  // Trigger remote bombs if an enemy/rival is inside their blast line
  if (bot.hasRemote) {
    const myRemote = state.bombs.find(
      (b) => b.ownerId === bot.id && b.kind === 'remote',
    );
    if (myRemote) {
      const hitTarget = state.players.some(
        (p) =>
          p.alive &&
          p.id !== bot.id &&
          ((p.col === myRemote.col &&
            Math.abs(p.row - myRemote.row) <= myRemote.range) ||
            (p.row === myRemote.row &&
              Math.abs(p.col - myRemote.col) <= myRemote.range)),
      );
      if (hitTarget) {
        input.detonateRemote = true;
      }
    }
  }

  // Move toward nearest safe powerup
  const safePowerup = state.visibleItems.find(
    (it) =>
      it.kind !== 'skull' &&
      danger[tileIndex(it.col, it.row)] === 0 &&
      Math.abs(it.col - bot.col) + Math.abs(it.row - bot.row) <= 5,
  );
  if (safePowerup) {
    const dx = safePowerup.col - bot.col;
    const dy = safePowerup.row - bot.row;
    const pref: BomberDirection[] =
      Math.abs(dx) >= Math.abs(dy)
        ? [dx >= 0 ? 'right' : 'left', dy >= 0 ? 'down' : 'up']
        : [dy >= 0 ? 'down' : 'up', dx >= 0 ? 'right' : 'left'];
    for (const d of pref) {
      const delta = directionDelta(d);
      const nc = bot.col + delta.dx;
      const nr = bot.row + delta.dy;
      if (
        inBounds(nc, nr) &&
        danger[tileIndex(nc, nr)] === 0 &&
        !isTileSolidForEntity(state, nc, nr, {
          moveDir: d,
          entityId: bot.id,
          currentCol: bot.col,
          currentRow: bot.row,
        })
      ) {
        input.moveDir = d;
        return input;
      }
    }
  }

  // Check if adjacent to a breakable brick/barrel or rival player
  const nearTarget =
    ALL_DIRS.some((d) => {
      const { dx, dy } = directionDelta(d);
      const t = getTileAt(state, bot.col + dx, bot.row + dy);
      return t === 'brick' || t === 'barrel';
    }) ||
    state.players.some(
      (p) =>
        p.alive &&
        p.id !== bot.id &&
        Math.abs(p.col - bot.col) + Math.abs(p.row - bot.row) <= 2,
    );

  const aggression =
    bot.botDifficulty === 'hard'
      ? 0.25
      : bot.botDifficulty === 'easy'
        ? 0.08
        : 0.16;
  if (
    nearTarget &&
    bot.bombsPlaced < bot.bombsMax &&
    nextBomberRng(state) < aggression &&
    hasEscapeAfterPlanting(state, bot.col, bot.row, bot.flameRange, bot.id)
  ) {
    input.plantBomb = true;
    return input;
  }

  // Choose a safe direction moving toward nearest rival or continuing facing
  const rival = state.players.find((p) => p.alive && p.id !== bot.id);
  const candidates: BomberDirection[] = [];
  if (rival) {
    if (rival.col > bot.col) candidates.push('right');
    if (rival.col < bot.col) candidates.push('left');
    if (rival.row > bot.row) candidates.push('down');
    if (rival.row < bot.row) candidates.push('up');
  }
  candidates.push(bot.facing, ...ALL_DIRS);

  for (const dir of candidates) {
    const { dx, dy } = directionDelta(dir);
    const nc = bot.col + dx;
    const nr = bot.row + dy;
    if (
      inBounds(nc, nr) &&
      danger[tileIndex(nc, nr)] === 0 &&
      !isTileSolidForEntity(state, nc, nr, {
        moveDir: dir,
        entityId: bot.id,
        currentCol: bot.col,
        currentRow: bot.row,
      })
    ) {
      input.moveDir = dir;
      break;
    }
  }
  return input;
}

export function stepEnemyAi(
  state: BomberGameState,
  enemy: BomberEnemyState,
  dtSec: number,
  danger: Uint8Array,
): void {
  if (!enemy.alive) return;
  if (enemy.invulnTimer > 0) {
    enemy.invulnTimer = Math.max(0, enemy.invulnTimer - dtSec);
  }
  if (enemy.portalCooldown > 0) {
    enemy.portalCooldown = Math.max(0, enemy.portalCooldown - dtSec);
  }
  if (enemy.freezeTimer > 0) {
    enemy.freezeTimer = Math.max(0, enemy.freezeTimer - dtSec);
    return;
  }
  if (enemy.panicTimer > 0) {
    enemy.panicTimer = Math.max(0, enemy.panicTimer - dtSec);
  }

  // Boss telegraphed special attacks
  if (enemy.isBoss) {
    stepBossAttacks(state, enemy, dtSec);
  }

  const target = state.players.find((p) => p.alive) ?? null;
  const ghostPhase = enemy.kind === 'ghost';

  // UNO Reverse Panic: flee away from player!
  if (enemy.panicTimer > 0 && target) {
    const fleeDirs: BomberDirection[] = [];
    if (enemy.col >= target.col) fleeDirs.push('right');
    else fleeDirs.push('left');
    if (enemy.row >= target.row) fleeDirs.push('down');
    else fleeDirs.push('up');
    fleeDirs.push(...ALL_DIRS);
    for (const dir of fleeDirs) {
      const { dx, dy } = directionDelta(dir);
      if (
        !isTileSolidForEntity(state, enemy.col + dx, enemy.row + dy, {
          moveDir: dir,
          ghostPhase,
        })
      ) {
        enemy.moveDir = dir;
        enemy.facing = dir;
        break;
      }
    }
    moveEntityWithCornerAssist(state, enemy, enemy.moveDir, enemy.speed * 1.25, dtSec, {
      ghostPhase,
    });
    return;
  }

  // Drone / Hunter drops periodic bombs
  if (
    (enemy.kind === 'drone' || enemy.kind === 'hunter') &&
    enemy.bossActionTimer <= 0
  ) {
    enemy.bossActionTimer = enemy.kind === 'hunter' ? 3.6 : 4.8;
    const occupied = state.bombs.some(
      (b) => b.col === enemy.col && b.row === enemy.row,
    );
    if (!occupied && target && Math.hypot(target.x - enemy.x, target.y - enemy.y) < 5.5) {
      state.bombs.push({
        id: allocEntityId(state, 'ebomb'),
        ownerId: enemy.id,
        col: enemy.col,
        row: enemy.row,
        x: enemy.col + 0.5,
        y: enemy.row + 0.5,
        fuse: 2.6,
        maxFuse: 2.6,
        range: 2,
        kind: 'boss',
        sliding: null,
        thrown: null,
        portalCooldown: 0,
        passableByOwner: true,
      });
    }
  } else if (enemy.kind === 'drone' || enemy.kind === 'hunter') {
    enemy.bossActionTimer -= dtSec;
  }

  enemy.aiTimer -= dtSec;
  if (enemy.aiTimer <= 0) {
    enemy.aiTimer = enemy.isBoss ? 0.55 : 0.75;
    const openDirs = ALL_DIRS.filter((dir) => {
      const { dx, dy } = directionDelta(dir);
      const nc = enemy.col + dx;
      const nr = enemy.row + dy;
      if (
        isTileSolidForEntity(state, nc, nr, {
          moveDir: dir,
          ghostPhase,
          ignoreBombs: enemy.kind === 'gremlin',
        })
      ) {
        return false;
      }
      if (
        (enemy.kind === 'hunter' || enemy.isBoss) &&
        danger[tileIndex(nc, nr)] === 1
      ) {
        return false;
      }
      return true;
    });

    if (openDirs.length > 0) {
      if (
        target &&
        (enemy.kind === 'knight' ||
          enemy.kind === 'hunter' ||
          enemy.kind === 'bug_red' ||
          enemy.isBoss ||
          nextBomberRng(state) < 0.45)
      ) {
        openDirs.sort((a, b) => {
          const da = directionDelta(a);
          const db = directionDelta(b);
          const distA =
            Math.abs(enemy.col + da.dx - target.col) +
            Math.abs(enemy.row + da.dy - target.row);
          const distB =
            Math.abs(enemy.col + db.dx - target.col) +
            Math.abs(enemy.row + db.dy - target.row);
          return distA - distB;
        });
        enemy.moveDir = openDirs[0];
      } else {
        enemy.moveDir =
          openDirs[Math.floor(nextBomberRng(state) * openDirs.length)] ??
          enemy.moveDir;
      }
    }
  }

  enemy.facing = enemy.moveDir;
  const moved = moveEntityWithCornerAssist(
    state,
    enemy,
    enemy.moveDir,
    enemy.speed,
    dtSec,
    {
      ghostPhase,
      onBumpBomb:
        enemy.kind === 'gremlin'
          ? (bomb) => tryKickBomb(state, enemy.id, bomb, enemy.moveDir, true)
          : undefined,
    },
  );
  if (!moved) {
    enemy.aiTimer = 0;
  }
}

function stepBossAttacks(
  state: BomberGameState,
  boss: BomberEnemyState,
  dtSec: number,
): void {
  if (boss.bossTelegraph) {
    boss.bossTelegraph.remaining -= dtSec;
    if (boss.bossTelegraph.remaining <= 0) {
      const cells = boss.bossTelegraph.cells;
      const kind =
        boss.kind === 'boss_friday'
          ? 'laser'
          : boss.kind === 'boss_golem'
            ? 'lava'
            : 'fire';
      for (const c of cells) {
        if (!inBounds(c.col, c.row)) continue;
        const tile = getTileAt(state, c.col, c.row);
        if (tile === 'wall' || tile === 'crush') continue;
        state.blasts.push({
          id: allocEntityId(state, 'bblast'),
          col: c.col,
          row: c.row,
          timer: 0.65,
          maxTimer: 0.65,
          ownerId: boss.id,
          kind,
          isCenter: false,
        });
      }
      emitBomberEvent(state, {
        type: 'boom',
        x: boss.x,
        y: boss.y,
      });
      boss.bossTelegraph = null;
    }
    return;
  }

  boss.bossActionTimer -= dtSec;
  if (boss.bossActionTimer > 0) return;

  const target = state.players.find((p) => p.alive) ?? null;
  const baseCd = boss.bossPhase >= 3 ? 2.4 : boss.bossPhase === 2 ? 3.1 : 3.9;
  boss.bossActionTimer = baseCd;

  const cells: Array<{ col: number; row: number }> = [];
  if (boss.kind === 'boss_golem') {
    // Flame slam 3x3 around target or boss
    const cx = target ? target.col : boss.col;
    const cy = target ? target.row : boss.row;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const c = cx + dc;
        const r = cy + dr;
        if (inBounds(c, r) && getTileAt(state, c, r) !== 'wall') {
          cells.push({ col: c, row: r });
        }
      }
    }
    boss.bossTelegraph = {
      kind: 'flame_slam',
      cells,
      remaining: 1.35,
      maxDuration: 1.35,
    };
  } else if (boss.kind === 'boss_king') {
    // Phase 1: cross-bombs, Phase 2+: portal barrage + kicked mega-bombs
    for (let d = -3; d <= 3; d += 1) {
      if (inBounds(boss.col + d, boss.row)) {
        cells.push({ col: boss.col + d, row: boss.row });
      }
      if (inBounds(boss.col, boss.row + d)) {
        cells.push({ col: boss.col, row: boss.row + d });
      }
    }
    if (boss.bossPhase >= 2) {
      const megaBomb = {
        id: allocEntityId(state, 'kbomb'),
        ownerId: boss.id,
        col: boss.col,
        row: boss.row,
        x: boss.col + 0.5,
        y: boss.row + 0.5,
        fuse: 2.2,
        maxFuse: 2.2,
        range: 3,
        kind: 'boss' as const,
        sliding: {
          dx: boss.facing === 'right' ? 1 : boss.facing === 'left' ? -1 : 0,
          dy: boss.facing === 'down' ? 1 : boss.facing === 'up' ? -1 : 0,
          speed: 6.4,
          kickedBy: boss.id,
          kickedThroughPortal: false,
        },
        thrown: null,
        portalCooldown: 0,
        passableByOwner: true,
      };
      state.bombs.push(megaBomb);
    }
    boss.bossTelegraph = {
      kind: 'portal_barrage',
      cells,
      remaining: 1.25,
      maxDuration: 1.25,
    };
  } else {
    // Boss Friday (Production Outage): cross outage laser lines on player row & col
    const tx = target ? target.col : boss.col;
    const ty = target ? target.row : boss.row;
    for (let c = 1; c < BOMBER_COLS - 1; c += 1) {
      if (getTileAt(state, c, ty) !== 'wall') cells.push({ col: c, row: ty });
    }
    for (let r = 1; r < BOMBER_ROWS - 1; r += 1) {
      if (getTileAt(state, tx, r) !== 'wall') cells.push({ col: tx, row: r });
    }
    boss.bossTelegraph = {
      kind: 'outage_cross',
      cells,
      remaining: 1.35,
      maxDuration: 1.35,
    };
  }

  emitBomberEvent(state, {
    type: 'boss_warn',
    x: boss.x,
    y: boss.y,
    text: `${boss.nameVi} TUNG CHIÊU!`,
    color: '#ef4444',
  });
}

export function placeBotBombDirect(
  state: BomberGameState,
  bot: BomberPlayerState,
): void {
  placeBomb(state, bot);
}
