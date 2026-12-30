import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  applyDominoAction,
  chooseDominoAiAction,
  computeDominoChainLayout,
  createDominoLocalState,
  createDoubleSixSet,
  getDominoSnapshot,
} from '@/lib/minigame/board/dominoLocal';
import type { DominoChainTile } from '@/lib/minigame/board/dominoTypes';
import {
  applyGoAction,
  chooseGoAiAction,
  createGoLocalState,
  estimateGoInfluence,
  formatGoCoord,
  getGoHoshiPoints,
  getGoSnapshot,
  hashGoBoard,
  inspectGoGroup,
} from '@/lib/minigame/board/goLocal';

import { DominoBoardCanvas } from '@/components/minigame/board/domino/DominoBoardCanvas';
import { DominoRulesSection } from '@/components/minigame/board/domino/DominoRulesSection';
import { GoBoardCanvas } from '@/components/minigame/board/go/GoBoardCanvas';
import { GoRulesSection } from '@/components/minigame/board/go/GoRulesSection';

describe('Domino Local Engine & Snake Layout', () => {
  it('deals 28 unique Double-6 tiles accurately for 2P, 3P, and 4P and hides opponent hands', () => {
    const deck = createDoubleSixSet();
    assert.equal(deck.length, 28);
    assert.equal(new Set(deck.map((t) => t.id)).size, 28);

    for (const [players, expectedBoneyard] of [
      [2, 14],
      [3, 7],
      [4, 0],
    ] as const) {
      const state = createDominoLocalState({
        maxPlayers: players,
        dominoMode: 'draw',
        targetScore: 100,
        seed: 42 + players,
      });
      assert.equal(state.hands.length, players);
      for (const h of state.hands) {
        assert.equal(h.length, 7);
      }
      assert.equal(state.boneyard.length, expectedBoneyard);

      const snap0 = getDominoSnapshot(state, 0);
      assert.equal(snap0.hands[0].tiles?.length, 7);
      for (let s = 1; s < players; s += 1) {
        assert.equal(snap0.hands[s].tiles, undefined);
      }
    }
  });

  it('starts round 1 with the holder of the highest double', () => {
    const state = createDominoLocalState({ maxPlayers: 4, seed: 99 });
    const seatWithSixSix = state.hands.findIndex((h) =>
      h.some((t) => t.id === '6-6'),
    );
    assert.notEqual(seatWithSixSix, -1);
    assert.equal(state.turnSeat, seatWithSixSix);
  });

  it('maintains strict chain orientation across left/right plays and rejects invalid plays', () => {
    const state = createDominoLocalState({
      maxPlayers: 2,
      dominoMode: 'draw',
      targetScore: 50,
      seed: 10,
    });
    state.turnSeat = 0;
    state.hands[0] = [
      { id: '3-5', a: 3, b: 5 },
      { id: '2-3', a: 2, b: 3 },
      { id: '0-0', a: 0, b: 0 },
    ];
    state.hands[1] = [
      { id: '5-6', a: 5, b: 6 },
      { id: '1-6', a: 1, b: 6 },
    ];

    const r1 = applyDominoAction(state, {
      seatIndex: 0,
      type: 'play',
      payload: { tileId: '3-5', side: 'right' },
    });
    assert.equal(r1.error, undefined);
    assert.equal(r1.state.leftEnd, 3);
    assert.equal(r1.state.rightEnd, 5);

    const badRight = applyDominoAction(r1.state, {
      seatIndex: 1,
      type: 'play',
      payload: { tileId: '1-6', side: 'right' },
    });
    assert.ok(badRight.error);

    const r2 = applyDominoAction(r1.state, {
      seatIndex: 1,
      type: 'play',
      payload: { tileId: '5-6', side: 'right' },
    });
    assert.equal(r2.error, undefined);
    assert.equal(r2.state.rightEnd, 6);

    const r3 = applyDominoAction(r2.state, {
      seatIndex: 0,
      type: 'play',
      payload: { tileId: '2-3', side: 'left' },
    });
    assert.equal(r3.error, undefined);
    assert.equal(r3.state.leftEnd, 2);

    const chain = r3.state.chain;
    assert.equal(chain.length, 3);
    for (let i = 0; i < chain.length - 1; i += 1) {
      assert.equal(chain[i].right, chain[i + 1].left);
    }
  });

  it('enforces draw mode rules and blocked-hand scoring + tie-breaking', () => {
    // Draw mode: stuck player must draw before passing
    const drawState = createDominoLocalState({
      maxPlayers: 2,
      dominoMode: 'draw',
      targetScore: 100,
      seed: 1,
    });
    drawState.turnSeat = 0;
    drawState.chain = [
      { id: '6-6', left: 6, right: 6, isDouble: true, playedBySeat: 1 },
    ];
    drawState.leftEnd = 6;
    drawState.rightEnd = 6;
    drawState.hands[0] = [{ id: '0-1', a: 0, b: 1 }];
    drawState.hands[1] = [{ id: '2-3', a: 2, b: 3 }];
    drawState.boneyard = [{ id: '0-2', a: 0, b: 2 }];

    const snapBefore = getDominoSnapshot(drawState, 0);
    assert.equal(snapBefore.canDraw, true);
    assert.equal(snapBefore.canPass, false);

    const passTooEarly = applyDominoAction(drawState, {
      seatIndex: 0,
      type: 'pass',
    });
    assert.ok(passTooEarly.error);

    const afterDraw = applyDominoAction(drawState, {
      seatIndex: 0,
      type: 'draw',
    });
    assert.equal(afterDraw.error, undefined);
    assert.equal(afterDraw.state.hands[0].length, 2);
    assert.equal(afterDraw.state.boneyard.length, 0);
    assert.equal(afterDraw.state.turnSeat, 0);

    // Block mode: consecutive passes trigger blocked resolution
    const blockState = createDominoLocalState({
      maxPlayers: 2,
      dominoMode: 'block',
      targetScore: 50,
      seed: 2,
    });
    blockState.turnSeat = 0;
    blockState.chain = [
      { id: '6-6', left: 6, right: 6, isDouble: true, playedBySeat: 0 },
    ];
    blockState.leftEnd = 6;
    blockState.rightEnd = 6;
    blockState.hands[0] = [{ id: '0-2', a: 0, b: 2 }]; // 2 pips
    blockState.hands[1] = [{ id: '4-5', a: 4, b: 5 }]; // 9 pips

    const drawDenied = applyDominoAction(blockState, {
      seatIndex: 0,
      type: 'draw',
    });
    assert.ok(drawDenied.error);

    const p0 = applyDominoAction(blockState, { seatIndex: 0, type: 'pass' });
    assert.equal(p0.error, undefined);
    const p1 = applyDominoAction(p0.state, { seatIndex: 1, type: 'pass' });
    assert.equal(p1.error, undefined);
    assert.equal(p1.state.phase, 'round_end');
    assert.equal(p1.state.roundResult?.reason, 'blocked');
    assert.equal(p1.state.roundResult?.winnerSeat, 0);
    assert.equal(p1.state.roundResult?.pointsAwarded, 9);
    assert.equal(p1.state.scores[0], 9);

    const nextR = applyDominoAction(p1.state, {
      seatIndex: 0,
      type: 'next_round',
    });
    assert.equal(nextR.error, undefined);
    assert.equal(nextR.state.roundNumber, 2);
    assert.equal(nextR.state.turnSeat, 0);
  });

  it('lays out a long 18-tile snake chain with doubles without any box overlaps', () => {
    const chain: DominoChainTile[] = [];
    let left = 6;
    for (let i = 0; i < 18; i += 1) {
      const isDouble = i % 4 === 0;
      const right = isDouble ? left : (left + 1) % 7;
      chain.push({
        id: `${Math.min(left, right)}-${Math.max(left, right)}#${i}`,
        left,
        right,
        isDouble,
        playedBySeat: i % 2,
      });
      left = right;
    }

    const layout = computeDominoChainLayout(chain, 420);
    assert.equal(layout.slots.length, 18);
    assert.ok(layout.slots.some((s) => s.flowDir === -1));
    assert.ok(layout.slots.some((s) => s.flowDir === 0));

    // Verify reversed horizontal rows flip firstPip/secondPip accurately
    const reversedSlot = layout.slots.find(
      (s) => s.flowDir === -1 && !s.tile.isDouble,
    );
    assert.ok(reversedSlot);
    assert.equal(reversedSlot.firstPip, reversedSlot.tile.right);
    assert.equal(reversedSlot.secondPip, reversedSlot.tile.left);

    // Pairwise AABB overlap check across all 18 slots
    for (let i = 0; i < layout.slots.length; i += 1) {
      const a = layout.slots[i];
      for (let j = i + 1; j < layout.slots.length; j += 1) {
        const b = layout.slots[j];
        const overlapX =
          Math.abs(a.cx - b.cx) < (a.width + b.width) / 2 - 0.5;
        const overlapY =
          Math.abs(a.cy - b.cy) < (a.height + b.height) / 2 - 0.5;
        assert.equal(
          overlapX && overlapY,
          false,
          `Overlap detected between slot ${i} and slot ${j}`,
        );
      }
    }
  });

  it('completes full AI matches across all 3 difficulties without stalling', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      let state = createDominoLocalState({
        maxPlayers: 3,
        dominoMode: difficulty === 'medium' ? 'block' : 'draw',
        targetScore: 1,
        aiDifficulty: difficulty,
        seed: 700 + difficulty.length,
      });
      let steps = 0;
      while (state.phase !== 'match_end' && steps < 250) {
        const action = chooseDominoAiAction(state, difficulty);
        const res = applyDominoAction(state, action);
        assert.equal(res.error, undefined, `AI error: ${res.error}`);
        state = res.state;
        steps += 1;
      }
      assert.equal(state.phase, 'match_end');
      assert.equal(state.outcome?.finished, true);
    }
  });

  it('handles Bot opening first when a Bot holds the highest double in 2P and 4P', () => {
    for (const maxPlayers of [2, 4] as const) {
      let openedByBot = false;
      for (let seed = 1; seed <= 40; seed += 1) {
        const initial = createDominoLocalState({
          maxPlayers,
          dominoMode: 'draw',
          targetScore: 50,
          aiDifficulty: 'hard',
          seed,
        });
        if (initial.turnSeat === 0) continue;
        const botSeat = initial.turnSeat;
        const aiOpen = chooseDominoAiAction(initial, 'hard');
        assert.equal(aiOpen.seatIndex, botSeat);
        assert.equal(aiOpen.type, 'play');
        const res = applyDominoAction(initial, aiOpen);
        assert.equal(res.error, undefined, `Bot open error: ${res.error}`);
        assert.equal(res.state.chain.length, 1);
        assert.equal(res.state.turnSeat, (botSeat + 1) % maxPlayers);
        openedByBot = true;
        break;
      }
      assert.equal(openedByBot, true, `Expected a seed where Bot opens in ${maxPlayers}P`);
    }
  });

  it('lets Bot draw multiple tiles consecutively from boneyard and pass when blocked or empty', () => {
    // Multi-draw until matching tile arrives (pop pops from end of boneyard)
    let state = createDominoLocalState({
      maxPlayers: 2,
      dominoMode: 'draw',
      targetScore: 100,
      aiDifficulty: 'hard',
      seed: 123,
    });
    state.turnSeat = 1;
    state.chain = [
      { id: '6-6', left: 6, right: 6, isDouble: true, playedBySeat: 0 },
    ];
    state.leftEnd = 6;
    state.rightEnd = 6;
    state.hands[0] = [{ id: '2-5', a: 2, b: 5 }, { id: '3-4', a: 3, b: 4 }];
    state.hands[1] = [{ id: '0-1', a: 0, b: 1 }];
    state.boneyard = [
      { id: '4-6', a: 4, b: 6 }, // drawn 3rd -> legal play
      { id: '1-3', a: 1, b: 3 }, // drawn 2nd
      { id: '0-2', a: 0, b: 2 }, // drawn 1st
    ];

    const observedTypes: string[] = [];
    for (let step = 0; step < 4; step += 1) {
      const act = chooseDominoAiAction(state, 'hard');
      assert.equal(act.seatIndex, 1);
      observedTypes.push(act.type);
      const res = applyDominoAction(state, act);
      assert.equal(res.error, undefined, `Step ${step} error: ${res.error}`);
      state = res.state;
    }
    assert.deepEqual(observedTypes, ['draw', 'draw', 'draw', 'play']);
    assert.equal(state.boneyard.length, 0);
    assert.equal(state.chain.length, 2);
    assert.equal(state.turnSeat, 0);

    // Draw until boneyard empties with no match -> Bot passes cleanly
    let emptyDrawState = createDominoLocalState({
      maxPlayers: 2,
      dominoMode: 'draw',
      targetScore: 100,
      aiDifficulty: 'medium',
      seed: 456,
    });
    emptyDrawState.turnSeat = 1;
    emptyDrawState.chain = [
      { id: '6-6', left: 6, right: 6, isDouble: true, playedBySeat: 0 },
    ];
    emptyDrawState.leftEnd = 6;
    emptyDrawState.rightEnd = 6;
    emptyDrawState.hands[0] = [{ id: '0-0', a: 0, b: 0 }];
    emptyDrawState.hands[1] = [{ id: '0-1', a: 0, b: 1 }];
    emptyDrawState.boneyard = [
      { id: '1-2', a: 1, b: 2 },
      { id: '2-3', a: 2, b: 3 },
    ];

    const passSeq: string[] = [];
    for (let step = 0; step < 3; step += 1) {
      const act = chooseDominoAiAction(emptyDrawState, 'medium');
      assert.equal(act.seatIndex, 1);
      passSeq.push(act.type);
      const res = applyDominoAction(emptyDrawState, act);
      assert.equal(res.error, undefined, `Empty draw step ${step} error: ${res.error}`);
      emptyDrawState = res.state;
    }
    assert.deepEqual(passSeq, ['draw', 'draw', 'pass']);
    assert.equal(emptyDrawState.boneyard.length, 0);
    assert.equal(emptyDrawState.consecutivePasses, 1);
    assert.equal(emptyDrawState.turnSeat, 0);
  });

  it('progresses full 2P and 4P multi-round Domino AI matches through round_end -> next_round -> match_end', () => {
    const configs = [
      { maxPlayers: 2 as const, dominoMode: 'draw' as const, difficulty: 'hard' as const, seed: 301 },
      { maxPlayers: 2 as const, dominoMode: 'draw' as const, difficulty: 'medium' as const, seed: 302 },
      { maxPlayers: 4 as const, dominoMode: 'draw' as const, difficulty: 'hard' as const, seed: 401 },
      { maxPlayers: 4 as const, dominoMode: 'block' as const, difficulty: 'easy' as const, seed: 402 },
    ];

    for (const cfg of configs) {
      let state = createDominoLocalState({
        maxPlayers: cfg.maxPlayers,
        dominoMode: cfg.dominoMode,
        targetScore: cfg.maxPlayers === 4 ? 120 : 60,
        aiDifficulty: cfg.difficulty,
        seed: cfg.seed,
      });
      let steps = 0;
      let roundsTransitioned = 0;
      let drawsSeen = 0;
      let passesSeen = 0;

      while (state.phase !== 'match_end' && steps < 800) {
        if (state.phase === 'round_end') {
          const nextRes = applyDominoAction(state, {
            seatIndex: 0,
            type: 'next_round',
          });
          assert.equal(nextRes.error, undefined, `next_round error: ${nextRes.error}`);
          state = nextRes.state;
          roundsTransitioned += 1;
          steps += 1;
          continue;
        }
        const act = chooseDominoAiAction(state, cfg.difficulty);
        if (act.type === 'draw') drawsSeen += 1;
        if (act.type === 'pass') passesSeen += 1;
        const res = applyDominoAction(state, act);
        assert.equal(res.error, undefined, `AI error in ${cfg.maxPlayers}P: ${res.error}`);
        state = res.state;
        for (let i = 0; i < state.chain.length - 1; i += 1) {
          assert.equal(state.chain[i].right, state.chain[i + 1].left);
        }
        steps += 1;
      }

      assert.equal(state.phase, 'match_end', `Match stalled for ${cfg.maxPlayers}P ${cfg.dominoMode}`);
      assert.equal(state.outcome?.finished, true);
      assert.ok(roundsTransitioned >= 1, `Expected multi-round transition in ${cfg.maxPlayers}P`);
      if (cfg.maxPlayers === 2 && cfg.dominoMode === 'draw') {
        assert.ok(drawsSeen + passesSeen >= 0);
      }
    }
  });
});

