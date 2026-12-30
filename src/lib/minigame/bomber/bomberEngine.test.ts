import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  buildDangerGrid,
  computeBotPlayerInput,
  hasEscapeAfterPlanting,
} from '@/lib/minigame/bomber/aiBot';
import { startBomberRoom } from '@/lib/minigame/bomber/api';
import {
  normalizeBomberGameState,
  normalizeBomberRoomSnapshot,
} from '@/lib/minigame/bomber/backendAdapter';
import {
  BOMBER_ALL_GRAPHIC_ASSET_FILES,
  BOMBER_CHARACTER_LIST,
} from '@/lib/minigame/bomber/characters';
import {
  BOMBER_EASTER_EGGS,
  isStage11Unlocked,
  unlockBomberEgg,
} from '@/lib/minigame/bomber/easterEggs';
import {
  applyExternalFridayEasterEgg,
  applyKonamiEasterEgg,
  applyPowerUpToPlayer,
  createBomberMatch,
  stepBomberTick,
} from '@/lib/minigame/bomber/engine';
import {
  detonateBombChain,
  detonateRemoteBombs,
  placeBomb,
  stepBombs,
  throwBomb,
  triggerMineExplosion,
  tryKickBomb,
} from '@/lib/minigame/bomber/engineCombat';
import { damageEnemy, damagePlayer } from '@/lib/minigame/bomber/engineDamage';
import {
  getTileAt,
  moveEntityWithCornerAssist,
  setTileAt,
  stepArenaHazards,
  stepPlayerTileInteractions,
} from '@/lib/minigame/bomber/engineHazards';
import { BOMBER_MAP_LIST } from '@/lib/minigame/bomber/maps';
import { BOMBER_STAGES } from '@/lib/minigame/bomber/stages';
import {
  type BomberGameState,
  BOMBER_COLS,
  BOMBER_ROWS,
} from '@/lib/minigame/bomber/types';

function makeTestCampaign(stageNumber = 1, seed = 42): BomberGameState {
  return createBomberMatch({
    mode: 'campaign',
    stageNumber,
    mapId: 'cafe_plaza',
    characterId: 'classic',
    difficulty: 'medium',
    botCount: 1,
    playerName: 'BomberTester',
    isGuest: true,
    playerId: 'p1',
    seed,
  });
}

describe('Bomber HD Stages (10+1) & 7 Arena Maps Integrity', () => {
  it('validates all 11 handcrafted stages have 15x11 bounds, safe hero spawns, and playable enemy lists', () => {
    assert.equal(BOMBER_STAGES.length, 11);
    for (const stage of BOMBER_STAGES) {
      assert.equal(
        stage.layout.length,
        BOMBER_ROWS,
        `Stage ${stage.stageNumber} must have ${BOMBER_ROWS} rows`,
      );
      for (const row of stage.layout) {
        assert.equal(
          row.length,
          BOMBER_COLS,
          `Stage ${stage.stageNumber} row must have ${BOMBER_COLS} cols`,
        );
      }
      const state = makeTestCampaign(stage.stageNumber, 100 + stage.stageNumber);
      assert.equal(state.grid.length, BOMBER_COLS * BOMBER_ROWS);
      assert.equal(getTileAt(state, 0, 0), 'wall');
      assert.equal(getTileAt(state, BOMBER_COLS - 1, BOMBER_ROWS - 1), 'wall');
      assert.equal(getTileAt(state, 1, 1), 'empty');
      assert.equal(getTileAt(state, 2, 1), 'empty');
      assert.equal(getTileAt(state, 1, 2), 'empty');
      assert.ok(
        state.enemies.length >= 1,
        `Stage ${stage.stageNumber} must spawn enemies`,
      );
      for (const enemy of state.enemies) {
        assert.ok(enemy.col >= 1 && enemy.col <= BOMBER_COLS - 2);
        assert.ok(enemy.row >= 1 && enemy.row <= BOMBER_ROWS - 2);
        assert.notEqual(getTileAt(state, enemy.col, enemy.row), 'wall');
      }
    }

    // Secret Stage #11 Server 404 checks
    const stage11 = makeTestCampaign(11, 404);
    assert.equal(stage11.mapId, 'server_404');
    assert.ok(stage11.enemies.some((e) => e.kind === 'boss_friday'));
    const tags = Object.values(stage11.crateTags);
    assert.ok(tags.length > 0, 'Stage 11 crates should carry 404/500/NaN/TODO tags');
    assert.ok(tags.every((t) => ['404', '500', 'NaN', 'TODO'].includes(t)));
  });

  it('validates all 7 Battle Royale arena maps & 4-corner spawns', () => {
    assert.equal(BOMBER_MAP_LIST.length, 7);
    for (const mapSpec of BOMBER_MAP_LIST) {
      const state = createBomberMatch({
        mode: 'ai_battle',
        stageNumber: 1,
        mapId: mapSpec.id,
        characterId: 'cyber',
        difficulty: 'hard',
        botCount: 3,
        playerName: 'Hero',
        isGuest: false,
        playerId: 'p1',
        seed: 77,
      });
      assert.equal(state.players.length, 4);
      assert.equal(state.grid.length, BOMBER_COLS * BOMBER_ROWS);
      for (const p of state.players) {
        assert.notEqual(getTileAt(state, p.col, p.row), 'wall');
        assert.notEqual(getTileAt(state, p.col, p.row), 'brick');
      }
    }
  });
});

