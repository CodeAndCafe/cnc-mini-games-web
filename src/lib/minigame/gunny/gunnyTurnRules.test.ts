import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import { fireBossBallisticSalvo } from '@/lib/minigame/gunny/bossShared';
import {
  applyGunnyAction,
  createGunnyMatch,
  stepGunnyBotOrBoss,
} from '@/lib/minigame/gunny/engine';
import {
  type GunnyTransport,
  GunnyMatchController,
} from '@/lib/minigame/gunny/matchController';
import { createGunnyRng } from '@/lib/minigame/gunny/physics';
import { buildMapTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  BossId,
  GunnyAction,
  GunnyActorState,
  GunnyGameState,
} from '@/lib/minigame/gunny/types';

const BOSSES: BossId[] = [
  'ant_queen',
  'gulu_king',
  'mathias',
  'frost_empress',
  'sky_dragon',
];

function active(state: GunnyGameState): GunnyActorState {
  const actor = state.actors.find((a) => a.id === state.activeActorId);
  assert.ok(actor);
  return actor;
}

function act(state: GunnyGameState, action: GunnyAction): GunnyGameState {
  const res = applyGunnyAction(state, action, state.activeActorId);
  assert.equal(res.ok, true, res.error);
  return res.state;
}

function step(state: GunnyGameState): GunnyGameState {
  return active(state).playerType === 'boss' || active(state).team !== 1
    ? stepGunnyBotOrBoss(state).state
    : act(state, { type: 'skip' });
}

function duel(): GunnyGameState {
  return createGunnyMatch({
    mode: 'solo_pvp',
    mapId: 'bridge',
    playerName: 'Me',
    playerId: 'me',
    weaponId: 'luudan',
    avatarId: 'knight',
    seed: 11,
  });
}

function raid(
  bossId: BossId,
  squad: 1 | 2 | 4,
  seed: number,
  pveMode: 'campaign' | 'chaos_mutator' = 'campaign',
): GunnyGameState {
  const state = createGunnyMatch({
    mode: 'boss_raid',
    pveMode,
    bossId,
    mapId: GUNNY_BOSSES[bossId].mapId,
    playerName: 'Me',
    playerId: 'me',
    weaponId: 'luudan',
    avatarId: 'knight',
    allyBotCount: (squad - 1) as 0 | 1 | 3,
    seed,
  });
  assert.equal(state.actors.filter((a) => a.team === 1).length, squad);
  return state;
}

const bossOf = (state: GunnyGameState): GunnyActorState => {
  const boss = state.actors.find((a) => a.playerType === 'boss' && a.alive);
  assert.ok(boss);
  return boss;
};

