import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  deleteBauCuaRoom,
  normalizeBauCuaRoomSnapshot,
} from '@/lib/minigame/baucua';
import type { BauCuaRoomSnapshot } from '@/lib/minigame/baucua/types';
import {
  deleteBomberRoom,
  normalizeBomberRoomSnapshot,
} from '@/lib/minigame/bomber';
import type { BomberRoomSnapshot } from '@/lib/minigame/bomber/types';
import {
  deleteGunnyRoom,
  normalizeGunnyRoomSnapshot,
} from '@/lib/minigame/gunny';
import type { GunnyRoomSnapshot } from '@/lib/minigame/gunny/types';
import {
  deleteKittensRoom,
  normalizeKittensRoomSummary,
} from '@/lib/minigame/kittens';
import type { KittensRoomSummary } from '@/lib/minigame/kittens/types';
import {
  deleteLudoRoom,
  normalizeLudoRoomSnapshot,
} from '@/lib/minigame/ludo';
import type { LudoRoomSnapshot } from '@/lib/minigame/ludo/types';
import {
  DEFAULT_GAME_RULES,
  deleteMonopolyRoom,
  normalizeRoomSnapshot,
} from '@/lib/minigame/monopoly';
import type { RoomSnapshot } from '@/lib/minigame/monopoly/types';
import {
  createSelfCloseTracker,
  createWaitingRoomLeaveGuard,
  formatRoomClosedNotice,
  isViewerRoomHost,
} from '@/lib/minigame/shared/roomLifecycle';
import {
  deleteArcadeRoom,
  sendRoomLeaveKeepalive,
  subscribeArcadeSse,
} from '@/lib/minigame/shared/transport';
import { deleteSkyGardenRoom } from '@/lib/minigame/skygarden/api';
import type { SkyGardenRoomSnapshot } from '@/lib/minigame/skygarden/types';
import {
  deleteUnoRoom,
  getDefaultUnoRules,
  normalizeUnoRoomSummary,
} from '@/lib/minigame/uno';
import type { UnoRoomSummary } from '@/lib/minigame/uno/types';

import { BauCuaHubView } from '@/components/minigame/baucua/BauCuaHubView';
import { BauCuaWaitingLobby } from '@/components/minigame/baucua/BauCuaWaitingLobby';
import { BomberHubView } from '@/components/minigame/bomber/BomberHubView';
import { BomberWaitingLobby } from '@/components/minigame/bomber/BomberWaitingLobby';
import { GunnyHubView } from '@/components/minigame/gunny/GunnyHubView';
import { GunnyWaitingLobby } from '@/components/minigame/gunny/GunnyWaitingLobby';
import { KittensHubView } from '@/components/minigame/kittens/KittensHubView';
import { KittensWaitingLobby } from '@/components/minigame/kittens/KittensWaitingLobby';
import { LudoHubView } from '@/components/minigame/ludo/LudoHubView';
import { LudoWaitingLobby } from '@/components/minigame/ludo/LudoWaitingLobby';
import { MiniGameHub } from '@/components/minigame/MiniGameHub';
import { MonopolyWaitingLobby } from '@/components/minigame/monopoly/MonopolyWaitingLobby';
import { SkyGardenWaitingLobby } from '@/components/minigame/skygarden/SkyGardenWaitingLobby';
import { UnoHubView } from '@/components/minigame/uno/UnoHubView';
import { UnoWaitingLobby } from '@/components/minigame/uno/UnoWaitingLobby';

function makeSseStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

async function withMockBrowserEnv(
  mockFetch: typeof fetch,
  fn: () => Promise<void>,
): Promise<void> {
  const g = globalThis as unknown as Record<string, unknown>;
  const prevWindow = g.window;
  const prevFetch = g.fetch;
  g.window = {
    location: { origin: 'https://games.example.com' },
    __CNC_RUNTIME_CONFIG__: { apiUrl: 'https://api.example.com' },
  };
  g.fetch = mockFetch;
  try {
    await fn();
  } finally {
    if (prevWindow === undefined) delete g.window;
    else g.window = prevWindow;
    if (prevFetch === undefined) delete g.fetch;
    else g.fetch = prevFetch;
  }
}

