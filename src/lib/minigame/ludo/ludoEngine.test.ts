import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { chooseLudoBotMove } from '@/lib/minigame/ludo/aiBot';
import { startLudoRoom } from '@/lib/minigame/ludo/api';
import {
  normalizeLudoGameState,
  normalizeLudoRoomSnapshot,
} from '@/lib/minigame/ludo/backendAdapter';
import {
  applyLudoMove,
  createLudoMatch,
  rollLudoDice,
} from '@/lib/minigame/ludo/engine';
import { LudoMatchController } from '@/lib/minigame/ludo/matchController';
import { computeLegalMoves, getNextCrownTarget } from '@/lib/minigame/ludo/rules';
import {
  LUDO_BOARD_THEMES,
  LUDO_HOME_GRID_COORDS,
  LUDO_THEME_LIST,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  type LudoGameState,
  LUDO_BOOST_TILES,
  LUDO_ENTRY_TRACK,
  LUDO_LUCKY_TILES,
  LUDO_SAFE_TILES,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';

import {
  buildLudoEventHopPoints,
  LudoAnimationTimeline,
  stepToGridCenter,
} from '@/components/minigame/ludo/LudoAnimations';
import { hitTestLudoBoard } from '@/components/minigame/ludo/LudoBoardRenderer';
import { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

function makeClassic(playerCount: 2 | 3 | 4 = 2, seed = 42): LudoGameState {
  return createLudoMatch({
    mode: 'classic_vn',
    boardTheme: 'royal_wood',
    playerCount,
    difficulty: 'hard',
    playerName: 'Hero',
    isGuest: true,
    playerId: 'p1',
    seed,
  });
}

describe('Ludo HD Board Geometry, Themes & Seat Colors', () => {
  it('defines exact 56 unique orthogonal perimeter track coords, 4x6 non-overlapping home stairs, and 4 themes', () => {
    assert.equal(LUDO_TRACK_GRID_COORDS.length, LUDO_TRACK_LENGTH);
    assert.equal(LUDO_THEME_LIST.length, 4);
    assert.ok(LUDO_BOARD_THEMES.royal_wood && LUDO_BOARD_THEMES.neon_arcade);

    const seen = new Set<string>();
    for (let i = 0; i < LUDO_TRACK_GRID_COORDS.length; i += 1) {
      const a = LUDO_TRACK_GRID_COORDS[i];
      const b = LUDO_TRACK_GRID_COORDS[(i + 1) % LUDO_TRACK_LENGTH];
      assert.ok(a.col >= 0 && a.col <= 14 && a.row >= 0 && a.row <= 14);
      const key = `${a.col},${a.row}`;
      assert.equal(seen.has(key), false, `duplicate track coord ${key}`);
      seen.add(key);
      // Every consecutive track cell is strictly 1 orthogonal tile apart!
      const dist = Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
      assert.equal(dist, 1, `non-adjacent track step ${i} -> ${i + 1}`);
    }

    for (const color of ['red', 'yellow', 'green', 'blue'] as const) {
      const stairs = LUDO_HOME_GRID_COORDS[color];
      assert.equal(stairs.length, 6);
      for (const s of stairs) {
        assert.equal(
          seen.has(`${s.col},${s.row}`),
          false,
          `home stair overlaps track at ${s.col},${s.row}`,
        );
      }
    }

    // 2P uses opposite corners red + green
    const g2 = makeClassic(2, 10);
    assert.deepEqual(
      g2.players.map((p) => p.color),
      ['red', 'green'],
    );
    const g3 = makeClassic(3, 11);
    assert.deepEqual(
      g3.players.map((p) => p.color),
      ['red', 'yellow', 'green'],
    );
  });
});

describe('Ludo HD Vietnamese 2-Dice & Turbo 1-Dice Rules', () => {
  it('classic_vn: deploys on 1-6 or Double, supports single/combined moves, and grants bonus turn', () => {
    const state = makeClassic(2, 101);
    // Roll 2-5 with all horses in stable -> no legal moves, advances turn
    const r0 = rollLudoDice(state, 'p1', [2, 5]);
    assert.equal(r0.ok, true);
    assert.equal(state.currentTurnIndex, 1);

    // Return turn to p1 and roll 1-6 -> deploy available + bonus turn!
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.currentColor = 'red';
    state.phase = 'waiting_roll';

    const r1 = rollLudoDice(state, 'p1', [1, 6]);
    assert.equal(r1.ok, true);
    assert.equal(state.phase, 'waiting_move');
    const deployMove = state.legalMoves.find((m) => m.actionType === 'deploy');
    assert.ok(deployMove, '1-6 roll must offer deploy move');

    const m1 = applyLudoMove(state, 'p1', deployMove.id);
    assert.equal(m1.ok, true);
    assert.equal(state.players[0].horses[0].location, 'track');
    assert.equal(state.players[0].horses[0].trackPos, 0);
    // Bonus turn keeps turn on p1!
    assert.equal(state.currentPlayerId, 'p1');
    assert.equal(state.phase, 'waiting_roll');

    // Roll 2-3 -> offers single die 2, single die 3, AND combined 5!
    rollLudoDice(state, 'p1', [2, 3]);
    assert.ok(state.legalMoves.some((m) => m.actionType === 'move_die' && m.dieValue === 2));
    assert.ok(state.legalMoves.some((m) => m.actionType === 'move_die' && m.dieValue === 3));
    const combined = state.legalMoves.find(
      (m) => m.actionType === 'move_combined' && m.dieValue === 5,
    );
    assert.ok(combined);
    assert.equal(combined.path.length, 5);
    applyLudoMove(state, 'p1', combined.id);
    assert.equal(state.players[0].horses[0].trackPos, 5);
    assert.equal(state.currentTurnIndex, 1);
  });

  it('enforces 3-consecutive-doubles bust in classic_vn', () => {
    const state = makeClassic(2, 202);
    state.players[0].horses[0].location = 'track';
    state.players[0].horses[0].trackPos = 0;
    state.players[0].horses[0].stepsFromStart = 0;

    // Double #1 (2-2)
    rollLudoDice(state, 'p1', [2, 2]);
    const mv1 = state.legalMoves.find((m) => m.actionType === 'move_combined');
    assert.ok(mv1);
    applyLudoMove(state, 'p1', mv1.id);
    assert.equal(state.currentPlayerId, 'p1');
    assert.equal(state.consecutiveDoubles, 1);

    // Double #2 (3-3)
    rollLudoDice(state, 'p1', [3, 3]);
    const mv2 = state.legalMoves.find((m) => m.actionType === 'move_combined');
    assert.ok(mv2);
    applyLudoMove(state, 'p1', mv2.id);
    assert.equal(state.currentPlayerId, 'p1');
    assert.equal(state.consecutiveDoubles, 2);

    // Double #3 (4-4) -> BUST! Loses turn immediately and emits triple_double_bust!
    rollLudoDice(state, 'p1', [4, 4]);
    assert.equal(state.currentTurnIndex, 1);
    assert.equal(state.consecutiveDoubles, 0);
    assert.ok(state.lastEvents.some((e) => e.type === 'triple_double_bust'));
  });

  it('enforces strict blocking, capture knockback, safe stars, and descending crown lock 6->5->4->3 to win', () => {
    const state = makeClassic(2, 303);
    const red = state.players[0];
    const green = state.players[1];

    // Place red horse 0 at track 2, green horse 0 blocking at track 4
    red.horses[0].location = 'track';
    red.horses[0].trackPos = 2;
    red.horses[0].stepsFromStart = 2;
    green.horses[0].location = 'track';
    green.horses[0].trackPos = 4;
    green.horses[0].stepsFromStart = 32;

    // Roll 5 -> jumping from 2 to 7 over green at 4 is BLOCKED!
    state.dice = [5];
    state.usedDiceIndices = [];
    const blockedMoves = computeLegalMoves(state, 0);
    assert.equal(blockedMoves.length, 0, 'Cannot jump over opponent horse at track 4');

    // Roll 2 -> landing directly on green at track 4 CAPTURES green!
    rollLudoDice(state, 'p1', [2, 5]);
    const capMove = state.legalMoves.find(
      (m) => m.actionType === 'move_die' && m.dieValue === 2 && m.willCapture,
    );
    assert.ok(capMove);
    applyLudoMove(state, 'p1', capMove.id);
    assert.equal(green.horses[0].location, 'stable');
    assert.equal(red.captures, 1);
    assert.equal(green.timesCaptured, 1);
    assert.ok(state.lastEvents.some((e) => e.type === 'horse_capture'));

    // Safe star protection at track 6: co-occupancy allowed, NEVER captures green on Safe Star!
    green.horses[1].location = 'track';
    green.horses[1].trackPos = LUDO_SAFE_TILES[0];
    green.horses[1].stepsFromStart = 34;
    red.horses[0].trackPos = 4;
    red.horses[0].stepsFromStart = 4;
    state.phase = 'waiting_move';
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.dice = [2];
    state.usedDiceIndices = [];
    const safeMoves = computeLegalMoves(state, 0);
    assert.equal(safeMoves.length, 1, 'Safe Star tile 6 allows peaceful co-occupancy');
    assert.equal(
      safeMoves[0].willCapture,
      false,
      'Cannot capture opponent standing on Safe Star tile 6',
    );
    state.legalMoves = safeMoves;
    applyLudoMove(state, 'p1', safeMoves[0].id);
    assert.equal(green.horses[1].location, 'track', 'Opponent stays safely on Safe Star');
    assert.equal(red.horses[0].trackPos, LUDO_SAFE_TILES[0], 'Red peacefully shares Safe Star');
    assert.equal(red.captures, 1, 'Capture count does not increase on Safe Star');

    // Shielded opponent on non-safe track tile cannot be captured
    green.horses[2].location = 'track';
    green.horses[2].trackPos = 8;
    green.horses[2].stepsFromStart = 36;
    green.horses[2].shielded = true;
    state.phase = 'waiting_move';
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.dice = [2];
    state.usedDiceIndices = [];
    assert.equal(
      computeLegalMoves(state, 0).length,
      0,
      'Cannot capture shielded opponent on non-safe track tile',
    );

    // Descending crown lock 6 -> 5 -> 4 -> 3 wins the match!
    const winState = makeClassic(2, 404);
    const p = winState.players[0];
    // Lock horses 0, 1, 2 on ranks 6, 5, 4 already
    [6, 5, 4].forEach((rk, i) => {
      p.horses[i].location = 'home';
      p.horses[i].homeRank = rk;
      p.horses[i].locked = true;
    });
    p.horsesFinished = 3;
    assert.equal(getNextCrownTarget(p), 3);

    // Horse 3 sits on home gate (stepsFromStart = 55, trackPos = 55)
    p.horses[3].location = 'track';
    p.horses[3].trackPos = 55;
    p.horses[3].stepsFromStart = 55;

    rollLudoDice(winState, 'p1', [3, 2]);
    const winMove = winState.legalMoves.find(
      (m) => m.horseIndex === 3 && m.targetHomeRank === 3 && m.willCrown,
    );
    assert.ok(winMove, 'Rolling 3 at home gate must offer crown-locking win move onto rank 3');
    applyLudoMove(winState, 'p1', winMove.id);
    assert.equal(winState.phase, 'finished');
    assert.equal(winState.winnerId, 'p1');
    assert.equal(p.horsesFinished, 4);
    assert.ok(winState.lastEvents.some((e) => e.type === 'horse_crown'));
    assert.ok(winState.lastEvents.some((e) => e.type === 'match_win'));
  });

  it('turbo_arcade: supports 1-die deploy on 1/6, Boost (+3) tiles, Lucky Mystery tiles, and Strategic AI', () => {
    const state = createLudoMatch({
      mode: 'turbo_arcade',
      boardTheme: 'neon_arcade',
      playerCount: 2,
      difficulty: 'hard',
      playerName: 'Hero',
      isGuest: false,
      playerId: 'p1',
      seed: 505,
    });

    // Deploy on 1
    rollLudoDice(state, 'p1', [1]);
    const dep = state.legalMoves.find((m) => m.actionType === 'deploy');
    assert.ok(dep);
    applyLudoMove(state, 'p1', dep.id);
    assert.equal(state.players[0].horses[0].trackPos, 0);

    // Land on Boost tile 4 -> automatically rockets +3 to track 7!
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.currentColor = 'red';
    state.phase = 'waiting_roll';
    rollLudoDice(state, 'p1', [LUDO_BOOST_TILES[0]]);
    applyLudoMove(state, 'p1', state.legalMoves[0].id);
    assert.equal(state.players[0].horses[0].trackPos, 7);
    assert.ok(state.lastEvents.some((e) => e.type === 'tile_boost'));

    // Land on Lucky tile 10 -> triggers tile_lucky event!
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.currentColor = 'red';
    state.phase = 'waiting_roll';
    rollLudoDice(state, 'p1', [LUDO_LUCKY_TILES[0] - 7]);
    applyLudoMove(state, 'p1', state.legalMoves[0].id);
    assert.ok(state.lastEvents.some((e) => e.type === 'tile_lucky'));

    // AI Bot prioritizes crowning / capturing move cleanly
    const aiState = makeClassic(2, 606);
    const bot = aiState.players[1];
    bot.horses[0].location = 'track';
    bot.horses[0].trackPos = 28;
    bot.horses[0].stepsFromStart = 0;
    aiState.players[0].horses[0].location = 'track';
    aiState.players[0].horses[0].trackPos = 31;
    aiState.players[0].horses[0].stepsFromStart = 31;
    aiState.currentTurnIndex = 1;
    aiState.currentPlayerId = bot.id;
    aiState.currentColor = bot.color;
    rollLudoDice(aiState, bot.id, [3, 4]);
    const pick = chooseLudoBotMove(aiState, 1, 'hard');
    assert.ok(pick && pick.willCapture, 'Hard AI must prioritize capturing opponent horse');
  });
});

describe('Ludo HD Go Wire Parity & Headless Purity Invariants', () => {
  it('normalizes Go ProjectedGameState (awaiting_move, diceUsed, StepCoord, seatColor) and sends fillWithBots on /start', async () => {
    const normalized = normalizeLudoGameState({
      matchId: 'go-ludo-1',
      mode: 'classic_vn',
      boardTheme: 'jade_cafe',
      phase: 'awaiting_move',
      turnNumber: 7,
      totalCaptures: 2,
      currentTurnSeat: 0,
      currentTurnId: 'u1',
      dice: [4, 2],
      diceUsed: [true, false],
      bonusTurnEarned: true,
      eventSeq: 12,
      players: [
        {
          id: 'u1',
          seatIndex: 0,
          playerType: 'user',
          displayName: 'GoLudoKing',
          seatColor: 'red',
          horses: [
            { index: 0, location: 'track', trackPos: 12, steps: 12, homeRank: 0, locked: false, shielded: false },
            { index: 1, location: 'stable', trackPos: -1, steps: -1, homeRank: 0, locked: false, shielded: false },
            { index: 2, location: 'stable', trackPos: -1, steps: -1, homeRank: 0, locked: false, shielded: false },
            { index: 3, location: 'home', trackPos: -1, steps: 61, homeRank: 6, locked: true, shielded: false },
          ],
          horsesFinished: 1,
          captures: 2,
          score: 850,
        },
      ],
      legalMoves: [
        {
          id: 'move_die:h0:d1',
          actionType: 'move_die',
          horseIndex: 0,
          dieIndex: 1,
          dieValue: 2,
          path: [
            { location: 'track', trackPos: 13, homeRank: 0 },
            { location: 'track', trackPos: 14, homeRank: 0 },
          ],
          willCapture: true,
          captureSeat: 'green',
          captureHorse: 1,
          willCrown: false,
          targetTrack: 14,
          targetHomeRank: 0,
        },
      ],
      lastEvents: [
        {
          seq: 12,
          type: 'horse_capture',
          playerId: 'u1',
          seatColor: 'red',
          horseIndex: 0,
          targetSeat: 'green',
          targetHorse: 1,
          path: [{ location: 'track', trackPos: 14, homeRank: 0 }],
          detail: 'ĐÁ BAY!',
        },
      ],
    });

    assert.ok(normalized);
    assert.equal(normalized.phase, 'waiting_move');
    assert.deepEqual(normalized.usedDiceIndices, [0]);
    assert.equal(normalized.pendingBonusTurn, true);
    assert.equal(normalized.legalMoves[0].captureColor, 'green');
    assert.equal(normalized.legalMoves[0].path[1].index, 14);
    assert.equal(normalized.lastEvents[0].targetColor, 'green');
    assert.equal(normalized.lastEvents[0].fromTrack, 14);

    const snap = normalizeLudoRoomSnapshot({
      id: 'rm-ld-1',
      roomCode: 'LD8821',
      status: 'waiting',
      mode: 'classic_vn',
      boardTheme: 'sakura_festival',
      maxPlayers: 4,
      aiDifficulty: 'hard',
      hostActorId: 'p1',
      hostPlayerId: 'user-1',
      isHost: true,
      players: [],
    });
    assert.ok(snap);
    assert.equal(snap.isHost, true);
    assert.equal(snap.hostPlayerId, 'user-1');

    // Verify startLudoRoom sends { fillWithBots: true }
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
              id: 'rm-ld-1',
              roomCode: 'LD8821',
              status: 'playing',
              mode: 'classic_vn',
              boardTheme: 'royal_wood',
              maxPlayers: 4,
              aiDifficulty: 'medium',
              hostActorId: 'p1',
              players: [],
            },
          }),
      } as unknown as Response;
    }) as typeof fetch;
    try {
      const res = await startLudoRoom('rm-ld-1', { authToken: 'tok' });
      assert.equal(res.room?.status, 'playing');
    } finally {
      if (prevWin === undefined) delete g.window;
      else g.window = prevWin;
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.example.com/api/minigames/ludo/rooms/rm-ld-1/start');
    assert.deepEqual(JSON.parse(calls[0].body), { fillWithBots: true });
  });

  it('enforces 3-consecutive-6s bust, tile-by-tile Boost stop/capture, multi-capture, and dice-tray hit-test', () => {
    // 4a. Turbo Arcade 3 consecutive 6s -> bust!
    const turbo = createLudoMatch({
      mode: 'turbo_arcade',
      boardTheme: 'neon_arcade',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'TurboSix',
      isGuest: true,
      seed: 909,
    });
    turbo.players[0].horses[0].location = 'track';
    turbo.players[0].horses[0].trackPos = 0;
    turbo.players[0].horses[0].stepsFromStart = 0;

    rollLudoDice(turbo, 'p1', [6]);
    const mvSix1 = turbo.legalMoves.find((m) => m.actionType === 'move_die');
    assert.ok(mvSix1);
    applyLudoMove(turbo, 'p1', mvSix1.id);
    assert.equal(turbo.players[0].doubleRolls, 1);
    assert.equal(turbo.consecutiveDoubles, 1);
    assert.equal(turbo.currentPlayerId, 'p1');

    rollLudoDice(turbo, 'p1', [6]);
    const mvSix2 = turbo.legalMoves.find((m) => m.actionType === 'move_die');
    assert.ok(mvSix2);
    applyLudoMove(turbo, 'p1', mvSix2.id);
    assert.equal(turbo.players[0].doubleRolls, 2);
    assert.equal(turbo.consecutiveDoubles, 2);
    assert.equal(turbo.currentPlayerId, 'p1');

    rollLudoDice(turbo, 'p1', [6]);
    assert.equal(turbo.players[0].doubleRolls, 3);
    assert.equal(turbo.consecutiveDoubles, 0);
    assert.equal(turbo.currentTurnIndex, 1, '3rd consecutive 6 in turbo_arcade must forfeit turn');
    assert.ok(turbo.lastEvents.some((e) => e.type === 'triple_double_bust'));

    // 4b. Turbo Boost (+3) stops immediately upon landing on an unshielded opponent and captures them!
    const boostState = createLudoMatch({
      mode: 'turbo_arcade',
      boardTheme: 'neon_arcade',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'Booster',
      isGuest: true,
      seed: 910,
    });
    const red = boostState.players[0];
    const green = boostState.players[1];
    red.horses[0].location = 'track';
    red.horses[0].trackPos = 1;
    red.horses[0].stepsFromStart = 1;
    // Place opponent on track 5 (1 tile past Boost tile 4) -> Boost +3 must stop at 5 & capture!
    green.horses[0].location = 'track';
    green.horses[0].trackPos = 5;
    green.horses[0].stepsFromStart = 33;

    rollLudoDice(boostState, 'p1', [3]); // lands on Boost tile 4 -> slides +1 to 5 and captures!
    applyLudoMove(boostState, 'p1', boostState.legalMoves[0].id);
    assert.equal(red.horses[0].trackPos, 5, 'Boost slide stops on opponent cell 5 instead of overshooting');
    assert.equal(green.horses[0].location, 'stable', 'Opponent at 5 is captured by Boost slide');
    assert.equal(red.captures, 1);

    // 4c. Capturing a tile occupied by multiple unshielded opponents captures all of them
    const multiCap = makeClassic(3, 911);
    multiCap.players[0].horses[0].location = 'track';
    multiCap.players[0].horses[0].trackPos = 1;
    multiCap.players[0].horses[0].stepsFromStart = 1;
    multiCap.players[1].horses[0].location = 'track';
    multiCap.players[1].horses[0].trackPos = 3;
    multiCap.players[1].horses[0].stepsFromStart = 45;
    multiCap.players[2].horses[0].location = 'track';
    multiCap.players[2].horses[0].trackPos = 3;
    multiCap.players[2].horses[0].stepsFromStart = 31;

    rollLudoDice(multiCap, 'p1', [2, 5]);
    const capMv = multiCap.legalMoves.find((m) => m.actionType === 'move_die' && m.dieValue === 2);
    assert.ok(capMv);
    applyLudoMove(multiCap, 'p1', capMv.id);
    assert.equal(multiCap.players[1].horses[0].location, 'stable');
    assert.equal(multiCap.players[2].horses[0].location, 'stable');
    assert.equal(multiCap.players[0].captures, 2);

    // 4d. Clicking center dice tray during waiting_roll returns dice_tray hit
    const rollHit = hitTestLudoBoard(310, 310, 620, 620, makeClassic(2, 912), 'p1');
    assert.ok(rollHit);
    assert.equal(rollHit.kind, 'dice_tray');
  });

  it('animates Go destination-only events without teleporting, localizes Go detail tokens, and surfaces opponent lastEmote', () => {
    const normalized = normalizeLudoGameState({
      matchId: 'go-ludo-anim-1',
      mode: 'turbo_arcade',
      boardTheme: 'royal_wood',
      phase: 'awaiting_roll',
      turnNumber: 4,
      currentTurnSeat: 0,
      currentTurnId: 'u1',
      endReason: 'forfeit',
      lastEmote: { seq: 5, playerId: 'u2', emoteId: 'gg' },
      players: [
        { id: 'u1', seatIndex: 0, playerType: 'user', displayName: 'Red', seatColor: 'red', horses: [] },
        { id: 'u2', seatIndex: 1, playerType: 'user', displayName: 'Green', seatColor: 'green', horses: [] },
      ],
      lastEvents: [
        { seq: 1, type: 'dice_roll', playerId: 'u1', seatColor: 'red', dice: [4, 4], detail: 'double' },
        { seq: 2, type: 'no_moves', playerId: 'u1', seatColor: 'red', detail: 'triple_double_bust' },
        { seq: 3, type: 'horse_deploy', playerId: 'u1', seatColor: 'red', horseIndex: 0, path: [{ location: 'track', trackPos: 0 }] },
        { seq: 4, type: 'horse_hop', playerId: 'u1', seatColor: 'red', horseIndex: 0, path: [{ location: 'track', trackPos: 1 }] },
        { seq: 5, type: 'horse_hop', playerId: 'u1', seatColor: 'red', horseIndex: 0, path: [{ location: 'home', trackPos: -1, homeRank: 1 }] },
        { seq: 6, type: 'tile_boost', playerId: 'u1', seatColor: 'red', horseIndex: 0, path: [{ location: 'track', trackPos: 5 }, { location: 'track', trackPos: 6 }], detail: '+3' },
        { seq: 7, type: 'tile_lucky', playerId: 'u1', seatColor: 'red', horseIndex: 0, detail: 'boost2', path: [{ location: 'track', trackPos: 11 }, { location: 'track', trackPos: 12 }] },
      ],
    });
    assert.ok(normalized);
    assert.equal(normalized.endReason, 'forfeit');
    assert.equal(normalized.lastEmote?.seq, 5);

    // Localized Vietnamese texts & Go event type mapping
    assert.equal(normalized.lastEvents[0].text, 'ĐÔI 4-4!');
    assert.equal(normalized.lastEvents[1].type, 'triple_double_bust');
    assert.equal(normalized.lastEvents[1].text, 'TAM ĐÔI - MẤT LƯỢT!');
    assert.equal(normalized.lastEvents[5].text, 'TĂNG TỐC +3!');
    assert.equal(normalized.lastEvents[6].luckyEffect, 'boost2');
    assert.equal(normalized.lastEvents[6].text, 'Ô BÍ ẨN: PHI VỌT +2!');

    // Hop points always include inferred origin (stable, prev track, home entry gate) so horses never teleport
    const deployPts = buildLudoEventHopPoints(normalized.lastEvents[2], 'red');
    assert.equal(deployPts.length, 2);
    const stable0 = stepToGridCenter({ zone: 'stable', color: 'red', index: 0 }, 'red');
    assert.deepEqual(deployPts[0], stable0);

    const oneStepPts = buildLudoEventHopPoints(normalized.lastEvents[3], 'red');
    assert.equal(oneStepPts.length, 2);
    assert.deepEqual(oneStepPts[0], stepToGridCenter({ zone: 'track', index: 0 }, 'red'));

    const homeEntryPts = buildLudoEventHopPoints(normalized.lastEvents[4], 'red');
    assert.equal(homeEntryPts.length, 2);
    assert.deepEqual(
      homeEntryPts[0],
      stepToGridCenter({ zone: 'track', index: LUDO_ENTRY_TRACK.red }, 'red'),
    );

    const luckyBoostPts = buildLudoEventHopPoints(normalized.lastEvents[6], 'red');
    assert.equal(luckyBoostPts.length, 3);
    assert.deepEqual(luckyBoostPts[0], stepToGridCenter({ zone: 'track', index: 10 }, 'red'));

    // Enqueueing Go tile_lucky boost2 actually schedules hop_sequence on LudoAnimationTimeline!
    const timeline = new LudoAnimationTimeline();
    const fx = new LudoParticleSystem();
    timeline.enqueueEvents([normalized.lastEvents[6]], fx, false);
    assert.equal(timeline.isBusy, true);
    assert.ok(timeline.horseOverrides.has('red:0'));

    // Online controller consumes opponent lastEmote from server snapshot
    const snap = normalizeLudoRoomSnapshot({
      id: 'rm-emote-1',
      roomCode: 'EM0001',
      status: 'playing',
      mode: 'classic_vn',
      boardTheme: 'royal_wood',
      maxPlayers: 2,
      aiDifficulty: 'medium',
      hostActorId: 'u1',
      myActorId: 'u1',
      players: [],
      lastEmote: { seq: 9, playerId: 'u2', emoteId: 'gg' },
      gameState: {
        matchId: 'go-emote-1',
        mode: 'classic_vn',
        boardTheme: 'royal_wood',
        phase: 'awaiting_roll',
        turnNumber: 2,
        currentTurnSeat: 0,
        currentTurnId: 'u1',
        players: [
          { id: 'u1', seatIndex: 0, playerType: 'user', displayName: 'Red', seatColor: 'red', horses: [] },
          { id: 'u2', seatIndex: 1, playerType: 'user', displayName: 'Green', seatColor: 'green', horses: [] },
        ],
      },
    });
    assert.ok(snap?.gameState);
    const ctrl = new LudoMatchController({
      initialState: snap.gameState,
      roomId: 'rm-emote-1',
      myActorId: 'u1',
    });
    // Simulate server snapshot update arriving via private applyServerRoom path
    (ctrl as unknown as { applyServerRoom: (r: typeof snap) => void }).applyServerRoom(snap);
    assert.deepEqual(ctrl.getHud().activeEmote, { color: 'green', text: 'Đỉnh quá!' });
    ctrl.stop();
  });

  it('enforces pure headless engine files (zero React/DOM/CSS), <=900 lines, and zero em/en dashes', () => {
    const pureFiles = [
      'src/lib/minigame/ludo/types.ts',
      'src/lib/minigame/ludo/themes.ts',
      'src/lib/minigame/ludo/rules.ts',
      'src/lib/minigame/ludo/engine.ts',
      'src/lib/minigame/ludo/aiBot.ts',
    ];
    for (const rel of pureFiles) {
      const raw = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      assert.equal(
        /from\s+['"]react['"]|window\.|document\.|\.css['"]/.test(raw),
        false,
        `${rel} must remain pure headless TS`,
      );
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `${rel} must not contain Unicode em/en dashes`,
      );
      assert.ok(raw.split(/\r?\n/).length <= 900, `${rel} must be <= 900 lines`);
    }
  });
});
