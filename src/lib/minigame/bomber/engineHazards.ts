import { BOMBER_EASTER_EGG_BY_ID } from '@/lib/minigame/bomber/easterEggs';
import {
  type BomberBombState,
  type BomberDirection,
  type BomberEasterEggId,
  type BomberFxEvent,
  type BomberGameState,
  type BomberPlayerState,
  type BomberTileKind,
  BOMBER_COLS,
  BOMBER_ROWS,
  directionDelta,
  inBounds,
  tileIndex,
} from '@/lib/minigame/bomber/types';

export function nextBomberRng(state: BomberGameState): number {
  let x = state.rngState | 0;
  x = (x + 0x6d2b79f5) | 0;
  let t = Math.imul(x ^ (x >>> 15), 1 | x);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  state.rngState = x;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function allocEntityId(state: BomberGameState, prefix: string): string {
  state.nextEntityId += 1;
  return `${prefix}-${state.nextEntityId}`;
}

export function emitBomberEvent(
  state: BomberGameState,
  evt: Omit<BomberFxEvent, 'seq'>,
): void {
  state.eventSeq += 1;
  state.events.push({ seq: state.eventSeq, ...evt });
  if (state.events.length > 64) {
    state.events.splice(0, state.events.length - 64);
  }
}

export function triggerEasterEggInMatch(
  state: BomberGameState,
  eggId: BomberEasterEggId,
  player: BomberPlayerState | null,
  x: number,
  y: number,
  customText?: string,
): boolean {
  const already = state.easterEggsTriggered.includes(eggId);
  const spec = BOMBER_EASTER_EGG_BY_ID[eggId];
  if (!already) {
    state.easterEggsTriggered.push(eggId);
    if (player) {
      player.score += spec.bonusPoints;
    }
  }
  emitBomberEvent(state, {
    type: 'egg',
    eggId,
    x,
    y,
    text: customText ?? `${spec.titleVi}!`,
    color: spec.accentHex,
  });
  return !already;
}

export function getTileAt(
  state: BomberGameState,
  col: number,
  row: number,
): BomberTileKind {
  if (!inBounds(col, row)) return 'wall';
  return state.grid[tileIndex(col, row)] ?? 'wall';
}

export function setTileAt(
  state: BomberGameState,
  col: number,
  row: number,
  kind: BomberTileKind,
): void {
  if (!inBounds(col, row)) return;
  state.grid[tileIndex(col, row)] = kind;
}

export function isConveyorTile(kind: BomberTileKind): BomberDirection | null {
  switch (kind) {
    case 'conveyor_u':
      return 'up';
    case 'conveyor_d':
      return 'down';
    case 'conveyor_l':
      return 'left';
    case 'conveyor_r':
      return 'right';
    default:
      return null;
  }
}

export function isOneWayTile(kind: BomberTileKind): BomberDirection | null {
  switch (kind) {
    case 'oneway_u':
      return 'up';
    case 'oneway_d':
      return 'down';
    case 'oneway_l':
      return 'left';
    case 'oneway_r':
      return 'right';
    default:
      return null;
  }
}

export function isTileSolidForEntity(
  state: BomberGameState,
  col: number,
  row: number,
  options?: {
    moveDir?: BomberDirection;
    ghostPhase?: boolean;
    ignoreBombs?: boolean;
    entityId?: string;
    currentCol?: number;
    currentRow?: number;
  },
): boolean {
  if (!inBounds(col, row)) return true;
  const tile = getTileAt(state, col, row);
  if (tile === 'wall' || tile === 'crush' || tile === 'barrel') return true;
  if (tile === 'brick' && !options?.ghostPhase) return true;
  if (tile === 'gate' && !state.gatesOpen) return true;
  if (tile === 'laser_h' || tile === 'laser_v') return true;

  const oneWay = isOneWayTile(tile);
  if (oneWay && options?.moveDir && oneWay !== options.moveDir) {
    return true;
  }

  if (!options?.ignoreBombs) {
    const blockingBomb = state.bombs.find((b) => {
      if (b.thrown) return false;
      if (b.col !== col || b.row !== row) return false;
      if (
        options?.currentCol === col &&
        options?.currentRow === row
      ) {
        return false;
      }
      if (b.passableByOwner && b.ownerId === options?.entityId) {
        return false;
      }
      return true;
    });
    if (blockingBomb) return true;
  }
  return false;
}

export function findPairedPortal(
  state: BomberGameState,
  fromCol: number,
  fromRow: number,
): { col: number; row: number } | null {
  const tile = getTileAt(state, fromCol, fromRow);
  const targetKind: BomberTileKind | null =
    tile === 'portal_a'
      ? 'portal_b'
      : tile === 'portal_b'
        ? 'portal_a'
        : null;
  if (!targetKind) return null;

  let best: { col: number; row: number } | null = null;
  let bestDist = -1;
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      if (c === fromCol && r === fromRow) continue;
      if (getTileAt(state, c, r) === targetKind) {
        const dist = Math.abs(c - fromCol) + Math.abs(r - fromRow);
        if (dist > bestDist) {
          bestDist = dist;
          best = { col: c, row: r };
        }
      }
    }
  }
  return best;
}