describe('Room Lifecycle: SSE room_closed, 404/410 stop & keepalive unload', () => {
  it('stops reconnecting and invokes onRoomClosed once on SSE room_closed event', async () => {
    let fetchCalls = 0;
    const closedReasons: Array<string | undefined> = [];
    const errors: string[] = [];

    const mockFetch = (async () => {
      fetchCalls += 1;
      return {
        ok: true,
        status: 200,
        body: makeSseStream([
          'event: room_closed\ndata: {"roomId":"r-1","reason":"deleted"}\n\n',
        ]),
      } as unknown as Response;
    }) as typeof fetch;

    await withMockBrowserEnv(mockFetch, async () => {
      const unsub = subscribeArcadeSse<{ id: string }>({
        streamPath: '/api/minigames/uno/rooms/r-1/stream',
        handlers: {
          authToken: 'tok-123',
          onRoomUpdate: () => {},
          onRoomClosed: (reason) => closedReasons.push(reason),
          onError: (msg) => errors.push(msg),
        },
        normalizeRoom: () => null,
        refetchRoom: async () => ({ room: null }),
      });

      await new Promise((r) => setTimeout(r, 40));
      unsub();
    });

    assert.equal(fetchCalls, 1);
    assert.deepEqual(closedReasons, ['deleted']);
    assert.deepEqual(errors, []);
  });

  it('treats HTTP 404 and 410 on /stream as terminal without reconnect loop', async () => {
    for (const [status, expectedReason] of [
      [404, 'deleted'],
      [410, 'expired'],
    ] as const) {
      let fetchCalls = 0;
      const closedReasons: Array<string | undefined> = [];
      const errors: string[] = [];

      const mockFetch = (async () => {
        fetchCalls += 1;
        return {
          ok: false,
          status,
          body: null,
        } as unknown as Response;
      }) as typeof fetch;

      await withMockBrowserEnv(mockFetch, async () => {
        const unsub = subscribeArcadeSse<{ id: string }>({
          streamPath: '/api/minigames/monopoly/rooms/r-gone/stream',
          handlers: {
            onRoomUpdate: () => {},
            onRoomClosed: (reason) => closedReasons.push(reason),
            onError: (msg) => errors.push(msg),
          },
          normalizeRoom: () => null,
          refetchRoom: async () => ({ room: null }),
        });

        await new Promise((r) => setTimeout(r, 40));
        unsub();
      });

      assert.equal(fetchCalls, 1);
      assert.deepEqual(closedReasons, [expectedReason]);
      assert.deepEqual(errors, []);
    }
  });

  it('treats resync HTTP 404 as terminal room_closed', async () => {
    const closedReasons: Array<string | undefined> = [];
    const mockFetch = (async () => {
      return {
        ok: true,
        status: 200,
        body: makeSseStream(['event: resync\ndata: {}\n\n']),
      } as unknown as Response;
    }) as typeof fetch;

    await withMockBrowserEnv(mockFetch, async () => {
      const unsub = subscribeArcadeSse<{ id: string }>({
        streamPath: '/api/minigames/kittens/rooms/r-resync/stream',
        handlers: {
          onRoomUpdate: () => {},
          onRoomClosed: (reason) => closedReasons.push(reason),
        },
        normalizeRoom: () => null,
        refetchRoom: async () => ({ room: null, status: 404 }),
      });

      await new Promise((r) => setTimeout(r, 40));
      unsub();
    });

    assert.deepEqual(closedReasons, ['deleted']);
  });

  it('sends POST keepalive /leave with Bearer and Guest headers and zero query-string secrets', async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return { ok: true, status: 200 } as unknown as Response;
    }) as typeof fetch;

    await withMockBrowserEnv(mockFetch, async () => {
      const sent = sendRoomLeaveKeepalive('/api/minigames/gunny/rooms/rm-9/leave', {
        authToken: 'jwt-secret-token',
        guestToken: 'guest-tok-42',
      });
      assert.equal(sent, true);
    });

    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].url,
      'https://api.example.com/api/minigames/gunny/rooms/rm-9/leave',
    );
    assert.equal(calls[0].url.includes('jwt-secret-token'), false);
    assert.equal(calls[0].url.includes('guest-tok-42'), false);
    assert.equal(calls[0].init?.method, 'POST');
    assert.equal(calls[0].init?.keepalive, true);
    assert.equal(calls[0].init?.credentials, 'include');
    assert.equal(calls[0].init?.body, '{}');
    const hdrs = calls[0].init?.headers as Record<string, string>;
    assert.equal(hdrs.Authorization, 'Bearer jwt-secret-token');
    assert.equal(hdrs['X-Guest-Token'], 'guest-tok-42');
    assert.equal(hdrs['Content-Type'], 'application/json');
  });

  it('waiting-room leave guard fires once on unload, never on waiting -> playing, and never after suppress', () => {
    const sent: string[] = [];
    const guard = createWaitingRoomLeaveGuard((leavePath) => {
      sent.push(leavePath);
      return true;
    });

    // 1. Tab closed while waiting -> fires exactly once
    guard.update({
      roomId: 'r-wait-1',
      leavePath: '/api/minigames/uno/rooms/r-wait-1/leave',
      isWaiting: true,
    });
    assert.equal(guard.flushOnLeave(), true);
    assert.equal(guard.flushOnLeave(), false);
    assert.deepEqual(sent, ['/api/minigames/uno/rooms/r-wait-1/leave']);

    // 2. Waiting -> playing transition must NEVER send /leave
    guard.update({
      roomId: 'r-play-2',
      leavePath: '/api/minigames/uno/rooms/r-play-2/leave',
      isWaiting: true,
    });
    guard.update({
      roomId: 'r-play-2',
      leavePath: '/api/minigames/uno/rooms/r-play-2/leave',
      isWaiting: false,
    });
    assert.equal(guard.flushOnLeave(), false);
    assert.equal(sent.length, 1);

    // 3. Explicit leave/delete/room_closed suppresses guard
    guard.update({
      roomId: 'r-del-3',
      leavePath: '/api/minigames/monopoly/rooms/r-del-3/leave',
      isWaiting: true,
    });
    guard.suppress('r-del-3');
    assert.equal(guard.flushOnLeave(), false);
    assert.equal(sent.length, 1);

    // 4. Subsequent new waiting room works cleanly
    guard.update({
      roomId: 'r-wait-4',
      leavePath: '/api/minigames/kittens/rooms/r-wait-4/leave',
      isWaiting: true,
    });
    assert.equal(guard.flushOnLeave(), true);
    assert.deepEqual(sent, [
      '/api/minigames/uno/rooms/r-wait-1/leave',
      '/api/minigames/kittens/rooms/r-wait-4/leave',
    ]);
  });

  it('re-arms waiting-room leave guard when user leaves to Hub and re-joins the same roomId', () => {
    const sent: string[] = [];
    const guard = createWaitingRoomLeaveGuard((leavePath) => {
      sent.push(leavePath);
      return true;
    });

    const target = {
      roomId: 'room-123',
      leavePath: '/api/minigames/uno/rooms/room-123/leave',
      isWaiting: true,
    };

    guard.update(target);
    guard.suppress('room-123');
    // Re-render while in-flight leave is still active must stay suppressed
    guard.update(target);
    assert.equal(guard.flushOnLeave(), false);

    // Return to Hub clears suppression
    guard.update(null);
    // Re-join the exact same waiting room
    guard.update(target);
    assert.equal(guard.flushOnLeave(), true);
    assert.deepEqual(sent, ['/api/minigames/uno/rooms/room-123/leave']);
  });

  it('defers unmount flush so React StrictMode double-invoke cancels cleanly while real unmount fires', async () => {
    const sent: string[] = [];
    const guard = createWaitingRoomLeaveGuard((leavePath) => {
      sent.push(leavePath);
      return true;
    });

    guard.update({
      roomId: 'room-strict',
      leavePath: '/api/minigames/monopoly/rooms/room-strict/leave',
      isWaiting: true,
    });

    // StrictMode: cleanup schedules timer, synchronous remount cancels it
    guard.scheduleUnmountFlush();
    guard.cancelUnmountFlush();
    await new Promise((r) => setTimeout(r, 25));
    assert.deepEqual(sent, []);

    // Real SPA unmount: timer is not cancelled and fires once
    guard.scheduleUnmountFlush();
    await new Promise((r) => setTimeout(r, 25));
    assert.deepEqual(sent, ['/api/minigames/monopoly/rooms/room-strict/leave']);
  });

  it('tracks self-initiated room close/leave to suppress spurious room_closed error banners', () => {
    const tracker = createSelfCloseTracker();
    assert.equal(tracker.isMarked('room-a'), false);

    tracker.mark('room-a');
    assert.equal(tracker.isMarked('room-a'), true);
    assert.equal(tracker.isMarked('room-b'), false);

    // Clearing another room ID leaves room-a marked
    tracker.clear('room-b');
    assert.equal(tracker.isMarked('room-a'), true);

    // Clearing room-a restores external close banner handling (e.g. failed delete)
    tracker.clear('room-a');
    assert.equal(tracker.isMarked('room-a'), false);
  });

  it('calls DELETE /api/minigames/{game}/rooms/{id} across all 4 games and maps 200/404/403 cleanly', async () => {
    const methods: string[] = [];
    const urls: string[] = [];
    let nextStatus = 200;
    let nextBody = '{"ok":true,"roomId":"id-1"}';

    const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(input));
      methods.push(String(init?.method));
      return {
        ok: nextStatus >= 200 && nextStatus < 300,
        status: nextStatus,
        text: async () => nextBody,
      } as unknown as Response;
    }) as typeof fetch;

    await withMockBrowserEnv(mockFetch, async () => {
      const mRes = await deleteMonopolyRoom('rm-m', { authToken: 't1' });
      assert.equal(mRes.ok, true);
      assert.equal(mRes.notFound, false);

      nextStatus = 404;
      nextBody = '{"error":"Room not found"}';
      const uRes = await deleteUnoRoom('rm-u', { authToken: 't1' });
      assert.equal(uRes.ok, false);
      assert.equal(uRes.notFound, true);
      assert.equal(uRes.offline, false);

      nextStatus = 403;
      nextBody = '{"error":"Only host can delete room"}';
      const kRes = await deleteKittensRoom('rm-k', { authToken: 't1' });
      assert.equal(kRes.ok, false);
      assert.equal(kRes.notFound, false);
      assert.equal(kRes.error, 'Only host can delete room');

      nextStatus = 200;
      nextBody = '{"ok":true,"roomId":"rm-g"}';
      const gRes = await deleteGunnyRoom('rm-g', { authToken: 't1' });
      assert.equal(gRes.ok, true);

      nextStatus = 200;
      nextBody = '{"ok":true,"roomId":"rm-b"}';
      const bRes = await deleteBomberRoom('rm-b', { authToken: 't1' });
      assert.equal(bRes.ok, true);

      nextStatus = 200;
      nextBody = '{"ok":true,"roomId":"rm-l"}';
      const lRes = await deleteLudoRoom('rm-l', { authToken: 't1' });
      assert.equal(lRes.ok, true);

      nextStatus = 200;
      nextBody = '{"ok":true,"roomId":"rm-bc"}';
      const bcRes = await deleteBauCuaRoom('rm-bc', { authToken: 't1' });
      assert.equal(bcRes.ok, true);

      nextStatus = 200;
      nextBody = '{"ok":true,"roomId":"rm-sg"}';
      const sgRes = await deleteSkyGardenRoom('rm-sg', { authToken: 't1' });
      assert.equal(sgRes.ok, true);

      const directRes = await deleteArcadeRoom('/api/minigames/uno/rooms/rm-x');
      assert.equal(directRes.ok, true);
    });

    assert.deepEqual(methods, ['DELETE', 'DELETE', 'DELETE', 'DELETE', 'DELETE', 'DELETE', 'DELETE', 'DELETE', 'DELETE']);
    assert.deepEqual(urls, [
      'https://api.example.com/api/minigames/monopoly/rooms/rm-m',
      'https://api.example.com/api/minigames/uno/rooms/rm-u',
      'https://api.example.com/api/minigames/kittens/rooms/rm-k',
      'https://api.example.com/api/minigames/gunny/rooms/rm-g',
      'https://api.example.com/api/minigames/bomber/rooms/rm-b',
      'https://api.example.com/api/minigames/ludo/rooms/rm-l',
      'https://api.example.com/api/minigames/baucua/rooms/rm-bc',
      'https://api.example.com/api/minigames/skygarden/rooms/rm-sg',
      'https://api.example.com/api/minigames/uno/rooms/rm-x',
    ]);
  });

  it('normalizes isHost and hostPlayerId across all 4 adapters and formats Vietnamese notices without dashes', () => {
    const mono = normalizeRoomSnapshot({
      id: 'm1',
      code: 'MN0001',
      status: 'waiting',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.equal(mono?.isHost, true);

    const gunny = normalizeGunnyRoomSnapshot({
      id: 'g1',
      roomCode: 'GN0001',
      status: 'waiting',
      hostActorId: 'seat-0',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.equal(gunny?.isHost, true);
    assert.equal(gunny?.hostPlayerId, 'user-1');

    const uno = normalizeUnoRoomSummary({
      id: 'u1',
      roomCode: 'UN0001',
      status: 'waiting',
      hostName: 'HostA',
      hostPlayerId: 'user-1',
      isHost: true,
    });
    assert.equal(uno?.isHost, true);
    assert.equal(uno?.hostPlayerId, 'user-1');

    const kittens = normalizeKittensRoomSummary({
      id: 'k1',
      roomCode: 'EK0001',
      status: 'waiting',
      hostName: 'HostB',
      hostPlayerId: 'user-2',
      isHost: false,
    });
    assert.equal(kittens?.isHost, false);
    assert.equal(kittens?.hostPlayerId, 'user-2');

    const bomber = normalizeBomberRoomSnapshot({
      id: 'b1',
      roomCode: 'BM0001',
      status: 'waiting',
      hostActorId: 'seat-0',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.equal(bomber?.isHost, true);
    assert.equal(bomber?.hostPlayerId, 'user-1');

    const ludo = normalizeLudoRoomSnapshot({
      id: 'l1',
      roomCode: 'LD0001',
      status: 'waiting',
      hostActorId: 'seat-0',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.equal(ludo?.isHost, true);
    assert.equal(ludo?.hostPlayerId, 'user-1');

    const baucua = normalizeBauCuaRoomSnapshot({
      id: 'bc1',
      roomCode: 'BC0001',
      status: 'waiting',
      hostActorId: 'seat-0',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.equal(baucua?.isHost, true);
    assert.equal(baucua?.hostPlayerId, 'user-1');

    // Server-provided boolean isHost takes precedence over ID fallback
    assert.equal(isViewerRoomHost({ isHost: true, hostPlayerId: 'other' }, 'me'), true);
    assert.equal(isViewerRoomHost({ isHost: false, hostPlayerId: 'me' }, 'me'), false);
    assert.equal(isViewerRoomHost({ hostPlayerId: 'me' }, 'me'), true);
    assert.equal(isViewerRoomHost({ hostPlayerId: 'other' }, 'me'), false);

    for (const reason of ['deleted', 'empty', 'expired', undefined]) {
      const msg = formatRoomClosedNotice(reason);
      assert.ok(msg.length > 0);
      assert.equal(msg.includes('\u2014') || msg.includes('\u2013'), false);
    }
  });
});

describe('Host-Only Delete Room UI Rendering (All 4 Hubs & Waiting Lobbies)', () => {
  it('renders host-only Delete button on open room cards across all 4 Hubs', () => {
    const now = new Date().toISOString();

    const monoRooms: RoomSnapshot[] = [
      {
        id: 'm-host',
        code: 'MNHOST',
        name: 'My Monopoly',
        hostPlayerId: 'u-me',
        isHost: true,
        status: 'waiting',
        mode: 'online_pvp',
        ruleMode: 'official',
        rules: { ...DEFAULT_GAME_RULES },
        maxPlayers: 4,
        botDifficulty: 'medium',
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'm-other',
        code: 'MNOTHR',
        name: 'Other Monopoly',
        hostPlayerId: 'u-other',
        isHost: false,
        status: 'waiting',
        mode: 'online_pvp',
        ruleMode: 'official',
        rules: { ...DEFAULT_GAME_RULES },
        maxPlayers: 4,
        botDifficulty: 'medium',
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const monoHtml = renderToStaticMarkup(
      React.createElement(MiniGameHub, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: monoRooms,
        busyAction: null,
        leaderboardRefreshKey: 0,
        onStartSoloBot: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(monoHtml.includes('aria-label="Xóa phòng MNHOST"'));
    assert.equal(monoHtml.includes('aria-label="Xóa phòng MNOTHR"'), false);

    const unoRooms: UnoRoomSummary[] = [
      {
        id: 'u-host',
        roomCode: 'UNHOST',
        status: 'waiting',
        mode: 'classic',
        rules: getDefaultUnoRules('classic'),
        tableTheme: 'emerald',
        maxPlayers: 4,
        playerCount: 1,
        humanCount: 1,
        hostName: 'Me',
        isHost: true,
        aiDifficulty: 'medium',
        isPrivate: false,
        createdAt: now,
      },
      {
        id: 'u-other',
        roomCode: 'UNOTHR',
        status: 'waiting',
        mode: 'classic',
        rules: getDefaultUnoRules('classic'),
        tableTheme: 'emerald',
        maxPlayers: 4,
        playerCount: 1,
        humanCount: 1,
        hostName: 'Other',
        isHost: false,
        aiDifficulty: 'medium',
        isPrivate: false,
        createdAt: now,
      },
    ];
    const unoHtml = renderToStaticMarkup(
      React.createElement(UnoHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: unoRooms,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'fox',
        selectedTheme: 'emerald',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(unoHtml.includes('aria-label="Xóa phòng UNHOST"'));
    assert.equal(unoHtml.includes('aria-label="Xóa phòng UNOTHR"'), false);

    const kittensRooms: KittensRoomSummary[] = [
      {
        id: 'k-host',
        roomCode: 'EKHOST',
        status: 'waiting',
        mode: 'classic',
        tableTheme: 'cat_cafe',
        maxPlayers: 4,
        playerCount: 1,
        humanCount: 1,
        hostName: 'Me',
        isHost: true,
        aiDifficulty: 'medium',
        turnTimeoutSec: 20,
        isPrivate: false,
        createdAt: now,
      },
      {
        id: 'k-other',
        roomCode: 'EKOTHR',
        status: 'waiting',
        mode: 'classic',
        tableTheme: 'cat_cafe',
        maxPlayers: 4,
        playerCount: 1,
        humanCount: 1,
        hostName: 'Other',
        isHost: false,
        aiDifficulty: 'medium',
        turnTimeoutSec: 20,
        isPrivate: false,
        createdAt: now,
      },
    ];
    const kittensHtml = renderToStaticMarkup(
      React.createElement(KittensHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: kittensRooms,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedAvatar: 'bomber',
        selectedTheme: 'cat_cafe',
        onSelectAvatar: () => undefined,
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(kittensHtml.includes('aria-label="Xóa phòng EKHOST"'));
    assert.equal(kittensHtml.includes('aria-label="Xóa phòng EKOTHR"'), false);

    const gunnyRooms: GunnyRoomSnapshot[] = [
      {
        id: 'g-host',
        roomCode: 'GNHOST',
        status: 'waiting',
        mode: 'online_pvp',
        mapId: 'bridge',
        maxPlayers: 2,
        botDifficulty: 'medium',
        isPrivate: false,
        hostActorId: 'p1',
        isHost: true,
        players: [],
        gameState: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'g-other',
        roomCode: 'GNOTHR',
        status: 'waiting',
        mode: 'online_pvp',
        mapId: 'bridge',
        maxPlayers: 2,
        botDifficulty: 'medium',
        isPrivate: false,
        hostActorId: 'p2',
        isHost: false,
        players: [],
        gameState: null,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const gunnyHtml = renderToStaticMarkup(
      React.createElement(GunnyHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: gunnyRooms,
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedWeapon: 'luudan',
        selectedAvatar: 'knight',
        onSelectWeapon: () => undefined,
        onSelectAvatar: () => undefined,
        onLaunchSolo: () => undefined,
        onLaunchBoss: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(gunnyHtml.includes('aria-label="Xóa phòng GNHOST"'));
    assert.equal(gunnyHtml.includes('aria-label="Xóa phòng GNOTHR"'), false);

    const bomberRooms: BomberRoomSnapshot[] = [
      {
        id: 'b-host',
        roomCode: 'BMHOST',
        status: 'waiting',
        mode: 'online_pvp',
        mapId: 'cafe_plaza',
        maxPlayers: 4,
        botDifficulty: 'medium',
        isPrivate: false,
        hostActorId: 'p1',
        isHost: true,
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'b-other',
        roomCode: 'BMOTHR',
        status: 'waiting',
        mode: 'online_pvp',
        mapId: 'cafe_plaza',
        maxPlayers: 4,
        botDifficulty: 'medium',
        isPrivate: false,
        hostActorId: 'p2',
        isHost: false,
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const bomberHtml = renderToStaticMarkup(
      React.createElement(BomberHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: bomberRooms,
        initialModeTab: 'online',
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedCharacter: 'classic',
        onSelectCharacter: () => undefined,
        onLaunchCampaign: () => undefined,
        onLaunchAiBattle: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(bomberHtml.includes('aria-label="Xóa phòng BMHOST"'));
    assert.equal(bomberHtml.includes('aria-label="Xóa phòng BMOTHR"'), false);

    const ludoRooms: LudoRoomSnapshot[] = [
      {
        id: 'l-host',
        roomCode: 'LDHOST',
        status: 'waiting',
        mode: 'classic_vn',
        boardTheme: 'royal_wood',
        maxPlayers: 4,
        aiDifficulty: 'medium',
        isPrivate: false,
        hostActorId: 'p1',
        isHost: true,
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'l-other',
        roomCode: 'LDOTHR',
        status: 'waiting',
        mode: 'classic_vn',
        boardTheme: 'royal_wood',
        maxPlayers: 4,
        aiDifficulty: 'medium',
        isPrivate: false,
        hostActorId: 'p2',
        isHost: false,
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const ludoHtml = renderToStaticMarkup(
      React.createElement(LudoHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: ludoRooms,
        initialModeTab: 'online',
        busyAction: null,
        leaderboardRefreshKey: 0,
        selectedTheme: 'royal_wood',
        onSelectTheme: () => undefined,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(ludoHtml.includes('aria-label="Xóa phòng LDHOST"'));
    assert.equal(ludoHtml.includes('aria-label="Xóa phòng LDOTHR"'), false);

    const baucuaRooms: BauCuaRoomSnapshot[] = [
      {
        id: 'bc-host',
        roomCode: 'BCHOST',
        status: 'waiting',
        mode: 'festival_chaos',
        maxPlayers: 4,
        isPrivate: false,
        hostActorId: 'p1',
        isHost: true,
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'bc-other',
        roomCode: 'BCOTHR',
        status: 'waiting',
        mode: 'festival_chaos',
        maxPlayers: 4,
        isPrivate: false,
        hostActorId: 'p2',
        isHost: false,
        players: [],
        gameState: null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      },
    ];
    const baucuaHtml = renderToStaticMarkup(
      React.createElement(BauCuaHubView, {
        activeTab: 'lobby',
        onTabChange: () => undefined,
        isAuthenticated: true,
        viewerIdentityId: 'u-me',
        guestProfile: null,
        initialOpenRooms: baucuaRooms,
        initialModeTab: 'online',
        busyAction: null,
        leaderboardRefreshKey: 0,
        onLaunchSolo: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(baucuaHtml.includes('aria-label="Xóa phòng BCHOST"'));
    assert.equal(baucuaHtml.includes('aria-label="Xóa phòng BCOTHR"'), false);
  });

  it('renders host-only Delete button in Waiting Lobbies only for host', () => {
    const now = new Date().toISOString();
    const monoRoom: RoomSnapshot = {
      id: 'm1',
      code: 'MN1111',
      name: 'Test',
      hostPlayerId: 'p1',
      status: 'waiting',
      mode: 'online_pvp',
      ruleMode: 'official',
      rules: { ...DEFAULT_GAME_RULES },
      maxPlayers: 4,
      botDifficulty: 'medium',
      players: [],
      gameState: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    const hostHtml = renderToStaticMarkup(
      React.createElement(MonopolyWaitingLobby, {
        room: monoRoom,
        localPlayerId: 'p1',
        starting: false,
        onStartGame: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    const guestHtml = renderToStaticMarkup(
      React.createElement(MonopolyWaitingLobby, {
        room: monoRoom,
        localPlayerId: 'p2',
        starting: false,
        onStartGame: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(hostHtml.includes('Xóa Phòng'));
    assert.equal(guestHtml.includes('Xóa Phòng'), false);

    // Check Gunny, UNO, Kittens Waiting Lobbies too
    const gunnyHostHtml = renderToStaticMarkup(
      React.createElement(GunnyWaitingLobby, {
        room: {
          id: 'g1',
          roomCode: 'GN1111',
          status: 'waiting',
          mode: 'online_pvp',
          mapId: 'bridge',
          maxPlayers: 2,
          botDifficulty: 'medium',
          isPrivate: false,
          hostActorId: 'p1',
          players: [],
          gameState: null,
          createdAt: now,
          updatedAt: now,
        },
        myActorId: 'p1',
        starting: false,
        updatingLoadout: false,
        onUpdateLoadout: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(gunnyHostHtml.includes('Xóa Phòng'));

    const unoGuestHtml = renderToStaticMarkup(
      React.createElement(UnoWaitingLobby, {
        room: {
          id: 'u1',
          roomCode: 'UN1111',
          status: 'waiting',
          mode: 'classic',
          rules: getDefaultUnoRules('classic'),
          tableTheme: 'emerald',
          maxPlayers: 4,
          aiDifficulty: 'medium',
          isPrivate: false,
          hostActorId: 'p1',
          myActorId: 'p2',
          players: [],
          gameState: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        myActorId: 'p2',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.equal(unoGuestHtml.includes('Xóa Phòng'), false);

    const kittensHostHtml = renderToStaticMarkup(
      React.createElement(KittensWaitingLobby, {
        room: {
          id: 'k1',
          roomCode: 'EK1111',
          status: 'waiting',
          mode: 'classic',
          tableTheme: 'cat_cafe',
          maxPlayers: 4,
          aiDifficulty: 'medium',
          turnTimeoutSec: 20,
          isPrivate: false,
          hostActorId: 'p1',
          myActorId: 'p1',
          players: [],
          gameState: null,
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(kittensHostHtml.includes('Xóa Phòng'));

    const bomberBaseRoom: BomberRoomSnapshot = {
      id: 'b1',
      roomCode: 'BM1111',
      status: 'waiting',
      mode: 'online_pvp',
      mapId: 'cafe_plaza',
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      players: [],
      gameState: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    const bomberHostHtml = renderToStaticMarkup(
      React.createElement(BomberWaitingLobby, {
        room: bomberBaseRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    const bomberGuestHtml = renderToStaticMarkup(
      React.createElement(BomberWaitingLobby, {
        room: bomberBaseRoom,
        myActorId: 'p2',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(bomberHostHtml.includes('Xóa Phòng'));
    assert.equal(bomberGuestHtml.includes('Xóa Phòng'), false);

    const ludoBaseRoom: LudoRoomSnapshot = {
      id: 'l1',
      roomCode: 'LD1111',
      status: 'waiting',
      mode: 'classic_vn',
      boardTheme: 'royal_wood',
      maxPlayers: 4,
      aiDifficulty: 'medium',
      isPrivate: false,
      hostActorId: 'p1',
      players: [],
      gameState: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    const ludoHostHtml = renderToStaticMarkup(
      React.createElement(LudoWaitingLobby, {
        room: ludoBaseRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    const ludoGuestHtml = renderToStaticMarkup(
      React.createElement(LudoWaitingLobby, {
        room: ludoBaseRoom,
        myActorId: 'p2',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(ludoHostHtml.includes('Xóa Phòng'));
    assert.equal(ludoGuestHtml.includes('Xóa Phòng'), false);

    const bauCuaBaseRoom: BauCuaRoomSnapshot = {
      id: 'bc1',
      roomCode: 'BC1111',
      status: 'waiting',
      mode: 'festival_chaos',
      maxPlayers: 4,
      isPrivate: false,
      hostActorId: 'p1',
      players: [],
      gameState: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    const bcHostHtml = renderToStaticMarkup(
      React.createElement(BauCuaWaitingLobby, {
        room: bauCuaBaseRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    const bcGuestHtml = renderToStaticMarkup(
      React.createElement(BauCuaWaitingLobby, {
        room: bauCuaBaseRoom,
        myActorId: 'p2',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(bcHostHtml.includes('Xóa Phòng'));
    assert.equal(bcGuestHtml.includes('Xóa Phòng'), false);

    const sgBaseRoom: SkyGardenRoomSnapshot = {
      id: 'sg1',
      roomCode: 'SG1111',
      status: 'waiting',
      mode: 'harvest_festival',
      maxPlayers: 4,
      isPrivate: false,
      hostActorId: 'p1',
      players: [],
      gameState: null,
      updatedAt: now,
    };
    const sgHostHtml = renderToStaticMarkup(
      React.createElement(SkyGardenWaitingLobby, {
        room: sgBaseRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    const sgGuestHtml = renderToStaticMarkup(
      React.createElement(SkyGardenWaitingLobby, {
        room: sgBaseRoom,
        myActorId: 'p2',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );
    assert.ok(sgHostHtml.includes('Xóa Phòng'));
    assert.equal(sgGuestHtml.includes('Xóa Phòng'), false);
  });

  it('recovers idle SSE streams via watchdog and triggers resync on visibilitychange and online events', async () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const prevWindow = g.window;
    const prevDocument = g.document;
    const prevFetch = g.fetch;

    const windowListeners = new Map<string, Set<() => void>>();
    const docListeners = new Map<string, Set<() => void>>();
    let visibilityState: 'visible' | 'hidden' = 'hidden';

    g.window = {
      location: { origin: 'https://games.example.com' },
      __CNC_RUNTIME_CONFIG__: { apiUrl: 'https://api.example.com' },
      addEventListener: (ev: string, fn: () => void) => {
        const set = windowListeners.get(ev) ?? new Set<() => void>();
        set.add(fn);
        windowListeners.set(ev, set);
      },
      removeEventListener: (ev: string, fn: () => void) => {
        windowListeners.get(ev)?.delete(fn);
      },
    };
    g.document = {
      get visibilityState() {
        return visibilityState;
      },
      addEventListener: (ev: string, fn: () => void) => {
        const set = docListeners.get(ev) ?? new Set<() => void>();
        set.add(fn);
        docListeners.set(ev, set);
      },
      removeEventListener: (ev: string, fn: () => void) => {
        docListeners.get(ev)?.delete(fn);
      },
    };

    let fetchCount = 0;
    let refetchCount = 0;
    const degradedStates: boolean[] = [];
    const receivedVersions: number[] = [];

    g.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      fetchCount += 1;
      const signal = init?.signal;
      if (fetchCount === 1) {
        // First connection hangs silently until watchdog aborts it
        const stalled = new ReadableStream<Uint8Array>({
          start(controller) {
            signal?.addEventListener('abort', () => {
              try {
                controller.error(new DOMException('Aborted', 'AbortError'));
              } catch {
                // Ignore already-closed stream
              }
            });
          },
        });
        return { ok: true, status: 200, body: stalled } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        body: makeSseStream(['data: {"version":7}\n\n']),
      } as unknown as Response;
    }) as typeof fetch;

    try {
      const stop = subscribeArcadeSse<{ version: number }>({
        streamPath: '/api/minigames/monopoly/rooms/r-watch/stream',
        idleTimeoutMs: 40,
        handlers: {
          onRoomUpdate: (r) => receivedVersions.push(r.version),
          onDegraded: (d) => degradedStates.push(d),
        },
        normalizeRoom: (raw) => {
          const obj = raw as { version?: number } | null;
          return obj && typeof obj.version === 'number'
            ? { version: obj.version }
            : null;
        },
        refetchRoom: async () => {
          refetchCount += 1;
          return { room: { version: 6 + refetchCount }, offline: false };
        },
        errorLabel: 'Watchdog test',
      });

      // Wait for idle watchdog (~40ms) to abort stalled connection & trigger refetch
      await new Promise((r) => setTimeout(r, 120));
      assert.ok(degradedStates.includes(true), 'watchdog must flag stream as degraded');
      assert.ok(refetchCount >= 1, 'watchdog recovery must refetch room snapshot');

      // Simulate returning to foreground + online event
      const beforeEvents = refetchCount;
      visibilityState = 'visible';
      for (const fn of Array.from(docListeners.get('visibilitychange') ?? [])) fn();
      await new Promise((r) => setTimeout(r, 30));
      assert.ok(refetchCount > beforeEvents, 'visibilitychange visible must trigger resync');

      const beforeOnline = refetchCount;
      await new Promise((r) => setTimeout(r, 1050));
      for (const fn of Array.from(windowListeners.get('online') ?? [])) fn();
      await new Promise((r) => setTimeout(r, 30));
      assert.ok(refetchCount > beforeOnline, 'online event must trigger resync');

      stop();
    } finally {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
      if (prevDocument === undefined) delete g.document;
      else g.document = prevDocument;
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('enforces zero Unicode em/en dashes in all new lifecycle files', () => {
    for (const rel of [
      'src/lib/minigame/shared/transport.ts',
      'src/lib/minigame/shared/roomLifecycle.ts',
      'src/components/minigame/RoomListActions.tsx',
      'src/components/minigame/monopoly/useMonopolyRoomLifecycle.ts',
    ]) {
      const raw = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `${rel} must not contain Unicode em/en dashes`,
      );
    }
  });
});
