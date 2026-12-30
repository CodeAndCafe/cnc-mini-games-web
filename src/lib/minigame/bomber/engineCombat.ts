import {
  allocEntityId,
  emitBomberEvent,
  findPairedPortal,
  getTileAt,
  isConveyorTile,
  isTileSolidForEntity,
  nextBomberRng,
  setTileAt,
  triggerEasterEggInMatch,
} from '@/lib/minigame/bomber/engineHazards';
import {
  type BomberBlastKind,
  type BomberBombKind,
  type BomberBombState,
  type BomberDirection,
  type BomberGameState,
  type BomberPlayerState,
  type BomberPowerUpKind,
  BOMBER_COLS,
  BOMBER_ROWS,
  directionDelta,
  inBounds,
} from '@/lib/minigame/bomber/types';

export {
  damageEnemy,
  damagePlayer,
  spawnBossMinions,
} from '@/lib/minigame/bomber/engineDamage';

const RANDOM_DROP_POOL: readonly BomberPowerUpKind[] = [
  'bomb',
  'flame',
  'speed',
  'shield',
  'kick',
  'throw',
  'remote',
  'pierce',
  'ice_bomb',
  'skull',
];

function coordKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function placeBomb(
  state: BomberGameState,
  player: BomberPlayerState,
): BomberBombState | null {
  if (!player.alive) return null;
  if (player.skullCurse === 'no_bomb') return null;
  if (player.bombsPlaced >= player.bombsMax) return null;

  const col = player.col;
  const row = player.row;
  const occupied = state.bombs.some(
    (b) => !b.thrown && b.col === col && b.row === row,
  );
  if (occupied) return null;

  let kind: BomberBombKind = 'normal';
  if (player.nextBombKitten) {
    kind = 'kitten';
    player.nextBombKitten = false;
    emitBomberEvent(state, {
      type: 'kitten_meow',
      x: col + 0.5,
      y: row + 0.5,
      text: 'MEOW! MÈO NỔ!',
      color: '#f97316',
    });
  } else if (player.hasRemote) {
    kind = 'remote';
  } else if (player.hasIceBomb) {
    kind = 'ice';
  } else if (player.hasPierce) {
    kind = 'pierce';
  }

  const bomb: BomberBombState = {
    id: allocEntityId(state, 'bomb'),
    ownerId: player.id,
    col,
    row,
    x: col + 0.5,
    y: row + 0.5,
    fuse: kind === 'remote' ? 8.0 : 2.35,
    maxFuse: kind === 'remote' ? 8.0 : 2.35,
    range: player.flameRange + (kind === 'kitten' ? 1 : 0),
    kind,
    sliding: null,
    thrown: null,
    portalCooldown: 0,
    passableByOwner: true,
  };

  state.bombs.push(bomb);
  player.bombsPlaced += 1;

  if (player.duckFamiliar) {
    emitBomberEvent(state, {
      type: 'pickup',
      x: player.x,
      y: player.y - 0.35,
      text: 'Quác!',
      color: '#facc15',
    });
  }
  return bomb;
}

export function tryKickBomb(
  state: BomberGameState,
  kickerId: string,
  bomb: BomberBombState,
  dir: BomberDirection,
  forceAllow = false,
): boolean {
  if (bomb.thrown) return false;
  if (!forceAllow) {
    const player = state.players.find((p) => p.id === kickerId);
    if (!player || !player.hasKick) return false;
  }
  const { dx, dy } = directionDelta(dir);
  const nextCol = bomb.col + dx;
  const nextRow = bomb.row + dy;
  if (
    isTileSolidForEntity(state, nextCol, nextRow, {
      moveDir: dir,
      ignoreBombs: false,
    })
  ) {
    return false;
  }
  const onIce = getTileAt(state, bomb.col, bomb.row) === 'ice';
  bomb.sliding = {
    dx,
    dy,
    speed: onIce ? 10.5 : 7.2,
    kickedBy: kickerId,
    kickedThroughPortal: Boolean(
      bomb.kickedThroughPortal || bomb.sliding?.kickedThroughPortal,
    ),
  };
  bomb.passableByOwner = false;
  emitBomberEvent(state, {
    type: 'kick',
    x: bomb.x,
    y: bomb.y,
    color: '#38bdf8',
  });
  return true;
}