const ACTOR_RADIUS = 0.34;
/** How far past the tile center an actor stands when a wall stops it. */
const WALL_REST_OFFSET = 0.5 - ACTOR_RADIUS - 0.001;

/** Stops at the wall face. Never pulls the actor back, which would jitter. */
function restAgainstWall(
  current: number,
  next: number,
  center: number,
  sign: number,
): number {
  const limit = center + sign * WALL_REST_OFFSET;
  return sign > 0
    ? Math.max(current, Math.min(next, limit))
    : Math.min(current, Math.max(next, limit));
}

/**
 * Bots choose again every frame from the tile they stand on. Walking on to the
 * center of that tile first keeps them from flipping back and forth on its edge.
 */
export function commitBotDirection(
  bot: { x: number; y: number; col: number; row: number },
  facing: BomberDirection,
  wanted: BomberDirection | null,
): BomberDirection | null {
  if (!wanted) return null;
  const { dx, dy } = directionDelta(facing);
  const remaining =
    (bot.col + 0.5 - bot.x) * dx + (bot.row + 0.5 - bot.y) * dy;
  return remaining > 0.02 ? facing : wanted;
}

/**
 * Arcade Bomber sub-tile movement with corner-assist sliding.
 * Prevents snagging on pillar corners when slightly misaligned on the perpendicular axis.
 */
