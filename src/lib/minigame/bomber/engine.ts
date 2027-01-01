import {
  buildDangerGrid,
  computeBotPlayerInput,
  stepEnemyAi,
} from '@/lib/minigame/bomber/aiBot';
import {
  detonateRemoteBombs,
  placeBomb,
  stepBombs,
  throwBomb,
  triggerMineExplosion,
  tryKickBomb,
} from '@/lib/minigame/bomber/engineCombat';
import {
  damageEnemy,
  damagePlayer,
} from '@/lib/minigame/bomber/engineDamage';
import {
  allocEntityId,
  commitBotDirection,
  emitBomberEvent,
  getTileAt,
  moveEntityWithCornerAssist,
  nextBomberRng,
  setTileAt,
  stepArenaHazards,
  stepPlayerTileInteractions,
  triggerEasterEggInMatch,
} from '@/lib/minigame/bomber/engineHazards';
import { applyPowerUpToPlayer } from '@/lib/minigame/bomber/enginePowerUps';
import {
  ARENA_SPAWN_POINTS,
  BOMBER_MAPS,
  isSpawnSafeCell,
  parseBomberLayout,
} from '@/lib/minigame/bomber/maps';
import { getBomberStage } from '@/lib/minigame/bomber/stages';
import {
  BOMBER_COLS,
  BOMBER_ROWS,
  type BomberCharacterId,
  type BomberDirection,
  type BomberEnemyKind,
  type BomberEnemyState,
  type BomberGameState,
  type BomberInputState,
  type BomberLocalLaunchConfig,
  type BomberPlayerState,
  type BomberPowerUpKind,
  tileIndex,
} from '@/lib/minigame/bomber/types';

export {
  applyExternalFridayEasterEgg,
  applyKonamiEasterEgg,
  applyPowerUpToPlayer,
} from '@/lib/minigame/bomber/enginePowerUps';

const BOT_DISPLAY_NAMES = [
  'Cyber Bot X1',
  'Ninja Bot V2',
  'Barista Bot K3',
] as const;

const BOT_CHARACTERS: readonly BomberCharacterId[] = [
  'cyber',
  'ninja',
  'barista',
];

const SERVER_404_TAGS = ['404', '500', 'NaN', 'TODO'] as const;

function coordKey(col: number, row: number): string {
  return `${col},${row}`;
}

