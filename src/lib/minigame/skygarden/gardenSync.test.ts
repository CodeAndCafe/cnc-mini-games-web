import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GardenSync,type SyncReply } from '@/lib/minigame/skygarden/gardenSync';

import { computeSceneLayout } from '@/components/minigame/skygarden/skyLayout';

interface G {
  seq: number;
  n: number;
}
interface A {
  actionId?: string;
  type: string;
  atSec?: number;
}
interface R {
  success: boolean;
  messageVi: string;
}

function setup(server: { garden: G; online: boolean; reject?: string }, queue: A[] = []) {
  const saved = { queue: [...queue], rejected: [] as string[], sent: [] as A[] };
  let now = 1000;
  const apply = (g: G, a: A) => {
    if (a.type === 'bad') return { ok: false as const, error: 'no' };
    g.seq += 1;
    g.n += 1;
    return { ok: true as const, result: { success: true, messageVi: '' } };
  };
  const sync = new GardenSync<G, A, R>(
    { seq: 0, n: 0 },
    {
      clone: (g) => ({ ...g }),
      apply,
      advance: () => undefined,
      seq: (g) => g.seq,
      nowSec: () => now,
      fetch: async () =>
        server.online
          ? { status: 'ok', garden: { ...server.garden } }
          : { status: 'offline' },
      send: async (a): Promise<SyncReply<G, R>> => {
        await new Promise((r) => setTimeout(r, 1));
        if (!server.online) return { status: 'offline' };
        saved.sent.push(a);
        if (server.reject === a.type) return { status: 'rejected', error: 'refused' };
        const res = apply(server.garden, a);
        return { status: 'ok', garden: { ...server.garden }, result: res.ok ? res.result : null };
      },
      onChange: () => undefined,
      onRejected: (_a, e) => saved.rejected.push(e),
      loadQueue: () => saved.queue,
      saveQueue: (q) => {
        saved.queue = q;
      },
    },
  );
  return { sync, saved, at: (v: number) => (now = v) };
}

const settle = () => new Promise((r) => setTimeout(r, 150));

describe('Sky Garden saving', () => {
  it('shows every action at once and ends equal to the server', async () => {
    const server = { garden: { seq: 5, n: 5 }, online: true };
    const { sync, saved } = setup(server);
    sync.start();
    await settle();
    for (let i = 0; i < 4; i += 1) assert.equal(sync.act({ type: 'water' }).ok, true);
    assert.equal(sync.garden.n, 9);
    await settle();
    assert.equal(sync.garden.n, 9);
    assert.equal(server.garden.n, 9);
    assert.equal(sync.pending, 0);
    assert.deepEqual(saved.queue, []);
    sync.stop();
  });

  it('keeps offline actions with their own time and sends them when the network is back', async () => {
    const server = { garden: { seq: 0, n: 0 }, online: false };
    const { sync, saved, at } = setup(server);
    sync.start();
    await settle();
    sync.act({ type: 'plant' });
    at(1300);
    sync.act({ type: 'water' });
    await settle();
    assert.equal(sync.online, false);
    assert.equal(saved.queue.length, 2);
    server.online = true;
    at(9000);
    sync.wake();
    await settle();
    assert.deepEqual(
      saved.sent.map((a) => a.atSec),
      [1000, 1300],
    );
    assert.equal(sync.garden.n, 2);
    sync.stop();
  });

  it('sends actions left over from an earlier visit', async () => {
    const server = { garden: { seq: 0, n: 0 }, online: true };
    const { sync, saved } = setup(server, [{ type: 'plant', atSec: 500 }]);
    sync.start();
    await settle();
    assert.equal(saved.sent[0].atSec, 500);
    assert.equal(sync.garden.n, 1);
    sync.stop();
  });

  it('undoes only the refused action and reports it', async () => {
    const server = { garden: { seq: 0, n: 0 }, online: true, reject: 'steal' };
    const { sync, saved } = setup(server);
    sync.start();
    await settle();
    sync.act({ type: 'steal' });
    sync.act({ type: 'water' });
    assert.equal(sync.garden.n, 2);
    await settle();
    assert.equal(sync.garden.n, 1);
    assert.deepEqual(saved.rejected, ['refused']);
    sync.stop();
  });

  it('ignores an older garden that arrives late', async () => {
    const server = { garden: { seq: 8, n: 8 }, online: true };
    const { sync } = setup(server);
    sync.start();
    await settle();
    sync.adopt({ seq: 3, n: 3 });
    assert.equal(sync.garden.n, 8);
    assert.equal(sync.act({ type: 'bad' }).ok, false);
    sync.stop();
  });
});

describe('Sky Garden scene layout', () => {
  for (const [w, h] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 1024],
    [800, 360],
    [1280, 720],
    [1920, 1080],
  ]) {
    it(`keeps all 8 pots inside the free area at ${w}x${h}`, () => {
      const insets = { top: h < 400 ? 60 : 100, bottom: h < 400 ? 60 : 130 };
      const l = computeSceneLayout(w, h, insets);
      assert.equal(l.plots.length, 8);
      for (const p of l.plots) {
        assert.ok(p.x - p.cell * 0.4 >= 0 && p.x + p.cell * 0.4 <= w, `x ${p.x}`);
        assert.ok(p.y - p.cell >= 0 && p.y <= h - insets.bottom, `y ${p.y}`);
      }
      const gap = l.plots[1].x - l.plots[0].x;
      assert.ok(gap >= 40, `pots are ${gap}px apart, too tight for a finger`);
    });
  }
});