describe('Gunny turn rules', () => {
  it('charges a full turn for skipping and grants 20 dander', () => {
    let state = duel();
    let last = '';
    for (let i = 0; i < 12; i += 1) {
      const me = active(state);
      assert.notEqual(me.id, last, 'skipping must not give another turn');
      last = me.id;
      const before = me.dander;
      state = act(state, { type: 'skip' });
      const after = state.actors.find((a) => a.id === last);
      assert.equal(after?.dander, Math.min(200, before + 20));
    }
  });

  it('keeps the delay of used items when skipping', () => {
    const delayAfter = (useItem: boolean): number => {
      let state = duel();
      const id = state.activeActorId;
      for (const a of state.actors) a.delay = 0;
      if (useItem) state = act(state, { type: 'use_item', itemId: 'heal' });
      state = act(state, { type: 'skip' });
      return state.actors.find((a) => a.id === id)?.delay ?? 0;
    };
    assert.ok(delayAfter(true) > delayAfter(false));
  });

  it('seals items during the turn of the victim, then expires', () => {
    let state = duel();
    const victimId = state.actors.find((a) => a.id !== state.activeActorId)?.id;
    for (const a of state.actors) {
      if (a.id === victimId) a.statuses.sealTurns = 1;
    }
    state = act(state, { type: 'skip' });
    assert.equal(state.activeActorId, victimId);
    assert.equal(
      applyGunnyAction(state, { type: 'use_item', itemId: 'add_one' }).ok,
      false,
    );
    state = act(state, { type: 'skip' });
    const victim = state.actors.find((a) => a.id === victimId);
    assert.equal(victim?.statuses.sealTurns, 0);
  });

  for (const pveMode of ['campaign', 'chaos_mutator'] as const) {
    it(`gives every player a turn before a telegraph lands (${pveMode})`, () => {
      let checks = 0;
      for (const bossId of BOSSES) {
        for (const squad of [1, 2, 4] as const) {
          let state = raid(bossId, squad, 77 + squad, pveMode);
          const waiting = new Map<string, Set<string>>();
          for (let i = 0; i < 90 && state.phase !== 'finished'; i += 1) {
            const actor = active(state);
            if (actor.team === 1) {
              actor.hp = actor.maxHp;
              waiting.forEach((ids) => ids.delete(actor.id));
            } else if (actor.playerType === 'boss') {
              if (i > 60) actor.hp = Math.round(actor.maxHp / 4);
              else if (i > 30) actor.hp = Math.round(actor.maxHp / 2);
            }
            state = step(state);
            const pending = (state.hazardZones ?? []).map((z) => z.id);
            const boss = state.actors.find(
              (a) => a.playerType === 'boss' && a.alive,
            );
            if (boss?.bossRageState === 'charging') pending.push('rage');
            const alive = state.actors.filter((a) => a.team === 1 && a.alive);
            for (const [id, ids] of Array.from(waiting)) {
              if (pending.includes(id)) continue;
              checks += 1;
              const missed = alive.filter((p) => ids.has(p.id));
              assert.equal(missed.length, 0, `${bossId} ${squad}P ${id}`);
              waiting.delete(id);
            }
            for (const id of pending) {
              if (!waiting.has(id)) {
                waiting.set(id, new Set(alive.map((p) => p.id)));
              }
            }
          }
        }
      }
      assert.ok(checks > 20, `only ${checks} telegraphs seen`);
    });
  }

  it('never shatters a solo player, but still threatens a squad', () => {
    const frostTurn = (squad: 1 | 2, seed: number): GunnyGameState => {
      let state = raid('gulu_king', squad, seed);
      bossOf(state).bossCycleIndex = 1;
      while (active(state).playerType !== 'boss') state = step(state);
      return step(state);
    };
    let soloFrozen = 0;
    let squadShattered = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      for (const squad of [1, 2] as const) {
        let state = frostTurn(squad, seed * 31);
        const isFrozen = (): boolean =>
          state.actors.some((a) => a.team === 1 && a.statuses.frozenTurns > 0);
        if (squad === 1) {
          const ticks = state.statusTicks ?? [];
          if (isFrozen() || ticks.some((t) => t.kind === 'frozen_skip')) {
            soloFrozen += 1;
          }
        }
        let freeAllyActed = false;
        while (active(state).playerType !== 'boss') {
          freeAllyActed = true;
          state = step(state);
        }
        if (squad === 1) assert.equal(isFrozen(), false);
        else if (isFrozen()) {
          assert.ok(freeAllyActed);
          squadShattered += 1;
        }
      }
    }
    assert.ok(soloFrozen > 0);
    assert.ok(squadShattered > 0);
  });

  it('lets boss shots through its own crystal wall', () => {
    const state = raid('gulu_king', 1, 31);
    const boss = bossOf(state);
    const target = state.actors.find((a) => a.team === 1);
    assert.ok(target);
    const terrain = buildMapTerrain(state.mapId, state.craters);
    const wall = {
      id: 'w',
      x: boss.x - 125,
      y: boss.y,
      width: 34,
      height: 220,
      hp: 480,
      maxHp: 480,
    };
    state.crystalWalls = [wall];
    const shots = fireBossBallisticSalvo({
      state,
      terrain,
      boss,
      target,
      count: 3,
      ballStyle: 'boss_cannon',
      craterRadius: 34,
      blastRadius: 64,
      damageMult: 0.9,
      isFrost: false,
      preferHighArc: false,
      rng: createGunnyRng(5),
    });
    assert.equal(shots.length, 3);
    assert.equal(state.crystalWalls[0]?.hp, 480);
    assert.ok(shots.some((s) => s.impact.x < wall.x - 60));
  });

  it('skips an expired online turn once, even when the server refuses', async () => {
    const state = { ...duel(), activeActorId: 'me', phase: 'aiming' as const };
    const sent: GunnyAction[] = [];
    const refuse = { room: null, offline: false, error: 'no' };
    const transport = {
      submit: (action: GunnyAction) => {
        sent.push(action);
        return Promise.resolve(refuse);
      },
      stepAI: () => Promise.resolve(refuse),
      refetch: () => Promise.resolve(refuse),
      subscribe: () => () => undefined,
    } as unknown as GunnyTransport;
    let now = 1000;
    const match = new GunnyMatchController({
      initialState: state,
      myActorId: 'me',
      transport,
      allowOfflineFallback: false,
      now: () => now,
      onToast: () => undefined,
      playSfx: () => undefined,
    } as ConstructorParameters<typeof GunnyMatchController>[0]);
    match.start();
    now += state.turnTimeLimitSec * 1000 - 100;
    match.tick(now, 16);
    assert.equal(sent.length, 0);
    for (let i = 0; i < 5; i += 1) {
      now += 200;
      match.tick(now, 16);
      for (let k = 0; k < 12; k += 1) await Promise.resolve();
    }
    assert.equal(sent.filter((a) => a.type === 'skip').length, 1);
    match.stop();
  });
});

describe('Gunny stranded Bomblings', () => {
  it('never spends a turn on a Bombling that cannot move or explode', () => {
    let state = createGunnyMatch({
      mode: 'boss_raid',
      bossId: 'mathias',
      mapId: 'volcano',
      playerName: 'Tester',
      playerId: 'me',
      weaponId: 'luudan',
      avatarId: 'knight',
      botDifficulty: 'easy',
    });
    const me = state.actors.find((a) => a.id === 'me');
    assert.ok(me);
    me.hp = 50000;
    me.maxHp = 50000;
    let marches = 0;
    for (let i = 0; i < 150 && state.phase !== 'finished'; i += 1) {
      const before = active(state);
      if (!before.isBot) {
        state = act(state, { type: 'skip' });
        continue;
      }
      state = stepGunnyBotOrBoss(state).state;
      const after = state.actors.find((a) => a.id === before.id);
      if (before.playerType !== 'minion' || !after?.alive) continue;
      marches += 1;
      assert.notEqual(after.x, before.x, `${before.id} idled at x=${before.x}`);
    }
    assert.ok(marches > 0);
  });
});
