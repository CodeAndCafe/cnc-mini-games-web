import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  chargePowerAt,
  GunnyAimController,
  MIN_FIRE_POWER,
} from '@/lib/minigame/gunny/aimController';
import {
  applyGunnyAction,
  createGunnyMatch,
  stepGunnyBotOrBoss,
} from '@/lib/minigame/gunny/engine';
import { GUNNY_MAP_LIST } from '@/lib/minigame/gunny/maps';
import {
  GunnyMatchController,
  type GunnyTransport,
  type GunnyTransportReply,
} from '@/lib/minigame/gunny/matchController';
import { buildMapTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  GunnyAction,
  GunnyGameState,
  GunnyRoomSnapshot,
} from '@/lib/minigame/gunny/types';

import {
  extractTerrainContours,
  GUNNY_TERRAIN_THEMES,
} from '@/components/minigame/gunny/gunnyTerrainArt';
import { TerrainCanvasSurface } from '@/components/minigame/gunny/GunnyTerrainSurface';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
};
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** A match in which it is my turn. */
function newMatch(): GunnyGameState {
  const state = createGunnyMatch({
    mode: 'solo_pvp',
    mapId: 'bridge',
    playerName: 'Tester',
    playerId: 'me',
    weaponId: 'luudan',
    avatarId: 'knight',
    botDifficulty: 'easy',
  });
  return { ...state, activeActorId: 'me', phase: 'aiming' };
}

/** Plays the server with the shared engine; answers only when told to. */
class FakeServer implements GunnyTransport {
  public received: GunnyAction[] = [];
  public aiCalls = 0;
  public aiReplies: GunnyTransportReply[] = [];
  public override: GunnyTransportReply | null = null;
  public version = 1;
  private waiting: Array<() => void> = [];
  private push: ((room: GunnyRoomSnapshot) => void) | null = null;

  constructor(public state: GunnyGameState) {}

  public room(): GunnyRoomSnapshot {
    return {
      id: 'room',
      version: this.version,
      gameState: this.state,
    } as unknown as GunnyRoomSnapshot;
  }

  public submit = (action: GunnyAction): Promise<GunnyTransportReply> => {
    this.received.push(action);
    return new Promise((resolve) => {
      this.waiting.push(() => {
        if (this.override) {
          resolve(this.override);
          return;
        }
        const next = applyGunnyAction(this.state, action, 'me');
        if (!next.ok) {
          resolve({ room: null, offline: false, error: next.error });
          return;
        }
        this.state = next.state;
        this.version += 1;
        resolve({ room: this.room(), offline: false });
      });
    });
  };

  public stepAI = (): Promise<GunnyTransportReply> => {
    this.aiCalls += 1;
    return Promise.resolve(
      this.aiReplies.shift() ?? { room: null, offline: false, error: 'busy' },
    );
  };

  public refetch = (): Promise<GunnyTransportReply> =>
    Promise.resolve({ room: this.room(), offline: false });

  public subscribe: GunnyTransport['subscribe'] = (handlers) => {
    this.push = handlers.onRoomUpdate;
    return () => {
      this.push = null;
    };
  };

  public async answer(): Promise<void> {
    this.waiting.shift()?.();
    await settle();
  }

  public stream(room: GunnyRoomSnapshot): void {
    this.push?.(room);
  }
}

function setup(options: { transport?: boolean; offlineOk?: boolean } = {}) {
  const clock = { now: 1000 };
  const toasts: string[] = [];
  const initial = newMatch();
  const server = new FakeServer(initial);
  const match = new GunnyMatchController({
    initialState: initial,
    myActorId: 'me',
    transport: options.transport === false ? null : server,
    allowOfflineFallback: options.offlineOk ?? true,
    onToast: (m) => toasts.push(m),
    playSfx: () => undefined,
    now: () => clock.now,
  });
  match.start();
  const frames = (ms: number) => {
    for (let t = 0; t < ms; t += 16) {
      clock.now += 16;
      match.tick(clock.now, 16);
    }
  };
  const shoot = (heldMs = 700) => {
    match.aim.press('key', clock.now);
    frames(heldMs);
    match.aim.release('key', clock.now);
  };
  const me = () => {
    const actor = match.state.actors.find((a) => a.id === 'me');
    assert.ok(actor);
    return actor;
  };
  return { clock, toasts, server, match, frames, shoot, me };
}

