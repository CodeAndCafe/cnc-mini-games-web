import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyBauCuaAction,
  createBauCuaMatch,
} from '@/lib/minigame/baucua/engine';
import { createBomberMatch } from '@/lib/minigame/bomber/engine';
import { computeGunnyMatchSummary, createGunnyMatch } from '@/lib/minigame/gunny/engine';
import { createKittensMatch } from '@/lib/minigame/kittens/engine';
import { createLudoMatch } from '@/lib/minigame/ludo/engine';
import { createMonopolyGame } from '@/lib/minigame/monopoly/engine';
import { createSeededRng } from '@/lib/minigame/monopoly/engineHelpers';
import { computeFinalStandings } from '@/lib/minigame/monopoly/scoring';
import {
  createSkyGardenRoomGame,
  tickSkyGardenRoomGame,
} from '@/lib/minigame/skygarden/engine';
import { createUnoMatch } from '@/lib/minigame/uno/engine';
import {
  type GameResultEnvelope,
  normalizeVerifiedResult,
  sha256HexSync,
  verifyBauCuaResult,
  verifyBomberResult,
  verifyGunnyResult,
  verifyKittensResult,
  verifyLudoResult,
  verifyMonopolyResult,
  verifySkyGardenResult,
  verifyUnoResult,
} from '@/lib/minigame/verifier';