describe('Bomber HD Core Combat, Hazards, Boss Phases & AI Avoidance', () => {
  it('supports corner-assist sub-tile movement around pillars and blocks walls', () => {
    const state = makeTestCampaign(1, 12);
    const p = state.players[0];
    // Clear tiles around (2, 1) and place a wall at (2, 2)
    setTileAt(state, 2, 1, 'empty');
    setTileAt(state, 3, 1, 'empty');
    setTileAt(state, 2, 2, 'wall');
    // Offset slightly in Y near the lane edge while moving right
    p.x = 1.5;
    p.y = 1.72;
    p.col = 1;
    p.row = 1;
    const moved = moveEntityWithCornerAssist(state, p, 'right', 4.0, 0.05);
    assert.equal(moved, true);
    assert.ok(p.x > 1.5);
    assert.ok(Math.abs(p.y - 1.5) < 0.22, 'corner-assist should nudge toward row center');
  });

  it('detonates bombs, breaks bricks, triggers 3x3 barrel blast, and chains >=5 into domino_oppenheimer', () => {
    const state = makeTestCampaign(1, 55);
    const p = state.players[0];
    p.bombsMax = 6;
    p.flameRange = 3;

    // Clear a clean row and line up 3 bombs + 2 barrels = 5-link chain!
    for (let c = 1; c <= 9; c += 1) {
      setTileAt(state, c, 1, 'empty');
    }
    setTileAt(state, 4, 1, 'barrel');
    setTileAt(state, 5, 1, 'barrel');
    setTileAt(state, 6, 1, 'brick');

    const b1 = placeBomb(state, p);
    assert.ok(b1);
    p.col = 2;
    p.x = 2.5;
    const b2 = placeBomb(state, p);
    assert.ok(b2);
    p.col = 3;
    p.x = 3.5;
    const b3 = placeBomb(state, p);
    assert.ok(b3);

    const chainCount = detonateBombChain(state, b1.id);
    assert.ok(chainCount >= 5, `expected >= 5 chain, got ${chainCount}`);
    assert.equal(getTileAt(state, 4, 1), 'empty');
    assert.equal(getTileAt(state, 5, 1), 'empty');
    assert.equal(getTileAt(state, 6, 1), 'empty');
    assert.ok(state.easterEggsTriggered.includes('domino_oppenheimer'));
  });

  it('handles kick on ice, conveyor auto-push, portal warp, and portal_trickshot Easter Egg', () => {
    const state = makeTestCampaign(4, 99);
    const p = state.players[0];
    p.hasKick = true;
    p.flameRange = 2;

    // Clear row 1: empty(1,1) -> ice(2,1) -> portal_a(3,1) ... portal_b(9,1) -> empty(10,1)
    for (let c = 1; c <= 12; c += 1) {
      setTileAt(state, c, 1, 'empty');
    }
    // Clear existing portals so only our pair exists
    for (let i = 0; i < state.grid.length; i += 1) {
      if (state.grid[i] === 'portal_a' || state.grid[i] === 'portal_b') {
        state.grid[i] = 'empty';
      }
    }
    setTileAt(state, 2, 1, 'ice');
    setTileAt(state, 3, 1, 'portal_a');
    setTileAt(state, 9, 1, 'portal_b');

    p.col = 2;
    p.row = 1;
    p.x = 2.5;
    p.y = 1.5;
    const bomb = placeBomb(state, p);
    assert.ok(bomb);
    const kicked = tryKickBomb(state, p.id, bomb, 'right');
    assert.equal(kicked, true);
    assert.ok(bomb.sliding && bomb.sliding.speed >= 10.5);

    // Place a solid wall at (11,1) so the warped bomb stops against it (clearing bomb.sliding),
    // and place a 1-HP enemy right below at (10,2) so its blast still unlocks portal_trickshot!
    setTileAt(state, 11, 1, 'wall');
    setTileAt(state, 10, 2, 'empty');
    const enemy = state.enemies[0];
    enemy.col = 10;
    enemy.row = 2;
    enemy.x = 10.5;
    enemy.y = 2.5;
    enemy.hp = 1;
    enemy.alive = true;
    enemy.invulnTimer = 0;

    // Advance sliding bomb until it warps portal_a -> portal_b AND stops against the wall at (11,1)
    for (let i = 0; i < 30; i += 1) {
      stepBombs(state, 0.05);
    }
    assert.equal(bomb.kickedThroughPortal, true);
    assert.equal(bomb.sliding, null, 'bomb should have stopped against wall at (11,1)');
    assert.equal(bomb.col, 10);

    // Detonate the stopped portal-kicked bomb and verify portal_trickshot still unlocks!
    detonateBombChain(state, bomb.id);
    const blast = state.blasts.find((b) => b.col === 10 && b.row === 2);
    assert.ok(blast && blast.kickedThroughPortal);
    damageEnemy(state, enemy, blast);
    assert.equal(enemy.alive, false);
    assert.ok(state.easterEggsTriggered.includes('portal_trickshot'));

    // Also verify AI Battle rival elimination via portal-kicked blast unlocks portal_trickshot!
    const pvp = createBomberMatch({
      mode: 'ai_battle',
      stageNumber: 1,
      mapId: 'portal_lab',
      characterId: 'classic',
      difficulty: 'medium',
      botCount: 1,
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 108,
    });
    const rival = pvp.players.find((pl) => pl.isBot);
    assert.ok(rival);
    rival.hp = 1;
    rival.hasShield = false;
    rival.duckFamiliar = false;
    rival.invulnTimer = 0;
    pvp.blasts.push({
      id: 'pvp-portal-blast',
      col: rival.col,
      row: rival.row,
      originCol: rival.col - 1,
      originRow: rival.row,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: 'p1',
      kind: 'fire',
      isCenter: false,
      kickedThroughPortal: true,
    });
    stepBomberTick(pvp, 0.02, {});
    assert.equal(rival.alive, false);
    assert.ok(
      pvp.easterEggsTriggered.includes('portal_trickshot'),
      'Eliminating a rival bot/player via portal-kicked bomb must unlock portal_trickshot',
    );

    // Conveyor belt automatically pushes a stationary bomb
    setTileAt(state, 5, 5, 'conveyor_r');
    setTileAt(state, 6, 5, 'empty');
    p.col = 5;
    p.row = 5;
    p.x = 5.5;
    p.y = 5.5;
    p.bombsMax = 5;
    const convBomb = placeBomb(state, p);
    assert.ok(convBomb);
    stepBombs(state, 0.05);
    assert.ok(convBomb.sliding !== null && convBomb.sliding.dx === 1);
  });

  it('throws bombs cleanly over walls without landing on border walls, and triggers gunny_chicken_toss', () => {
    const state = makeTestCampaign(1, 33);
    const p = state.players[0];
    p.hasThrow = true;
    p.col = 1;
    p.row = 1;
    p.x = 1.5;
    p.y = 1.5;
    p.facing = 'left'; // facing directly into outer left border wall!

    const thrown = throwBomb(state, p);
    assert.ok(thrown && thrown.thrown);
    assert.ok(state.easterEggsTriggered.includes('gunny_chicken_toss'));
    for (let i = 0; i < 15; i += 1) {
      stepBombs(state, 0.05);
    }
    assert.equal(thrown.thrown, null);
    assert.ok(
      thrown.col >= 1 && thrown.col <= BOMBER_COLS - 2,
      `thrown bomb col ${thrown.col} must stay inside inner bounds`,
    );
    assert.ok(
      thrown.row >= 1 && thrown.row <= BOMBER_ROWS - 2,
      `thrown bomb row ${thrown.row} must stay inside inner bounds`,
    );
    assert.notEqual(getTileAt(state, thrown.col, thrown.row), 'wall');
  });

  it('supports remote detonate, pierce vs Knight frontal shield, and ice bomb 3.5s freeze', () => {
    const state = makeTestCampaign(5, 88);
    const p = state.players[0];

    // Remote bomb stays armed after normal fuse window until detonateRemoteBombs
    p.hasRemote = true;
    const rb = placeBomb(state, p);
    assert.ok(rb && rb.kind === 'remote');
    stepBombs(state, 3.0);
    assert.ok(state.bombs.some((b) => b.id === rb.id));
    const detonated = detonateRemoteBombs(state, p);
    assert.ok(detonated >= 1);
    assert.equal(state.bombs.some((b) => b.id === rb.id), false);

    // Shielded Knight blocks frontal fire blast, but pierce bypasses it & ice freezes!
    const stage6 = makeTestCampaign(6, 88);
    const knight =
      stage6.enemies.find((e) => e.shieldFront && !e.isBoss) ??
      stage6.enemies.find((e) => !e.isBoss);
    assert.ok(knight);
    knight.shieldFront = true;
    knight.facing = 'left';
    knight.col = 5;
    knight.row = 5;
    knight.x = 5.5;
    knight.y = 5.5;
    knight.hp = 3;
    knight.invulnTimer = 0;

    // Frontal fire blast hitting Knight's own cell (5,5) from origin (3,5) in front of facing='left' is blocked!
    damageEnemy(stage6, knight, {
      id: 'bl-front',
      col: 5,
      row: 5,
      originCol: 3,
      originRow: 5,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: p.id,
      kind: 'fire',
      isCenter: false,
    });
    assert.equal(knight.hp, 3, 'Knight frontal shield must block non-pierce frontal blast');

    // Flank/rear fire blast hitting Knight's cell (5,5) from origin (7,5) behind Knight deals damage!
    knight.invulnTimer = 0;
    damageEnemy(stage6, knight, {
      id: 'bl-rear',
      col: 5,
      row: 5,
      originCol: 7,
      originRow: 5,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: p.id,
      kind: 'fire',
      isCenter: false,
    });
    assert.equal(knight.hp, 2, 'Rear/flank fire blast must damage Shielded Knight');

    // Frontal pierce blast hitting Knight's cell (5,5) from origin (3,5) bypasses frontal shield!
    knight.invulnTimer = 0;
    damageEnemy(stage6, knight, {
      id: 'bl-pierce',
      col: 5,
      row: 5,
      originCol: 3,
      originRow: 5,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: p.id,
      kind: 'pierce',
      isCenter: false,
    });
    assert.equal(knight.hp, 1, 'Frontal pierce blast must bypass Knight shield');

    // Ice blast freezes non-boss enemy for 3.5s
    knight.invulnTimer = 0;
    damageEnemy(stage6, knight, {
      id: 'bl-ice',
      col: 5,
      row: 5,
      originCol: 5,
      originRow: 5,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: p.id,
      kind: 'ice',
      isCenter: true,
    });
    assert.equal(knight.freezeTimer, 3.5);
  });

  it('triggers switch/gate, cracked->lava, periodic lava_vent/laser, mine explosion, Boss phases & Sudden Death', () => {
    const state = makeTestCampaign(7, 66);
    const p = state.players[0];

    // Switch opens gate; stepping off cracked converts it to lava
    setTileAt(state, 2, 1, 'cracked');
    setTileAt(state, 3, 1, 'switch');
    state.gatesOpen = false;
    p.col = 3;
    p.row = 1;
    p.x = 3.5;
    p.y = 1.5;
    let mineHit = false;
    let hazardHit = false;
    stepPlayerTileInteractions(
      state,
      p,
      2,
      1,
      0.05,
      () => {
        mineHit = true;
      },
      () => {
        hazardHit = true;
      },
    );
    assert.equal(getTileAt(state, 2, 1), 'lava');
    assert.equal(state.gatesOpen, true);
    assert.equal(mineHit, false);
    assert.equal(hazardHit, false);

    // Mine triggers 5-cell explosion
    triggerMineExplosion(state, 5, 5);
    assert.ok(state.blasts.some((b) => b.col === 5 && b.row === 5));

    // Periodic hazards toggle lavaActive and Sudden Death crushes border tiles
    setTileAt(state, 4, 4, 'lava_vent');
    state.lavaCycleTimer = 5.5;
    state.lavaActive = false;
    state.elapsedSec = state.timeLimitSec - 10;
    stepArenaHazards(state, 1.0, () => {});
    assert.equal(state.lavaActive, true);
    assert.equal(state.suddenDeathStarted, true);
    assert.ok(state.grid.includes('crush'));

    // Boss Golem Phase 2 transition (spawns minions)
    const stage5 = makeTestCampaign(5, 50);
    const golem = stage5.enemies.find((e) => e.kind === 'boss_golem');
    assert.ok(golem);
    const beforeEnemies = stage5.enemies.length;
    golem.hp = 4;
    golem.invulnTimer = 0;
    damageEnemy(stage5, golem, {
      id: 'b-golem',
      col: golem.col,
      row: golem.row,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: 'p1',
      kind: 'fire',
      isCenter: true,
    });
    assert.equal(golem.bossPhase, 2);
    assert.ok(stage5.enemies.length > beforeEnemies);

    // Boss King Phase 2 -> Phase 3 transition
    const stage10 = makeTestCampaign(10, 100);
    const king = stage10.enemies.find((e) => e.kind === 'boss_king');
    assert.ok(king);
    king.hp = 7;
    king.invulnTimer = 0;
    damageEnemy(stage10, king, {
      id: 'b-k2',
      col: king.col,
      row: king.row,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: 'p1',
      kind: 'fire',
      isCenter: true,
    });
    assert.equal(king.bossPhase, 2);
    king.hp = 4;
    king.invulnTimer = 0;
    damageEnemy(stage10, king, {
      id: 'b-k3',
      col: king.col,
      row: king.row,
      timer: 0.4,
      maxTimer: 0.4,
      ownerId: 'p1',
      kind: 'fire',
      isCenter: true,
    });
    assert.equal(king.bossPhase, 3);
  });

  it('AI Bot danger grid detects blast lanes and computes safe escape routes', () => {
    const state = createBomberMatch({
      mode: 'ai_battle',
      stageNumber: 1,
      mapId: 'cafe_plaza',
      characterId: 'classic',
      difficulty: 'hard',
      botCount: 1,
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 19,
    });
    const bot = state.players.find((p) => p.isBot);
    assert.ok(bot);
    // Corner vertex (13,9) has bricks at (11,9) and (13,7), so planting there is a trap
    assert.equal(
      hasEscapeAfterPlanting(state, bot.col, bot.row, bot.flameRange, bot.id),
      false,
    );
    // Stepping 1 tile to (12,9) creates an L-corner escape via (13,9) -> (13,8)
    bot.col = 12;
    bot.x = 12.5;
    assert.equal(
      hasEscapeAfterPlanting(state, bot.col, bot.row, bot.flameRange, bot.id),
      true,
    );
    placeBomb(state, bot);
    const danger = buildDangerGrid(state);
    assert.equal(danger[bot.row * BOMBER_COLS + bot.col], 1);
    const botInput = computeBotPlayerInput(state, bot, danger);
    assert.equal(
      botInput.moveDir,
      'right',
      'Bot standing on its own bomb at (12,9) must escape right toward (13,9)->(13,8)',
    );
  });
});