export function throwBomb(
  state: BomberGameState,
  player: BomberPlayerState,
): BomberBombState | null {
  if (!player.alive || !player.hasThrow) return null;

  // Find a bomb at player's feet or plant a fresh one to throw
  let bomb =
    state.bombs.find(
      (b) => !b.thrown && b.col === player.col && b.row === player.row,
    ) ?? null;
  if (!bomb) {
    bomb = placeBomb(state, player);
  }
  if (!bomb) return null;

  const { dx, dy } = directionDelta(player.facing);
  let targetCol = player.col;
  let targetRow = player.row;
  for (let dist = 3; dist >= 1; dist -= 1) {
    const c = Math.max(1, Math.min(BOMBER_COLS - 2, player.col + dx * dist));
    const r = Math.max(1, Math.min(BOMBER_ROWS - 2, player.row + dy * dist));
    const tile = getTileAt(state, c, r);
    const hasOtherBomb = state.bombs.some(
      (b) => b.id !== bomb?.id && !b.thrown && b.col === c && b.row === r,
    );
    if (
      tile !== 'wall' &&
      tile !== 'crush' &&
      tile !== 'brick' &&
      tile !== 'barrel' &&
      tile !== 'laser_h' &&
      tile !== 'laser_v' &&
      !(tile === 'gate' && !state.gatesOpen) &&
      !hasOtherBomb
    ) {
      targetCol = c;
      targetRow = r;
      break;
    }
  }

  const isChicken = player.nextThrowChicken || !state.easterEggsTriggered.includes('gunny_chicken_toss');
  player.nextThrowChicken = false;
  bomb.sliding = null;
  bomb.passableByOwner = false;
  bomb.thrown = {
    fromX: bomb.x,
    fromY: bomb.y,
    toX: targetCol + 0.5,
    toY: targetRow + 0.5,
    progress: 0,
    duration: 0.42,
    isChicken,
  };

  if (isChicken) {
    triggerEasterEggInMatch(
      state,
      'gunny_chicken_toss',
      player,
      player.x,
      player.y,
      'PHÁO GÀ GUNNY II BAY CẦU VỒNG!',
    );
    emitBomberEvent(state, {
      type: 'chicken_toss',
      x: bomb.x,
      y: bomb.y,
      color: '#38bdf8',
    });
  } else {
    emitBomberEvent(state, {
      type: 'throw',
      x: bomb.x,
      y: bomb.y,
      color: '#f59e0b',
    });
  }
  return bomb;
}

export function detonateRemoteBombs(
  state: BomberGameState,
  player: BomberPlayerState,
): number {
  const remotes = state.bombs.filter(
    (b) => b.ownerId === player.id && b.kind === 'remote' && !b.thrown,
  );
  let count = 0;
  for (const b of remotes) {
    if (state.bombs.some((live) => live.id === b.id)) {
      count += detonateBombChain(state, b.id);
    }
  }
  return count;
}

function spawnCrateReward(
  state: BomberGameState,
  col: number,
  row: number,
  owner: BomberPlayerState | null,
): void {
  if (owner) {
    owner.cratesBroken += 1;
    owner.score += 35;
  }
  const key = coordKey(col, row);
  delete state.crateTags[key];
  const hidden = state.hiddenItems[key];
  if (hidden) {
    delete state.hiddenItems[key];
    state.visibleItems.push({
      id: allocEntityId(state, 'item'),
      col,
      row,
      kind: hidden,
      ttl: 28,
    });
    return;
  }

  // Random drop chance (~32%, higher for Barista in cafe_plaza)
  const dropChance =
    owner?.characterId === 'barista' && state.mapId === 'cafe_plaza'
      ? 0.4
      : 0.32;
  if (nextBomberRng(state) < dropChance) {
    const idx = Math.floor(nextBomberRng(state) * RANDOM_DROP_POOL.length);
    const kind = RANDOM_DROP_POOL[idx] ?? 'bomb';
    state.visibleItems.push({
      id: allocEntityId(state, 'item'),
      col,
      row,
      kind,
      ttl: 22,
    });
  }
}

