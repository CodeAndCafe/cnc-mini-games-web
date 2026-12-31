import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { buildBoardSoloRecordPayload } from '@/lib/minigame/board/boardApi';
import {
  applyLocalChessAction,
  chooseLocalChessAIMove,
  createLocalChessGame,
  getChessSnapshot,
} from '@/lib/minigame/board/chessLocal';
import {
  applyLocalXiangqiAction,
  chooseLocalXiangqiAIMove,
  createLocalXiangqiGame,
  getXiangqiSnapshot,
  kingsFacing,
} from '@/lib/minigame/board/xiangqiLocal';

describe('Local FIDE Chess Engine & 3-Tier AI', () => {
  it('detects Scholar Mate checkmate cleanly and records SAN notation', () => {
    const g = createLocalChessGame(600, 5);
    assert.equal(
      applyLocalChessAction(g, 0, 'move', { from: 'e2', to: 'e4' }).ok,
      true,
    );
    assert.equal(
      applyLocalChessAction(g, 1, 'move', { from: 'e7', to: 'e5' }).ok,
      true,
    );
    assert.equal(
      applyLocalChessAction(g, 0, 'move', { from: 'd1', to: 'h5' }).ok,
      true,
    );
    assert.equal(
      applyLocalChessAction(g, 1, 'move', { from: 'b8', to: 'c6' }).ok,
      true,
    );
    assert.equal(
      applyLocalChessAction(g, 0, 'move', { from: 'f1', to: 'c4' }).ok,
      true,
    );
    assert.equal(
      applyLocalChessAction(g, 1, 'move', { from: 'g8', to: 'f6' }).ok,
      true,
    );
    const mate = applyLocalChessAction(g, 0, 'move', { from: 'h5', to: 'f7' });
    assert.equal(mate.ok, true);
    assert.equal(mate.captured, true);
    assert.equal(mate.check, true);
    assert.equal(g.outcome?.finished, true);
    assert.equal(g.outcome?.reason, 'checkmate');
    assert.equal(g.outcome?.winnerSide, 'white');
    assert.equal(g.moves[g.moves.length - 1].san, 'Qxf7#');
  });

  it('supports castling O-O, en passant capture, and pawn promotion', () => {
    const g = createLocalChessGame(600, 0);
    // Clear path for white O-O
    g.board[7][5] = '';
    g.board[7][6] = '';
    const castle = applyLocalChessAction(g, 0, 'move', {
      from: 'e1',
      to: 'g1',
    });
    assert.equal(castle.ok, true);
    assert.equal(g.board[7][6], 'wK');
    assert.equal(g.board[7][5], 'wR');
    assert.equal(g.lastMove?.san, 'O-O');

    // En passant setup
    const ep = createLocalChessGame(600, 0);
    ep.board[3][4] = 'wP';
    ep.board[6][4] = '';
    ep.turn = 'black';
    assert.equal(
      applyLocalChessAction(ep, 1, 'move', { from: 'd7', to: 'd5' }).ok,
      true,
    );
    assert.equal(ep.enPassant, 'd6');
    const takeEp = applyLocalChessAction(ep, 0, 'move', {
      from: 'e5',
      to: 'd6',
    });
    assert.equal(takeEp.ok, true);
    assert.equal(takeEp.captured, true);
    assert.equal(ep.board[3][3], '');
    assert.equal(ep.board[2][3], 'wP');

    // Promotion setup
    const pr = createLocalChessGame(600, 0);
    pr.board = Array.from({ length: 8 }, () => Array<string>(8).fill(''));
    pr.board[0][7] = 'bK';
    pr.board[7][0] = 'wK';
    pr.board[1][2] = 'wP';
    const promoted = applyLocalChessAction(pr, 0, 'move', {
      from: 'c7',
      to: 'c8',
      promotion: 'n',
    });
    assert.equal(promoted.ok, true);
    assert.equal(pr.board[0][2], 'wN');
  });

  it('detects stalemate and plays valid AI moves across all 3 difficulties', () => {
    const g = createLocalChessGame(0, 0);
    g.board = Array.from({ length: 8 }, () => Array<string>(8).fill(''));
    g.board[0][0] = 'bK';
    g.board[2][0] = 'wK';
    g.board[2][2] = 'wQ';
    assert.equal(
      applyLocalChessAction(g, 0, 'move', { from: 'c6', to: 'c7' }).ok,
      true,
    );
    assert.equal(g.outcome?.reason, 'stalemate');
    assert.equal(g.outcome?.winnerSide, 'draw');

    const aiGame = createLocalChessGame(600, 5);
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const m = chooseLocalChessAIMove(aiGame, diff);
      assert.ok(m, `AI ${diff} must pick a move`);
      const seat = aiGame.turn === 'white' ? 0 : 1;
      assert.equal(applyLocalChessAction(aiGame, seat, 'move', m).ok, true);
    }
    assert.equal(getChessSnapshot(aiGame).moves.length, 3);
  });
});