function createEnemyEntity(
  id: string,
  kind: BomberEnemyKind,
  col: number,
  row: number,
): BomberEnemyState {
  const presets: Record<
    BomberEnemyKind,
    {
      nameVi: string;
      hp: number;
      speed: number;
      isBoss: boolean;
      shieldFront: boolean;
      scoreValue: number;
      splitsRemaining?: number;
    }
  > = {
    slime: {
      nameVi: 'Slime Cà Phê',
      hp: 1,
      speed: 2.0,
      isBoss: false,
      shieldFront: false,
      scoreValue: 150,
    },
    frost_slime: {
      nameVi: 'Slime Băng Giá',
      hp: 1,
      speed: 2.25,
      isBoss: false,
      shieldFront: false,
      scoreValue: 180,
    },
    ghost: {
      nameVi: 'Bóng Ma Xuyên Tường',
      hp: 1,
      speed: 2.1,
      isBoss: false,
      shieldFront: false,
      scoreValue: 260,
    },
    gremlin: {
      nameVi: 'Quỷ Đá Bom',
      hp: 1,
      speed: 2.45,
      isBoss: false,
      shieldFront: false,
      scoreValue: 280,
    },
    knight: {
      nameVi: 'Hiệp Sĩ Khiên Sắt',
      hp: 2,
      speed: 2.15,
      isBoss: false,
      shieldFront: true,
      scoreValue: 380,
    },
    drone: {
      nameVi: 'Turret Drone',
      hp: 2,
      speed: 2.0,
      isBoss: false,
      shieldFront: false,
      scoreValue: 360,
    },
    hunter: {
      nameVi: 'Thợ Săn Neon AI',
      hp: 2,
      speed: 2.65,
      isBoss: false,
      shieldFront: false,
      scoreValue: 450,
    },
    bug_red: {
      nameVi: 'Bug Đỏ Production',
      hp: 1,
      speed: 2.6,
      isBoss: false,
      shieldFront: false,
      scoreValue: 300,
    },
    mem_leak: {
      nameVi: 'Memory Leak',
      hp: 2,
      speed: 2.15,
      isBoss: false,
      shieldFront: false,
      scoreValue: 420,
      splitsRemaining: 1,
    },
    boss_golem: {
      nameVi: 'Golem Dung Nham',
      hp: 6,
      speed: 1.75,
      isBoss: true,
      shieldFront: false,
      scoreValue: 1800,
    },
    boss_king: {
      nameVi: 'Vua Bom CNC',
      hp: 10,
      speed: 2.0,
      isBoss: true,
      shieldFront: false,
      scoreValue: 3500,
    },
    boss_friday: {
      nameVi: 'Deploy Thứ 6 (Production Outage)',
      hp: 8,
      speed: 2.1,
      isBoss: true,
      shieldFront: false,
      scoreValue: 4040,
    },
  };
  const spec = presets[kind];
  return {
    id,
    kind,
    nameVi: spec.nameVi,
    x: col + 0.5,
    y: row + 0.5,
    col,
    row,
    facing: 'left',
    hp: spec.hp,
    maxHp: spec.hp,
    speed: spec.speed,
    alive: true,
    isBoss: spec.isBoss,
    bossPhase: 1,
    bossActionTimer: spec.isBoss ? 2.8 : 2.5,
    bossTelegraph: null,
    freezeTimer: 0,
    panicTimer: 0,
    shieldFront: spec.shieldFront,
    moveDir: 'left',
    aiTimer: 0.4,
    invulnTimer: 0,
    scoreValue: spec.scoreValue,
    portalCooldown: 0,
    ...(spec.splitsRemaining ? { splitsRemaining: spec.splitsRemaining } : {}),
  };
}

function createPlayerEntity(params: {
  id: string;
  playerType: 'user' | 'guest' | 'bot';
  playerId?: string | null;
  displayName: string;
  characterId: BomberCharacterId;
  col: number;
  row: number;
  isBot: boolean;
  botDifficulty?: 'easy' | 'medium' | 'hard';
  campaignMode: boolean;
}): BomberPlayerState {
  return {
    id: params.id,
    playerType: params.playerType,
    playerId: params.playerId ?? null,
    displayName: params.displayName,
    characterId: params.characterId,
    x: params.col + 0.5,
    y: params.row + 0.5,
    col: params.col,
    row: params.row,
    facing: 'down',
    alive: true,
    hp: params.campaignMode ? 2 : 1,
    maxHp: params.campaignMode ? 2 : 1,
    isBot: params.isBot,
    botDifficulty: params.botDifficulty,
    bombsMax: 1,
    bombsPlaced: 0,
    flameRange: 2,
    speed: 4.3,
    hasShield: false,
    hasKick: false,
    hasThrow: false,
    hasRemote: false,
    hasPierce: false,
    hasIceBomb: false,
    invulnTimer: 0.8,
    caffeineTimer: 0,
    skullCurse: null,
    skullTimer: 0,
    duckFamiliar: false,
    nextBombKitten: false,
    nextThrowChicken: false,
    afkTimer: 0,
    afkNapTriggered: false,
    score: 0,
    kills: 0,
    monstersKilled: 0,
    cratesBroken: 0,
    powerupsCollected: 0,
    selfKills: 0,
    eliminatedOrder: 0,
    portalCooldown: 0,
    slideDir: null,
  };
}