export function triggerMineExplosion(
  state: BomberGameState,
  col: number,
  row: number,
): void {
  const cells = [
    { col, row, center: true },
    { col: col + 1, row, center: false },
    { col: col - 1, row, center: false },
    { col, row: row + 1, center: false },
    { col, row: row - 1, center: false },
  ];
  for (const c of cells) {
    if (!inBounds(c.col, c.row)) continue;
    const t = getTileAt(state, c.col, c.row);
    if (t === 'wall' || t === 'crush') continue;
    if (t === 'brick') {
      setTileAt(state, c.col, c.row, 'empty');
      spawnCrateReward(state, c.col, c.row, null);
    }
    state.blasts.push({
      id: allocEntityId(state, 'mine'),
      col: c.col,
      row: c.row,
      originCol: col,
      originRow: row,
      timer: 0.45,
      maxTimer: 0.45,
      ownerId: 'hazard',
      kind: 'fire',
      isCenter: c.center,
    });
  }
  emitBomberEvent(state, {
    type: 'boom',
    x: col + 0.5,
    y: row + 0.5,
    text: 'BẪY MÌN!',
    color: '#ef4444',
  });
}

export function detonateBombChain(
  state: BomberGameState,
  startBombId: string,
): number {
  const startBomb = state.bombs.find((b) => b.id === startBombId);
  if (!startBomb) return 0;

  type ExplosionNode =
    | { kind: 'bomb'; bomb: BomberBombState }
    | {
        kind: 'barrel';
        col: number;
        row: number;
        ownerId: string;
        kickedThroughPortal: boolean;
      };

  const queue: ExplosionNode[] = [{ kind: 'bomb', bomb: startBomb }];
  const triggeredBombIds = new Set<string>([startBomb.id]);
  const triggeredBarrels = new Set<string>();
  let chainCount = 0;
  let primaryOwner: BomberPlayerState | null =
    state.players.find((p) => p.id === startBomb.ownerId) ?? null;

  const pushBlast = (
    col: number,
    row: number,
    originCol: number,
    originRow: number,
    ownerId: string,
    blastKind: BomberBlastKind,
    isCenter: boolean,
    kickedThroughPortal: boolean,
  ) => {
    state.blasts.push({
      id: allocEntityId(state, 'blast'),
      col,
      row,
      originCol,
      originRow,
      timer: 0.48,
      maxTimer: 0.48,
      ownerId,
      kind: blastKind,
      isCenter,
      kickedThroughPortal,
    });

    // Chain-trigger any bomb sitting on this blast cell
    for (const other of state.bombs) {
      if (
        !other.thrown &&
        other.col === col &&
        other.row === row &&
        !triggeredBombIds.has(other.id)
      ) {
        triggeredBombIds.add(other.id);
        queue.push({ kind: 'bomb', bomb: other });
      }
    }

    // Remove unprotected powerups only on non-center fresh cells? Keep recently spawned ones safe
    state.visibleItems = state.visibleItems.filter(
      (it) => !(it.col === col && it.row === row && it.ttl < 21.5),
    );
  };

  while (queue.length > 0) {
    const node = queue.shift();
    if (!node) break;
    chainCount += 1;

    if (node.kind === 'barrel') {
      const { col, row, ownerId, kickedThroughPortal } = node;
      const owner = state.players.find((p) => p.id === ownerId) ?? null;
      setTileAt(state, col, row, 'empty');
      emitBomberEvent(state, {
        type: 'barrel',
        x: col + 0.5,
        y: row + 0.5,
        text: 'THÙNG DẦU 3x3!',
        color: '#f97316',
      });
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const tc = col + dc;
          const tr = row + dr;
          if (!inBounds(tc, tr)) continue;
          const t = getTileAt(state, tc, tr);
          if (t === 'wall' || t === 'crush') continue;
          if (t === 'brick') {
            setTileAt(state, tc, tr, 'empty');
            spawnCrateReward(state, tc, tr, owner);
          } else if (t === 'barrel') {
            const bKey = coordKey(tc, tr);
            if (!triggeredBarrels.has(bKey)) {
              triggeredBarrels.add(bKey);
              queue.push({
                kind: 'barrel',
                col: tc,
                row: tr,
                ownerId,
                kickedThroughPortal,
              });
            }
          }
          pushBlast(
            tc,
            tr,
            col,
            row,
            ownerId,
            state.rainbowTrail ? 'rainbow' : 'fire',
            dc === 0 && dr === 0,
            kickedThroughPortal,
          );
        }
      }
      continue;
    }

    const bomb = node.bomb;
    state.bombs = state.bombs.filter((b) => b.id !== bomb.id);
    const owner = state.players.find((p) => p.id === bomb.ownerId) ?? null;
    if (owner) {
      owner.bombsPlaced = Math.max(0, owner.bombsPlaced - 1);
      if (!primaryOwner) primaryOwner = owner;
    }

    const kickedThroughPortal = Boolean(
      bomb.kickedThroughPortal || bomb.sliding?.kickedThroughPortal,
    );
    const blastKind: BomberBlastKind =
      bomb.kind === 'kitten'
        ? 'kitten'
        : bomb.kind === 'ice'
          ? 'ice'
          : state.rainbowTrail || owner?.characterId === 'golden'
            ? 'rainbow'
            : bomb.kind === 'pierce'
              ? 'pierce'
              : 'fire';

    pushBlast(
      bomb.col,
      bomb.row,
      bomb.col,
      bomb.row,
      bomb.ownerId,
      blastKind,
      true,
      kickedThroughPortal,
    );

    const dirs: ReadonlyArray<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      for (let dist = 1; dist <= bomb.range; dist += 1) {
        const tc = bomb.col + dx * dist;
        const tr = bomb.row + dy * dist;
        if (!inBounds(tc, tr)) break;
        const tile = getTileAt(state, tc, tr);
        if (
          tile === 'wall' ||
          tile === 'crush' ||
          tile === 'laser_h' ||
          tile === 'laser_v' ||
          (tile === 'gate' && !state.gatesOpen)
        ) {
          break;
        }
        if (tile === 'barrel') {
          const bKey = coordKey(tc, tr);
          if (!triggeredBarrels.has(bKey)) {
            triggeredBarrels.add(bKey);
            queue.push({
              kind: 'barrel',
              col: tc,
              row: tr,
              ownerId: bomb.ownerId,
              kickedThroughPortal,
            });
          }
          pushBlast(
            tc,
            tr,
            bomb.col,
            bomb.row,
            bomb.ownerId,
            blastKind,
            false,
            kickedThroughPortal,
          );
          if (bomb.kind !== 'pierce') break;
          continue;
        }
        if (tile === 'brick') {
          setTileAt(state, tc, tr, 'empty');
          spawnCrateReward(state, tc, tr, owner);
          pushBlast(
            tc,
            tr,
            bomb.col,
            bomb.row,
            bomb.ownerId,
            blastKind,
            false,
            kickedThroughPortal,
          );
          if (bomb.kind !== 'pierce') break;
          continue;
        }
        pushBlast(
          tc,
          tr,
          bomb.col,
          bomb.row,
          bomb.ownerId,
          blastKind,
          false,
          kickedThroughPortal,
        );
      }
    }

    // Exploding Kitten bonus diagonal paw-print bursts
    if (bomb.kind === 'kitten') {
      const diag: ReadonlyArray<[number, number]> = [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ];
      for (const [dx, dy] of diag) {
        const tc = bomb.col + dx;
        const tr = bomb.row + dy;
        if (!inBounds(tc, tr)) continue;
        const t = getTileAt(state, tc, tr);
        if (t === 'wall' || t === 'crush') continue;
        if (t === 'brick') {
          setTileAt(state, tc, tr, 'empty');
          spawnCrateReward(state, tc, tr, owner);
        }
        pushBlast(
          tc,
          tr,
          bomb.col,
          bomb.row,
          bomb.ownerId,
          'kitten',
          false,
          kickedThroughPortal,
        );
      }
    }

    emitBomberEvent(state, {
      type: bomb.kind === 'ice' ? 'ice' : 'boom',
      x: bomb.col + 0.5,
      y: bomb.row + 0.5,
      chainCount,
    });
  }

  if (chainCount > state.maxChainThisMatch) {
    state.maxChainThisMatch = chainCount;
  }

  if (chainCount >= 2) {
    if (primaryOwner) {
      primaryOwner.score += chainCount * 120;
    }
    emitBomberEvent(state, {
      type: 'chain',
      x: startBomb.col + 0.5,
      y: startBomb.row + 0.5,
      chainCount,
      text: chainCount >= 5 ? `x${chainCount} DOMINÓ!` : `CHUỖI x${chainCount}!`,
      color: '#fbbf24',
    });
  }

  if (chainCount >= 5) {
    triggerEasterEggInMatch(
      state,
      'domino_oppenheimer',
      primaryOwner,
      startBomb.col + 0.5,
      startBomb.row + 0.5,
      'HIỆU ỨNG DOMINO!',
    );
  }

  return chainCount;
}

