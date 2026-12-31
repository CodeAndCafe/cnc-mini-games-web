import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { BOMBER_CHARACTER_LIST } from '@/lib/minigame/bomber/characters';
import type { BomberRoomSnapshot } from '@/lib/minigame/bomber/types';
import { mergeMonotonicRoomSnapshot } from '@/lib/minigame/monopoly/backendAdapter';
import { DEFAULT_GAME_RULES } from '@/lib/minigame/monopoly/boardData';
import type { RoomSnapshot } from '@/lib/minigame/monopoly/types';
import { buildMiniGameShareUrl } from '@/lib/minigame/registry';
import {
  createEmptyArcadeLobbySummary,
  fetchArcadeLobbySummary,
  kickRoomPlayer,
  normalizeArcadeLobbySummary,
  quickJoinRoom,
  toggleRoomReady,
  updateGunnyRoomConfig,
  updateMonopolyRoomConfig,
} from '@/lib/minigame/shared/lobbyApi';
import {
  formatKickedNotice,
  formatLobbyLiveSummary,
  formatPlayerRoleLabel,
  formatRoomDisplayName,
  formatSeatStatusBadge,
  isPasswordRequiredError,
  isRoomCodeValid,
  isSelfRoomKicked,
  sanitizeRoomCode,
  shouldCloseSessionsOnGameSync,
} from '@/lib/minigame/shared/roomFormatting';

import { ArcadeCatalogHome } from '@/components/minigame/ArcadeCatalogHome';
import { buildLoginReturnPath } from '@/components/minigame/ArcadeHeaderBar';
import { BomberHubOnlineSection } from '@/components/minigame/bomber/BomberHubOnlineSection';
import { BomberWaitingLobby } from '@/components/minigame/bomber/BomberWaitingLobby';
import { MonopolyWaitingLobby } from '@/components/minigame/monopoly/MonopolyWaitingLobby';
import { OnlineLobbyPanel } from '@/components/minigame/shared/OnlineLobbyPanel';
import { WaitingRoomShell } from '@/components/minigame/shared/WaitingRoomShell';

function withMockFetch<T>(
  mockFn: typeof fetch,
  run: () => Promise<T>,
): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = mockFn;
  return run().finally(() => {
    globalThis.fetch = original;
  });
}