export function moveEntityWithCornerAssist(
  state: BomberGameState,
  entity: { id: string; x: number; y: number; col: number; row: number },
  dir: BomberDirection,
  speedTilesPerSec: number,
  dtSec: number,
  options?: {
    ghostPhase?: boolean;
    onBumpBomb?: (bomb: BomberBombState) => boolean;
  },
): boolean {
  const { dx, dy } = directionDelta(dir);
  const step = speedTilesPerSec * dtSec;
  const curCol = Math.floor(entity.x);
  const curRow = Math.floor(entity.y);
  const centerX = curCol + 0.5;
  const centerY = curRow + 0.5;
  const radius = ACTOR_RADIUS;

  let nextX = entity.x + dx * step;
  let nextY = entity.y + dy * step;

  // Gently align perpendicular axis toward lane center for silky corner turns
  if (dx !== 0) {
    const offY = centerY - entity.y;
    const alignStep = Math.min(Math.abs(offY), step * 1.15);
    const probeCol = Math.floor(nextX + dx * radius);
    const blockedStraight = isTileSolidForEntity(state, probeCol, curRow, {
      moveDir: dir,
      ghostPhase: options?.ghostPhase,
      entityId: entity.id,
      currentCol: curCol,
      currentRow: curRow,
    });

    if (blockedStraight) {
      // Check bump-kick on a bomb in probeCol, curRow
      const bombHit = state.bombs.find(
        (b) => !b.thrown && b.col === probeCol && b.row === curRow,
      );
      if (bombHit && options?.onBumpBomb?.(bombHit)) {
        return true;
      }
      // Try corner-assist around pillar into adjacent open row
      if (Math.abs(offY) > 0.08 && Math.abs(offY) < 0.46) {
        const shiftRow = offY > 0 ? curRow - 1 : curRow + 1;
        if (
          !isTileSolidForEntity(state, curCol, shiftRow, {
            ghostPhase: options?.ghostPhase,
            entityId: entity.id,
            currentCol: curCol,
            currentRow: curRow,
          }) &&
          !isTileSolidForEntity(state, probeCol, shiftRow, {
            moveDir: dir,
            ghostPhase: options?.ghostPhase,
            entityId: entity.id,
            currentCol: curCol,
            currentRow: curRow,
          })
        ) {
          entity.y += (offY > 0 ? -1 : 1) * Math.min(step, 0.35);
          entity.col = Math.floor(entity.x);
          entity.row = Math.floor(entity.y);
          return true;
        }
      }
      nextX = restAgainstWall(entity.x, nextX, centerX, dx);
    } else if (Math.abs(offY) > 0.01) {
      nextY = entity.y + Math.sign(offY) * alignStep;
    }
  } else {
    const offX = centerX - entity.x;
    const alignStep = Math.min(Math.abs(offX), step * 1.15);
    const probeRow = Math.floor(nextY + dy * radius);
    const blockedStraight = isTileSolidForEntity(state, curCol, probeRow, {
      moveDir: dir,
      ghostPhase: options?.ghostPhase,
      entityId: entity.id,
      currentCol: curCol,
      currentRow: curRow,
    });

    if (blockedStraight) {
      const bombHit = state.bombs.find(
        (b) => !b.thrown && b.col === curCol && b.row === probeRow,
      );
      if (bombHit && options?.onBumpBomb?.(bombHit)) {
        return true;
      }
      if (Math.abs(offX) > 0.08 && Math.abs(offX) < 0.46) {
        const shiftCol = offX > 0 ? curCol - 1 : curCol + 1;
        if (
          !isTileSolidForEntity(state, shiftCol, curRow, {
            ghostPhase: options?.ghostPhase,
            entityId: entity.id,
            currentCol: curCol,
            currentRow: curRow,
          }) &&
          !isTileSolidForEntity(state, shiftCol, probeRow, {
            moveDir: dir,
            ghostPhase: options?.ghostPhase,
            entityId: entity.id,
            currentCol: curCol,
            currentRow: curRow,
          })
        ) {
          entity.x += (offX > 0 ? -1 : 1) * Math.min(step, 0.35);
          entity.col = Math.floor(entity.x);
          entity.row = Math.floor(entity.y);
          return true;
        }
      }
      nextY = restAgainstWall(entity.y, nextY, centerY, dy);
    } else if (Math.abs(offX) > 0.01) {
      nextX = entity.x + Math.sign(offX) * alignStep;
    }
  }

  const moved =
    Math.abs(nextX - entity.x) > 0.0001 || Math.abs(nextY - entity.y) > 0.0001;
  entity.x = Math.max(0.5, Math.min(BOMBER_COLS - 0.5, nextX));
  entity.y = Math.max(0.5, Math.min(BOMBER_ROWS - 0.5, nextY));
  entity.col = Math.floor(entity.x);
  entity.row = Math.floor(entity.y);
  return moved;
}

const SUDDEN_DEATH_SPIRAL: ReadonlyArray<{ col: number; row: number }> = (() => {
  const cells: Array<{ col: number; row: number }> = [];
  let left = 1;
  let right = BOMBER_COLS - 2;
  let top = 1;
  let bottom = BOMBER_ROWS - 2;
  while (left <= right && top <= bottom) {
    for (let c = left; c <= right; c += 1) cells.push({ col: c, row: top });
    top += 1;
    for (let r = top; r <= bottom; r += 1) cells.push({ col: right, row: r });
    right -= 1;
    if (top <= bottom) {
      for (let c = right; c >= left; c -= 1)
        cells.push({ col: c, row: bottom });
      bottom -= 1;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r -= 1) cells.push({ col: left, row: r });
      left += 1;
    }
  }
  return cells;
})();