export function createBomberMatch(
  config: BomberLocalLaunchConfig,
): BomberGameState {
  const isCampaign = config.mode === 'campaign' || config.mode === 'survival';
  const stage = getBomberStage(config.stageNumber);
  const mapSpec = isCampaign ? BOMBER_MAPS[stage.mapId] : BOMBER_MAPS[config.mapId];
  const grid = parseBomberLayout(isCampaign ? stage.layout : mapSpec.layout);

  // Guarantee player spawn L-zone at (1,1) is always clear
  for (const [c, r] of [
    [1, 1],
    [2, 1],
    [1, 2],
  ] as const) {
    if (grid[tileIndex(c, r)] === 'brick' || grid[tileIndex(c, r)] === 'barrel') {
      grid[tileIndex(c, r)] = 'empty';
    }
  }

  const seed = config.seed ?? (Math.floor(Date.now() % 2147483647) || 1337);
  const hiddenItems: Record<string, BomberPowerUpKind> = {};
  const crateTags: Record<string, string> = {};

  const state: BomberGameState = {
    matchId: `bomber-${seed}-${config.stageNumber}`,
    mode: config.mode,
    mapId: isCampaign ? stage.mapId : config.mapId,
    stageNumber: isCampaign ? stage.stageNumber : 0,
    stageNameVi: isCampaign ? stage.nameVi : mapSpec.nameVi,
    difficulty: config.difficulty,
    phase: 'playing',
    tick: 0,
    elapsedSec: 0,
    timeLimitSec: isCampaign ? stage.timeLimitSec : 150,
    cols: BOMBER_COLS,
    rows: BOMBER_ROWS,
    grid,
    crateTags,
    hiddenItems,
    visibleItems: [],
    players: [],
    enemies: [],
    bombs: [],
    blasts: [],
    gatesOpen: false,
    lavaCycleTimer: 0,
    lavaTelegraph: false,
    lavaActive: false,
    laserCycleTimer: 0,
    laserTelegraph: false,
    laserActive: false,
    torchlightRadius: isCampaign ? (stage.torchlightRadius ?? 0) : 0,
    suddenDeathStarted: false,
    suddenDeathStep: 0,
    suddenDeathTimer: 0,
    maxChainThisMatch: 0,
    starsEarned: 0,
    winnerId: null,
    isDraw: false,
    bossKilled: false,
    easterEggsTriggered: [],
    bugShardsFound: 0,
    rainbowTrail: config.characterId === 'golden',
    eventSeq: 0,
    events: [],
    rngState: seed,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    nextEntityId: 100,
  };

  // Human player
  state.players.push(
    createPlayerEntity({
      id: 'p1',
      playerType: config.isGuest ? 'guest' : 'user',
      playerId: config.playerId ?? null,
      displayName: config.playerName || 'Bomber',
      characterId: config.characterId,
      col: ARENA_SPAWN_POINTS[0].col,
      row: ARENA_SPAWN_POINTS[0].row,
      isBot: false,
      campaignMode: isCampaign,
    }),
  );

  if (isCampaign) {
    // Place secret Easter Egg crates and ensure those cells are bricks
    for (const secret of stage.secretCrates) {
      setTileAt(state, secret.col, secret.row, 'brick');
      state.hiddenItems[coordKey(secret.col, secret.row)] = secret.item;
    }

    // Distribute guaranteed power-ups across remaining bricks
    const brickCells: Array<{ col: number; row: number }> = [];
    for (let r = 0; r < BOMBER_ROWS; r += 1) {
      for (let c = 0; c < BOMBER_COLS; c += 1) {
        if (
          getTileAt(state, c, r) === 'brick' &&
          !state.hiddenItems[coordKey(c, r)]
        ) {
          brickCells.push({ col: c, row: r });
        }
      }
    }
    for (const item of stage.guaranteedPowerUps) {
      if (brickCells.length === 0) break;
      const pickIdx = Math.floor(nextBomberRng(state) * brickCells.length);
      const cell = brickCells.splice(pickIdx, 1)[0];
      state.hiddenItems[coordKey(cell.col, cell.row)] = item;
    }

    // Tag Stage 11 Server 404 crates with 404 / 500 / NaN / TODO
    if (stage.tagServerCrates) {
      let tagIdx = 0;
      for (let r = 0; r < BOMBER_ROWS; r += 1) {
        for (let c = 0; c < BOMBER_COLS; c += 1) {
          if (getTileAt(state, c, r) === 'brick') {
            state.crateTags[coordKey(c, r)] =
              SERVER_404_TAGS[tagIdx % SERVER_404_TAGS.length];
            tagIdx += 1;
          }
        }
      }
    }

    // Spawn stage enemies
    stage.enemies.forEach((sp, idx) => {
      if (getTileAt(state, sp.col, sp.row) === 'brick') {
        setTileAt(state, sp.col, sp.row, 'empty');
      }
      state.enemies.push(
        createEnemyEntity(`enemy-${idx + 1}`, sp.kind, sp.col, sp.row),
      );
    });
  } else {
    // AI Battle Royale (1 human + 1..3 bots)
    const botTotal = Math.max(1, Math.min(3, config.botCount));
    for (let i = 0; i < botTotal; i += 1) {
      const sp = ARENA_SPAWN_POINTS[i + 1] ?? ARENA_SPAWN_POINTS[1];
      // Clear spawn L-zone for every bot
      for (const [dc, dr] of [
        [0, 0],
        [sp.col > 7 ? -1 : 1, 0],
        [0, sp.row > 5 ? -1 : 1],
      ] as const) {
        const t = getTileAt(state, sp.col + dc, sp.row + dr);
        if (t === 'brick' || t === 'barrel') {
          setTileAt(state, sp.col + dc, sp.row + dr, 'empty');
        }
      }
      state.players.push(
        createPlayerEntity({
          id: `bot-${i + 1}`,
          playerType: 'bot',
          displayName: BOT_DISPLAY_NAMES[i % BOT_DISPLAY_NAMES.length],
          characterId: BOT_CHARACTERS[i % BOT_CHARACTERS.length],
          col: sp.col,
          row: sp.row,
          isBot: true,
          botDifficulty: config.difficulty,
          campaignMode: false,
        }),
      );
    }

    // Ensure safe spawns are clean and seed classic powerups
    const brickCells: Array<{ col: number; row: number }> = [];
    for (let r = 0; r < BOMBER_ROWS; r += 1) {
      for (let c = 0; c < BOMBER_COLS; c += 1) {
        if (getTileAt(state, c, r) === 'brick' && !isSpawnSafeCell(c, r)) {
          brickCells.push({ col: c, row: r });
        }
      }
    }
    const arenaDrops: readonly BomberPowerUpKind[] = [
      'bomb',
      'bomb',
      'flame',
      'flame',
      'speed',
      'kick',
      'shield',
      'throw',
      'pierce',
      'remote',
      'skull',
    ];
    for (const drop of arenaDrops) {
      if (brickCells.length === 0) break;
      const idx = Math.floor(nextBomberRng(state) * brickCells.length);
      const cell = brickCells.splice(idx, 1)[0];
      state.hiddenItems[coordKey(cell.col, cell.row)] = drop;
    }
  }

  return state;
}

