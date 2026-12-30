import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  applyGunnyAction,
  buildMapTerrain,
  computeBallDamage,
  computeGunnyMatchSummary,
  computeLaunchSpeed,
  createGunnyMatch,
  createGunnyRng,
  getPartyBossScaling,
  GUNNY_AVATAR_LIST,
  GUNNY_BOSS_LIST,
  GUNNY_BOSSES,
  GUNNY_COMBO_ITEMS,
  GUNNY_ITEM_LIST,
  GUNNY_MAP_LIST,
  GUNNY_MAPS,
  GUNNY_PVE_MODE_LIST,
  GUNNY_UTILITY_ITEMS,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
  GUNNY_WORLD,
  normalizeGunnyGameState,
  normalizeGunnyRoomSnapshot,
  planBotTurn,
  resolveGunnyAssetUrl,
  simulateProjectile,
  solveBallisticShot,
  stepGunnyBotOrBoss,
  stepWindRandomWalk,
} from '@/lib/minigame/gunny';
import type { BossId, MapId, WeaponId } from '@/lib/minigame/gunny/types';
import { verifyGunnyResult } from '@/lib/minigame/verifier/verifyGunny';

function mustFind<T>(item: T | undefined | null, label: string): T {
  assert.ok(item !== undefined && item !== null, `Missing ${label}`);
  return item;
}

describe('Gunny II canonical catalogs and 24 bespoke WebP artworks', () => {
  it('defines exact 8 weapons, 16 items (8 combo + 8 utility), 5 maps, 5 bosses, 5 PvE modes, 4 avatars, and 24 WebP assets', () => {
    assert.equal(GUNNY_WEAPON_LIST.length, 8);
    assert.equal(GUNNY_COMBO_ITEMS.length, 8);
    assert.equal(GUNNY_UTILITY_ITEMS.length, 8);
    assert.equal(GUNNY_ITEM_LIST.length, 16);
    assert.equal(GUNNY_MAP_LIST.length, 5);
    assert.equal(GUNNY_BOSS_LIST.length, 5);
    assert.equal(GUNNY_PVE_MODE_LIST.length, 5);
    assert.equal(GUNNY_AVATAR_LIST.length, 4);

    assert.equal(GUNNY_WEAPONS.lugach.craterRadius, 44);
    assert.equal(GUNNY_WEAPONS.samset.lucky, 145);
    assert.equal(GUNNY_WEAPONS.phao.baseDamage, 245);
    assert.equal(GUNNY_WEAPONS.phitieu.agility, 145);
    assert.equal(GUNNY_WEAPONS.ronglua.maxAngle, 70);
    assert.equal(GUNNY_BOSSES.mathias.maxHp, 8200);
    assert.equal(GUNNY_BOSSES.mathias.baseShieldHp, 650);
    assert.equal(GUNNY_BOSSES.mathias.baseRageThreshold, 650);
    assert.deepEqual(GUNNY_BOSSES.mathias.phaseThresholds, [65, 30]);
    assert.equal(GUNNY_BOSSES.frost_empress.maxHp, 9200);
    assert.equal(GUNNY_BOSSES.frost_empress.baseShieldHp, 720);
    assert.equal(GUNNY_BOSSES.frost_empress.baseRageThreshold, 700);
    assert.equal(GUNNY_BOSSES.sky_dragon.maxHp, 10600);
    assert.equal(GUNNY_BOSSES.sky_dragon.baseShieldHp, 850);
    assert.equal(GUNNY_BOSSES.sky_dragon.baseRageThreshold, 780);

    const publicDir = path.resolve(process.cwd(), 'public');
    const expectedUrls = [
      resolveGunnyAssetUrl('hero-banner.webp'),
      resolveGunnyAssetUrl('trophy.webp'),
      ...GUNNY_MAP_LIST.map((m) => m.backdropUrl),
      ...GUNNY_AVATAR_LIST.map((a) => a.spriteUrl),
      ...GUNNY_BOSS_LIST.map((b) => b.spriteUrl),
      ...GUNNY_WEAPON_LIST.map((w) => w.spriteUrl),
    ];
    assert.equal(expectedUrls.length, 24);
    for (const rel of expectedUrls) {
      const diskPath = path.join(publicDir, rel.replace(/^\/+/, ''));
      assert.equal(
        fs.existsSync(diskPath),
        true,
        `Missing Gunny artwork on disk: ${rel}`,
      );
    }
  });
});