export function getLaserBeamCells(
  state: BomberGameState,
): Array<{ col: number; row: number }> {
  const cells: Array<{ col: number; row: number }> = [];
  const seen = new Set<number>();
  const addCell = (c: number, r: number) => {
    const idx = tileIndex(c, r);
    if (!seen.has(idx)) {
      seen.add(idx);
      cells.push({ col: c, row: r });
    }
  };
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      const tile = getTileAt(state, c, r);
      if (tile === 'laser_h') {
        for (const step of [-1, 1]) {
          for (let x = c + step; inBounds(x, r); x += step) {
            const t = getTileAt(state, x, r);
            if (t === 'wall' || t === 'crush' || t === 'brick' || t === 'barrel') {
              break;
            }
            addCell(x, r);
          }
        }
      } else if (tile === 'laser_v') {
        for (const step of [-1, 1]) {
          for (let y = r + step; inBounds(c, y); y += step) {
            const t = getTileAt(state, c, y);
            if (t === 'wall' || t === 'crush' || t === 'brick' || t === 'barrel') {
              break;
            }
            addCell(c, y);
          }
        }
      }
    }
  }
  return cells;
}

export function stepArenaHazards(
  state: BomberGameState,
  dtSec: number,
  onCrushCell: (col: number, row: number) => void,
): void {
  // Periodic lava vent cycle (4.5s safe -> 1.5s telegraph -> 1.5s eruption)
  if (state.grid.includes('lava_vent')) {
    state.lavaCycleTimer = (state.lavaCycleTimer + dtSec) % 7.5;
    state.lavaTelegraph =
      state.lavaCycleTimer >= 4.5 && state.lavaCycleTimer < 6.0;
    const wasActive = state.lavaActive;
    state.lavaActive = state.lavaCycleTimer >= 6.0;
    if (state.lavaActive && !wasActive) {
      for (let r = 0; r < BOMBER_ROWS; r += 1) {
        for (let c = 0; c < BOMBER_COLS; c += 1) {
          if (getTileAt(state, c, r) === 'lava_vent') {
            state.blasts.push({
              id: allocEntityId(state, 'lava'),
              col: c,
              row: r,
              timer: 1.4,
              maxTimer: 1.4,
              ownerId: 'hazard',
              kind: 'lava',
              isCenter: true,
            });
          }
        }
      }
    }
  }

  // Periodic laser emitter cycle (4.0s safe -> 1.3s telegraph -> 1.2s active beam)
  if (state.grid.includes('laser_h') || state.grid.includes('laser_v')) {
    state.laserCycleTimer = (state.laserCycleTimer + dtSec) % 6.5;
    state.laserTelegraph =
      state.laserCycleTimer >= 4.0 && state.laserCycleTimer < 5.3;
    const wasActive = state.laserActive;
    state.laserActive = state.laserCycleTimer >= 5.3;
    if (state.laserActive && !wasActive) {
      emitBomberEvent(state, { type: 'laser' });
      for (const cell of getLaserBeamCells(state)) {
        state.blasts.push({
          id: allocEntityId(state, 'laser'),
          col: cell.col,
          row: cell.row,
          timer: 1.1,
          maxTimer: 1.1,
          ownerId: 'hazard',
          kind: 'laser',
          isCenter: false,
        });
      }
    }
  }

  // Sudden Death shrinking crush walls for AI Battle / Online PvP / Boss Stage 10 Phase 3
  const suddenThreshold =
    state.mode === 'ai_battle' || state.mode === 'online_pvp'
      ? Math.max(45, state.timeLimitSec - 55)
      : state.timeLimitSec - 35;

  const bossEnraged = state.enemies.some(
    (e) => e.alive && e.kind === 'boss_king' && e.bossPhase >= 3,
  );

  if (
    !state.suddenDeathStarted &&
    (state.elapsedSec >= suddenThreshold || bossEnraged)
  ) {
    state.suddenDeathStarted = true;
    emitBomberEvent(state, {
      type: 'sudden_death',
      text: 'SUDDEN DEATH! Tường Đang Thu Hẹp!',
      color: '#ef4444',
    });
  }

  if (state.suddenDeathStarted) {
    state.suddenDeathTimer += dtSec;
    const interval = bossEnraged ? 0.65 : 0.42;
    while (
      state.suddenDeathTimer >= interval &&
      state.suddenDeathStep < SUDDEN_DEATH_SPIRAL.length - 12
    ) {
      state.suddenDeathTimer -= interval;
      const cell = SUDDEN_DEATH_SPIRAL[state.suddenDeathStep];
      state.suddenDeathStep += 1;
      setTileAt(state, cell.col, cell.row, 'crush');
      onCrushCell(cell.col, cell.row);
    }
  }
}