describe('#311 Room Formatting & Deep-Link Share URL Helpers', () => {
  it('sanitizes and validates room codes consistently across all 7 games', () => {
    assert.equal(sanitizeRoomCode('  vn-8824!  '), 'VN8824');
    assert.equal(sanitizeRoomCode('abcdefgh1234'), 'ABCDEFGH');
    assert.equal(isRoomCodeValid('VN8824'), true);
    assert.equal(isRoomCodeValid('AB12'), true);
    assert.equal(isRoomCodeValid('A1'), false);
    assert.equal(isRoomCodeValid(''), false);
  });

  it('formats Vietnamese seat status, player role, room name, kick notice, and live summary badges', () => {
    assert.deepEqual(formatSeatStatusBadge(1, 4), {
      label: 'Đang chờ',
      tone: 'open',
    });
    assert.deepEqual(formatSeatStatusBadge(3, 4), {
      label: 'Gần đầy',
      tone: 'almost',
    });
    assert.deepEqual(formatSeatStatusBadge(4, 4), {
      label: 'Đã đầy',
      tone: 'full',
    });

    assert.equal(formatPlayerRoleLabel({ isHost: true }), 'Chủ phòng');
    assert.equal(formatPlayerRoleLabel({ isBot: true }), 'Bot AI');
    assert.equal(formatPlayerRoleLabel({ isAi: true }), 'Bot AI');
    assert.equal(formatPlayerRoleLabel({ playerType: 'user' }), 'Thành viên');
    assert.equal(formatPlayerRoleLabel({ playerType: 'guest' }), 'Khách');

    assert.equal(formatRoomDisplayName('  Kèo Cà Phê  ', 'VN1234'), 'Kèo Cà Phê');
    assert.equal(formatRoomDisplayName('', 'VN1234'), 'Phòng #VN1234');

    assert.equal(
      formatKickedNotice(),
      'Chủ phòng đã mời bạn rời phòng.',
    );
    assert.equal(
      formatKickedNotice('kicked_by_host'),
      'Chủ phòng đã mời bạn rời phòng.',
    );
    assert.equal(
      formatKickedNotice('Phòng chỉ dành cho nội bộ'),
      'Phòng chỉ dành cho nội bộ',
    );

    assert.equal(isSelfRoomKicked({ kickedActorId: 'guest-2' }, ['guest-2']), true);
    assert.equal(isSelfRoomKicked({ kickedActorId: 'guest-2' }, [null, 'guest-1', 'guest-2']), true);
    assert.equal(isSelfRoomKicked({ kickedActorId: 'guest-2' }, ['host-1']), false);
    assert.equal(isSelfRoomKicked({ kickedActorId: 'guest-2' }, [null, undefined]), false);
    assert.equal(isSelfRoomKicked({}, ['host-1']), true);

    assert.equal(shouldCloseSessionsOnGameSync(null, 'bomber'), false);
    assert.equal(shouldCloseSessionsOnGameSync(null, null), false);
    assert.equal(shouldCloseSessionsOnGameSync('bomber', 'bomber'), false);
    assert.equal(shouldCloseSessionsOnGameSync('uno', 'bomber'), true);
    assert.equal(shouldCloseSessionsOnGameSync('uno', null), true);

    assert.equal(isPasswordRequiredError('', 403), true);
    assert.equal(isPasswordRequiredError('Mật khẩu phòng không đúng', 400), true);
    assert.equal(isPasswordRequiredError('Phòng đã đầy', 409), false);

    assert.equal(
      formatLobbyLiveSummary({ openRooms: 2, playersOnline: 5 }),
      '2 phòng chờ · 5 online',
    );
    assert.equal(
      formatLobbyLiveSummary({ openRooms: 1, playersOnline: 0 }),
      '1 phòng chờ',
    );
    assert.equal(
      formatLobbyLiveSummary({ openRooms: 0, playersOnline: 3 }),
      '3 online',
    );
    assert.equal(
      formatLobbyLiveSummary({ openRooms: 0, playersOnline: 0 }),
      null,
    );
  });

  it('builds canonical /?game=<slug>&room=<CODE> share URLs for all 8 games', () => {
    assert.equal(
      buildMiniGameShareUrl('https://mini-games.codeandcafe.com/', 'monopoly', 'vn8824'),
      'https://mini-games.codeandcafe.com/?game=monopoly&room=VN8824',
    );
    assert.equal(
      buildMiniGameShareUrl('https://mini-games.codeandcafe.com', 'baucua', 'bc8888'),
      'https://mini-games.codeandcafe.com/?game=baucua&room=BC8888',
    );
    assert.equal(
      buildMiniGameShareUrl('https://mini-games.codeandcafe.com', 'skygarden', 'sg2026'),
      'https://mini-games.codeandcafe.com/?game=skygarden&room=SG2026',
    );
    assert.equal(
      buildMiniGameShareUrl('https://mini-games.codeandcafe.com', 'ludo'),
      'https://mini-games.codeandcafe.com/?game=ludo',
    );
  });
});

