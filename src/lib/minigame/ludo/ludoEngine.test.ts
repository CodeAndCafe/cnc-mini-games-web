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
  LUDO_BOOST_TILES,
  LUDO_ENTRY_TRACK,
  LUDO_LUCKY_TILES,
  LUDO_SAFE_TILES,
  LUDO_TRACK_LENGTH,
  type LudoGameState,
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

  it('enforces Rule 1 (can ngua blocking + exact single-die capture only, zero MoveCombined capture), Rule 2 (mandatory doorway stop at 55), Rule 3 (step-by-step stair climb 2->3->4->5->6), and Rule 4 (extra roll ONLY on doubles or 1-6)', () => {
    const state = makeClassic(2, 303);
    const red = state.players[0];
    const yellow = state.players[1];

    // Rule 1a: Strict outer-track blocking (can ngua) - cannot jump over opponent at 3 or own horse at 3
    red.horses[0].location = 'track';
    red.horses[0].trackPos = 1;
    red.horses[0].stepsFromStart = 1;
    yellow.horses[0].location = 'track';
    yellow.horses[0].trackPos = 3;
    yellow.horses[0].stepsFromStart = 31;
    yellow.horses[1].location = 'track';
    yellow.horses[1].trackPos = 5;
    yellow.horses[1].stepsFromStart = 33;

    // Rolling [5, 2]: die 5 (1->6) is BLOCKED by opponent at 3; combined 7 (1->8) is BLOCKED; ONLY die 2 (exact distance 2 to track 3) captures yellow[0]!
    rollLudoDice(state, 'p1', [5, 2]);
    assert.equal(
      state.legalMoves.some((m) => m.actionType === 'move_die' && m.dieValue === 5),
      false,
      'Must not jump over blocking opponent at track 3',
    );
    assert.equal(
      state.legalMoves.some((m) => m.actionType === 'move_combined'),
      false,
      'MoveCombined must not jump over blocking opponent at track 3',
    );
    const exactCap = state.legalMoves.find(
      (m) => m.actionType === 'move_die' && m.dieValue === 2 && m.willCapture,
    );
    assert.ok(exactCap, 'Exact single die 2 must capture opponent at track 3');
    assert.equal(exactCap.targetTrack, 3);
    assert.equal(exactCap.captureTargets?.length, 1);

    applyLudoMove(state, 'p1', exactCap.id);
    assert.equal(red.horses[0].trackPos, 3);
    assert.equal(yellow.horses[0].location, 'stable');
    assert.equal(yellow.horses[1].location, 'track', 'Opponent at 5 is untouched');
    assert.equal(red.captures, 1);
    // Rule 4: Capture on non-bonus [5, 2] MUST NOT grant extra roll!
    assert.equal(state.pendingBonusTurn, false, 'Capture must never grant bonus turn');
    // Remaining die 5 from track 3 is blocked by yellow[1] at track 5 -> turn advances to yellow!
    assert.equal(state.currentTurnIndex, 1, 'No bonus turn after capture on [5, 2]');

    // Rule 1b: MoveCombined (d1+d2) NEVER captures at d1+d2; sequential d1 then d2 works!
    const combState = makeClassic(2, 304);
    combState.players[0].horses[0].location = 'track';
    combState.players[0].horses[0].trackPos = 1;
    combState.players[0].horses[0].stepsFromStart = 1;
    combState.players[1].horses[0].location = 'track';
    combState.players[1].horses[0].trackPos = 5;
    combState.players[1].horses[0].stepsFromStart = 33;

    rollLudoDice(combState, 'p1', [2, 2]);
    // Distance is 4 = 2 + 2, but MoveCombined (4) must NOT capture at track 5!
    assert.equal(
      combState.legalMoves.some((m) => m.actionType === 'move_combined'),
      false,
      'MoveCombined must NEVER capture an opponent at distance d1+d2',
    );
    // Playing first die 2 -> empty track 3, then second die 2 -> exact capture at track 5!
    const step1 = combState.legalMoves.find(
      (m) => m.actionType === 'move_die' && m.dieValue === 2 && m.targetTrack === 3,
    );
    assert.ok(step1);
    applyLudoMove(combState, 'p1', step1.id);
    const step2 = combState.legalMoves.find(
      (m) => m.actionType === 'move_die' && m.dieValue === 2 && m.willCapture && m.targetTrack === 5,
    );
    assert.ok(step2, 'Second single die 2 from track 3 matches exact distance 2 to kick track 5');
    applyLudoMove(combState, 'p1', step2.id);
    assert.equal(combState.players[1].horses[0].location, 'stable');
    assert.equal(combState.players[0].horses[0].trackPos, 5);
    // Rolled Double [2, 2] -> extra roll IS granted by double (Rule 4)!
    assert.equal(combState.currentPlayerId, 'p1');
    assert.equal(combState.phase, 'waiting_roll');

    // Rule 1c: Blocking by own horse on outer track (cannot jump over friendly horse!)
    const ownBlockState = makeClassic(2, 305);
    ownBlockState.players[0].horses[0].location = 'track';
    ownBlockState.players[0].horses[0].trackPos = 10;
    ownBlockState.players[0].horses[0].stepsFromStart = 10;
    ownBlockState.players[0].horses[1].location = 'track';
    ownBlockState.players[0].horses[1].trackPos = 12;
    ownBlockState.players[0].horses[1].stepsFromStart = 12;
    ownBlockState.phase = 'waiting_move';
    ownBlockState.dice = [4];
    ownBlockState.usedDiceIndices = [];
    const ownMoves = computeLegalMoves(ownBlockState, 0);
    assert.equal(
      ownMoves.some((m) => m.horseIndex === 0),
      false,
      'Horse 0 at 10 cannot jump over own horse 1 at 12',
    );
    assert.equal(
      ownMoves.some((m) => m.horseIndex === 1 && m.targetTrack === 16),
      true,
    );

    // Safe Star & Shield protection on exact landing
    const safeState = makeClassic(2, 306);
    safeState.players[0].horses[0].location = 'track';
    safeState.players[0].horses[0].trackPos = 4;
    safeState.players[0].horses[0].stepsFromStart = 4;
    safeState.players[1].horses[0].location = 'track';
    safeState.players[1].horses[0].trackPos = LUDO_SAFE_TILES[0]; // 6
    safeState.players[1].horses[0].stepsFromStart = 34;
    safeState.phase = 'waiting_move';
    safeState.dice = [2];
    safeState.usedDiceIndices = [];
    const landSafe = computeLegalMoves(safeState, 0);
    assert.equal(landSafe.length, 1);
    assert.equal(landSafe[0].willCapture, false, 'Safe Star opponent cannot be captured');

    // Shielded opponent on non-safe track blocks direct landing
    safeState.players[1].horses[0].trackPos = 7;
    safeState.players[1].horses[0].shielded = true;
    safeState.dice = [3];
    assert.equal(
      computeLegalMoves(safeState, 0).length,
      0,
      'Cannot land on shielded opponent on non-safe track tile',
    );

    // Rule 2: Mandatory doorway stop at stepsFromStart === 55 (no overshoot!)
    const doorState = makeClassic(2, 307);
    const dp = doorState.players[0];
    dp.horses[0].location = 'track';
    dp.horses[0].trackPos = 53;
    dp.horses[0].stepsFromStart = 53;
    rollLudoDice(doorState, 'p1', [4, 2]);
    // Die 4 (53+4=57) and Combined 6 (53+6=59) are ILLEGAL; ONLY die 2 lands on doorway 55!
    assert.equal(doorState.legalMoves.length, 1);
    assert.equal(doorState.legalMoves[0].actionType, 'move_die');
    assert.equal(doorState.legalMoves[0].dieValue, 2);
    assert.equal(doorState.legalMoves[0].targetTrack, LUDO_ENTRY_TRACK.red);
    assert.equal(doorState.legalMoves[0].targetHomeRank, 0);
    // Landing on 55 with die 2 leaves die 4 -> from doorway 55, die 4 immediately enters stair 4!
    applyLudoMove(doorState, 'p1', doorState.legalMoves[0].id);
    assert.equal(dp.horses[0].trackPos, 55);
    assert.equal(dp.horses[0].stepsFromStart, 55);
    assert.equal(doorState.phase, 'waiting_move');
    assert.equal(doorState.legalMoves.length, 1);
    assert.equal(doorState.legalMoves[0].targetHomeRank, 4);
    assert.equal(doorState.legalMoves[0].path.length, 4);

    // Rule 3: Doorway entry by exact die face + step-by-step climbing (2 -> 3 -> 4 -> 5 -> 6)
    const stairState = makeClassic(2, 308);
    const sp = stairState.players[0];
    sp.horses[0].location = 'track';
    sp.horses[0].trackPos = 55;
    sp.horses[0].stepsFromStart = 55;
    // From doorway 55 with [2, 4]: single die 2 -> stair 2, single die 4 -> stair 4; NO MoveCombined 6!
    rollLudoDice(stairState, 'p1', [2, 4]);
    assert.equal(
      stairState.legalMoves.some((m) => m.actionType === 'move_combined'),
      false,
      'MoveCombined is NEVER legal to enter home stairs',
    );
    const enter2 = stairState.legalMoves.find((m) => m.targetHomeRank === 2);
    assert.ok(enter2);
    applyLudoMove(stairState, 'p1', enter2.id);
    assert.equal(sp.horses[0].location, 'home');
    assert.equal(sp.horses[0].homeRank, 2);
    assert.equal(sp.horses[0].stepsFromStart, 57);
    // Remaining die is 4 while at stair 2 -> ILLEGAL (must roll 3 first, NOT 2+4=6!)
    assert.equal(stairState.currentTurnIndex, 1, 'Die 4 cannot climb from stair 2; turn passes');

    // Back to p1 at stair 2: roll [6, 5] -> ZERO legal moves (cannot jump to 6 or 5!)
    stairState.currentTurnIndex = 0;
    stairState.currentPlayerId = 'p1';
    stairState.currentColor = 'red';
    stairState.phase = 'waiting_roll';
    rollLudoDice(stairState, 'p1', [6, 5]);
    assert.equal(stairState.currentTurnIndex, 1, '[6, 5] has no move from stair 2 and no bonus turn');

    // Back to p1 at stair 2: roll [3, 4] -> climbs 2->3 with die 3, then 3->4 with die 4 in SAME turn!
    stairState.currentTurnIndex = 0;
    stairState.currentPlayerId = 'p1';
    stairState.currentColor = 'red';
    stairState.phase = 'waiting_roll';
    rollLudoDice(stairState, 'p1', [3, 4]);
    assert.equal(stairState.legalMoves.length, 1);
    assert.equal(stairState.legalMoves[0].targetHomeRank, 3);
    assert.equal(stairState.legalMoves[0].dieValue, 3);
    assert.equal(stairState.legalMoves[0].path.length, 1);
    applyLudoMove(stairState, 'p1', stairState.legalMoves[0].id);
    assert.equal(sp.horses[0].homeRank, 3);
    assert.equal(sp.horses[0].stepsFromStart, 58);
    assert.equal(stairState.phase, 'waiting_move');
    assert.equal(stairState.legalMoves.length, 1);
    assert.equal(stairState.legalMoves[0].targetHomeRank, 4);
    applyLudoMove(stairState, 'p1', stairState.legalMoves[0].id);
    assert.equal(sp.horses[0].homeRank, 4);
    assert.equal(sp.horses[0].stepsFromStart, 59);
    assert.equal(stairState.currentTurnIndex, 1);

    // Rule 3 + 4: Direct doorway 55 -> stair 6 with [6, 2] crowns rank 6 with NO extra turn!
    const crownState = makeClassic(2, 309);
    const cp = crownState.players[0];
    cp.horses[0].location = 'track';
    cp.horses[0].trackPos = 55;
    cp.horses[0].stepsFromStart = 55;
    rollLudoDice(crownState, 'p1', [6, 2]);
    const crown6 = crownState.legalMoves.find(
      (m) => m.targetHomeRank === 6 && m.willCrown,
    );
    assert.ok(crown6, 'Rolling 6 at doorway 55 jumps straight to stair 6 and crowns');
    applyLudoMove(crownState, 'p1', crown6.id);
    assert.equal(cp.horses[0].homeRank, 6);
    assert.equal(cp.horses[0].locked, true);
    assert.equal(cp.horses[0].stepsFromStart, 61);
    assert.equal(cp.horsesFinished, 1);
    assert.equal(crownState.pendingBonusTurn, false, 'Crowning must NOT grant extra turn');
    assert.equal(crownState.currentTurnIndex, 1, 'No bonus turn on [6, 2] or crowning');

    // Descending crown lock 6->5->4->3 wins when 4th horse enters rank 3 from doorway 55
    const winState = makeClassic(2, 404);
    const wp = winState.players[0];
    [6, 5, 4].forEach((rk, i) => {
      wp.horses[i].location = 'home';
      wp.horses[i].homeRank = rk;
      wp.horses[i].locked = true;
    });
    wp.horsesFinished = 3;
    assert.equal(getNextCrownTarget(wp), 3);
    wp.horses[3].location = 'track';
    wp.horses[3].trackPos = 55;
    wp.horses[3].stepsFromStart = 55;
    rollLudoDice(winState, 'p1', [3, 5]);
    // Die 5 is blocked by locked horse at 4/5; die 3 enters rank 3 and wins!
    assert.equal(
      winState.legalMoves.some((m) => m.targetHomeRank === 5),
      false,
      'Cannot jump over locked crowns 4/5/6',
    );
    const winMove = winState.legalMoves.find(
      (m) => m.horseIndex === 3 && m.targetHomeRank === 3 && m.willCrown,
    );
    assert.ok(winMove);
    applyLudoMove(winState, 'p1', winMove.id);
    assert.equal(winState.phase, 'finished');
    assert.equal(winState.winnerId, 'p1');
    assert.equal(wp.horsesFinished, 4);
    assert.ok(winState.lastEvents.some((e) => e.type === 'horse_crown'));
    assert.ok(winState.lastEvents.some((e) => e.type === 'match_win'));
  });

  it('turbo_arcade: supports 1-die deploy on 1/6, Boost (+3) tiles, Lucky Mystery tiles, exact-die AI, and completes full 4-bot classic_vn match cleanly', () => {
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

    // Hard AI prioritizes exact single-die capture over non-capture advance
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
    aiState.currentTurnIndex = 1;
    aiState.currentPlayerId = bot.id;
    aiState.currentColor = bot.color;
    rollLudoDice(aiState, bot.id, [5, 2]);
    const pick = chooseLudoBotMove(aiState, 1, 'hard');
    assert.ok(
      pick && pick.willCapture && pick.dieValue === 2 && pick.targetTrack === 30,
      'Hard AI must prioritize exact single-die capture over normal move',
    );

    // Full 4-bot classic_vn simulation completes cleanly within 600 turns without deadlock
    const sim = makeClassic(4, 2026);
    sim.players[0].isBot = true;
    let steps = 0;
    while (sim.phase !== 'finished' && steps < 2500) {
      const actor = sim.players[sim.currentTurnIndex];
      if (sim.phase === 'waiting_roll') {
        const rr = rollLudoDice(sim, actor.id);
        assert.equal(rr.ok, true);
      } else if (sim.phase === 'waiting_move') {
        const mv = chooseLudoBotMove(sim, sim.currentTurnIndex, 'hard');
        assert.ok(mv, 'waiting_move must always have a legal move');
        const mr = applyLudoMove(sim, actor.id, mv.id);
        assert.equal(mr.ok, true);
      }
      steps += 1;
    }
    assert.equal(sim.phase, 'finished', '4-bot classic_vn match must finish cleanly');
    assert.ok(sim.winnerId);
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

    // 4b. Turbo Boost (+3) stops before blocking intermediate opponent (no pass-through sweep)
    // and only captures when landing directly on final boosted cell!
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
    // Place opponent on intermediate track 5 -> Boost +3 from 4 is blocked at 5 and stays on 4!
    yellow.horses[0].location = 'track';
    yellow.horses[0].trackPos = 5;
    yellow.horses[0].stepsFromStart = 33;

    rollLudoDice(boostState, 'p1', [3]); // lands on Boost tile 4 -> blocked immediately at 5!
    applyLudoMove(boostState, 'p1', boostState.legalMoves[0].id);
    assert.equal(red.horses[0].trackPos, 4, 'Boost +3 must not jump over opponent at 5');
    assert.equal(yellow.horses[0].location, 'track', 'Intermediate opponent at 5 must NOT be swept');
    assert.equal(red.captures, 0);

    // Clear intermediate 5 & 6, place opponent on exact final landing cell 7 -> Boost +3 captures ONLY track 7!
    red.horses[0].trackPos = 1;
    red.horses[0].stepsFromStart = 1;
    yellow.horses[0].trackPos = 7;
    yellow.horses[0].stepsFromStart = 35;
    boostState.currentTurnIndex = 0;
    boostState.currentPlayerId = 'p1';
    boostState.currentColor = 'red';
    boostState.phase = 'waiting_roll';
    rollLudoDice(boostState, 'p1', [3]);
    applyLudoMove(boostState, 'p1', boostState.legalMoves[0].id);
    assert.equal(red.horses[0].trackPos, 7, 'Boost +3 lands on 7 when 5 and 6 are clear');
    assert.equal(yellow.horses[0].location, 'stable', 'Final boosted landing cell 7 is captured');
    assert.equal(red.captures, 1);
    assert.equal(boostState.pendingBonusTurn, false, 'Boost capture must NOT grant extra turn');

    // 4c. Capturing a tile occupied by multiple unshielded opponents captures all of them (no bonus turn)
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
    assert.equal(multiCap.pendingBonusTurn, false);

    // 4d. Dice goldenAura ONLY fires on doubles/1-6 in 2-dice mode (NEVER on [6, 2]!)
    const auraTl = new LudoAnimationTimeline();
    const auraFx = new LudoParticleSystem();
    auraTl.enqueueEvents(
      [{ seq: 1, type: 'dice_roll', playerId: 'p1', color: 'red', dice: [6, 2] }],
      auraFx,
      true,
    );
    assert.equal(auraTl.diceVisual.goldenAura, false, '[6, 2] in 2-dice mode must NOT flash golden aura');
    auraTl.enqueueEvents(
      [{ seq: 2, type: 'dice_roll', playerId: 'p1', color: 'red', dice: [1, 6] }],
      auraFx,
      true,
    );
    assert.equal(auraTl.diceVisual.goldenAura, true, '[1, 6] must flash golden aura');

    // 4e. Clicking center dice tray during waiting_roll returns dice_tray hit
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
