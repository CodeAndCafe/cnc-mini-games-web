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

    // Canonical Vietnamese CCW 2P uses diagonally opposite corners Red (TR) + Yellow (BL)
    const g2 = makeClassic(2, 10);
    assert.deepEqual(
      g2.players.map((p) => p.color),
      ['red', 'yellow'],
    );
    const g3 = makeClassic(3, 11);
    assert.deepEqual(
      g3.players.map((p) => p.color),
      ['red', 'blue', 'yellow'],
    );
    const g4 = makeClassic(4, 12);
    assert.deepEqual(
      g4.players.map((p) => p.color),
      ['red', 'blue', 'yellow', 'green'],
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

  it('enforces Pass-Through Sweep Kick (single & multi-kick), Safe Star/Shield protection, own-horse pass-through, strict home ladder, and crown lock 6->5->4->3', () => {
    const state = makeClassic(2, 303);
    const red = state.players[0];
    const yellow = state.players[1];

    // Place red horse 0 at track 1, yellow horse 0 at 3, yellow horse 1 at 5 -> rolling 5 sweeps BOTH!
    red.horses[0].location = 'track';
    red.horses[0].trackPos = 1;
    red.horses[0].stepsFromStart = 1;
    yellow.horses[0].location = 'track';
    yellow.horses[0].trackPos = 3;
    yellow.horses[0].stepsFromStart = 31;
    yellow.horses[1].location = 'track';
    yellow.horses[1].trackPos = 5;
    yellow.horses[1].stepsFromStart = 33;

    rollLudoDice(state, 'p1', [5, 2]);
    const sweepMove = state.legalMoves.find(
      (m) => m.actionType === 'move_die' && m.dieValue === 5 && m.willCapture,
    );
    assert.ok(sweepMove, 'Passing through opponents at 3 and 5 must be legal and kick both');
    assert.equal(sweepMove.captureTargets?.length, 2);
    assert.equal(sweepMove.captureTargets?.[0].trackPos, 3);
    assert.equal(sweepMove.captureTargets?.[1].trackPos, 5);
    assert.equal(sweepMove.targetTrack, 6);

    applyLudoMove(state, 'p1', sweepMove.id);
    assert.equal(red.horses[0].trackPos, 6);
    assert.equal(yellow.horses[0].location, 'stable', 'Intermediate opponent at 3 must be kicked');
    assert.equal(yellow.horses[1].location, 'stable', 'Intermediate opponent at 5 must be kicked');
    assert.equal(red.captures, 2);
    assert.equal(yellow.timesCaptured, 2);
    assert.equal(
      state.lastEvents.filter((e) => e.type === 'horse_capture').length,
      2,
    );

    // Safe Star protection on pass-through: passing over yellow on Safe Star 6 does NOT kick yellow!
    yellow.horses[2].location = 'track';
    yellow.horses[2].trackPos = LUDO_SAFE_TILES[0]; // 6
    yellow.horses[2].stepsFromStart = 34;
    red.horses[0].trackPos = 4;
    red.horses[0].stepsFromStart = 4;
    state.phase = 'waiting_move';
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.dice = [4];
    state.usedDiceIndices = [];
    const passSafe = computeLegalMoves(state, 0);
    assert.equal(passSafe.length, 1);
    assert.equal(passSafe[0].willCapture, false, 'Safe Star opponent is untouched when passed over');
    state.legalMoves = passSafe;
    applyLudoMove(state, 'p1', passSafe[0].id);
    assert.equal(yellow.horses[2].location, 'track');
    assert.equal(red.horses[0].trackPos, 8);
    assert.equal(red.captures, 2);

    // Shielded opponent: passed over safely on intermediate cell, blocked on direct landing!
    yellow.horses[3].location = 'track';
    yellow.horses[3].trackPos = 10;
    yellow.horses[3].stepsFromStart = 38;
    yellow.horses[3].shielded = true;
    state.phase = 'waiting_move';
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.dice = [2]; // direct landing on shielded 10 -> blocked!
    state.usedDiceIndices = [];
    assert.equal(
      computeLegalMoves(state, 0).length,
      0,
      'Cannot land directly on shielded opponent on non-safe track tile',
    );
    state.dice = [4]; // passing through shielded 10 to 12 -> allowed, shield stays intact!
    const passShield = computeLegalMoves(state, 0);
    assert.equal(passShield.length, 1);
    assert.equal(passShield[0].willCapture, false);
    state.legalMoves = passShield;
    applyLudoMove(state, 'p1', passShield[0].id);
    assert.equal(yellow.horses[3].location, 'track');
    assert.equal(red.horses[0].trackPos, 12);

    // Own horse on outer track: pass-through allowed, stacking on final cell blocked!
    red.horses[1].location = 'track';
    red.horses[1].trackPos = 14;
    red.horses[1].stepsFromStart = 14;
    state.phase = 'waiting_move';
    state.currentTurnIndex = 0;
    state.currentPlayerId = 'p1';
    state.dice = [2]; // horse 0 (12->14) blocked by own horse 1, horse 1 (14->16) allowed
    state.usedDiceIndices = [];
    const ownBlockMoves = computeLegalMoves(state, 0);
    assert.equal(
      ownBlockMoves.some((m) => m.horseIndex === 0),
      false,
      'Cannot land on own horse at track 14',
    );
    state.dice = [4]; // horse 0 (12->16) passes cleanly over own horse at 14!
    const ownPassMoves = computeLegalMoves(state, 0);
    assert.equal(
      ownPassMoves.some((m) => m.horseIndex === 0 && m.targetTrack === 16),
      true,
      'Own horse on intermediate track cell can be passed over cleanly',
    );

    // Entering Home Ladder sweeps opponent sitting on gate (55) AND descending crown lock 6->5->4->3 wins!
    const winState = makeClassic(2, 404);
    const p = winState.players[0];
    const opp = winState.players[1];
    [6, 5, 4].forEach((rk, i) => {
      p.horses[i].location = 'home';
      p.horses[i].homeRank = rk;
      p.horses[i].locked = true;
    });
    p.horsesFinished = 3;
    assert.equal(getNextCrownTarget(p), 3);

    p.horses[3].location = 'track';
    p.horses[3].trackPos = 54;
    p.horses[3].stepsFromStart = 54;
    opp.horses[0].location = 'track';
    opp.horses[0].trackPos = 55; // sitting right on Red's entry gate!
    opp.horses[0].stepsFromStart = 27;

    rollLudoDice(winState, 'p1', [4, 2]);
    const winMove = winState.legalMoves.find(
      (m) => m.horseIndex === 3 && m.targetHomeRank === 3 && m.willCrown,
    );
    assert.ok(winMove, 'Rolling 4 from 54 must sweep opponent on gate 55 and crown rank 3');
    assert.equal(winMove.willCapture, true);
    applyLudoMove(winState, 'p1', winMove.id);
    assert.equal(opp.horses[0].location, 'stable', 'Opponent on entry gate 55 is swept during home entry');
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

    // AI Bot prioritizes multi-kick sweep cleanly over single/normal moves
    const aiState = makeClassic(2, 606);
    const bot = aiState.players[1];
    bot.horses[0].location = 'track';
    bot.horses[0].trackPos = 28;
    bot.horses[0].stepsFromStart = 0;
    bot.horses[1].location = 'track';
    bot.horses[1].trackPos = 40;
    bot.horses[1].stepsFromStart = 12;
    aiState.players[0].horses[0].location = 'track';
    aiState.players[0].horses[0].trackPos = 30;
    aiState.players[0].horses[0].stepsFromStart = 30;
    aiState.players[0].horses[1].location = 'track';
    aiState.players[0].horses[1].trackPos = 32;
    aiState.players[0].horses[1].stepsFromStart = 32;
    aiState.currentTurnIndex = 1;
    aiState.currentPlayerId = bot.id;
    aiState.currentColor = bot.color;
    rollLudoDice(aiState, bot.id, [5, 2]);
    const pick = chooseLudoBotMove(aiState, 1, 'hard');
    assert.ok(
      pick && pick.willCapture && (pick.captureTargets?.length ?? 0) === 2,
      'Hard AI must prioritize 2x pass-through sweep kick over non-capture move',
    );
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
          captureTargets: [
            { trackPos: 13, seatColor: 'blue', horseIndex: 0 },
            { trackPos: 14, seatColor: 'green', horseIndex: 1 },
          ],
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
    assert.equal(normalized.legalMoves[0].captureTargets?.length, 2);
    assert.equal(normalized.legalMoves[0].captureTargets?.[0].trackPos, 13);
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

    // 4b. Turbo Boost (+3) sweeps & kicks EVERY opponent along all 3 boosted steps!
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
    const yellow = boostState.players[1];
    red.horses[0].location = 'track';
    red.horses[0].trackPos = 1;
    red.horses[0].stepsFromStart = 1;
    // Place opponents on track 5 and track 7 -> Boost +3 from 4 sweeps 5 and 7!
    yellow.horses[0].location = 'track';
    yellow.horses[0].trackPos = 5;
    yellow.horses[0].stepsFromStart = 33;
    yellow.horses[1].location = 'track';
    yellow.horses[1].trackPos = 7;
    yellow.horses[1].stepsFromStart = 35;

    rollLudoDice(boostState, 'p1', [3]); // lands on Boost tile 4 -> sweeps +3 to 7, kicking both 5 and 7!
    applyLudoMove(boostState, 'p1', boostState.legalMoves[0].id);
    assert.equal(red.horses[0].trackPos, 7, 'Boost +3 sweeps through 5 and lands on 7');
    assert.equal(yellow.horses[0].location, 'stable', 'Intermediate opponent at 5 is swept by Boost');
    assert.equal(yellow.horses[1].location, 'stable', 'Final opponent at 7 is swept by Boost');
    assert.equal(red.captures, 2);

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

    // Pass-Through Sweep Kick step-by-step animation triggers victim knockback
    // right when the galloping horse crosses their track cell!
    const sweepTl = new LudoAnimationTimeline();
    const sweepFx = new LudoParticleSystem();
    sweepTl.enqueueEvents(
      [
        {
          seq: 10,
          type: 'horse_hop',
          playerId: 'p1',
          color: 'red',
          horseIndex: 0,
          fromTrack: 1,
          toTrack: 4,
          path: [
            { zone: 'track', index: 2 },
            { zone: 'track', index: 3 },
            { zone: 'track', index: 4 },
          ],
        },
        {
          seq: 11,
          type: 'horse_capture',
          playerId: 'p1',
          color: 'red',
          horseIndex: 0,
          targetColor: 'yellow',
          targetHorseIndex: 0,
          fromTrack: 2,
          path: [{ zone: 'track', index: 2 }],
        },
      ],
      sweepFx,
      false,
    );
    // Victim is initially held at track 2 until horse reaches step 0 end
    assert.ok(sweepTl.horseOverrides.has('yellow:0'));
    assert.equal(sweepFx.shockwaves.length, 0);
    // Step past segment 0 (0.18s) -> horse reaches track 2 -> impact burst fires!
    sweepTl.update(0.2, 1, sweepFx);
    assert.ok(sweepFx.shockwaves.length > 0, 'Sweep capture burst fires right when crossing track 2');
    assert.ok(sweepTl.isBusy, 'Attacker continues galloping while victim flies back concurrently');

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