export function stepBombs(state: BomberGameState, dtSec: number): void {
  const toDetonate: string[] = [];

  for (const bomb of [...state.bombs]) {
    if (bomb.portalCooldown > 0) {
      bomb.portalCooldown = Math.max(0, bomb.portalCooldown - dtSec);
    }

    // Clear owner passability once owner leaves bomb tile
    if (bomb.passableByOwner) {
      const owner = state.players.find((p) => p.id === bomb.ownerId);
      if (
        !owner ||
        !owner.alive ||
        owner.col !== bomb.col ||
        owner.row !== bomb.row
      ) {
        bomb.passableByOwner = false;
      }
    }

    // Thrown arcing bomb
    if (bomb.thrown) {
      bomb.thrown.progress = Math.min(
        1,
        bomb.thrown.progress + dtSec / bomb.thrown.duration,
      );
      const p = bomb.thrown.progress;
      bomb.x = bomb.thrown.fromX + (bomb.thrown.toX - bomb.thrown.fromX) * p;
      bomb.y = bomb.thrown.fromY + (bomb.thrown.toY - bomb.thrown.fromY) * p;
      if (p >= 1) {
        bomb.col = Math.floor(bomb.x);
        bomb.row = Math.floor(bomb.y);
        bomb.x = bomb.col + 0.5;
        bomb.y = bomb.row + 0.5;
        bomb.thrown = null;
      }
      continue;
    }

    // Conveyor pushes stationary bombs
    const tile = getTileAt(state, bomb.col, bomb.row);
    const convDir = isConveyorTile(tile);
    if (!bomb.sliding && convDir) {
      const { dx, dy } = directionDelta(convDir);
      const nc = bomb.col + dx;
      const nr = bomb.row + dy;
      if (!isTileSolidForEntity(state, nc, nr, { moveDir: convDir })) {
        bomb.sliding = {
          dx,
          dy,
          speed: 3.4,
          kickedBy: bomb.ownerId,
          kickedThroughPortal: false,
        };
      }
    }

    // Sliding bomb movement + Portal teleportation
    if (bomb.sliding) {
      const { dx, dy, speed } = bomb.sliding;
      const nextX = bomb.x + dx * speed * dtSec;
      const nextY = bomb.y + dy * speed * dtSec;
      const probeCol = Math.floor(nextX + dx * 0.42);
      const probeRow = Math.floor(nextY + dy * 0.42);

      const hitSolid =
        (probeCol !== bomb.col || probeRow !== bomb.row) &&
        isTileSolidForEntity(state, probeCol, probeRow, {
          ignoreBombs: false,
        });
      const hitEnemy = state.enemies.some(
        (e) => e.alive && e.col === probeCol && e.row === probeRow,
      );
      const hitPlayer = state.players.some(
        (p) =>
          p.alive &&
          p.id !== bomb.sliding?.kickedBy &&
          p.col === probeCol &&
          p.row === probeRow,
      );

      if (hitSolid || hitEnemy || hitPlayer) {
        bomb.x = bomb.col + 0.5;
        bomb.y = bomb.row + 0.5;
        if (hitEnemy || hitPlayer) {
          // Detonate slightly faster on direct kick impact
          bomb.fuse = Math.min(bomb.fuse, 0.25);
        } else {
          bomb.sliding = null;
        }
      } else {
        bomb.x = nextX;
        bomb.y = nextY;
        bomb.col = Math.floor(bomb.x);
        bomb.row = Math.floor(bomb.y);

        // Ice speeds up sliding bomb
        if (getTileAt(state, bomb.col, bomb.row) === 'ice') {
          bomb.sliding.speed = Math.max(bomb.sliding.speed, 10.5);
        }

        // Portal teleports sliding bomb AND preserves velocity!
        const curTile = getTileAt(state, bomb.col, bomb.row);
        if (
          (curTile === 'portal_a' || curTile === 'portal_b') &&
          bomb.portalCooldown <= 0
        ) {
          const dest = findPairedPortal(state, bomb.col, bomb.row);
          if (dest) {
            bomb.col = dest.col;
            bomb.row = dest.row;
            bomb.x = dest.col + 0.5;
            bomb.y = dest.row + 0.5;
            bomb.portalCooldown = 0.65;
            bomb.kickedThroughPortal = true;
            bomb.sliding.kickedThroughPortal = true;
            emitBomberEvent(state, {
              type: 'portal',
              x: bomb.x,
              y: bomb.y,
              color: '#c084fc',
            });
          }
        }
      }
    }

    // Fuse tick
    bomb.fuse -= dtSec;
    if (bomb.fuse <= 0) {
      toDetonate.push(bomb.id);
    }
  }

  for (const id of toDetonate) {
    if (state.bombs.some((b) => b.id === id)) {
      detonateBombChain(state, id);
    }
  }
}