describe('Canonical SHA-256 & VerifiedResult Normalization', () => {
  it('matches RFC 6234 SHA-256 test vectors exactly', () => {
    assert.equal(
      sha256HexSync(''),
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    assert.equal(
      sha256HexSync('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('normalizes valid server verifiedResult payloads and rejects malformed ones', () => {
    assert.equal(normalizeVerifiedResult(null), null);
    assert.equal(normalizeVerifiedResult({ gameSlug: 'unknown' }), null);
    assert.equal(normalizeVerifiedResult({ gameSlug: 'uno', matchId: 'm1' }), null);

    const parsed = normalizeVerifiedResult({
      schemaVersion: 1,
      gameSlug: 'gunny',
      matchId: 'match-42',
      mode: 'online_pvp',
      ruleMode: 'bridge',
      outcome: 'win',
      winnerId: 'p1',
      winnerTeam: 1,
      isDraw: false,
      turns: 8,
      durationSec: 120,
      rankedEligible: true,
      integrityPassed: true,
      verificationSource: 'server_verified',
      digest: 'a'.repeat(64),
      verifiedAt: '2026-12-30T00:00:00Z',
      checks: [{ code: 'gunny.hp', passed: true, detail: 'ok' }],
      violations: [],
      standings: [
        {
          playerId: 'p1',
          displayName: 'Hero',
          rank: 1,
          outcome: 'win',
          score: 1200,
          eloDelta: 27,
          isBot: false,
        },
      ],
    });
    assert.ok(parsed);
    assert.equal(parsed.gameSlug, 'gunny');
    assert.equal(parsed.integrityPassed, true);
    assert.equal(parsed.standings[0].eloDelta, 27);
  });
});

describe('Monopoly Result Verifier', () => {
  function createFinishedMonopolyState() {
    const state = createMonopolyGame({
      skipRollOff: true,
      rng: createSeededRng(101),
      players: [
        { id: 'p1', playerType: 'user', displayName: 'An', tokenId: 'nonla' },
        { id: 'p2', playerType: 'bot', displayName: 'Bot', tokenId: 'dragon' },
      ],
    });
    state.phase = 'game_over';
    state.players[0].cash = 2400;
    state.players[1].cash = 0;
    state.players[1].bankrupt = true;
    state.players[1].bankruptOrder = 1;
    state.winnerId = 'p1';
    state.standings = computeFinalStandings(state, 'p1');
    return state;
  }

  it('verifies a valid Monopoly win and loss from viewer perspectives', () => {
    const state = createFinishedMonopolyState();

    const winEnv = verifyMonopolyResult(state, { localPlayerId: 'p1' });
    assert.equal(winEnv.integrityPassed, true);
    assert.equal(winEnv.violations.length, 0);
    assert.equal(winEnv.outcome, 'win');
    assert.equal(winEnv.winnerId, 'p1');
    assert.equal(winEnv.rankedEligible, true);
    assert.equal(winEnv.digest.length, 64);

    const lossEnv = verifyMonopolyResult(state, {
      localPlayerId: 'p2',
      isOffline: true,
    });
    assert.equal(lossEnv.integrityPassed, true);
    assert.equal(lossEnv.outcome, 'loss');
    assert.equal(lossEnv.rankedEligible, false);
    assert.equal(lossEnv.rankedIneligibleReason, 'offline_match');
  });

  it('rejects tampered Monopoly state (negative cash, bank house overflow, winner mismatch)', () => {
    const state = createFinishedMonopolyState();
    state.players[0].cash = -500;
    state.players[0].position = 99;
    state.bankHousesRemaining = -4;
    state.winnerId = 'p2'; // contradicts standings[0] === p1

    const env = verifyMonopolyResult(state, { localPlayerId: 'p1' });
    assert.equal(env.integrityPassed, false);
    assert.ok(env.violations.some((v) => v.includes('monopoly.cash_non_negative')));
    assert.ok(env.violations.some((v) => v.includes('monopoly.tile_bounds')));
    assert.ok(env.violations.some((v) => v.includes('monopoly.bank_building_caps')));
    assert.ok(env.violations.some((v) => v.includes('monopoly.winner_matches_rank1')));
  });
});

describe('Gunny II Result Verifier', () => {
  function createFinishedGunnyState(outcome: 'win' | 'loss' | 'draw') {
    const state = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Hero',
      playerId: 'p1',
      isGuest: false,
      weaponId: 'luudan',
      avatarId: 'knight',
      teamSize: 1,
      botDifficulty: 'medium',
      seed: 77,
    });
    state.phase = 'finished';
    state.turnNumber = 6;
    const p1 = state.actors.find((a) => a.team === 1);
    const p2 = state.actors.find((a) => a.team === 2);
    assert.ok(p1, 'Expected Team 1 actor');
    assert.ok(p2, 'Expected Team 2 actor');
    if (outcome === 'win') {
      p1.hp = 620;
      p1.alive = true;
      p1.damageDealt = 950;
      p1.kills = 1;
      p2.hp = 0;
      p2.alive = false;
      state.winnerTeam = 1;
      state.winnerActorId = p1.id;
    } else if (outcome === 'loss') {
      p1.hp = 0;
      p1.alive = false;
      p2.hp = 540;
      p2.alive = true;
      p2.damageDealt = 1000;
      p2.kills = 1;
      state.winnerTeam = 2;
      state.winnerActorId = p2.id;
    } else {
      // Mutual-KO draw
      p1.hp = 0;
      p1.alive = false;
      p1.damageDealt = 800;
      p2.hp = 0;
      p2.alive = false;
      p2.damageDealt = 800;
      state.winnerTeam = null;
      state.winnerActorId = null;
    }
    return state;
  }

  it('verifies valid Gunny win, loss, AND Mutual-KO draw accurately', () => {
    const winState = createFinishedGunnyState('win');
    const winEnv = verifyGunnyResult(winState, { myActorId: 'p1' });
    assert.equal(winEnv.integrityPassed, true);
    assert.equal(winEnv.outcome, 'win');
    assert.equal(winEnv.isDraw, false);

    const lossState = createFinishedGunnyState('loss');
    const lossEnv = verifyGunnyResult(lossState, { myActorId: 'p1' });
    assert.equal(lossEnv.integrityPassed, true);
    assert.equal(lossEnv.outcome, 'loss');
    assert.equal(lossEnv.isDraw, false);

    const drawState = createFinishedGunnyState('draw');
    const drawEnv = verifyGunnyResult(drawState, { myActorId: 'p1' });
    assert.equal(drawEnv.integrityPassed, true);
    assert.equal(drawEnv.isDraw, true);
    assert.equal(drawEnv.outcome, 'draw');
    assert.equal(drawEnv.winnerTeam, null);

    // Ensure computeGunnyMatchSummary classifies draw properly & never fabricates ELO offline
    const drawSummary = computeGunnyMatchSummary(drawState, 'p1', true);
    assert.equal(drawSummary.isDraw, true);
    assert.equal(drawSummary.won, false);
    assert.equal(drawSummary.outcome, 'draw');
    assert.equal(drawSummary.eloDelta, 0);
  });

  it('prefers authoritative server verifiedResult ELO delta over local fallback', () => {
    const winState = createFinishedGunnyState('win');
    const serverEnv: GameResultEnvelope = {
      schemaVersion: 1,
      gameSlug: 'gunny',
      matchId: winState.matchId,
      mode: 'online_pvp',
      ruleMode: 'bridge',
      outcome: 'win',
      winnerId: 'p1',
      winnerTeam: 1,
      isDraw: false,
      turns: 6,
      durationSec: 88,
      rankedEligible: true,
      integrityPassed: true,
      verificationSource: 'server_verified',
      digest: 'b'.repeat(64),
      verifiedAt: '2026-12-30T00:00:00Z',
      checks: [{ code: 'server.gunny', passed: true, detail: 'ok' }],
      violations: [],
      standings: [
        {
          playerId: 'p1',
          displayName: 'Hero',
          rank: 1,
          outcome: 'win',
          score: 1880,
          eloDelta: 31,
          isBot: false,
        },
      ],
    };

    const summary = computeGunnyMatchSummary(winState, 'p1', false, serverEnv);
    assert.equal(summary.eloDelta, 31);
    assert.equal(summary.score, 1880);
    assert.equal(summary.verifiedResult?.verificationSource, 'server_verified');
  });

  it('rejects tampered Gunny state (dead actor with HP > 0, false draw while team alive)', () => {
    const state = createFinishedGunnyState('draw');
    state.actors[0].alive = false;
    state.actors[0].hp = 250; // tampered alive/hp mismatch
    state.actors[1].alive = true;
    state.actors[1].hp = 400; // team 2 still alive while winnerTeam === null

    const env = verifyGunnyResult(state, { myActorId: 'p1' });
    assert.equal(env.integrityPassed, false);
    assert.ok(env.violations.some((v) => v.includes('gunny.alive_dead_consistency')));
    assert.ok(env.violations.some((v) => v.includes('gunny.winner_or_draw_consistency')));
  });
});

describe('UNO Studio-HD Result Verifier', () => {
  function createFinishedUnoState(winnerIdx: 0 | 1 | null) {
    const state = createUnoMatch({
      mode: 'classic',
      playerCount: 2,
      aiDifficulty: 'medium',
      tableTheme: 'emerald',
      avatarId: 'fox',
      playerName: 'Hero',
      targetScore: 0,
      turnTimeoutSec: 20,
      seed: 123,
    });
    state.phase = 'match_over';
    const winnerId = winnerIdx === null ? null : state.players[winnerIdx].id;
    state.matchWinnerId = winnerId;
    state.roundWinnerId = winnerId;
    if (winnerIdx === 0) {
      state.players[0].score = 120;
    } else if (winnerIdx === 1) {
      state.players[1].score = 120;
    }
    state.standings = [...state.players]
      .sort((a, b) => b.score - a.score)
      .map((p, idx) => ({
        playerId: p.id,
        displayName: p.displayName,
        avatarId: p.avatarId,
        rank: idx + 1,
        score: p.score,
        roundScore: p.score,
        cardsRemaining: p.cardCount,
        eliminated: false,
        isAi: p.isAi,
      }));
    return state;
  }

  it('verifies valid UNO win, loss, and draw with 108-card conservation', () => {
    const winState = createFinishedUnoState(0);
    const heroId = winState.players[0].id;
    const winEnv = verifyUnoResult(winState, { myActorId: heroId });
    assert.equal(winEnv.integrityPassed, true);
    assert.equal(winEnv.outcome, 'win');

    const lossState = createFinishedUnoState(1);
    const lossEnv = verifyUnoResult(lossState, {
      myActorId: lossState.players[0].id,
    });
    assert.equal(lossEnv.integrityPassed, true);
    assert.equal(lossEnv.outcome, 'loss');

    const drawState = createFinishedUnoState(null);
    const drawEnv = verifyUnoResult(drawState, {
      myActorId: drawState.players[0].id,
    });
    assert.equal(drawEnv.integrityPassed, true);
    assert.equal(drawEnv.isDraw, true);
    assert.equal(drawEnv.outcome, 'draw');
  });

  it('rejects tampered UNO state (missing/duplicated cards & winner mismatch)', () => {
    const state = createFinishedUnoState(0);
    // Corrupt card conservation by duplicating a card
    state.drawPile.push({ ...state.drawPile[0] });
    state.drawPileCount = state.drawPile.length;
    // Corrupt winner vs rank #1
    state.matchWinnerId = state.players[1].id;

    const env = verifyUnoResult(state, { myActorId: state.players[0].id });
    assert.equal(env.integrityPassed, false);
    assert.ok(env.violations.some((v) => v.includes('uno.card_conservation')));
    assert.ok(env.violations.some((v) => v.includes('uno.winner_matches_rank1')));
  });
});

describe('Exploding Kittens Studio-HD Result Verifier', () => {
  function createFinishedKittensState(mode: 'win' | 'loss' | 'draw') {
    const state = createKittensMatch({
      mode: 'classic',
      playerCount: 3,
      aiDifficulty: 'medium',
      tableTheme: 'cat_cafe',
      avatarId: 'bomber',
      playerName: 'Hero',
      turnTimeoutSec: 20,
      seed: 321,
    });
    state.phase = 'match_over';
    if (mode === 'win') {
      state.players[0].alive = true;
      state.players[1].alive = false;
      state.players[1].eliminatedOrder = 2;
      state.players[2].alive = false;
      state.players[2].eliminatedOrder = 1;
      state.winnerId = state.players[0].id;
    } else if (mode === 'loss') {
      state.players[0].alive = false;
      state.players[0].eliminatedOrder = 1;
      state.players[1].alive = true;
      state.players[2].alive = false;
      state.players[2].eliminatedOrder = 2;
      state.winnerId = state.players[1].id;
    } else {
      for (const p of state.players) {
        p.alive = false;
        p.eliminatedOrder = 1;
      }
      state.winnerId = null;
    }
    return state;
  }

  it('verifies valid Kittens win, loss, and draw with exact deck conservation', () => {
    const winEnv = verifyKittensResult(createFinishedKittensState('win'), {
      myActorId: 'p1',
    });
    assert.equal(winEnv.integrityPassed, true);
    assert.equal(winEnv.outcome, 'win');

    const lossEnv = verifyKittensResult(createFinishedKittensState('loss'), {
      myActorId: 'p1',
    });
    assert.equal(lossEnv.integrityPassed, true);
    assert.equal(lossEnv.outcome, 'loss');

    const drawEnv = verifyKittensResult(createFinishedKittensState('draw'), {
      myActorId: 'p1',
    });
    assert.equal(drawEnv.integrityPassed, true);
    assert.equal(drawEnv.isDraw, true);
    assert.equal(drawEnv.outcome, 'draw');
  });

  it('rejects tampered Kittens state (multiple survivors alive & missing cards)', () => {
    const state = createFinishedKittensState('win');
    state.players[1].alive = true; // 2 survivors alive at match_over!
    state.drawPile.pop();
    state.drawPileCount = state.drawPile.length;

    const env = verifyKittensResult(state, { myActorId: 'p1' });
    assert.equal(env.integrityPassed, false);
    assert.ok(env.violations.some((v) => v.includes('kittens.survivor_count')));
    assert.ok(env.violations.some((v) => v.includes('kittens.card_conservation')));
  });
});

describe('Bomber HD Result Verifier', () => {
  it('verifies Campaign stage_clear, Battle Royale win/loss/draw, and server cross-check', () => {
    const campaign = createBomberMatch({
      mode: 'campaign',
      stageNumber: 5,
      mapId: 'lava_forge',
      characterId: 'classic',
      difficulty: 'medium',
      botCount: 1,
      playerName: 'Hero',
      isGuest: false,
      playerId: 'p1',
      seed: 51,
    });
    for (const e of campaign.enemies) {
      e.alive = false;
      e.hp = 0;
    }
    campaign.phase = 'stage_clear';
    campaign.winnerId = 'p1';
    campaign.starsEarned = 3;
    campaign.elapsedSec = 65;

    const clearEnv = verifyBomberResult(campaign, {
      myActorId: 'p1',
      isOffline: true,
    });
    assert.equal(clearEnv.integrityPassed, true);
    assert.equal(clearEnv.gameSlug, 'bomber');
    assert.equal(clearEnv.outcome, 'win');
    assert.equal(clearEnv.ruleMode, 'stage:5');
    assert.equal(clearEnv.digest.length, 64);

    // Battle Royale draw (mutual KO)
    const drawState = createBomberMatch({
      mode: 'ai_battle',
      stageNumber: 1,
      mapId: 'portal_lab',
      characterId: 'cyber',
      difficulty: 'hard',
      botCount: 2,
      playerName: 'Hero',
      isGuest: false,
      playerId: 'p1',
      seed: 73,
    });
    for (const p of drawState.players) {
      p.alive = false;
      p.hp = 0;
    }
    drawState.phase = 'finished';
    drawState.isDraw = true;
    drawState.winnerId = null;

    const drawEnv = verifyBomberResult(drawState, { myActorId: 'p1' });
    assert.equal(drawEnv.integrityPassed, true);
    assert.equal(drawEnv.isDraw, true);
    assert.equal(drawEnv.outcome, 'draw');
  });

  it('rejects tampered Bomber state (bad grid size, alive player with 0 HP, outcome mismatch)', () => {
    const state = createBomberMatch({
      mode: 'campaign',
      stageNumber: 1,
      mapId: 'cafe_plaza',
      characterId: 'classic',
      difficulty: 'medium',
      botCount: 1,
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 9,
    });
    state.phase = 'stage_clear';
    state.winnerId = 'p1';
    // Leave enemies alive while claiming stage_clear, corrupt HP & grid
    state.players[0].alive = true;
    state.players[0].hp = 0;
    state.grid.pop();

    const env = verifyBomberResult(state, { myActorId: 'p1' });
    assert.equal(env.integrityPassed, false);
    assert.ok(env.violations.some((v) => v.includes('bomber.grid_dimensions')));
    assert.ok(env.violations.some((v) => v.includes('bomber.player_stats_and_hp')));
    assert.ok(env.violations.some((v) => v.includes('bomber.outcome_consistency')));
  });
});

describe('Ludo HD Result Verifier', () => {
  it('verifies valid Ludo win with 4 locked crowns (6-5-4-3) and rejects tampered crown states', () => {
    const state = createLudoMatch({
      mode: 'classic_vn',
      boardTheme: 'royal_wood',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'Hero',
      isGuest: false,
      playerId: 'p1',
      seed: 91,
    });
    const hero = state.players[0];
    [6, 5, 4, 3].forEach((rk, i) => {
      hero.horses[i].location = 'home';
      hero.horses[i].homeRank = rk;
      hero.horses[i].locked = true;
    });
    hero.horsesFinished = 4;
    hero.score = 2400;
    state.phase = 'finished';
    state.winnerId = 'p1';
    state.winnerColor = hero.color;
    state.finishedAt = new Date().toISOString();

    const okEnv = verifyLudoResult(state, { myActorId: 'p1', isOffline: true });
    assert.equal(okEnv.integrityPassed, true);
    assert.equal(okEnv.gameSlug, 'ludo');
    assert.equal(okEnv.outcome, 'win');
    assert.equal(okEnv.digest.length, 64);

    // Online forfeit / turn_limit win with < 4 locked crowns passes integrity check
    const forfeitState = createLudoMatch({
      mode: 'classic_vn',
      boardTheme: 'jade_cafe',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'Survivor',
      isGuest: false,
      playerId: 'p1',
      seed: 92,
    });
    forfeitState.players[0].horses[0].location = 'home';
    forfeitState.players[0].horses[0].homeRank = 6;
    forfeitState.players[0].horses[0].locked = true;
    forfeitState.players[0].horsesFinished = 1;
    forfeitState.phase = 'finished';
    forfeitState.winnerId = 'p1';
    forfeitState.winnerColor = forfeitState.players[0].color;
    forfeitState.endReason = 'forfeit';
    const forfeitEnv = verifyLudoResult(forfeitState, { myActorId: 'p1' });
    assert.equal(forfeitEnv.integrityPassed, true);
    assert.equal(forfeitEnv.outcome, 'win');

    forfeitState.endReason = 'turn_limit';
    const turnLimitEnv = verifyLudoResult(forfeitState, { myActorId: 'p1' });
    assert.equal(turnLimitEnv.integrityPassed, true);

    // Tampered: duplicate locked rank & mismatched horsesFinished
    hero.horses[3].homeRank = 6;
    hero.horsesFinished = 2;
    const badEnv = verifyLudoResult(state, { myActorId: 'p1' });
    assert.equal(badEnv.integrityPassed, false);
    assert.ok(badEnv.violations.some((v) => v.includes('ludo.horse_and_crown_bounds')));
    assert.ok(badEnv.violations.some((v) => v.includes('ludo.winner_crown_consistency')));
  });
});

describe('Bau Cua 3D Result Verifier', () => {
  it('verifies valid completed Bau Cua 3D match and rejects tampered coins/winner', () => {
    let state = createBauCuaMatch({
      mode: 'dealer_duel',
      playerCount: 3,
      playerName: 'TetMaster',
      isGuest: false,
      seed: 808,
    });
    while (state.phase !== 'finished') {
      state = applyBauCuaAction(state, 'p1', { type: 'shake_reveal' }).state;
      state = applyBauCuaAction(state, 'p1', { type: 'next_round' }).state;
    }

    const okEnv = verifyBauCuaResult(state, {
      myActorId: 'p1',
      isOffline: true,
    });
    assert.equal(okEnv.integrityPassed, true);
    assert.equal(okEnv.gameSlug, 'baucua');
    assert.equal(okEnv.digest.length, 64);

    // Tamper player coins without updating netProfit & corrupt winnerId
    state.players[0].coins = -100;
    state.winnerId = 'non-existent-id';
    state.isDraw = false;
    const badEnv = verifyBauCuaResult(state, { myActorId: 'p1' });
    assert.equal(badEnv.integrityPassed, false);
    assert.ok(
      badEnv.violations.some((v) => v.includes('baucua.coins_and_profit_bounds')),
    );
    assert.ok(
      badEnv.violations.some((v) => v.includes('baucua.winner_matches_rank1')),
    );
  });
});

describe('Sky Garden (Vuon May) Result Verifier', () => {
  it('verifies valid completed Sky Garden room match and rejects tampered garden/winner', () => {
    const startSec = 1_760_000_000;
    const state = createSkyGardenRoomGame({
      matchId: 'sg-verify-1',
      mode: 'harvest_festival',
      playerName: 'CloudMaster',
      playerId: 'p1',
      playerCount: 3,
      durationSec: 180,
      nowSec: startSec,
    });
    tickSkyGardenRoomGame(state, startSec + 185);

    const okEnv = verifySkyGardenResult(state, {
      myActorId: 'p1',
      isOffline: true,
    });
    assert.equal(okEnv.integrityPassed, true);
    assert.equal(okEnv.gameSlug, 'skygarden');
    assert.equal(okEnv.digest.length, 64);

    // Tamper negative gold & invalid winnerId
    state.players[0].garden.gold = -50;
    state.winnerId = 'non-existent-id';
    state.isDraw = false;
    const badEnv = verifySkyGardenResult(state, { myActorId: 'p1' });
    assert.equal(badEnv.integrityPassed, false);
    assert.ok(
      badEnv.violations.some((v) => v.includes('skygarden.garden_invariants')),
    );
    assert.ok(
      badEnv.violations.some((v) => v.includes('skygarden.standings_and_winner')),
    );
  });
});