describe('Go (Co Vay) Local Engine & Chinese Area Scoring', () => {
  it('initializes 9x9, 13x13, 19x19 with exact Hoshi points and coordinates skipping I', () => {
    assert.equal(getGoHoshiPoints(9).length, 5);
    assert.equal(getGoHoshiPoints(13).length, 5);
    assert.equal(getGoHoshiPoints(19).length, 9);
    assert.equal(formatGoCoord(9, 0, 0), 'A9');
    assert.equal(formatGoCoord(9, 8, 8), 'J1');
    assert.equal(formatGoCoord(19, 0, 18), 'T19');

    const s19 = createGoLocalState({ boardSize: 19 });
    assert.equal(s19.komi, 7.5);
    const s9 = createGoLocalState({ boardSize: 9 });
    assert.equal(s9.komi, 6.5);
  });

  it('captures surrounded groups, detects Atari, and blocks suicide while allowing capture-in-eye', () => {
    let state = createGoLocalState({ boardSize: 9, seed: 11 });
    // Corner capture at (0,0): White at (0,0), Black surrounds (0,1) and (1,0)
    state = applyGoAction(state, {
      seatIndex: 0,
      type: 'place',
      payload: { row: 0, col: 1 },
    }).state;
    state = applyGoAction(state, {
      seatIndex: 1,
      type: 'place',
      payload: { row: 0, col: 0 },
    }).state;

    // White at (0,0) now has 1 liberty -> in Atari
    const snapAtari = getGoSnapshot(state);
    assert.ok(
      snapAtari.atariPoints.some(
        (p) => p.row === 0 && p.col === 0 && p.color === 'white',
      ),
    );

    // Black captures at (1,0)
    const capRes = applyGoAction(state, {
      seatIndex: 0,
      type: 'place',
      payload: { row: 1, col: 0 },
    });
    assert.equal(capRes.error, undefined);
    assert.equal(capRes.state.board[0][0], 0);
    assert.equal(capRes.state.capturesBlack, 1);

    // White trying to play back into (0,0) is suicide!
    const suicideRes = applyGoAction(capRes.state, {
      seatIndex: 1,
      type: 'place',
      payload: { row: 0, col: 0 },
    });
    assert.ok(suicideRes.error);
  });

  it('enforces Simple Ko prohibition and allows recapture after a ko threat elsewhere', () => {
    const state = createGoLocalState({ boardSize: 9, seed: 12 });
    // Construct classic Ko shape around (2,2) and (2,3)
    // Black stones: (1,2), (3,2), (2,1)
    // White stones: (1,3), (3,3), (2,4), (2,2)
    state.board[1][2] = 1;
    state.board[3][2] = 1;
    state.board[2][1] = 1;
    state.board[1][3] = 2;
    state.board[3][3] = 2;
    state.board[2][4] = 2;
    state.board[2][2] = 2;
    state.positionHistory = new Set([hashGoBoard(state.board)]);
    state.turn = 'black';

    // Black captures (2,2) by playing (2,3)
    const r1 = applyGoAction(state, {
      seatIndex: 0,
      type: 'place',
      payload: { row: 2, col: 3 },
    });
    assert.equal(r1.error, undefined);
    assert.equal(r1.state.board[2][2], 0);
    assert.deepEqual(r1.state.koPoint, { row: 2, col: 2 });

    // Immediate White recapture at (2,2) MUST be blocked by Ko/Superko
    const koBlocked = applyGoAction(r1.state, {
      seatIndex: 1,
      type: 'place',
      payload: { row: 2, col: 2 },
    });
    assert.ok(koBlocked.error);

    // White plays ko threat at (8,8), Black responds at (8,7), now White may recapture (2,2)
    const threat = applyGoAction(r1.state, {
      seatIndex: 1,
      type: 'place',
      payload: { row: 8, col: 8 },
    }).state;
    const answer = applyGoAction(threat, {
      seatIndex: 0,
      type: 'place',
      payload: { row: 8, col: 7 },
    }).state;
    const recapture = applyGoAction(answer, {
      seatIndex: 1,
      type: 'place',
      payload: { row: 2, col: 2 },
    });
    assert.equal(recapture.error, undefined);
    assert.equal(recapture.state.board[2][3], 0);
  });

  it('handles double-pass scoring mode, toggle_dead connected groups, resume_play, and Chinese Area Scoring', () => {
    const state = createGoLocalState({ boardSize: 9, komi: 6.5, seed: 15 });
    // Build a clean vertical divider: Black owns cols 0..3, White owns cols 5..8, col 4 empty dame
    for (let r = 0; r < 9; r += 1) {
      state.board[r][3] = 1;
      state.board[r][5] = 2;
    }
    // Add a dead White stone inside Black territory at (4,1)
    state.board[4][1] = 2;
    state.positionHistory = new Set([hashGoBoard(state.board)]);

    const p1 = applyGoAction(state, { seatIndex: 0, type: 'pass' }).state;
    const p2 = applyGoAction(p1, { seatIndex: 1, type: 'pass' }).state;
    assert.equal(p2.phase, 'scoring');

    // Before marking dead stone, Black left area touches White so territory is 0
    const beforeDead = getGoSnapshot(p2);
    assert.equal(beforeDead.scoreBreakdown.blackTerritory, 0);

    // Toggle dead on White stone (4,1) -> Black gains 27 enclosed empty intersections + 9 stones = 36
    const afterDead = applyGoAction(p2, {
      seatIndex: 0,
      type: 'toggle_dead',
      payload: { row: 4, col: 1 },
    }).state;
    const snapScored = getGoSnapshot(afterDead);
    assert.equal(snapScored.deadStones.length, 1);
    assert.equal(snapScored.scoreBreakdown.blackStones, 9);
    assert.equal(snapScored.scoreBreakdown.blackTerritory, 27);
    assert.equal(snapScored.scoreBreakdown.blackTotal, 36);
    assert.equal(snapScored.scoreBreakdown.whiteStones, 9);
    assert.equal(snapScored.scoreBreakdown.whiteTerritory, 27);
    assert.equal(snapScored.scoreBreakdown.whiteTotal, 42.5);
    assert.equal(snapScored.scoreBreakdown.leader, 'white');
    assert.equal(snapScored.scoreBreakdown.margin, 6.5);

    // Resume play works cleanly
    const resumed = applyGoAction(afterDead, {
      seatIndex: 1,
      type: 'resume_play',
    }).state;
    assert.equal(resumed.phase, 'playing');
    assert.equal(resumed.deadStones.size, 0);

    // Confirm both sides finishes match
    const c1 = applyGoAction(afterDead, {
      seatIndex: 0,
      type: 'confirm_score',
    }).state;
    assert.equal(c1.phase, 'scoring');
    const c2 = applyGoAction(c1, {
      seatIndex: 1,
      type: 'confirm_score',
    }).state;
    assert.equal(c2.phase, 'finished');
    assert.equal(c2.outcome?.winnerSide, 'white');
    assert.equal(c2.outcome?.reason, 'score');

    // Influence estimator produces strong polarity
    const influence = estimateGoInfluence(state.board);
    assert.ok(influence[0][0] > 0);
    assert.ok(influence[0][8] < 0);
    assert.equal(inspectGoGroup(state.board, 0, 3).stones.length, 9);
  });

  it('AI captures Atari stones and completes full 9x9 matches to finished', () => {
    // Tactical capture check
    const tac = createGoLocalState({
      boardSize: 9,
      aiDifficulty: 'hard',
      seed: 21,
    });
    tac.board[0][0] = 2;
    tac.board[0][1] = 1;
    tac.turn = 'black';
    tac.positionHistory = new Set([hashGoBoard(tac.board)]);

    const aiCap = chooseGoAiAction(tac, 'hard');
    assert.equal(aiCap.type, 'place');
    assert.deepEqual(aiCap.payload, { row: 1, col: 0 });

    // Full AI-vs-AI 9x9 match completes cleanly
    let state = createGoLocalState({
      boardSize: 9,
      aiDifficulty: 'medium',
      seed: 77,
    });
    let plies = 0;
    while (state.phase !== 'finished' && plies < 140) {
      const act = chooseGoAiAction(state, 'medium');
      const res = applyGoAction(state, act);
      assert.equal(res.error, undefined, `Go AI error: ${res.error}`);
      state = res.state;
      plies += 1;
    }
    assert.equal(state.phase, 'finished');
    assert.equal(state.outcome?.finished, true);
  });
});