export function stepPlayerTileInteractions(
  state: BomberGameState,
  player: BomberPlayerState,
  prevCol: number,
  prevRow: number,
  dtSec: number,
  onTriggerMine: (col: number, row: number) => void,
  onHazardHit: (player: BomberPlayerState) => void,
): void {
  if (!player.alive) return;

  // Step off cracked floor -> collapses into lava!
  if (
    (prevCol !== player.col || prevRow !== player.row) &&
    getTileAt(state, prevCol, prevRow) === 'cracked'
  ) {
    setTileAt(state, prevCol, prevRow, 'lava');
  }

  const tile = getTileAt(state, player.col, player.row);

  // Switch toggles laser gates
  if (
    tile === 'switch' &&
    (prevCol !== player.col || prevRow !== player.row)
  ) {
    state.gatesOpen = !state.gatesOpen;
    emitBomberEvent(state, {
      type: 'switch',
      x: player.x,
      y: player.y,
      text: state.gatesOpen ? 'MỞ CỔNG LASER!' : 'ĐÓNG CỔNG LASER!',
      color: '#38bdf8',
    });
  }

  // Hidden mine triggers explosion!
  if (tile === 'mine') {
    setTileAt(state, player.col, player.row, 'empty');
    onTriggerMine(player.col, player.row);
  }

  // Lava hazard damage
  if (tile === 'lava' || (tile === 'lava_vent' && state.lavaActive)) {
    onHazardHit(player);
  }

  // Conveyor pushes player smoothly
  const convDir = isConveyorTile(tile);
  if (convDir) {
    moveEntityWithCornerAssist(state, player, convDir, 2.2, dtSec);
  }

  // Portal teleportation
  if (
    (tile === 'portal_a' || tile === 'portal_b') &&
    player.portalCooldown <= 0
  ) {
    const dest = findPairedPortal(state, player.col, player.row);
    if (dest) {
      player.x = dest.col + 0.5;
      player.y = dest.row + 0.5;
      player.col = dest.col;
      player.row = dest.row;
      player.portalCooldown = 1.1;
      emitBomberEvent(state, {
        type: 'portal',
        x: player.x,
        y: player.y,
        color: '#c084fc',
      });
    }
  }

  // Cursed Skull transfer on touching another player
  if (player.skullCurse && player.skullTimer > 0) {
    for (const other of state.players) {
      if (other.id === player.id || !other.alive || other.skullCurse) continue;
      const dist = Math.hypot(other.x - player.x, other.y - player.y);
      if (dist < 0.65) {
        other.skullCurse = player.skullCurse;
        other.skullTimer = Math.max(4, player.skullTimer);
        player.skullCurse = null;
        player.skullTimer = 0;
        emitBomberEvent(state, {
          type: 'pickup',
          x: other.x,
          y: other.y,
          text: 'TRUYỀN LỜI NGUYỀN!',
          color: '#a855f7',
        });
        break;
      }
    }
  }
}