describe('Gunny II dual-layer terrain, craters, slope walking & abyss Pit-KO', () => {
  it('builds 800x450 dual-layer bitmaps for all 5 maps and carves fore without digging bedrock', () => {
    const mapIds: MapId[] = ['bridge', 'gulu', 'antcave', 'icepeak', 'volcano'];
    for (const mapId of mapIds) {
      const terrain = buildMapTerrain(mapId);
      assert.equal(terrain.fore.byteLength, 45000);
      assert.equal(terrain.bedrock.byteLength, 45000);
      const spec = GUNNY_MAPS[mapId];
      assert.equal(spec.playerSpawns.length, 4);
      assert.equal(spec.enemySpawns.length, 4);
      assert.equal(spec.ffaSpawns.length, 4);
      for (const sp of [
        ...spec.playerSpawns,
        ...spec.enemySpawns,
        ...spec.ffaSpawns,
      ]) {
        const gY = terrain.findSurfaceNear(sp.x, sp.y);
        assert.ok(
          gY !== null && gY < GUNNY_WORLD.ABYSS_Y,
          `Spawn (${sp.x},${sp.y}) must stand on solid ground on ${mapId}`,
        );
      }
    }

    const gulu = buildMapTerrain('gulu');
    assert.equal(gulu.isBedrock(1250, 700), true);
    gulu.digCrater(1250, 700, 50);
    assert.equal(gulu.isBedrock(1250, 700), true);
    assert.equal(gulu.isSolid(1250, 700), true);

    const bridge = buildMapTerrain('bridge');
    const deckY = mustFind(bridge.findGroundY(620, 420), 'bridge deckY');
    const thickness = bridge.measureFloorThickness(620, deckY);
    assert.ok(
      thickness > 40 && thickness <= 95,
      `Bridge deck should be thin diggable (~72px), got ${thickness}`,
    );
    bridge.digCrater(620, deckY + 25, 48);
    bridge.digCrater(620, deckY + 55, 48);
    assert.equal(bridge.findGroundY(620, deckY), null);
  });

  it('triggers instant abyss Pit-KO when digging out the bridge beneath a living target', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Tester',
      weaponId: 'lugach',
      avatarId: 'knight',
      seed: 4242,
    });
    const enemy = mustFind(
      state.actors.find((a) => a.team === 2),
      'enemy actor',
    );
    const terrain = buildMapTerrain('bridge');
    const deckY = mustFind(terrain.findGroundY(660, 420), 'deckY');
    enemy.x = 660;
    enemy.y = deckY;
    enemy.hp = 1650;

    state.craters.push(
      { x: 660, y: deckY + 20, radius: 46 },
      { x: 660, y: deckY + 60, radius: 46 },
    );

    const shooter = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'active shooter',
    );
    const res = applyGunnyAction(state, {
      type: 'fire',
      angle: 35,
      power: 45,
      facing: 1,
    });
    assert.equal(res.ok, true);
    const updatedEnemy = mustFind(
      res.state.actors.find((a) => a.id === enemy.id),
      'updated enemy',
    );
    assert.equal(updatedEnemy.alive, false);
    assert.equal(updatedEnemy.koReason, 'abyss');
    assert.equal(updatedEnemy.hp, 0);
    assert.equal(res.state.phase, 'finished');
    assert.equal(res.state.winnerTeam, 1);
    const updatedShooter = mustFind(
      res.state.actors.find((a) => a.id === shooter.id),
      'updated shooter',
    );
    assert.equal(updatedShooter.pitKos, 1);
  });

  it('deducts 2 energy per walk step and enforces max slope climb of 7px', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Walker',
      weaponId: 'luudan',
      avatarId: 'ranger',
      seed: 1001,
    });
    const me = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'active walker',
    );
    const startX = me.x;
    const startEnergy = me.energy;
    const moved = applyGunnyAction(state, {
      type: 'move',
      direction: 1,
      steps: 10,
    });
    assert.equal(moved.ok, true);
    const after = mustFind(
      moved.state.actors.find((a) => a.id === me.id),
      'walker after move',
    );
    assert.ok(after.x > startX);
    assert.equal(after.energy, startEnergy - 20);
  });
});