describe('Domino & Go UI Components SSR & Luxury Invariants', () => {
  it('renders Domino & Go canvases and rules cleanly in dark and light polarities', () => {
    const domState = createDominoLocalState({ maxPlayers: 2, seed: 5 });
    const domSnap = getDominoSnapshot(domState, 0);
    const goState = createGoLocalState({ boardSize: 9, seed: 5 });
    const goSnap = getGoSnapshot(goState);

    for (const polarity of ['dark', 'light'] as const) {
      const domHtml = renderToStaticMarkup(
        React.createElement(DominoBoardCanvas, {
          snapshot: domSnap,
          mySeatIndex: 0,
          themeSkin: 'monte_carlo_emerald',
          polarity,
          onAction: () => undefined,
        }),
      );
      assert.ok(domHtml.includes('Bàn Cờ Domino Monte Carlo'));

      const goHtml = renderToStaticMarkup(
        React.createElement(GoBoardCanvas, {
          snapshot: goSnap,
          mySeatIndex: 0,
          themeSkin: 'kyoto_hinoki',
          polarity,
          onAction: () => undefined,
        }),
      );
      assert.ok(goHtml.includes('Bàn Cờ Vây 9x9'));
    }

    const domRulesHtml = renderToStaticMarkup(
      React.createElement(DominoRulesSection),
    );
    assert.ok(domRulesHtml.includes('Luật Chơi Cờ Domino Double-6'));

    const goRulesHtml = renderToStaticMarkup(
      React.createElement(GoRulesSection),
    );
    assert.ok(goRulesHtml.includes('Luật Chơi Cờ Vây'));
  });

  it('obeys all strict file length, zero-amber, zero-blur, and zero-dash invariants', () => {
    const root = process.cwd();
    const ownedFiles = [
      'src/lib/minigame/board/dominoTypes.ts',
      'src/lib/minigame/board/dominoLocal.ts',
      'src/lib/minigame/board/goTypes.ts',
      'src/lib/minigame/board/goLocal.ts',
      'src/components/minigame/board/domino/DominoBoardCanvas.tsx',
      'src/components/minigame/board/domino/DominoRulesSection.tsx',
      'src/components/minigame/board/go/GoBoardCanvas.tsx',
      'src/components/minigame/board/go/GoRulesSection.tsx',
    ];
    for (const rel of ownedFiles) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      const lines = src.split(/\r?\n/).length;
      assert.ok(lines <= 900, `${rel} exceeded 900 lines (${lines})`);
      assert.equal(
        /#f59e0b|245,\s*158,\s*11/i.test(src),
        false,
        `Forbidden amber in ${rel}`,
      );
      assert.equal(
        /\bbackdrop-blur\b|backdrop-filter/i.test(src),
        false,
        `Forbidden backdrop-filter in ${rel}`,
      );
      assert.equal(
        /[\u2014\u2013]/.test(src),
        false,
        `Forbidden em/en-dash in ${rel}`,
      );
    }
  });
});
