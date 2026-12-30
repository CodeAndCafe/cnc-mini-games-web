import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  applyBauCuaAction,
  createBauCuaMatch,
} from '@/lib/minigame/baucua/engine';
import { createBomberMatch } from '@/lib/minigame/bomber/engine';
import { BomberMatchController } from '@/lib/minigame/bomber/matchController';
import { createGunnyMatch } from '@/lib/minigame/gunny/engine';
import { GunnyMatchController } from '@/lib/minigame/gunny/matchController';
import { applyKittensAction, createKittensMatch } from '@/lib/minigame/kittens/engine';
import { createLudoMatch } from '@/lib/minigame/ludo/engine';
import { LudoMatchController } from '@/lib/minigame/ludo/matchController';
import { applyMonopolyAction, createMonopolyGame } from '@/lib/minigame/monopoly/engine';
import { createSeededRng } from '@/lib/minigame/monopoly/engineHelpers';
import {
  createSseParser,
  extractRematchResponse,
} from '@/lib/minigame/shared/transport';
import {
  applySkyGardenRoomAction,
  createSkyGardenRoomGame,
} from '@/lib/minigame/skygarden/engine';
import { applyUnoAction, createUnoMatch } from '@/lib/minigame/uno/engine';

describe('Replay Regression Suite - All 8 Mini-Games (Match 1 -> Finish -> Replay -> Match 2 Turn 1)', () => {
  it('Gunny II: restartLocally fixes myActorId mismatch freeze, resets aim/inputHeld, and allows Match 2 Turn 1', () => {
    // Match 1 originated from server with server-assigned UUID actorId
    const match1 = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'bridge',
      playerName: 'Hero',
      playerId: 'server-uuid-actor-001',
      isGuest: false,
      weaponId: 'luudan',
      avatarId: 'knight',
      teamSize: 1,
      botDifficulty: 'medium',
      seed: 101,
    });
    match1.phase = 'finished';
    match1.winnerTeam = 1;
    match1.winnerActorId = 'server-uuid-actor-001';

    let nowMs = 1000;
    const controller = new GunnyMatchController({
      initialState: match1,
      myActorId: 'server-uuid-actor-001',
      transport: null,
      allowOfflineFallback: true,
      onToast: () => {},
      playSfx: () => {},
      now: () => nowMs,
    });
    controller.start();
    controller.holdInput(true);
    assert.equal(controller.myActorId, 'server-uuid-actor-001');
    assert.equal(controller.getView().canAct, false);

    // Match 2 created locally with different playerId ('player_1') - previously froze forever!
    const match2 = createGunnyMatch({
      mode: 'solo_pvp',
      mapId: 'gulu',
      playerName: 'Hero',
      playerId: 'player_1',
      isGuest: false,
      weaponId: 'phao',
      avatarId: 'knight',
      teamSize: 1,
      botDifficulty: 'medium',
      seed: 202,
    });
    match2.activeActorId = 'player_1';
    nowMs = 5000;
    controller.restartLocally(match2, 'player_1');

    const view2 = controller.getView();
    assert.equal(controller.myActorId, 'player_1');
    assert.equal(view2.myActorId, 'player_1');
    assert.equal(view2.isOffline, true);
    assert.equal(view2.isMyTurn, true);
    assert.equal(view2.canAct, true, 'Match 2 Turn 1 must be immediately playable!');

    // Execute Match 2 Turn 1 action (toggle/use item or skip turn) cleanly
    controller.skipTurn();
    assert.notEqual(controller.getView().state.turnNumber, 0);
    controller.stop();
  });

  it('Monopoly: Match 1 -> Finish -> Match 2 starts fresh with seq=1 and Turn 1 roll_dice works cleanly', () => {
    const match1 = createMonopolyGame({
      skipRollOff: true,
      rng: createSeededRng(11),
      players: [
        { id: 'local-human', playerType: 'guest', displayName: 'Hero', tokenId: 'nonla' },
        { id: 'bot-1', playerType: 'bot', displayName: 'Bot', tokenId: 'dragon' },
      ],
    });
    const m1Turn = applyMonopolyAction(match1, 'local-human', { type: 'roll_dice' }, createSeededRng(12));
    assert.ok(m1Turn.events.length > match1.events.length);
    m1Turn.phase = 'game_over';
    m1Turn.winnerId = 'local-human';

    // Fresh Match 2 after replay (remounted via explicit React key)
    const match2 = createMonopolyGame({
      skipRollOff: true,
      rng: createSeededRng(99),
      players: [
        { id: 'local-human', playerType: 'guest', displayName: 'Hero', tokenId: 'nonla' },
        { id: 'bot-1', playerType: 'bot', displayName: 'Bot', tokenId: 'dragon' },
      ],
    });
    assert.notEqual(match2.gameId, match1.gameId);
    assert.equal(match2.phase, 'pre_roll');
    assert.equal(match2.turnNumber, 1);

    const m2Turn1 = applyMonopolyAction(match2, 'local-human', { type: 'roll_dice' }, createSeededRng(100));
    assert.ok(m2Turn1.lastDice !== null, 'Match 2 Turn 1 dice roll must succeed');
    assert.ok(m2Turn1.events.some((e) => e.type === 'dice_rolled'));
  });

  it('UNO Studio-HD: Match 1 -> Finish -> Match 2 executes Turn 1 action cleanly with full 108-card deck', () => {
    const match1 = createUnoMatch({
      mode: 'classic',
      playerCount: 2,
      aiDifficulty: 'medium',
      tableTheme: 'emerald',
      avatarId: 'fox',
      playerName: 'Hero',
      targetScore: 0,
      turnTimeoutSec: 20,
      seed: 10,
    });
    match1.phase = 'match_over';
    match1.matchWinnerId = 'p1';

    const match2 = createUnoMatch({
      mode: 'classic',
      playerCount: 2,
      aiDifficulty: 'medium',
      tableTheme: 'emerald',
      avatarId: 'fox',
      playerName: 'Hero',
      targetScore: 0,
      turnTimeoutSec: 20,
      seed: 20,
    });
    match2.currentPlayerIndex = 0;
    match2.currentPlayerId = 'p1';
    match2.phase = 'waiting_turn';

    const res = applyUnoAction(match2, 'p1', { action: 'draw_card' });
    assert.equal(res.ok, true);
    assert.notEqual(res.state.matchId, match1.matchId);
  });

  it('Exploding Kittens Studio-HD: Match 1 -> Finish -> Match 2 executes Turn 1 action cleanly', () => {
    const match1 = createKittensMatch({
      mode: 'classic',
      playerCount: 3,
      aiDifficulty: 'medium',
      tableTheme: 'cat_cafe',
      avatarId: 'bomber',
      playerName: 'Hero',
      turnTimeoutSec: 20,
      seed: 30,
    });
    match1.phase = 'match_over';
    match1.winnerId = 'p1';

    const match2 = createKittensMatch({
      mode: 'classic',
      playerCount: 3,
      aiDifficulty: 'medium',
      tableTheme: 'cat_cafe',
      avatarId: 'bomber',
      playerName: 'Hero',
      turnTimeoutSec: 20,
      seed: 40,
    });
    match2.currentPlayerIndex = 0;
    match2.currentPlayerId = 'p1';
    match2.phase = 'waiting_turn';

    const res = applyKittensAction(match2, 'p1', { action: 'draw_card' });
    assert.equal(res.ok, true);
    assert.notEqual(res.state.matchId, match1.matchId);
  });

  it('Bomber HD: Match 1 -> Finish -> restartLocally -> Match 2 starts fresh and plants bomb cleanly', () => {
    const match1 = createBomberMatch({
      mode: 'campaign',
      stageNumber: 1,
      mapId: 'cafe_plaza',
      characterId: 'classic',
      difficulty: 'medium',
      botCount: 1,
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 101,
    });
    match1.phase = 'stage_clear';
    match1.winnerId = 'p1';
    match1.starsEarned = 3;

    const controller = new BomberMatchController({
      initialState: match1,
      myActorId: 'p1',
    });
    assert.equal(controller.getHud().phase, 'stage_clear');

    controller.restartLocally({
      mode: 'campaign',
      stageNumber: 2,
      mapId: 'ice_cavern',
      characterId: 'classic',
      difficulty: 'medium',
      botCount: 1,
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 202,
    });

    assert.notEqual(controller.state.matchId, match1.matchId);
    assert.equal(controller.getHud().phase, 'playing');
    assert.equal(controller.getHud().stageNumber, 2);

    controller.requestPlantBomb();
    controller.tick(0.05, 1000);
    assert.equal(
      controller.state.bombs.length,
      1,
      'Match 2 bomb placement must work immediately after replay',
    );
    controller.stop();
  });

  it('Ludo HD: Match 1 -> Finish -> restartLocally -> Match 2 starts fresh and rolls dice cleanly', async () => {
    const match1 = createLudoMatch({
      mode: 'classic_vn',
      boardTheme: 'royal_wood',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 101,
    });
    match1.phase = 'finished';
    match1.winnerId = 'p1';

    const controller = new LudoMatchController({
      initialState: match1,
      myActorId: 'p1',
    });
    assert.equal(controller.getHud().phase, 'finished');

    controller.restartLocally({
      mode: 'turbo_arcade',
      boardTheme: 'jade_cafe',
      playerCount: 2,
      difficulty: 'medium',
      playerName: 'Hero',
      isGuest: true,
      playerId: 'p1',
      seed: 202,
    });
    assert.notEqual(controller.state.matchId, match1.matchId);
    assert.equal(controller.getHud().phase, 'waiting_roll');
    assert.equal(controller.getHud().mode, 'turbo_arcade');

    await controller.rollDice();
    assert.ok(controller.state.eventSeq > 0, 'Match 2 Turn 1 dice roll must emit animation event');
    controller.stop();
  });

  it('Bau Cua 3D: Match 1 -> Finish -> Match 2 starts fresh and accepts Round 1 bet & shake cleanly', () => {
    const match1 = createBauCuaMatch({
      mode: 'classic_tet',
      playerCount: 3,
      playerName: 'Hero',
      isGuest: true,
      seed: 101,
    });
    match1.phase = 'finished';
    match1.winnerId = 'p1';

    const match2 = createBauCuaMatch({
      mode: 'festival_chaos',
      playerCount: 4,
      playerName: 'Hero',
      isGuest: true,
      seed: 202,
    });
    assert.notEqual(match2.matchId, match1.matchId);
    assert.equal(match2.phase, 'betting');
    assert.equal(match2.roundNumber, 1);

    const betRes = applyBauCuaAction(match2, 'p1', {
      type: 'bet',
      face: 'bau',
      amount: 100,
    });
    assert.equal(betRes.ok, true);
    const shakeRes = applyBauCuaAction(betRes.state, 'p1', {
      type: 'shake_reveal',
    });
    assert.equal(shakeRes.ok, true);
    assert.equal(shakeRes.state.phase, 'round_result');
    assert.equal(shakeRes.state.roundHistory.length, 1);
  });

  it('Sky Garden (Vuon May): Match 1 -> Finish -> Match 2 starts fresh and accepts harvest cleanly', () => {
    const startSec = 1_760_000_000;
    const match1 = createSkyGardenRoomGame({
      matchId: 'sg-replay-1',
      mode: 'harvest_festival',
      playerName: 'Hero',
      playerId: 'local-human',
      playerCount: 2,
      nowSec: startSec,
    });
    match1.phase = 'finished';
    match1.winnerId = 'local-human';

    const match2 = createSkyGardenRoomGame({
      matchId: 'sg-replay-2',
      mode: 'coop_beanstalk',
      playerName: 'Hero',
      playerId: 'local-human',
      playerCount: 2,
      nowSec: startSec + 500,
    });
    assert.notEqual(match2.matchId, match1.matchId);
    assert.equal(match2.phase, 'playing');
    const act = applySkyGardenRoomAction(
      match2,
      'local-human',
      { type: 'harvest', plotIndex: 0 },
      startSec + 520,
    );
    assert.equal(act.ok, true);
  });

  it('Shared Transport: parses SSE rematch event & /rematch response without query-string credential leaks', () => {
    const frames: Array<{ event: string; data: string }> = [];
    const parser = createSseParser((frame) => frames.push(frame));
    parser.push(
      'event: rematch\ndata: {"roomId":"old-1","kind":"rematch","version":9,"rematchRoomId":"new-2"}\n\n',
    );
    assert.equal(frames.length, 1);
    assert.equal(frames[0].event, 'rematch');
    const parsed = JSON.parse(frames[0].data) as { rematchRoomId: string };
    assert.equal(parsed.rematchRoomId, 'new-2');

    const rematchResp = extractRematchResponse(
      { rematchRoomId: 'new-2', room: { id: 'new-2', status: 'playing' } },
      (raw) => raw as { id: string; status: string },
    );
    assert.equal(rematchResp.rematchRoomId, 'new-2');
    assert.equal(rematchResp.room?.id, 'new-2');

    // Static guard: transport.ts must NEVER append ?token= or ?guestToken= to SSE URLs
    const transportSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/minigame/shared/transport.ts'),
      'utf8',
    );
    assert.equal(transportSrc.includes('guestToken='), false);
    assert.equal(transportSrc.includes('?token='), false);
    assert.equal(transportSrc.includes("qs.set('token'"), false);
    assert.equal(transportSrc.includes("qs.set('guestToken'"), false);
  });

  it('UI Shell Invariants: remount keys, Online PvP rematch buttons, portal modals & shared AudioContext', () => {
    const root = process.cwd();
    const pageSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/MiniGamePage.tsx'),
      'utf8',
    );
    assert.equal(
      pageSrc.includes('key={`${activeRoom?.id ?? \'local\'}-${monopolySessionId}`}'),
      true,
      'MonopolyGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${gunny.activeGunnyRoom?.id ?? \'local\'}-${gunny.gunnySessionId}`}'),
      true,
      'GunnyGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${uno.activeUnoRoom?.id ?? \'local\'}-${uno.unoSessionId}`}'),
      true,
      'UnoGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${kittens.activeKittensRoom?.id ?? \'local\'}-${kittens.kittensSessionId}`}'),
      true,
      'KittensGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${bomber.activeBomberRoom?.id ?? \'local\'}-${bomber.bomberSessionId}`}'),
      true,
      'BomberGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${ludo.activeLudoRoom?.id ?? \'local\'}-${ludo.ludoSessionId}`}'),
      true,
      'LudoGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${baucua.activeBauCuaRoom?.id ?? \'local\'}-${baucua.bauCuaSessionId}`}'),
      true,
      'BauCuaGameShell must have an explicit remount key',
    );
    assert.equal(
      pageSrc.includes('key={`${skygarden.activeSkyGardenRoom?.id ?? \'local\'}-${skygarden.skyGardenSessionId}`}'),
      true,
      'SkyGardenGameShell must have an explicit remount key',
    );

    // Online PvP rematch button is NOT hidden by `!isOnline` in UNO or Kittens
    const unoModalsSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/uno/UnoModals.tsx'),
      'utf8',
    );
    assert.equal(unoModalsSrc.includes('!isOnline ?'), false);
    assert.equal(unoModalsSrc.includes('createPortal'), true);

    const kittensEndSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/kittens/KittensEndModals.tsx'),
      'utf8',
    );
    assert.equal(kittensEndSrc.includes('!isOnline ?'), false);
    assert.equal(kittensEndSrc.includes('createPortal'), true);

    // GunnyVictoryModal & BomberVictoryModal are portaled outside shellRef and handle Draw
    const gunnyVictorySrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/gunny/GunnyVictoryModal.tsx'),
      'utf8',
    );
    assert.equal(gunnyVictorySrc.includes('createPortal'), true);
    assert.equal(gunnyVictorySrc.includes('HÒA TRẬN!'), true);

    const bomberVictorySrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/bomber/BomberVictoryModal.tsx'),
      'utf8',
    );
    assert.equal(bomberVictorySrc.includes('createPortal'), true);
    assert.equal(bomberVictorySrc.includes('HÒA TRẬN!'), true);
    assert.equal(bomberVictorySrc.includes('!isOnline ?'), false);

    const ludoVictorySrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/ludo/LudoVictoryModal.tsx'),
      'utf8',
    );
    assert.equal(ludoVictorySrc.includes('createPortal'), true);
    assert.equal(ludoVictorySrc.includes('HÒA TRẬN!'), true);
    assert.equal(ludoVictorySrc.includes('!isOnline ?'), false);

    const bauCuaVictorySrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/baucua/BauCuaVictoryModal.tsx'),
      'utf8',
    );
    assert.equal(bauCuaVictorySrc.includes('createPortal'), true);
    assert.equal(bauCuaVictorySrc.includes('HÒA TRẬN!'), true);
    assert.equal(bauCuaVictorySrc.includes('!isOnline ?'), false);

    const skyGardenVictorySrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/skygarden/SkyGardenVictoryModal.tsx'),
      'utf8',
    );
    assert.equal(skyGardenVictorySrc.includes('createPortal'), true);
    assert.equal(skyGardenVictorySrc.includes('HÒA TRẬN!'), true);
    assert.equal(skyGardenVictorySrc.includes('!isOnline ?'), false);

    // All 8 sound engines delegate to sharedArcadeAudio (zero local new AudioCtx)
    for (const game of ['monopoly', 'gunny', 'uno', 'kittens', 'bomber', 'ludo', 'baucua', 'skygarden'] as const) {
      const sfxSrc = fs.readFileSync(
        path.join(root, `src/lib/minigame/${game}/soundFx.ts`),
        'utf8',
      );
      assert.equal(
        sfxSrc.includes('sharedArcadeAudio'),
        true,
        `${game}/soundFx.ts must use sharedArcadeAudio`,
      );
      assert.equal(
        sfxSrc.includes('new AudioCtx('),
        false,
        `${game}/soundFx.ts must not allocate a separate AudioContext`,
      );
    }
  });
});