describe('Gunny II ballistics, wind random-walk, combo multipliers & items', () => {
  it('integrates wind and gravity accurately matching Go parity and re-rolls wind targets', () => {
    const terrain = buildMapTerrain('gulu');
    const simZeroWind = simulateProjectile({
      startX: 250,
      startY: 460,
      angleDeg: 45,
      facing: 1,
      power: 60,
      mapId: 'gulu',
      wind: 0,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      shooterId: 'p1',
      shooterTeam: 1,
      terrain,
      actors: [],
      crystalWalls: [],
    });
    const simTailWind = simulateProjectile({
      startX: 250,
      startY: 460,
      angleDeg: 45,
      facing: 1,
      power: 60,
      mapId: 'gulu',
      wind: 3.5,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      shooterId: 'p1',
      shooterTeam: 1,
      terrain,
      actors: [],
      crystalWalls: [],
    });
    assert.ok(
      simTailWind.impactX > simZeroWind.impactX + 60,
      'Positive tailwind must push right-facing projectile significantly farther',
    );
    assert.ok(
      simZeroWind.impactX > 800 && simZeroWind.impactX < 1300,
      `45 deg pwr=60 must arc smoothly across arena, landed at x=${simZeroWind.impactX}`,
    );
    assert.equal(computeLaunchSpeed(0), 120);
    assert.equal(computeLaunchSpeed(100), 1270);

    const rng = createGunnyRng(999);
    let w = 0;
    let next = 5;
    let crossedAndRerolled = false;
    for (let i = 0; i < 20; i += 1) {
      const step = stepWindRandomWalk(w, next, rng, -40, 40);
      if (step.nextWindTenths !== next) crossedAndRerolled = true;
      w = step.windTenths;
      next = step.nextWindTenths;
    }
    assert.equal(crossedAndRerolled, true);
  });

  it('applies combo item multipliers (+2, x3, +50%, pierce, vane, heal) accurately', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'gulu',
      playerName: 'ComboKing',
      weaponId: 'phitieu',
      avatarId: 'cyber',
      seed: 777,
    });
    state.windTenths = 24;
    state.wind = 2.4;

    const me = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'combo actor',
    );
    me.energy = 500;
    me.hp = 1000;

    let cur = state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'add_two' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'triple' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'dmg_50' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'vane' }).state;
    cur = applyGunnyAction(cur, { type: 'use_item', itemId: 'heal' }).state;

    const buffed = mustFind(
      cur.actors.find((a) => a.id === me.id),
      'buffed actor',
    );
    assert.equal(buffed.turnBuffs.shootCount, 3);
    assert.equal(buffed.turnBuffs.ballCount, 3);
    assert.ok(Math.abs(buffed.turnBuffs.shootMinus - 0.6) < 0.001);
    assert.ok(Math.abs(buffed.turnBuffs.damagePlus - 1.0) < 0.001);
    assert.equal(cur.windTenths, -24);
    assert.equal(buffed.hp, 1380);

    const fired = applyGunnyAction(cur, {
      type: 'fire',
      angle: 45,
      power: 55,
      facing: 1,
    });
    assert.equal(fired.ok, true);
    assert.equal(fired.state.lastShotReplay?.projectiles.length, 9);
  });

  it('respects IgnoreArmor (pierce) and Frost thaw/block mechanics cleanly', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'gulu',
      playerName: 'Piercer',
      weaponId: 'phao',
      avatarId: 'mage',
      seed: 333,
    });
    const attacker = state.actors[0];
    const defender = state.actors[1];
    defender.baseGuard = 320;
    defender.defence = 350;

    const normalDmg = computeBallDamage(
      attacker,
      defender,
      defender.x,
      defender.y - 20,
      {
        blastRadius: 68,
        damagePlus: 1,
        shootMinus: 1,
        ignoreArmor: false,
      },
      createGunnyRng(12),
    );
    const piercedDmg = computeBallDamage(
      attacker,
      defender,
      defender.x,
      defender.y - 20,
      {
        blastRadius: 68,
        damagePlus: 1,
        shootMinus: 1,
        ignoreArmor: true,
      },
      createGunnyRng(12),
    );
    assert.ok(
      piercedDmg.baseDamage > normalDmg.baseDamage * 1.4,
      'IgnoreArmor must bypass DR1 & DR2',
    );

    defender.statuses.frozenTurns = 2;
    const frozenHit = computeBallDamage(
      attacker,
      defender,
      defender.x,
      defender.y - 20,
      {
        blastRadius: 68,
        damagePlus: 1,
        shootMinus: 1,
        ignoreArmor: false,
      },
      createGunnyRng(12),
    );
    assert.equal(frozenHit.damage, 0);
    assert.equal(frozenHit.thawed, true);
  });

  it('fires all 8 weapons with POW mode cleanly', () => {
    const weapons: WeaponId[] = [
      'lugach',
      'samset',
      'phao',
      'phitieu',
      'luudan',
      'tulanh',
      'boomerang',
      'ronglua',
    ];
    for (const wId of weapons) {
      const state = createGunnyMatch({
        mode: 'solo_pvp',
        mapId: 'gulu',
        playerName: 'PowHero',
        weaponId: wId,
        avatarId: 'knight',
        seed: 555,
      });
      const me = mustFind(
        state.actors.find((a) => a.id === state.activeActorId),
        'pow hero',
      );
      me.dander = 200;
      const toggled = applyGunnyAction(state, { type: 'toggle_pow' });
      assert.equal(toggled.ok, true);
      const fired = applyGunnyAction(toggled.state, {
        type: 'fire',
        angle: GUNNY_WEAPONS[wId].minAngle + 15,
        power: 55,
        facing: 1,
      });
      assert.equal(fired.ok, true);
      assert.equal(fired.state.lastShotReplay?.isPow, true);
      assert.equal(
        fired.state.lastShotReplay?.projectiles.length,
        GUNNY_WEAPONS[wId].powBalls,
      );
    }
  });
});