describe('Gunny hold-to-charge', () => {
  const aimWithShots = () => {
    const shots: number[] = [];
    let short = 0;
    const aim = new GunnyAimController({
      onFire: (p) => shots.push(p),
      onTooShort: () => {
        short += 1;
      },
    });
    return { aim, shots, shortTaps: () => short };
  };

  it('derives power from held time, up to 100 and back down', () => {
    assert.equal(Math.round(chargePowerAt(0)), 2);
    assert.equal(Math.round(chargePowerAt(1000)), 74);
    assert.ok(chargePowerAt(1361) > 99.5);
    assert.ok(chargePowerAt(2000) < 60);
    for (let ms = 0; ms < 9000; ms += 7) {
      const p = chargePowerAt(ms);
      assert.ok(p >= 1 && p <= 100, `power ${p} at ${ms}`);
    }
  });

  it('gives the same shot however few frames were drawn', () => {
    const smooth = aimWithShots();
    smooth.aim.setReady(true, 0);
    smooth.aim.press('key', 0);
    for (let t = 16; t <= 800; t += 16) smooth.aim.tick(t, 16);
    smooth.aim.release('key', 800);
    const frozen = aimWithShots();
    frozen.aim.setReady(true, 0);
    frozen.aim.press('key', 0);
    frozen.aim.release('key', 800);
    assert.deepEqual(smooth.shots, frozen.shots);
    assert.equal(smooth.shots.length, 1);
  });

  it('starts charging when the turn arrives while the key is already down', () => {
    const { aim, shots } = aimWithShots();
    aim.press('key', 100);
    assert.equal(aim.charging, false);
    aim.setReady(true, 5000);
    assert.equal(aim.charging, true);
    aim.release('key', 5500);
    assert.deepEqual(shots, [Math.round(chargePowerAt(500))]);
  });

  it('does not charge if the early press was already released', () => {
    const { aim, shots } = aimWithShots();
    aim.press('key', 100);
    aim.release('key', 200);
    aim.setReady(true, 5000);
    assert.equal(aim.charging, false);
    assert.deepEqual(shots, []);
  });

  it('ignores auto-repeat and the other trigger during a hold', () => {
    const { aim, shots } = aimWithShots();
    aim.setReady(true, 0);
    aim.press('key', 0);
    aim.press('key', 500);
    aim.press('pointer', 520);
    aim.release('pointer', 600);
    assert.equal(aim.charging, true);
    aim.release('key', 700);
    assert.deepEqual(shots, [Math.round(chargePowerAt(700))]);
  });

  it('drops a cancelled hold until the key is pressed anew', () => {
    const { aim, shots } = aimWithShots();
    aim.setReady(true, 0);
    aim.press('key', 0);
    aim.cancel();
    aim.press('key', 40);
    assert.equal(aim.charging, false, 'auto-repeat must not resume');
    aim.clearBlock();
    aim.press('key', 80);
    assert.equal(aim.charging, true);
    aim.release('key', 480);
    assert.equal(shots.length, 1);
  });

  it('treats a touch of the key as a mistake, not as a shot', () => {
    const { aim, shots, shortTaps } = aimWithShots();
    aim.setReady(true, 0);
    aim.press('key', 0);
    aim.release('key', 20);
    assert.deepEqual(shots, []);
    assert.equal(shortTaps(), 1);
    // A long hold that swings back near zero is still a deliberate shot.
    aim.press('key', 100);
    aim.release('key', 100 + 2750);
    assert.equal(shots.length, 1);
    assert.ok(shots[0] >= MIN_FIRE_POWER);
  });
});