describe('Bomber HD All 12 Easter Eggs & Go Wire Adapter', () => {
  it('verifies all 12 Easter Egg triggers end-to-end', () => {
    assert.equal(BOMBER_EASTER_EGGS.length, 12);
    const state = makeTestCampaign(1, 2026);
    const hero = state.players[0];

    // 1. konami_gold
    assert.equal(applyKonamiEasterEgg(state, hero.id), true);
    assert.equal(hero.characterId, 'golden');
    assert.equal(state.rainbowTrail, true);

    // 2. dont_press_red unlocks Stage 11 via persistence helper
    const store = new Map<string, string>();
    const g = globalThis as unknown as Record<string, unknown>;
    const prevWin = g.window;
    g.window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    };
    try {
      const { progress, newlyUnlocked } = unlockBomberEgg('dont_press_red');
      assert.equal(newlyUnlocked, true);
      assert.equal(isStage11Unlocked(progress), true);
    } finally {
      if (prevWin === undefined) delete g.window;
      else g.window = prevWin;
    }

    // 3. phin_coffee_rush
    applyPowerUpToPlayer(state, hero, {
      id: 'it-cafe',
      col: hero.col,
      row: hero.row,
      kind: 'phin_coffee',
      ttl: 20,
    });
    assert.equal(hero.caffeineTimer, 8.0);
    assert.ok(state.easterEggsTriggered.includes('phin_coffee_rush'));

    // 4. rubber_duck + duck saves player from lethal hit
    applyPowerUpToPlayer(state, hero, {
      id: 'it-duck',
      col: hero.col,
      row: hero.row,
      kind: 'rubber_duck',
      ttl: 20,
    });
    assert.equal(hero.duckFamiliar, true);
    hero.hasShield = false;
    hero.invulnTimer = 0;
    hero.hp = 1;
    damagePlayer(state, hero, 'hazard');
    assert.equal(hero.alive, true, 'Rubber Duck must sacrifice itself to save player');
    assert.equal(hero.duckFamiliar, false);

    // 5. exploding_kitten_bomb -> spawns kitten bomb with diagonal blasts
    applyPowerUpToPlayer(state, hero, {
      id: 'it-kitten',
      col: hero.col,
      row: hero.row,
      kind: 'kitten_bomb',
      ttl: 20,
    });
    const kb = placeBomb(state, hero);
    assert.ok(kb && kb.kind === 'kitten');
    detonateBombChain(state, kb.id);
    assert.ok(state.blasts.some((b) => b.kind === 'kitten'));

    // 6. uno_reverse_panic
    applyPowerUpToPlayer(state, hero, {
      id: 'it-uno',
      col: hero.col,
      row: hero.row,
      kind: 'uno_reverse',
      ttl: 20,
    });
    assert.ok(state.enemies.every((e) => !e.alive || e.panicTimer === 6.0));

    // 7. monopoly_jackpot
    applyPowerUpToPlayer(state, hero, {
      id: 'it-mono',
      col: hero.col,
      row: hero.row,
      kind: 'monopoly_box',
      ttl: 20,
    });
    assert.equal(hero.hasShield, true);
    assert.ok(state.easterEggsTriggered.includes('monopoly_jackpot'));

    // 8. gunny_chicken_toss (via gunny_chicken power-up)
    applyPowerUpToPlayer(state, hero, {
      id: 'it-chicken',
      col: hero.col,
      row: hero.row,
      kind: 'gunny_chicken',
      ttl: 20,
    });
    assert.equal(hero.hasThrow, true);
    assert.ok(state.easterEggsTriggered.includes('gunny_chicken_toss'));

    // 9 & 10. domino_oppenheimer & portal_trickshot already verified above;
    // 11. afk_coffee_nap (stand still for 15s)
    const afkState = makeTestCampaign(1, 707);
    // Move enemies away so hero stays undisturbed
    for (const e of afkState.enemies) {
      e.col = 13;
      e.row = 9;
      e.x = 13.5;
      e.y = 9.5;
      e.freezeTimer = 30;
    }
    for (let i = 0; i < 310; i += 1) {
      stepBomberTick(afkState, 0.05, {});
    }
    assert.ok(afkState.easterEggsTriggered.includes('afk_coffee_nap'));

    // 12. self_deploy_friday
    assert.equal(applyExternalFridayEasterEgg(state, hero.id), true);
    assert.ok(state.easterEggsTriggered.includes('self_deploy_friday'));
  });

  it('normalizes Go backend ProjectedGameState 2D grid, crate->brick, match_over->finished, and RoomSnapshot', () => {
    const raw2dGrid: string[][] = Array.from({ length: BOMBER_ROWS }, (_, r) =>
      Array.from({ length: BOMBER_COLS }, (_, c) => {
        if (r === 0 || c === 0 || r === BOMBER_ROWS - 1 || c === BOMBER_COLS - 1) {
          return 'wall';
        }
        return r === 2 && c === 3 ? 'crate' : 'empty';
      }),
    );

    const normalized = normalizeBomberGameState({
      matchId: 'go-match-1',
      mode: 'online_pvp',
      mapId: 'cafe_plaza',
      phase: 'match_over',
      cols: 15,
      rows: 11,
      grid: raw2dGrid,
      players: [
        {
          id: 'u1',
          displayName: 'GoPlayer',
          characterId: 'cyber',
          x: 1,
          y: 1,
          alive: true,
          hp: 1,
          maxHp: 1,
          score: 1200,
        },
      ],
      explosions: [
        { id: 'ex-1', x: 3, y: 2, remainingSec: 0.4, ownerId: 'u1', kind: 'fire' },
      ],
      powerUps: [{ id: 'pu-1', x: 4, y: 2, kind: 'flame', ttl: 15 }],
      winnerId: 'u1',
    });

    assert.ok(normalized);
    assert.equal(normalized.phase, 'finished');
    assert.equal(normalized.grid.length, 165);
    assert.equal(getTileAt(normalized, 3, 2), 'brick');
    assert.equal(normalized.players[0].x, 1.5);
    assert.equal(normalized.players[0].y, 1.5);
    assert.equal(normalized.blasts.length, 1);
    assert.equal(normalized.visibleItems.length, 1);

    const snap = normalizeBomberRoomSnapshot({
      id: 'rm-bm-1',
      roomCode: 'BM4041',
      status: 'waiting',
      mode: 'online_pvp',
      mapId: 'portal_lab',
      maxPlayers: 4,
      aiDifficulty: 'hard',
      hostActorId: 'p1',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.ok(snap);
    assert.equal(snap.botDifficulty, 'hard');
    assert.equal(snap.isHost, true);
    assert.equal(snap.hostPlayerId, 'user-1');
  });

  it('sends fillWithBots: true on POST /api/minigames/bomber/rooms/{id}/start to match Go backend contract', async () => {
    const calls: Array<{ url: string; body: string }> = [];
    const g = globalThis as unknown as Record<string, unknown>;
    const prevWin = g.window;
    const prevFetch = g.fetch;
    g.window = {
      location: { origin: 'https://games.example.com' },
      __CNC_RUNTIME_CONFIG__: { apiUrl: 'https://api.example.com' },
    };
    g.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), body: String(init?.body ?? '') });
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            room: {
              id: 'rm-1',
              roomCode: 'BM1234',
              status: 'playing',
              mode: 'online_pvp',
              mapId: 'cafe_plaza',
              maxPlayers: 4,
              aiDifficulty: 'medium',
              hostActorId: 'p1',
              players: [],
            },
          }),
      } as unknown as Response;
    }) as typeof fetch;
    try {
      const res = await startBomberRoom('rm-1', { authToken: 'tok' });
      assert.equal(res.offline, false);
      assert.equal(res.room?.status, 'playing');
    } finally {
      if (prevWin === undefined) delete g.window;
      else g.window = prevWin;
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.example.com/api/minigames/bomber/rooms/rm-1/start');
    assert.deepEqual(JSON.parse(calls[0].body), { fillWithBots: true });
  });

  it('maps and ships all 25 Bomber 2D sprite & backdrop WebP assets on disk', () => {
    assert.equal(BOMBER_ALL_GRAPHIC_ASSET_FILES.length, 25);
    assert.equal(BOMBER_CHARACTER_LIST.length, 6);
    assert.equal(BOMBER_MAP_LIST.length, 7);

    for (const ch of BOMBER_CHARACTER_LIST) {
      assert.ok(
        ch.spriteUrl.startsWith('/minigames/bomber/char_'),
        `Character ${ch.id} missing char_*.webp spriteUrl`,
      );
      const diskPath = path.resolve(
        process.cwd(),
        'public',
        ch.spriteUrl.replace(/^\/+/, ''),
      );
      assert.equal(fs.existsSync(diskPath), true, `Missing ${diskPath}`);
    }

    for (const m of BOMBER_MAP_LIST) {
      assert.ok(
        m.backdropUrl.startsWith('/minigames/bomber/bg_'),
        `Map ${m.id} missing bg_*.webp backdropUrl`,
      );
      const diskPath = path.resolve(
        process.cwd(),
        'public',
        m.backdropUrl.replace(/^\/+/, ''),
      );
      assert.equal(fs.existsSync(diskPath), true, `Missing ${diskPath}`);
    }

    for (const file of BOMBER_ALL_GRAPHIC_ASSET_FILES) {
      const diskPath = path.resolve(
        process.cwd(),
        'public/minigames/bomber',
        file,
      );
      assert.equal(
        fs.existsSync(diskPath),
        true,
        `Missing Bomber graphic asset on disk: ${diskPath}`,
      );
      assert.ok(
        fs.statSync(diskPath).size > 2048,
        `Bomber graphic asset looks empty: ${diskPath}`,
      );
    }
  });

  it('enforces headless engine purity (zero React/DOM/CSS imports), <=900 lines, and zero em/en dashes', () => {
    const pureFiles = [
      'src/lib/minigame/bomber/types.ts',
      'src/lib/minigame/bomber/characters.ts',
      'src/lib/minigame/bomber/maps.ts',
      'src/lib/minigame/bomber/stages.ts',
      'src/lib/minigame/bomber/engineHazards.ts',
      'src/lib/minigame/bomber/engineCombat.ts',
      'src/lib/minigame/bomber/engineDamage.ts',
      'src/lib/minigame/bomber/enginePowerUps.ts',
      'src/lib/minigame/bomber/aiBot.ts',
      'src/lib/minigame/bomber/engine.ts',
    ];
    for (const rel of pureFiles) {
      const raw = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.equal(
        /from\s+['"]react['"]|window\.|document\.|\.css['"]/.test(raw),
        false,
        `${rel} must remain pure headless TS without React/DOM/CSS`,
      );
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `${rel} must not contain Unicode em/en dashes`,
      );
      assert.ok(
        raw.split(/\r?\n/).length <= 900,
        `${rel} must be <= 900 lines`,
      );
    }
  });
});