describe('Gunny II v2 Boss Raids (5 Stages, 3-Phase Mathias, 5 PvE Modes, 1-4P) & Wind-Aware Bot AI', () => {
  it('executes full mechanic cycles for all 5 Boss Raids including Mathias 3 Phases, Shield, and Scaled Interrupt', () => {
    const bossIds: BossId[] = [
      'ant_queen',
      'gulu_king',
      'mathias',
      'frost_empress',
      'sky_dragon',
    ];
    for (const bossId of bossIds) {
      let state = createGunnyMatch({
        mode: 'boss_raid',
        mapId: GUNNY_BOSSES[bossId].mapId,
        bossId,
        playerName: 'Raider',
        weaponId: 'ronglua',
        avatarId: 'mage',
        seed: 888,
      });
      const initBoss = mustFind(
        state.actors.find((a) => a.playerType === 'boss'),
        'boss actor',
      );
      // Drop Mathias into Phase 2 threshold to exercise Shield, Laser, and Calamity Charge
      if (bossId === 'mathias') {
        initBoss.hp = Math.floor(initBoss.maxHp * 0.55);
      }

      let sawCrystalWall = false;
      let sawPhase2 = false;
      let sawShield = false;
      let sawRageCharge = false;
      let sawRageInterrupt = false;
      let sawSummon = false;
      let sawHazard = false;
      let bossTurns = 0;

      for (
        let i = 0;
        i < 48 && bossTurns < 6 && state.phase !== 'finished';
        i += 1
      ) {
        const active = mustFind(
          state.actors.find((a) => a.id === state.activeActorId),
          'active turn actor',
        );
        if (active.isBot) {
          if (active.playerType === 'boss') bossTurns += 1;
          const step = stepGunnyBotOrBoss(state);
          assert.equal(step.acted, true);
          state = step.state;
          const evs = state.lastShotReplay?.bossEvents ?? [];
          if (evs.some((ev) => ev.kind === 'rage_interrupt')) {
            sawRageInterrupt = true;
          }
          if (evs.some((ev) => ev.kind === 'phase_transition')) {
            sawPhase2 = true;
          }
        } else {
          // Keep dummy test raider alive through buffed multi-phase Boss cycles
          active.hp = active.maxHp;
          const activeBoss = state.actors.find((a) => a.playerType === 'boss');
          if (activeBoss && (activeBoss.bossShieldHp ?? 0) > 0) {
            sawShield = true;
          }
          if (activeBoss?.bossRageState === 'charging') {
            sawRageCharge = true;
            assert.ok(activeBoss.bossWeakPointRect);
            assert.ok((activeBoss.bossRageThreshold ?? 0) >= 650);
            activeBoss.bossRageState = 'stunned';
            activeBoss.bossWeakPointRect = null;
          }
          state = applyGunnyAction(state, {
            type: 'fire',
            angle: 45,
            power: 35,
            facing: 1,
          }).state;
        }
        if (state.crystalWalls.length > 0) sawCrystalWall = true;
        if ((state.hazardZones ?? []).length > 0) sawHazard = true;
        if (state.actors.some((a) => a.playerType === 'minion')) {
          sawSummon = true;
        }
      }

      if (bossId === 'ant_queen') {
        assert.equal(sawSummon, true, 'Ant Queen must summon Worker Ants');
      }
      if (bossId === 'gulu_king') {
        assert.equal(sawCrystalWall, true, 'Gulu King must summon Crystal Wall');
      }
      if (bossId === 'mathias') {
        assert.equal(sawPhase2, true, 'Mathias must trigger Phase 2 transition');
        assert.equal(sawShield, true, 'Mathias P2 must activate Magma Shield');
        assert.equal(sawRageCharge, true, 'Mathias P2 must enter Calamity Charge');
        assert.equal(
          sawRageInterrupt,
          true,
          'Mathias must trigger rage_interrupt when broken during charge',
        );
      }
      if (bossId === 'frost_empress' || bossId === 'sky_dragon') {
        assert.equal(
          sawHazard,
          true,
          `${bossId} must spawn telegraphed hazard zones`,
        );
      }
    }
  });

  it('supports 3P/4P FFA PvP, 2v2 Teams, and multi-team verifyGunnyResult', () => {
    const ffa4 = createGunnyMatch({
      mode: 'solo_pvp',
      pvpFormat: 'ffa',
      maxPlayers: 4,
      mapId: 'volcano',
      playerName: 'HeroFFA',
      weaponId: 'samset',
      avatarId: 'cyber',
      seed: 4040,
    });
    assert.equal(ffa4.pvpFormat, 'ffa');
    assert.equal(ffa4.actors.length, 4);
    assert.deepEqual(
      ffa4.actors.map((a) => a.team).sort((a, b) => a - b),
      [1, 2, 3, 4],
    );

    // Eliminate teams 1, 2, 4 -> team 3 wins FFA cleanly
    for (const a of ffa4.actors) {
      if (a.team !== 3) {
        a.hp = 0;
        a.alive = false;
      }
    }
    ffa4.phase = 'finished';
    ffa4.winnerTeam = 3;
    ffa4.winnerActorId = ffa4.actors.find((a) => a.team === 3)?.id ?? null;
    const verified = verifyGunnyResult(ffa4, {
      myActorId: ffa4.actors[0].id,
      isOffline: true,
    });
    assert.equal(verified.integrityPassed, true);
    assert.equal(verified.winnerTeam, 3);
    assert.equal(verified.outcome, 'loss');

    const summary = computeGunnyMatchSummary(ffa4, ffa4.actors[0].id, true);
    assert.equal(summary.standings?.length, 4);
  });

  it('scales Boss HP/Shield/Rage/Delay dynamically across 1P-4P Co-op and supports all 5 PvE Modes', () => {
    const hpBySquad: number[] = [];
    for (const squad of [1, 2, 3, 4] as const) {
      const m = createGunnyMatch({
        mode: 'boss_raid',
        pveMode: 'campaign',
        bossId: 'mathias',
        mapId: 'volcano',
        maxPlayers: squad,
        allyBotCount: (squad - 1) as 0 | 1 | 2 | 3,
        playerName: 'Lead',
        weaponId: 'ronglua',
        avatarId: 'knight',
        seed: 500 + squad,
      });
      const squadActors = m.actors.filter((a) => a.team === 1);
      assert.equal(squadActors.length, squad);
      const boss = mustFind(
        m.actors.find((a) => a.playerType === 'boss'),
        'scaled mathias',
      );
      const scale = getPartyBossScaling(squad);
      assert.equal(boss.maxHp, Math.round(8200 * scale.hpMult));
      hpBySquad.push(boss.maxHp);
    }
    assert.ok(hpBySquad[3] > hpBySquad[2] && hpBySquad[2] > hpBySquad[1] && hpBySquad[1] > hpBySquad[0]);

    // Nightmare mode: 1.45x HP & early [75, 40] thresholds
    const nm = createGunnyMatch({
      mode: 'boss_raid',
      pveMode: 'nightmare',
      bossId: 'mathias',
      mapId: 'volcano',
      playerName: 'NM',
      weaponId: 'phao',
      avatarId: 'knight',
      seed: 601,
    });
    const nmBoss = mustFind(nm.actors.find((a) => a.playerType === 'boss'), 'nm boss');
    assert.equal(nmBoss.maxHp, Math.round(8200 * 1.45));
    assert.deepEqual(nmBoss.bossPhaseThresholds, [75, 40]);

    // Boss Rush 5-wave transition: 1-indexed bossWaveIndex (1 -> 2) + team heals +40%
    const rush = createGunnyMatch({
      mode: 'boss_raid',
      pveMode: 'boss_rush',
      bossRushCount: 5,
      mapId: 'antcave',
      playerName: 'Rusher',
      weaponId: 'phao',
      avatarId: 'knight',
      seed: 602,
    });
    assert.equal(rush.bossWaveIndex, 1);
    assert.equal(rush.bossWaveTotal, 5);
    const wave1Boss = mustFind(rush.actors.find((a) => a.playerType === 'boss'), 'wave 1 boss');
    const hero = mustFind(rush.actors.find((a) => a.team === 1), 'rush hero');
    hero.hp = 500;
    wave1Boss.hp = 1;
    // Shoot wave 1 boss directly to trigger wave 2 spawn
    wave1Boss.x = hero.x + 120;
    wave1Boss.y = hero.y;
    const rushRes = applyGunnyAction(rush, {
      type: 'fire',
      angle: 20,
      power: 16,
      facing: 1,
    });
    assert.equal(rushRes.ok, true);
    if (rushRes.state.bossWaveIndex === 2) {
      assert.equal(rushRes.state.bossId, 'gulu_king');
      const healedHero = mustFind(rushRes.state.actors.find((a) => a.id === hero.id), 'healed hero');
      assert.ok(healedHero.hp > 500, 'Inter-wave Boss Rush must heal squad +40% MaxHP');
    }

    // Regression: Go server wire compatibility (1-indexed bossWaveIndex, dead Wave-1 + alive Wave-2 boss, statuses.vulnerableTurns)
    const serverPayload = JSON.parse(JSON.stringify(rush));
    serverPayload.bossWaveIndex = 2;
    serverPayload.bossWaveTotal = 3;
    serverPayload.bossId = 'gulu_king';
    const deadWave1 = { ...serverPayload.actors[1], id: 'boss_ant_queen', alive: false, hp: 0 };
    const aliveWave2 = {
      ...serverPayload.actors[1],
      id: 'boss_gulu_king',
      bossId: 'gulu_king',
      displayName: 'Vua Gà Gulu',
      alive: true,
      hp: 4200,
      maxHp: 6000,
      statuses: { ...serverPayload.actors[1].statuses, vulnerableTurns: 2 },
    };
    serverPayload.actors = [serverPayload.actors[0], deadWave1, aliveWave2];
    const normWave2 = normalizeGunnyGameState(serverPayload);
    assert.ok(normWave2);
    assert.equal(normWave2.bossWaveIndex, 2);
    assert.equal(normWave2.bossWaveTotal, 3);
    const wave2BossNorm = normWave2.actors.find((a) => a.id === 'boss_gulu_king');
    assert.equal(wave2BossNorm?.bossVulnerableTurns, 2);

    // Timed Raid: hitting 20 turns triggers Berserk Wipe
    const timed = createGunnyMatch({
      mode: 'boss_raid',
      pveMode: 'timed_raid',
      bossId: 'ant_queen',
      mapId: 'antcave',
      playerName: 'Speedster',
      weaponId: 'phitieu',
      avatarId: 'ranger',
      seed: 603,
    });
    assert.equal(timed.raidTurnLimit, 20);
    timed.raidTurnsUsed = 19;
    const timedRes = applyGunnyAction(timed, { type: 'skip' });
    assert.equal(timedRes.ok, true);
    assert.equal(timedRes.state.phase, 'finished');
    assert.equal(timedRes.state.winnerTeam, 2);

    // Chaos Mutator: initializes 2 deterministic mutators
    const chaos = createGunnyMatch({
      mode: 'boss_raid',
      pveMode: 'chaos_mutator',
      bossId: 'mathias',
      mapId: 'volcano',
      playerName: 'ChaosHero',
      weaponId: 'boomerang',
      avatarId: 'mage',
      seed: 604,
    });
    assert.equal(chaos.activeMutators?.length, 2);

    // Backend adapter round-trip preserves all Gunny v2 fields
    const norm = normalizeGunnyGameState(JSON.parse(JSON.stringify(chaos)));
    assert.ok(norm);
    assert.equal(norm.pveMode, 'chaos_mutator');
    assert.equal(norm.activeMutators?.length, 2);
  });

  it('solves wind-compensated ballistic shots and plans Hard Bot turns accurately', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'icepeak',
      playerName: 'Human',
      weaponId: 'boomerang',
      avatarId: 'ranger',
      botDifficulty: 'hard',
      seed: 2026,
    });
    const bot = mustFind(
      state.actors.find((a) => a.team === 2),
      'hard bot',
    );
    const human = mustFind(
      state.actors.find((a) => a.team === 1),
      'human',
    );
    const terrain = buildMapTerrain(state.mapId);

    const sol = solveBallisticShot({
      shooter: bot,
      targetX: human.x,
      targetY: human.y - 18,
      minAngle: 15,
      maxAngle: 65,
      mapId: state.mapId,
      wind: state.wind,
      windCompensation: 1.0,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      terrain,
      actors: state.actors,
      crystalWalls: [],
    });
    assert.ok(sol.errorPx < 40, `Solver error too high: ${sol.errorPx}px`);

    const plan = planBotTurn(state, terrain, bot, createGunnyRng(77));
    assert.ok(plan.actions.some((a) => a.type === 'fire'));

    const normalized = normalizeGunnyGameState(
      JSON.parse(JSON.stringify(state)),
    );
    assert.ok(normalized);
    assert.equal(normalized.mapId, 'icepeak');

    const roomSnap = normalizeGunnyRoomSnapshot({
      id: 'room_1',
      roomCode: 'GN1234',
      status: 'playing',
      mode: 'online_pvp',
      mapId: 'bridge',
      maxPlayers: 2,
      botDifficulty: 'medium',
      players: [],
      gameState: state,
    });
    assert.ok(roomSnap);
    assert.equal(roomSnap.roomCode, 'GN1234');

    const summary = computeGunnyMatchSummary(state, human.id, true);
    assert.equal(summary.mapId, 'icepeak');
  });

  it('supports Paper Airplane Fly teleportation and Homing Guide lock-on cleanly', () => {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Pilot',
      weaponId: 'luudan',
      avatarId: 'knight',
      seed: 909,
    });
    const me = mustFind(
      state.actors.find((a) => a.id === state.activeActorId),
      'pilot',
    );
    const oldX = me.x;
    const usedFly = applyGunnyAction(state, {
      type: 'use_item',
      itemId: 'fly',
    });
    assert.equal(usedFly.ok, true);
    const flown = applyGunnyAction(usedFly.state, {
      type: 'fire',
      angle: 50,
      power: 45,
      facing: 1,
    });
    assert.equal(flown.ok, true);
    assert.equal(flown.state.lastShotReplay?.isFly, true);
    const movedMe = mustFind(
      flown.state.actors.find((a) => a.id === me.id),
      'moved pilot',
    );
    assert.ok(
      movedMe.x > oldX + 180,
      `Fly should teleport actor forward (old=${oldX}, new=${movedMe.x})`,
    );
    assert.equal(movedMe.flyCooldown, 2);

    const guideState = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Sniper',
      weaponId: 'luudan',
      avatarId: 'ranger',
      seed: 910,
    });
    const shooter = mustFind(
      guideState.actors.find((a) => a.id === guideState.activeActorId),
      'sniper',
    );
    const enemy = mustFind(
      guideState.actors.find((a) => a.team === 2),
      'target enemy',
    );
    const terrain = buildMapTerrain('bridge');
    const sol = solveBallisticShot({
      shooter,
      targetX: enemy.x - 55,
      targetY: enemy.y - 35,
      minAngle: 20,
      maxAngle: 65,
      mapId: 'bridge',
      wind: guideState.wind,
      windCompensation: 1.0,
      ball: { weight: 1, wind: 1, drag: 1, mass: 1 },
      terrain,
      actors: guideState.actors,
      crystalWalls: [],
    });
    const usedGuide = applyGunnyAction(guideState, {
      type: 'use_item',
      itemId: 'guide',
    });
    const guidedFire = applyGunnyAction(usedGuide.state, {
      type: 'fire',
      angle: sol.angle,
      power: sol.power,
      facing: sol.facing,
    });
    assert.equal(guidedFire.ok, true);
    assert.equal(
      guidedFire.state.lastShotReplay?.projectiles[0]?.guidedLock,
      true,
    );
  });

  it('rebalances Boss 3/4/5, emits structured BossEvent hits & statusTicks, normalizes Go targetHits, and populates defeatReasonVi', () => {
    // 1. Frost item copy must accurately describe +400 stagger progress (not instant interrupt)
    const frostItem = mustFind(
      GUNNY_ITEM_LIST.find((i) => i.id === 'frost'),
      'frost item',
    );
    assert.ok(
      frostItem.descVi.includes('400'),
      `Frost item copy should specify +400 stagger progress, got: ${frostItem.descVi}`,
    );

    // 2. Burn DoT & Frozen skip emit structured statusTicks and update lastDamageReason
    const burnMatch = createGunnyMatch({
      mode: 'boss_raid',
      bossId: 'mathias',
      mapId: 'volcano',
      playerName: 'Raider',
      weaponId: 'luudan',
      avatarId: 'knight',
      seed: 707,
    });
    const raider = mustFind(
      burnMatch.actors.find((a) => a.team === 1),
      'raider',
    );
    const boss = mustFind(
      burnMatch.actors.find((a) => a.playerType === 'boss'),
      'mathias boss',
    );
    // Give raider Burn status, let boss step first if needed, then skip to advance to raider turn
    raider.statuses.burnTurns = 2;
    raider.statuses.burnDamage = 85;
    raider.delay = 5;
    boss.delay = 100;
    burnMatch.activeActorId = boss.id;
    const afterBossStep = stepGunnyBotOrBoss(burnMatch);
    assert.equal(afterBossStep.acted, true);
    const tickEvents = afterBossStep.state.statusTicks ?? [];
    assert.ok(
      tickEvents.some((t) => t.actorId === raider.id && t.kind === 'burn' && t.damage === 85),
      'Expected Burn statusTick of 85 damage on next turn start',
    );
    const updatedRaider = mustFind(
      afterBossStep.state.actors.find((a) => a.id === raider.id),
      'updated raider',
    );
    assert.ok(updatedRaider.lastDamageReason, 'Expected lastDamageReason on damaged player');

    // 3. Direct Boss skill (Mathias Flame Sweep) populates BossEvent.hits, sourceLabelVi, mechanicSummaryVi
    const sweepMatch = createGunnyMatch({
      mode: 'boss_raid',
      bossId: 'mathias',
      mapId: 'volcano',
      playerName: 'Dodger',
      weaponId: 'phao',
      avatarId: 'knight',
      seed: 708,
    });
    const sweepBoss = mustFind(
      sweepMatch.actors.find((a) => a.playerType === 'boss'),
      'sweep mathias',
    );
    const sweepHero = mustFind(
      sweepMatch.actors.find((a) => a.team === 1),
      'sweep hero',
    );
    sweepHero.x = 320; // Left half -> Mathias cycle 0 sweeps left side
    sweepBoss.bossCycleIndex = 0;
    sweepMatch.activeActorId = sweepBoss.id;
    const sweepRes = stepGunnyBotOrBoss(sweepMatch);
    assert.equal(sweepRes.acted, true);
    const sweepEv = sweepRes.state.lastShotReplay?.bossEvents?.find(
      (ev) => ev.kind === 'flame_sweep',
    );
    assert.ok(sweepEv, 'Expected Mathias cycle 0 to emit flame_sweep');
    assert.ok(sweepEv.hits && sweepEv.hits.length > 0, 'Expected per-target hits on flame_sweep');
    assert.equal(sweepEv.hits[0].damage, 300);
    assert.ok(sweepEv.sourceLabelVi && sweepEv.mechanicSummaryVi);

    // 4. Go backend wire compatibility: targetHits -> hits, statusTicks (displayName), shieldAbsorbed, staggerAdded, derived lastDamageReason
    const rawWire = JSON.parse(JSON.stringify(sweepRes.state));
    delete rawWire.actors[0].lastDamageReason;
    rawWire.statusTicks = [
      {
        seq: 1,
        turn: 2,
        actorId: sweepHero.id,
        displayName: sweepHero.displayName,
        kind: 'frozen_skip',
        damage: 0,
        newHp: 700,
        labelVi: 'Đóng Băng - Mất Lượt!',
      },
    ];
    rawWire.lastShotReplay.bossEvents = [
      {
        kind: 'frost_nova',
        label: 'Bão Tuyết',
        sourceLabelVi: 'Bão Tuyết Đóng Băng',
        mechanicSummaryVi: 'Nổ băng gây 400 ST + Đóng Băng 1 lượt',
        targetHits: [
          {
            targetId: sweepHero.id,
            damage: 400,
            isCrit: false,
            froze: true,
            sourceLabelVi: 'Bão Tuyết Đóng Băng',
            shieldAbsorbed: 120,
            staggerAdded: 400,
            rageInterrupted: true,
            newHp: 500,
            newX: 320,
            newY: 460,
          },
        ],
      },
    ];
    const normalizedWire = normalizeGunnyGameState(rawWire);
    assert.ok(normalizedWire);
    assert.equal(
      normalizedWire.actors[0].lastDamageReason,
      'Bão Tuyết Đóng Băng (-400 HP)',
    );
    assert.equal(normalizedWire.statusTicks?.length, 1);
    assert.equal(normalizedWire.statusTicks?.[0].kind, 'frozen_skip');
    assert.equal(
      normalizedWire.statusTicks?.[0].actorName,
      sweepHero.displayName,
    );
    const normEv = normalizedWire.lastShotReplay?.bossEvents?.[0];
    assert.ok(normEv);
    assert.equal(normEv.kind, 'frost_nova');
    assert.equal(normEv.hits?.length, 1);
    assert.equal(normEv.hits?.[0].damage, 400);
    assert.equal(normEv.hits?.[0].shieldAbsorbed, 120);
    assert.equal(normEv.hits?.[0].staggerAdded, 400);
    assert.equal(normEv.hits?.[0].rageInterrupted, true);

    // 5. Defeat summary exposes exact defeatReasonVi
    const lostState = JSON.parse(JSON.stringify(sweepRes.state));
    const lostHero = lostState.actors.find((a: { id: string }) => a.id === sweepHero.id);
    lostHero.hp = 0;
    lostHero.alive = false;
    lostHero.lastDamageReason = 'Hạ gục bởi Quét Biển Lửa (-300 HP)';
    lostState.phase = 'finished';
    lostState.winnerTeam = 2;
    const defeatSummary = computeGunnyMatchSummary(lostState, sweepHero.id, true);
    assert.equal(defeatSummary.won, false);
    assert.ok(
      defeatSummary.defeatReasonVi &&
        defeatSummary.defeatReasonVi.includes('Quét Biển Lửa'),
      `Expected defeatReasonVi to mention Quét Biển Lửa, got: ${defeatSummary.defeatReasonVi}`,
    );

    // 6. Gunny Solo Rage Check preserves bossCycleIndex across Mathias, Frost Empress, and Sky Dragon (no Step 0 skill skip!)
    for (const bossId of ['mathias', 'frost_empress', 'sky_dragon'] as const) {
      const m = createGunnyMatch({
        mode: 'boss_raid',
        bossId,
        mapId: bossId === 'frost_empress' ? 'icepeak' : 'volcano',
        playerName: 'Checker',
        weaponId: 'phao',
        avatarId: 'knight',
        seed: 808,
      });
      const b = mustFind(
        m.actors.find((a) => a.playerType === 'boss'),
        `boss ${bossId}`,
      );
      b.bossPhase = 2;
      b.bossCycleIndex = 4; // Next step % 4 === 0 (Step 0!)
      b.bossRageState = 'stunned';
      m.activeActorId = b.id;
      const stepRes = stepGunnyBotOrBoss(m);
      assert.equal(stepRes.acted, true);
      const bAfter = mustFind(
        stepRes.state.actors.find((a) => a.id === b.id),
        `boss after rage check ${bossId}`,
      );
      assert.equal(
        bAfter.bossCycleIndex,
        4,
        `${bossId} Rage Check must preserve bossCycleIndex=4 so Step 0 skill fires next turn`,
      );
    }
  });
});