describe('Gunny match controller', () => {
  it('launches the shell on release, before the server has answered', async () => {
    const { match, server, shoot } = setup();
    shoot();
    const flight = match.playback;
    assert.ok(flight);
    assert.equal(flight.post, null);
    assert.ok(flight.replay.projectiles[0].points.length > 5);
    assert.equal(match.getView().canAct, false);
    assert.equal(server.received.at(-1)?.type, 'fire');

    match.finishPlayback(flight.id);
    assert.equal(match.playback, flight, 'cannot end before the real result');

    await server.answer();
    assert.equal(match.playback, flight, 'same flight, now confirmed');
    assert.ok(flight.post);
    match.finishPlayback(flight.id);
    assert.equal(match.playback, null);
    match.stop();
  });

  it('takes the shot back when the server refuses it', async () => {
    const { match, server, shoot, toasts } = setup();
    server.override = { room: null, offline: false, error: 'Không hợp lệ' };
    shoot();
    assert.ok(match.playback);
    await server.answer();
    assert.equal(match.playback, null);
    assert.deepEqual(toasts, ['Không hợp lệ']);
    assert.equal(match.getView().canAct, true);
    match.stop();
  });

  it('walks at once and sends the distance in few requests', async () => {
    const { match, server, frames, me } = setup();
    const x0 = me().x;
    const energy0 = me().energy;
    match.holdWalk(1);
    frames(600);
    const live = match.walker.livePose();
    assert.ok(live && live.x > x0 + 60, 'moves without any reply');
    match.releaseWalk(1);
    match.walker.stop();
    for (let i = 0; i < 4; i += 1) await server.answer();
    const moves = server.received.filter((a) => a.type === 'move');
    assert.ok(moves.length <= 2, `${moves.length} requests`);
    const onServer = server.state.actors.find((a) => a.id === 'me');
    assert.equal(me().x, onServer?.x);
    assert.equal(me().energy, onServer?.energy);
    assert.ok(me().energy < energy0);
    match.stop();
  });

  it('never loses a shot fired while a move is still travelling', async () => {
    const { match, server, frames, shoot } = setup();
    match.holdWalk(1);
    frames(200);
    shoot();
    assert.ok(match.playback, 'the shell flies at once');
    for (let i = 0; i < 4; i += 1) await server.answer();
    assert.deepEqual(
      server.received.map((a) => a.type),
      ['move', 'fire'],
    );
    match.stop();
  });

  it('applies an item once when the stream overtakes the reply', async () => {
    const { match, server, me } = setup();
    const energy0 = me().energy;
    match.useItem('dmg_10');
    const spent = energy0 - me().energy;
    assert.ok(spent > 0, 'shown immediately');

    const ahead = applyGunnyAction(server.state, server.received[0], 'me');
    assert.ok(ahead.ok);
    server.stream({ ...server.room(), version: 2, gameState: ahead.state });
    assert.equal(energy0 - me().energy, spent);
    await server.answer();
    assert.equal(energy0 - me().energy, spent);
    match.stop();
  });

  it('ignores snapshots that are older than what is on screen', async () => {
    const { match, server, me } = setup();
    const old = server.room();
    match.useItem('dmg_10');
    await server.answer();
    const energy = me().energy;
    server.stream(old);
    assert.equal(me().energy, energy);
    match.stop();
  });

  it('keeps showing the old health until the shot has been played', () => {
    const { match, server } = setup();
    const bot = stepGunnyBotOrBoss({
      ...server.state,
      activeActorId: server.state.actors.find((a) => a.isBot)?.id ?? '',
    });
    assert.ok(bot.acted && bot.state.lastShotReplay);
    server.state = bot.state;
    server.version = 5;
    const before = match.state;
    server.stream(server.room());
    assert.equal(match.state, before);
    match.stop();
  });

  it('continues a solo match on this device when the server is gone', async () => {
    const { match, server, shoot, toasts } = setup();
    server.override = { room: null, offline: true };
    shoot();
    const flight = match.playback;
    await server.answer();
    assert.equal(match.getView().isOffline, true);
    assert.equal(match.playback, flight);
    assert.ok(flight?.post, 'the shot is settled by the local engine');
    assert.equal(toasts.length, 1);
    match.stop();
  });

  it('asks again when a bot turn was refused', async () => {
    const { match, server } = setup();
    const botId = server.state.actors.find((a) => a.isBot)?.id ?? '';
    server.state = { ...server.state, activeActorId: botId };
    server.version = 3;
    server.stream(server.room());
    await wait(30);
    assert.equal(server.aiCalls, 1);
    await wait(800);
    assert.equal(server.aiCalls, 2);
    match.stop();
  });

  it('plays a rematch locally without touching the finished room', async () => {
    const { match, server, shoot } = setup();
    match.restartLocally(newMatch());
    assert.equal(match.getView().isOffline, true);
    shoot();
    await settle();
    assert.equal(server.received.length, 0);
    assert.ok(match.playback?.post);
    match.stop();
  });

  it('starts a waiting hold once the arena has warmed up', () => {
    const { match, clock } = setup();
    match.holdInput(true);
    match.aim.press('key', clock.now);
    clock.now += 700;
    match.tick(clock.now, 16);
    assert.equal(match.getView().canAct, false);
    assert.equal(match.aim.charging, false);
    match.holdInput(false);
    assert.equal(match.aim.charging, true);
    clock.now += 500;
    match.aim.release('key', clock.now);
    assert.equal(match.aim.power, Math.round(chargePowerAt(500)));
    match.stop();
  });

  it('stays silent after it was stopped', async () => {
    const { match, server, shoot } = setup();
    shoot();
    match.stop();
    let calls = 0;
    match.subscribe(() => {
      calls += 1;
    });
    await server.answer();
    assert.equal(calls, 0);
    assert.equal(match.playback, null);
  });
});