function invertDirection(dir: BomberDirection): BomberDirection {
  switch (dir) {
    case 'up':
      return 'down';
    case 'down':
      return 'up';
    case 'left':
      return 'right';
    case 'right':
      return 'left';
  }
}

export function stepBomberTick(
  state: BomberGameState,
  dtSec: number,
  playerInputs: Record<string, BomberInputState>,
): BomberGameState {
  if (state.phase !== 'playing') return state;
  const clampedDt = Math.max(0.001, Math.min(0.08, dtSec));
  state.tick += 1;
  state.elapsedSec += clampedDt;

  const danger = buildDangerGrid(state);

  // 1. Update players (human + bots)
  for (const player of state.players) {
    if (!player.alive) continue;
    if (player.invulnTimer > 0) {
      player.invulnTimer = Math.max(0, player.invulnTimer - clampedDt);
    }
    if (player.caffeineTimer > 0) {
      player.caffeineTimer = Math.max(0, player.caffeineTimer - clampedDt);
    }
    if (player.portalCooldown > 0) {
      player.portalCooldown = Math.max(0, player.portalCooldown - clampedDt);
    }
    if (player.skullTimer > 0) {
      player.skullTimer = Math.max(0, player.skullTimer - clampedDt);
      if (player.skullTimer <= 0) {
        player.skullCurse = null;
      }
    }

    const input = player.isBot
      ? computeBotPlayerInput(state, player, danger)
      : (playerInputs[player.id] ?? {
          moveDir: null,
          plantBomb: false,
          detonateRemote: false,
          throwBomb: false,
        });

    const prevCol = player.col;
    const prevRow = player.row;

    let effectiveDir = input.moveDir;
    if (effectiveDir && player.skullCurse === 'reverse') {
      effectiveDir = invertDirection(effectiveDir);
    }
    if (player.isBot) {
      effectiveDir = commitBotDirection(player, player.facing, effectiveDir);
    }

    // Ice tile gliding continues in slideDir when no direction pressed
    const onIce = getTileAt(state, player.col, player.row) === 'ice';
    if (effectiveDir) {
      player.slideDir = onIce ? effectiveDir : null;
    } else if (onIce && player.slideDir) {
      effectiveDir = player.slideDir;
    } else {
      player.slideDir = null;
    }

    const effSpeed =
      (player.caffeineTimer > 0 ? player.speed * 1.4 : player.speed) *
      (player.skullCurse === 'slow' ? 0.58 : 1) *
      (onIce ? 1.18 : 1);

    let moved = false;
    if (effectiveDir) {
      player.facing = effectiveDir;
      moved = moveEntityWithCornerAssist(
        state,
        player,
        effectiveDir,
        effSpeed,
        clampedDt,
        {
          onBumpBomb: (bomb) =>
            tryKickBomb(state, player.id, bomb, effectiveDir as BomberDirection),
        },
      );
      if (!moved && onIce) {
        player.slideDir = null;
      }
    }

    const acted =
      moved ||
      input.moveDir !== null ||
      input.plantBomb ||
      input.detonateRemote ||
      input.throwBomb;
    if (!player.isBot) {
      if (acted) {
        player.afkTimer = 0;
      } else {
        player.afkTimer += clampedDt;
        if (player.afkTimer >= 15 && !player.afkNapTriggered) {
          player.afkNapTriggered = true;
          emitBomberEvent(state, {
            type: 'afk_nap',
            x: player.x,
            y: player.y,
            text: 'Zzz... Cà phê trưa ngon quá!',
            color: '#818cf8',
          });
          triggerEasterEggInMatch(
            state,
            'afk_coffee_nap',
            player,
            player.x,
            player.y,
            'GIẤC NGỦ TRƯA QUÁN CÀ PHÊ!',
          );
        }
      }
    }

    if (input.plantBomb || player.skullCurse === 'auto_bomb') {
      placeBomb(state, player);
    }
    if (input.detonateRemote) {
      detonateRemoteBombs(state, player);
    }
    if (input.throwBomb) {
      throwBomb(state, player);
    }

    stepPlayerTileInteractions(
      state,
      player,
      prevCol,
      prevRow,
      clampedDt,
      (mc, mr) => triggerMineExplosion(state, mc, mr),
      (p) => damagePlayer(state, p, 'hazard'),
    );

    // Pick up visible power-ups
    for (let i = state.visibleItems.length - 1; i >= 0; i -= 1) {
      const it = state.visibleItems[i];
      if (it.col === player.col && it.row === player.row) {
        state.visibleItems.splice(i, 1);
        applyPowerUpToPlayer(state, player, it);
      }
    }
  }

  // 2. Step bombs (sliding, throwing, portal warps, fuses, chain explosions)
  stepBombs(state, clampedDt);

  // 3. Step arena hazards (lava vents, lasers, sudden death)
  stepArenaHazards(state, clampedDt, (cc, cr) => {
    for (const p of state.players) {
      if (p.alive && p.col === cc && p.row === cr) {
        p.hasShield = false;
        p.duckFamiliar = false;
        p.invulnTimer = 0;
        p.hp = 1;
        damagePlayer(state, p, 'hazard');
      }
    }
    for (const e of state.enemies) {
      if (e.alive && !e.isBoss && e.col === cc && e.row === cr) {
        e.alive = false;
        e.hp = 0;
      }
    }
  });

  // 4. Step enemies & boss attacks
  const postDanger = buildDangerGrid(state);
  for (const enemy of state.enemies) {
    stepEnemyAi(state, enemy, clampedDt, postDanger);
    if (!enemy.alive || enemy.freezeTimer > 0) continue;
    for (const player of state.players) {
      if (!player.alive) continue;
      if (Math.hypot(player.x - enemy.x, player.y - enemy.y) < 0.62) {
        damagePlayer(state, player, enemy.id);
      }
    }
  }

  // 5. Resolve blast collisions against players & enemies, decay blasts & items
  for (const blast of state.blasts) {
    for (const player of state.players) {
      if (player.alive && player.col === blast.col && player.row === blast.row) {
        damagePlayer(
          state,
          player,
          blast.ownerId,
          Boolean(blast.kickedThroughPortal),
        );
      }
    }
    for (const enemy of state.enemies) {
      if (enemy.alive && enemy.col === blast.col && enemy.row === blast.row) {
        damageEnemy(state, enemy, blast);
      }
    }
    blast.timer -= clampedDt;
  }
  state.blasts = state.blasts.filter((b) => b.timer > 0);

  for (const it of state.visibleItems) {
    it.ttl -= clampedDt;
  }
  state.visibleItems = state.visibleItems.filter((it) => it.ttl > 0);

  // 6. Check win / loss / draw termination
  evaluateMatchOutcome(state);

  return state;
}