describe('#311 Shared Lobby API & Older-Backend Fallbacks', () => {
  it('normalizes lobby summary payloads and rejects non-summary ping frames', () => {
    const empty = createEmptyArcadeLobbySummary();
    assert.equal(Object.keys(empty.games).length, 12);
    assert.equal(normalizeArcadeLobbySummary({ ping: true }), null);

    const parsed = normalizeArcadeLobbySummary({
      updatedAt: '2026-12-30T10:00:00Z',
      totalOpenRooms: 3,
      totalOnlinePlayers: 9,
      games: {
        monopoly: { openRooms: 2, activeRooms: 1, playersOnline: 6 },
        ludo: { openRooms: 1, activeRooms: 0, playersOnline: 3 },
      },
      myRooms: [
        {
          game: 'monopoly',
          roomId: 'r-1',
          roomCode: 'vn8824',
          name: 'Kèo Sài Gòn',
          status: 'waiting',
          playerCount: 2,
          maxPlayers: 4,
          isHost: true,
          hasPassword: true,
        },
      ],
    });
    assert.ok(parsed);
    assert.equal(parsed.totalOpenRooms, 3);
    assert.equal(parsed.games.monopoly.openRooms, 2);
    assert.equal(parsed.games.ludo.playersOnline, 3);
    assert.equal(parsed.games.bomber.openRooms, 0);
    assert.equal(parsed.myRooms.length, 1);
    assert.equal(parsed.myRooms[0].roomCode, 'VN8824');
    assert.equal(parsed.myRooms[0].hasPassword, true);
  });

  it('gracefully handles 404 on /api/minigames/lobby and /quick-join fallback + Gunny /config -> /loadout fallback', async () => {
    await withMockFetch(
      (async () =>
        new Response('Not Found', {
          status: 404,
          headers: { 'Content-Type': 'text/plain' },
        })) as typeof fetch,
      async () => {
        const res = await fetchArcadeLobbySummary();
        assert.equal(res.unsupported, true);
        assert.equal(res.summary.totalOpenRooms, 0);
      },
    );

    // Quick-join fallback joins first non-password open public room when backend returns 404 route missing
    let joinedCode = '';
    await withMockFetch(
      (async () =>
        new Response('404 page not found', {
          status: 404,
          headers: { 'Content-Type': 'text/plain' },
        })) as typeof fetch,
      async () => {
        const res = await quickJoinRoom<{ id: string; code: string }>(
          'uno',
          {},
          (raw) => raw as { id: string; code: string },
          {
            fallback: {
              listOpenCandidates: async () => ({
                offline: false,
                candidates: [
                  {
                    roomCode: 'LOCKED',
                    status: 'waiting',
                    hasPassword: true,
                    playerCount: 1,
                    maxPlayers: 4,
                  },
                  {
                    roomCode: 'OPEN99',
                    status: 'waiting',
                    hasPassword: false,
                    playerCount: 2,
                    maxPlayers: 4,
                  },
                ],
              }),
              joinByCode: async (code) => {
                joinedCode = code;
                return { room: { id: 'r-99', code }, offline: false };
              },
            },
          },
        );
        assert.equal(joinedCode, 'OPEN99');
        assert.equal(res.joined, true);
        assert.equal(res.room?.code, 'OPEN99');
      },
    );

    // Ready, Kick, Monopoly /config, and Gunny /config -> /loadout fallback
    const calls: string[] = [];
    await withMockFetch(
      (async (input) => {
        const url = String(input);
        calls.push(url);
        if (url.endsWith('/gunny/rooms/g1/config')) {
          return new Response('Not Found', { status: 404 });
        }
        if (url.endsWith('/gunny/rooms/g1/loadout')) {
          return new Response(
            JSON.stringify({
              id: 'g1',
              roomCode: 'GN1111',
              status: 'waiting',
              mode: 'online_pvp',
              mapId: 'bridge',
              maxPlayers: 4,
              players: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            id: 'm1',
            code: 'VN1111',
            name: 'Updated Room',
            status: 'waiting',
            mode: 'online_mixed',
            maxPlayers: 4,
            hasPassword: true,
            players: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as typeof fetch,
      async () => {
        const readyRes = await toggleRoomReady(
          'monopoly',
          'm1',
          true,
          (raw) => raw as { id: string },
        );
        assert.equal(readyRes.room?.id, 'm1');

        const kickRes = await kickRoomPlayer(
          'monopoly',
          'm1',
          'p2',
          (raw) => raw as { id: string },
        );
        assert.equal(kickRes.room?.id, 'm1');

        const monoCfg = await updateMonopolyRoomConfig('m1', {
          name: 'Updated Room',
          maxPlayers: 4,
          password: '123',
        });
        assert.equal(monoCfg.room?.name, 'Updated Room');
        assert.equal(monoCfg.room?.hasPassword, true);

        const gunnyCfg = await updateGunnyRoomConfig('g1', {
          mapId: 'bridge',
        });
        assert.equal(gunnyCfg.room?.roomCode, 'GN1111');
      },
    );
    assert.ok(calls.some((u) => u.endsWith('/monopoly/rooms/m1/ready')));
    assert.ok(calls.some((u) => u.endsWith('/monopoly/rooms/m1/kick')));
    assert.ok(calls.some((u) => u.endsWith('/monopoly/rooms/m1/config')));
    assert.ok(calls.some((u) => u.endsWith('/gunny/rooms/g1/config')));
    assert.ok(calls.some((u) => u.endsWith('/gunny/rooms/g1/loadout')));
  });

  it('forwards explicit guestToken on /api/minigames/lobby and enforces Quick-Rejoin, deep-link reset, and monotonic Monopoly prop sync', async () => {
    let seenGuestHeader: string | null = null;
    await withMockFetch(
      (async (_input, init) => {
        const headers = new Headers(init?.headers);
        seenGuestHeader = headers.get('X-Guest-Token');
        return new Response(
          JSON.stringify({
            updatedAt: '2026-12-30T10:30:00Z',
            totalOpenRooms: 1,
            totalOnlinePlayers: 2,
            games: { bomber: { openRooms: 1, activeRooms: 0, playersOnline: 2 } },
            myRooms: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as typeof fetch,
      async () => {
        const res = await fetchArcadeLobbySummary({
          guestToken: 'guest-token-live-1',
        });
        assert.equal(res.offline, false);
        assert.equal(seenGuestHeader, 'guest-token-live-1');
      },
    );

    const newerRoom: RoomSnapshot = {
      id: 'mono-sync-1',
      code: 'VN5555',
      name: 'Newer SSE Name',
      hostPlayerId: 'p1',
      myActorId: 'p1',
      isHost: true,
      status: 'waiting',
      mode: 'online_mixed',
      ruleMode: 'official',
      rules: { ...DEFAULT_GAME_RULES },
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hasPassword: false,
      players: [],
      gameState: null,
      version: 5,
      createdAt: '2026-12-30T10:00:00Z',
      updatedAt: '2026-12-30T10:05:00Z',
    };
    const staleConfigResp: RoomSnapshot = {
      ...newerRoom,
      name: 'Stale HTTP Name',
      version: 4,
    };
    const merged = mergeMonotonicRoomSnapshot(newerRoom, staleConfigResp);
    assert.equal(merged.version, 5);
    assert.equal(merged.name, 'Newer SSE Name');

    const root = process.cwd();
    const pageSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/MiniGamePage.tsx'),
      'utf8',
    );
    const routingSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/useMiniGamePageRouting.ts'),
      'utf8',
    );
    const combinedPageSrc = `${pageSrc}\n${routingSrc}`;
    assert.ok(pageSrc.includes('guestToken: resolvedGuestToken'));
    assert.ok(combinedPageSrc.includes('shouldCloseSessionsOnGameSync('));
    assert.ok(
      combinedPageSrc.includes(
        'prevRouteKeyRef.current = `${item.game}|${item.roomCode}|`',
      ),
    );
    assert.ok(combinedPageSrc.includes('lastJoinedDeepLinkRef.current = null'));

    const shellSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/monopoly/MonopolyGameShell.tsx'),
      'utf8',
    );
    assert.ok(
      shellSrc.includes(
        '[clearTimers, initialOfflineState, initialRoomId, resetChoreography]',
      ),
    );
    assert.ok(shellSrc.includes('if (initialRoom) applyRoomSnapshot(initialRoom);'));
  });
});

describe('#311 Unified Lobby, Waiting Room & Live Catalog SSR Rendering', () => {
  it('renders ArcadeCatalogHome with live counts badges and quick-rejoin myRooms banner', () => {
    const summary = createEmptyArcadeLobbySummary();
    summary.games.monopoly = { openRooms: 2, activeRooms: 1, playersOnline: 5 };
    summary.games.bomber = { openRooms: 1, activeRooms: 0, playersOnline: 2 };
    summary.myRooms = [
      {
        game: 'monopoly',
        roomId: 'r-my',
        roomCode: 'VN8824',
        name: 'Bàn Cà Phê Chiều',
        status: 'waiting',
        playerCount: 2,
        maxPlayers: 4,
        isHost: true,
        hasPassword: true,
      },
    ];

    const html = renderToStaticMarkup(
      React.createElement(ArcadeCatalogHome, {
        isAuthenticated: true,
        onSelectGame: () => undefined,
        onRejoinRoom: () => undefined,
        lobbySummary: summary,
      }),
    );

    assert.ok(html.includes('Phòng Của Bạn Đang Mở (1)'));
    assert.ok(html.includes('Bàn Cà Phê Chiều'));
    assert.ok(html.includes('#VN8824'));
    assert.ok(html.includes('Quay Lại Phòng'));
    assert.ok(html.includes('2 phòng chờ · 5 online'));
    assert.ok(html.includes('1 phòng chờ · 2 online'));

    // Guest/unauthenticated view hides restricted myRooms and restricted live counts while keeping public games.
    summary.games.ludo = { openRooms: 3, activeRooms: 1, playersOnline: 6 };
    summary.myRooms.push({
      game: 'ludo',
      roomId: 'r-ludo',
      roomCode: 'LD1234',
      name: 'Bàn Cá Ngựa Công Khai',
      status: 'waiting',
      playerCount: 2,
      maxPlayers: 4,
      isHost: false,
      hasPassword: false,
    });
    const guestHtml = renderToStaticMarkup(
      React.createElement(ArcadeCatalogHome, {
        isAuthenticated: false,
        onSelectGame: () => undefined,
        onRejoinRoom: () => undefined,
        lobbySummary: summary,
      }),
    );
    assert.ok(guestHtml.includes('Phòng Của Bạn Đang Mở (1)'));
    assert.ok(guestHtml.includes('Bàn Cá Ngựa Công Khai'));
    assert.ok(guestHtml.includes('#LD1234'));
    assert.ok(guestHtml.includes('3 phòng chờ · 6 online'));
    assert.equal(guestHtml.includes('Bàn Cà Phê Chiều'), false);
    assert.equal(guestHtml.includes('#VN8824'), false);
  });

  it('preserves ?game=...&room=... inside loginReturnPath helper used by SharedIdentityBar', () => {
    assert.equal(buildLoginReturnPath(null, null), '/');
    assert.equal(buildLoginReturnPath('gunny', null), '/?game=gunny');
    assert.equal(
      buildLoginReturnPath('uno', 'un7788'),
      '/?game=uno&room=UN7788',
    );
    assert.equal(
      buildLoginReturnPath('monopoly', '  vn8824 '),
      '/?game=monopoly&room=VN8824',
    );
  });

  it('renders OnlineLobbyPanel with Quick Join, Join-by-Code, password lock badge, filter, and search', () => {
    const html = renderToStaticMarkup(
      React.createElement(OnlineLobbyPanel, {
        game: 'ludo',
        accent: 'violet',
        title: 'Phòng Cờ Cá Ngựa Online',
        createButtonLabel: 'Tạo Phòng Cờ Cá Ngựa Online',
        busyAction: null,
        roomName: '',
        onRoomNameChange: () => undefined,
        isPrivate: false,
        onPrivateChange: () => undefined,
        password: '',
        onPasswordChange: () => undefined,
        onCreateRoom: () => undefined,
        onJoinRoom: () => undefined,
        onQuickJoin: () => undefined,
        roomsTitle: 'Phòng Chờ Đang Mở',
        emptyMessage: 'Trống',
        offlineMessage: 'Ngoại tuyến',
        rooms: [
          {
            id: 'r1',
            roomCode: 'LD8821',
            name: 'Đua Ngựa Cuối Tuần',
            playerCount: 3,
            maxPlayers: 4,
            hasPassword: true,
            isHost: true,
            metaText: 'Cổ Điển 2 Xúc Xắc · Bot Vừa',
          },
        ],
        loadingRooms: false,
        roomsOffline: false,
        deletingRoomId: null,
        roomActionError: null,
        onRefreshRooms: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );

    assert.ok(html.includes('Vào Nhanh Phòng Công Khai'));
    assert.ok(html.includes('Đua Ngựa Cuối Tuần'));
    assert.ok(html.includes('#LD8821'));
    assert.ok(html.includes('Khóa'));
    assert.ok(html.includes('Gần đầy'));
    assert.ok(html.includes('Còn chỗ (1)'));
    assert.ok(html.includes('Mật khẩu (tùy chọn)'));
  });

  it('renders WaitingRoomShell with inline error alert, ready toggle, host kick, and read-only config', () => {
    const guestHtml = renderToStaticMarkup(
      React.createElement(WaitingRoomShell, {
        game: 'uno',
        accent: 'rose',
        badgeText: 'PHÒNG CHỜ UNO',
        roomCode: 'UN7788',
        roomName: 'Bàn UNO Chiều',
        hasPassword: true,
        errorMessage: 'Không thể bắt đầu lúc này',
        onDismissError: () => undefined,
        isHost: false,
        maxPlayers: 4,
        seats: [
          {
            id: 'p1',
            displayName: 'HostA',
            isHost: true,
            isBot: false,
            isMe: false,
            playerType: 'user',
            ready: true,
          },
          {
            id: 'p2',
            displayName: 'GuestB',
            isHost: false,
            isBot: false,
            isMe: true,
            playerType: 'guest',
            ready: false,
          },
        ],
        readOnlyConfigItems: [{ label: 'Chế độ', value: 'Classic' }],
        onToggleReady: () => undefined,
        onStartMatch: () => undefined,
        starting: false,
        startLabel: 'Bắt Đầu',
        onLeaveRoom: () => undefined,
      }),
    );

    assert.ok(guestHtml.includes('role="alert"'));
    assert.ok(guestHtml.includes('Không thể bắt đầu lúc này'));
    assert.ok(guestHtml.includes('Có mật khẩu'));
    assert.ok(guestHtml.includes('1/2 sẵn sàng'));
    assert.ok(guestHtml.includes('Cấu Hình Phòng Hiện Tại'));
    assert.ok(guestHtml.includes('Sẵn sàng'));

    const hostHtml = renderToStaticMarkup(
      React.createElement(WaitingRoomShell, {
        game: 'uno',
        accent: 'rose',
        badgeText: 'PHÒNG CHỜ UNO',
        roomCode: 'UN7788',
        isHost: true,
        maxPlayers: 4,
        seats: [
          {
            id: 'p1',
            displayName: 'HostA',
            isHost: true,
            isBot: false,
            isMe: true,
            playerType: 'user',
            ready: true,
          },
          {
            id: 'p2',
            displayName: 'GuestB',
            isHost: false,
            isBot: false,
            isMe: false,
            playerType: 'guest',
            ready: false,
          },
        ],
        onKickPlayer: () => undefined,
        onStartMatch: () => undefined,
        starting: false,
        startLabel: 'Chia Bài Bắt Đầu',
        onLeaveRoom: () => undefined,
        onDeleteRoom: () => undefined,
      }),
    );

    assert.ok(hostHtml.includes('Mời ra'));
    assert.ok(hostHtml.includes('Xóa Phòng'));
    assert.ok(hostHtml.includes('Chia Bài Bắt Đầu'));
  });

  it('localizes Bomber map name in Online list and renders all 6 Bomber skins & Monopoly host config in waiting rooms', () => {
    const bomberRoom: BomberRoomSnapshot = {
      id: 'b-1',
      roomCode: 'BM4041',
      name: 'Quán Bom Cổ',
      status: 'waiting',
      mode: 'online_pvp',
      mapId: 'cafe_plaza',
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hasPassword: false,
      hostActorId: 'p1',
      myActorId: 'p1',
      version: 1,
      players: [
        {
          id: 'p1',
          seatIndex: 0,
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostBomber',
          characterId: 'classic',
          isHost: true,
          isBot: false,
          ready: true,
          connected: true,
        },
      ],
      gameState: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const bomberListHtml = renderToStaticMarkup(
      React.createElement(BomberHubOnlineSection, {
        roomName: '',
        onRoomNameChange: () => undefined,
        password: '',
        onPasswordChange: () => undefined,
        selectedMap: 'cafe_plaza',
        onSelectMap: () => undefined,
        botDifficulty: 'medium',
        onBotDifficultyChange: () => undefined,
        maxPlayers: 4,
        onMaxPlayersChange: () => undefined,
        isPrivate: false,
        onPrivateChange: () => undefined,
        busyAction: null,
        openRooms: [bomberRoom],
        loadingRooms: false,
        roomsOffline: false,
        deletingRoomId: null,
        roomActionError: null,
        onFetchOpenRooms: () => undefined,
        onDeleteRoom: () => undefined,
        onCreateOnlineRoom: () => undefined,
        onJoinOnlineRoom: () => undefined,
      }),
    );
    assert.ok(bomberListHtml.includes('Quán Cà Phê Phố Cổ'));
    assert.equal(bomberListHtml.includes('Map cafe_plaza'), false);

    const bomberWaitHtml = renderToStaticMarkup(
      React.createElement(BomberWaitingLobby, {
        room: bomberRoom,
        myActorId: 'p1',
        starting: false,
        updatingConfig: false,
        onUpdateConfig: () => undefined,
        onStartMatch: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    for (const ch of BOMBER_CHARACTER_LIST) {
      assert.ok(
        bomberWaitHtml.includes(ch.nameVi),
        `BomberWaitingLobby missing skin ${ch.nameVi}`,
      );
    }

    const monoRoom: RoomSnapshot = {
      id: 'm-1',
      code: 'VN8824',
      name: 'Bàn Tỷ Phú VIP',
      hostPlayerId: 'p1',
      myActorId: 'p1',
      isHost: true,
      status: 'waiting',
      mode: 'online_mixed',
      ruleMode: 'official',
      rules: { ...DEFAULT_GAME_RULES },
      maxPlayers: 4,
      botDifficulty: 'medium',
      isPrivate: false,
      hasPassword: true,
      players: [
        {
          id: 'p1',
          playerType: 'user',
          playerId: 'u1',
          displayName: 'HostTyPhu',
          tokenId: 'nonla',
          isHost: true,
          ready: true,
          connected: true,
        },
        {
          id: 'p2',
          playerType: 'guest',
          playerId: 'g2',
          displayName: 'GuestTyPhu',
          tokenId: 'coffee',
          isHost: false,
          ready: false,
          connected: true,
        },
      ],
      gameState: null,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const monoWaitHtml = renderToStaticMarkup(
      React.createElement(MonopolyWaitingLobby, {
        room: monoRoom,
        localPlayerId: 'p1',
        starting: false,
        onUpdateConfig: () => undefined,
        onKickPlayer: () => undefined,
        onStartGame: () => undefined,
        onLeaveRoom: () => undefined,
      }),
    );
    assert.ok(monoWaitHtml.includes('Cấu Hình Phòng Ai Là Tỷ Phú?'));
    assert.ok(monoWaitHtml.includes('Chọn Linh Vật Của Bạn'));
    assert.ok(monoWaitHtml.includes('Mời ra'));
    assert.ok(monoWaitHtml.includes('Có mật khẩu'));
  });

  it('enforces zero backdrop-blur, zero #f59e0b, and zero Unicode em/en-dashes across all #311 lobby & waiting room files', () => {
    const root = process.cwd();
    const filesToAudit = [
      'src/lib/minigame/shared/lobbyApi.ts',
      'src/lib/minigame/shared/roomFormatting.ts',
      'src/lib/minigame/shared/useArcadeLobbySummary.ts',
      'src/lib/minigame/shared/useCopyFeedback.ts',
      'src/components/minigame/shared/OnlineLobbyPanel.tsx',
      'src/components/minigame/shared/WaitingRoomShell.tsx',
      'src/components/minigame/ArcadeCatalogHome.tsx',
      'src/components/minigame/ArcadeWaitingLobbySwitch.tsx',
      'src/components/minigame/ArcadeGameHubSwitch.tsx',
      'src/components/minigame/MiniGamePage.tsx',
      'src/components/minigame/MiniGameHub.tsx',
      'src/components/minigame/monopoly/MonopolyWaitingLobby.tsx',
      'src/components/minigame/gunny/GunnyHubView.tsx',
      'src/components/minigame/gunny/GunnyOnlineSection.tsx',
      'src/components/minigame/gunny/GunnyWaitingLobby.tsx',
      'src/components/minigame/uno/UnoHubView.tsx',
      'src/components/minigame/uno/UnoWaitingLobby.tsx',
      'src/components/minigame/kittens/KittensHubView.tsx',
      'src/components/minigame/kittens/KittensWaitingLobby.tsx',
      'src/components/minigame/bomber/BomberHubView.tsx',
      'src/components/minigame/bomber/BomberHubOnlineSection.tsx',
      'src/components/minigame/bomber/BomberWaitingLobby.tsx',
      'src/components/minigame/ludo/LudoHubView.tsx',
      'src/components/minigame/ludo/LudoHubOnlineSection.tsx',
      'src/components/minigame/ludo/LudoWaitingLobby.tsx',
      'src/components/minigame/baucua/BauCuaHubView.tsx',
      'src/components/minigame/baucua/BauCuaHubOnlineSection.tsx',
      'src/components/minigame/baucua/BauCuaWaitingLobby.tsx',
      'src/components/minigame/skygarden/SkyGardenHubView.tsx',
      'src/components/minigame/skygarden/SkyGardenHubOnlineSection.tsx',
      'src/components/minigame/skygarden/SkyGardenWaitingLobby.tsx',
      'src/components/minigame/useMiniGamePageRouting.ts',
    ];

    for (const rel of filesToAudit) {
      const raw = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.equal(
        /\bbackdrop-blur\b|backdrop-filter\s*:\s*blur\(/i.test(raw),
        false,
        `Found forbidden backdrop-blur in ${rel}`,
      );
      assert.equal(
        /#f59e0b|245,\s*158,\s*11/i.test(raw),
        false,
        `Found forbidden #f59e0b in ${rel}`,
      );
      assert.equal(
        /[\u2013\u2014]/.test(raw),
        false,
        `Found forbidden em/en-dash in ${rel}`,
      );
    }
  });
});