function createMockCanvasContext(): {
  ctx: CanvasRenderingContext2D;
  drawImageCalls: number;
  fillCalls: number;
  strokeCalls: number;
} {
  const stats = { drawImageCalls: 0, fillCalls: 0, strokeCalls: 0 };
  const grad = { addColorStop: () => undefined };
  const ctx = {
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'high',
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    rotate: () => undefined,
    scale: () => undefined,
    clearRect: () => undefined,
    fillRect: () => undefined,
    strokeRect: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    quadraticCurveTo: () => undefined,
    arc: () => undefined,
    ellipse: () => undefined,
    fill: () => {
      stats.fillCalls += 1;
    },
    stroke: () => {
      stats.strokeCalls += 1;
    },
    drawImage: () => {
      stats.drawImageCalls += 1;
    },
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  } as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    get drawImageCalls() {
      return stats.drawImageCalls;
    },
    get fillCalls() {
      return stats.fillCalls;
    },
    get strokeCalls() {
      return stats.strokeCalls;
    },
  };
}

describe('Gunny Layered Hand-Painted Terrain Surface & Themes (#273)', () => {
  it('defines bespoke non-amber palettes for all 5 maps and preserves collision bitmasks during contour extraction', () => {
    for (const spec of GUNNY_MAP_LIST) {
      const theme = GUNNY_TERRAIN_THEMES[spec.id];
      assert.ok(theme, `missing terrain theme for ${spec.id}`);
      const serialized = JSON.stringify(theme);
      assert.equal(/#f59e0b|245,\s*158,\s*11/i.test(serialized), false);

      const terrain = buildMapTerrain(spec.id);
      const foreBefore = new Uint8Array(terrain.fore);
      const bedBefore = new Uint8Array(terrain.bedrock);
      const contours = extractTerrainContours(terrain);

      assert.ok(contours.topRuns.length >= 1, `${spec.id} must have top runs`);
      assert.ok(
        contours.bottomRuns.length >= 1,
        `${spec.id} must have bottom runs`,
      );
      assert.deepEqual(terrain.fore, foreBefore);
      assert.deepEqual(terrain.bedrock, bedBefore);
    }
  });

  it('paints full-res foreground, reinforced granite bedrock, and dynamic scorched craters across all 5 maps', () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const prevDocument = g.document;
    let totalDraws = 0;

    g.document = {
      createElement: (tag: string) => {
        if (tag !== 'canvas') return {};
        const mock = createMockCanvasContext();
        return {
          width: 0,
          height: 0,
          getContext: () => {
            totalDraws += 1;
            return mock.ctx;
          },
        };
      },
    };

    try {
      for (const spec of GUNNY_MAP_LIST) {
        const surface = new TerrainCanvasSurface(buildMapTerrain(spec.id));
        assert.equal(surface.canvas.width, 1600);
        assert.equal(surface.canvas.height, 900);
        assert.ok(surface.topY > 0 && surface.topY < 700);

        surface.rehearse();
        surface.syncCraters([
          { x: 420, y: 540, radius: 44 },
          { x: 1180, y: 520, radius: 56 },
        ]);
        surface.carveCrater({ x: 800, y: 560, radius: 48 });

        const target = createMockCanvasContext();
        surface.draw(target.ctx);
        assert.equal(target.drawImageCalls, 1);
      }
      assert.ok(totalDraws >= GUNNY_MAP_LIST.length * 4);
    } finally {
      if (prevDocument === undefined) delete g.document;
      else g.document = prevDocument;
    }
  });
});

describe('Gunny shots that arrive out of step', () => {
  /** The room as it looks once a bot has fired after my turn ended. */
  function roomAfterBotShot(state: GunnyGameState, version: number) {
    let next = applyGunnyAction(state, { type: 'skip' }, 'me').state;
    const seq = next.lastShotReplay?.seq ?? 0;
    for (let i = 0; i < 5 && (next.lastShotReplay?.seq ?? 0) === seq; i += 1) {
      next = stepGunnyBotOrBoss(next).state;
    }
    assert.notEqual(next.lastShotReplay?.shooterId, 'me');
    return { id: 'room', version, gameState: next } as unknown as GunnyRoomSnapshot;
  }

  it('drops my unconfirmed shot when the server has moved on to another shooter', () => {
    const { server, match, shoot } = setup();
    shoot();
    assert.equal(match.playback?.post, null);
    server.stream(roomAfterBotShot(server.state, 9));
    assert.notEqual(match.playback?.replay.shooterId, 'me');
    match.stop();
  });

  it('shows the waiting shot after my own was refused', async () => {
    const { server, match, shoot, clock } = setup();
    server.override = { room: null, offline: false, error: 'late' };
    shoot();
    clock.now += 5000;
    server.stream(roomAfterBotShot(server.state, 9));
    await server.answer();
    clock.now += 5000;
    await wait(1100);
    assert.ok(match.playback?.post, 'the bot shot must be on screen');
    match.stop();
  });
});