function evaluateMatchOutcome(state: BomberGameState): void {
  if (state.phase !== 'playing') return;

  const isCampaign = state.mode === 'campaign' || state.mode === 'survival';
  if (isCampaign) {
    const hero = state.players[0];
    const remainingEnemies = state.enemies.filter((e) => e.alive).length;
    if (!hero || !hero.alive) {
      state.phase = 'finished';
      state.winnerId = null;
      state.isDraw = false;
      state.finishedAt = new Date().toISOString();
      emitBomberEvent(state, { type: 'defeat', text: 'THẤT BẠI!' });
      return;
    }
    if (remainingEnemies === 0) {
      const timeRemainingRatio = Math.max(
        0,
        (state.timeLimitSec - state.elapsedSec) / state.timeLimitSec,
      );
      let stars = 1;
      if (timeRemainingRatio >= 0.25 && hero.hp >= 1) stars = 2;
      if (timeRemainingRatio >= 0.45 && hero.hp >= hero.maxHp) stars = 3;
      hero.score += Math.round(timeRemainingRatio * 1000) + stars * 300;
      state.starsEarned = stars;
      state.winnerId = hero.id;
      state.isDraw = false;
      state.phase = 'stage_clear';
      state.finishedAt = new Date().toISOString();
      emitBomberEvent(state, {
        type: 'victory',
        text: `HOÀN THÀNH MÀN ${state.stageNumber}!`,
        color: '#fbbf24',
      });
      return;
    }
    if (state.elapsedSec >= state.timeLimitSec) {
      state.phase = 'finished';
      state.winnerId = null;
      state.isDraw = false;
      state.finishedAt = new Date().toISOString();
      emitBomberEvent(state, { type: 'defeat', text: 'HẾT GIỜ!' });
    }
    return;
  }

  // AI Battle / Online PvP
  const alivePlayers = state.players.filter((p) => p.alive);
  if (alivePlayers.length === 1) {
    const winner = alivePlayers[0];
    winner.score += 600;
    state.winnerId = winner.id;
    state.isDraw = false;
    state.phase = 'finished';
    state.finishedAt = new Date().toISOString();
    emitBomberEvent(state, {
      type: 'victory',
      text: `${winner.displayName} CHIẾN THẮNG!`,
      color: '#fbbf24',
    });
  } else if (alivePlayers.length === 0 || state.elapsedSec >= state.timeLimitSec) {
    state.winnerId = null;
    state.isDraw = true;
    state.phase = 'finished';
    state.finishedAt = new Date().toISOString();
    emitBomberEvent(state, {
      type: 'defeat',
      text: 'HÒA TRẬN!',
      color: '#94a3b8',
    });
  }
}

export function getAllocEntityHelperForTests(state: BomberGameState): string {
  return allocEntityId(state, 'test');
}