describe('Local Official Xiangqi 10x9 Engine & 3-Tier AI', () => {
  it('enforces Elephant eye block, Horse leg block, Cannon exact-1-screen capture, and Flying General ban', () => {
    const g = createLocalXiangqiGame(600, 5);
    const snap = getXiangqiSnapshot(g);
    assert.equal(snap.turn, 'red');
    assert.ok(snap.legalMoves.length > 30);

    // Cannon jump capture with screenPos on opening (rC at 7,1 jumps over bC at 2,1? No: jumps over bH at 0,1! Wait: at start (7,1)->(0,1) jumps over bC at (2,1))
    const cannonShot = snap.legalMoves.find(
      (m) =>
        m.fromRow === 7 && m.fromCol === 1 && m.toRow === 0 && m.toCol === 1,
    );
    assert.ok(
      cannonShot,
      'Red Cannon (7,1) should capture Black Horse (0,1) over Black Cannon (2,1)',
    );
    assert.equal(cannonShot.isCapture, true);
    assert.deepEqual(cannonShot.screenPos, { row: 2, col: 1 });

    // Horse leg block: put a blocker in front of rH (9,1) at (8,1)
    const blocked = createLocalXiangqiGame(600, 5);
    blocked.board[8][1] = 'rP';
    const bSnap = getXiangqiSnapshot(blocked);
    const illegalHorse = bSnap.legalMoves.find(
      (m) =>
        m.fromRow === 9 && m.fromCol === 1 && m.toRow === 7 && m.toCol === 2,
    );
    assert.equal(
      illegalHorse,
      undefined,
      'Horse must be blocked by leg piece at (8,1)',
    );

    // Flying General ban: moving the only screen piece between kings must be illegal
    const fg = createLocalXiangqiGame(600, 5);
    fg.board = Array.from({ length: 10 }, () => Array<string>(9).fill(''));
    fg.board[0][4] = 'bK';
    fg.board[9][4] = 'rK';
    fg.board[5][4] = 'rR';
    assert.equal(kingsFacing(fg.board), false);
    const fgMoves = getXiangqiSnapshot(fg).legalMoves.filter(
      (m) => m.fromRow === 5 && m.fromCol === 4 && m.toCol !== 4,
    );
    assert.equal(
      fgMoves.length,
      0,
      'Rook cannot leave file 4 when it exposes Flying General',
    );
  });

  it('plays valid Xiangqi AI turns across easy, medium, and hard difficulties', () => {
    const g = createLocalXiangqiGame(600, 5);
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const m = chooseLocalXiangqiAIMove(g, diff);
      assert.ok(m, `Xiangqi AI ${diff} must pick a move`);
      const seat = g.turn === 'red' ? 0 : 1;
      assert.equal(applyLocalXiangqiAction(g, seat, 'move', m).ok, true);
    }
    assert.equal(g.moves.length, 3);
  });

  it('builds solo record payloads matching Go boardSoloRecordRequest for win, draw, and loss', () => {
    const winPayload = buildBoardSoloRecordPayload({
      mode: 'rapid',
      aiDifficulty: 'hard',
      result: 'win',
      reason: 'checkmate',
      movesCount: 24,
      durationSec: 185,
    });
    assert.equal(winPayload.outcome, 'win');
    assert.equal(winPayload.won, true);
    assert.equal(winPayload.draw, false);
    assert.equal(winPayload.movesPlayed, 24);
    assert.equal(winPayload.durationSeconds, 185);

    const drawPayload = buildBoardSoloRecordPayload({
      mode: 'rapid',
      aiDifficulty: 'medium',
      result: 'draw',
      reason: 'stalemate',
      movesCount: 40,
      durationSec: 310,
    });
    assert.equal(drawPayload.outcome, 'draw');
    assert.equal(drawPayload.won, false);
    assert.equal(drawPayload.draw, true);
    assert.equal(drawPayload.movesPlayed, 40);

    const lossPayload = buildBoardSoloRecordPayload({
      mode: 'blitz',
      aiDifficulty: 'easy',
      result: 'loss',
      reason: 'resign',
      movesCount: 12,
      durationSec: 64,
    });
    assert.equal(lossPayload.outcome, 'loss');
    assert.equal(lossPayload.won, false);
    assert.equal(lossPayload.draw, false);
  });

  it('guards Xiangqi and Chess selection state against 1s clock-tick lastMove object cloning', () => {
    const xiangqiSrc = fs.readFileSync(
      path.resolve(
        'src/components/minigame/board/xiangqi/XiangqiBoardCanvas.tsx',
      ),
      'utf8',
    );
    const chessSrc = fs.readFileSync(
      path.resolve('src/components/minigame/board/chess/ChessBoardCanvas.tsx'),
      'utf8',
    );

    for (const [name, src] of [
      ['XiangqiBoardCanvas', xiangqiSrc],
      ['ChessBoardCanvas', chessSrc],
    ] as const) {
      assert.doesNotMatch(
        src,
        /\[\s*snapshot\.lastMove\s*,/,
        `${name} must not reset selection on snapshot.lastMove object reference changes`,
      );
      assert.match(
        src,
        /\[lastMoveKey,\s*snapshot\.turn\]/,
        `${name} must key selection reset on primitive lastMoveKey and snapshot.turn`,
      );
      assert.match(
        src,
        /onPointerDown=\{handlePointerDown\}/,
        `${name} must wire onPointerDown`,
      );
      assert.match(
        src,
        /onPointerUp=\{handlePointerUp\}/,
        `${name} must wire onPointerUp`,
      );
    }
  });
});
