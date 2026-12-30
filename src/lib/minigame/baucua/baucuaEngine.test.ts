import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyBauCuaAction,
  applyBauCuaBotBets,
  BAU_CUA_ASSETS,
  BAU_CUA_BOT_PROFILES,
  BAU_CUA_FACES,
  BAU_CUA_MODE_CONFIGS,
  computeBauCuaStandings,
  computeFaceHotColdStats,
  createBauCuaMatch,
  normalizeBauCuaGameState,
  normalizeBauCuaHistory,
  normalizeBauCuaLeaderboard,
  normalizeBauCuaRoomSnapshot,
  settleBauCuaRound,
  sumBets,
} from '@/lib/minigame/baucua';
import { verifyBauCuaResult } from '@/lib/minigame/verifier';

describe('Bau Cua Tom Ca 3D - Deterministic Rules, Modes & Exact Settlement Formula', () => {
  it('initializes all 3 modes with exact contract #250 config and 7 unique Vietnamese Tet bots', () => {
    const classic = createBauCuaMatch({
      mode: 'classic_tet',
      playerCount: 4,
      playerName: 'An',
      isGuest: false,
      seed: 1001,
    });
    assert.equal(classic.totalRounds, 8);
    assert.equal(classic.startingCoins, 1000);
    assert.equal(classic.minBet, 50);
    assert.equal(classic.maxBetPerRound, 500);
    assert.equal(classic.jackpotPot, 0);
    assert.equal(classic.dealerSeatIndex, null);
    assert.equal(classic.players[0].charmsRemaining.double_kim_bai, 0);

    const festival = createBauCuaMatch({
      mode: 'festival_chaos',
      playerCount: 8,
      playerName: 'Binh',
      isGuest: true,
      seed: 1002,
    });
    assert.equal(festival.totalRounds, 10);
    assert.equal(festival.startingCoins, 1200);
    assert.equal(festival.maxBetPerRound, 600);
    assert.equal(festival.jackpotPot, 500);
    assert.equal(festival.players.length, 8);
    assert.equal(festival.players[0].charmsRemaining.double_kim_bai, 1);
    assert.equal(festival.players[0].charmsRemaining.lucky_shield, 1);
    assert.equal(festival.players[0].charmsRemaining.lucky_charm, 1);

    const botNames = festival.players.slice(1).map((p) => p.displayName);
    assert.equal(new Set(botNames).size, 7);
    assert.deepEqual(
      botNames,
      BAU_CUA_BOT_PROFILES.map((b) => b.nameVi),
    );

    const duel = createBauCuaMatch({
      mode: 'dealer_duel',
      playerCount: 3,
      playerName: 'Chi',
      isGuest: false,
      seed: 1003,
    });
    assert.equal(duel.totalRounds, 6);
    assert.equal(duel.startingCoins, 1500);
    assert.equal(duel.dealerSeatIndex, 0);
    assert.equal(BAU_CUA_MODE_CONFIGS.dealer_duel.eloMult, 1.1);
    assert.equal(BAU_CUA_ASSETS.poster, '/minigames/baucua/poster.webp');
    assert.deepEqual([...BAU_CUA_FACES], ['bau', 'cua', 'tom', 'ca', 'ga', 'nai']);
  });

  it('settles Triple + Lucky Mascot + Lucky Charm + Double Kim Bai + Super Finale + Golden Die + Rain + Shield + Streak accurately', () => {
    // 1. Classic Triple + Lucky Mascot + Double Kim Bai + Super Finale
    const state = createBauCuaMatch({
      mode: 'festival_chaos',
      playerCount: 2,
      playerName: 'Hero',
      isGuest: false,
      seed: 42,
    });
    // Hero bets 200 on 'bau' (wins Triple + Lucky Mascot + Kim Bai + Super Finale) & 100 on 'cua' (loses)
    state.players[0].bets.bau = 200;
    state.players[0].bets.cua = 100;
    state.players[0].coins = 1200 - 300;
    state.players[0].activeCharm = 'double_kim_bai';
    state.players[0].roundStreak = 1; // will advance to streak 2 (+10% on base profit)
    // Bot bets 100 on 'bau' (shares Jackpot 1/3 vs Hero 2/3) & 200 on 'ga' (loses -> adds to tableLostTotal)
    state.players[1].bets.bau = 100;
    state.players[1].bets.ga = 200;
    state.players[1].coins = 1200 - 300;

    const settled = settleBauCuaRound({
      mode: 'festival_chaos',
      roundNumber: 10,
      dice: ['bau', 'bau', 'bau'],
      luckyMascot: 'bau',
      roundEvent: 'super_finale',
      dealerSeatIndex: null,
      jackpotPot: 500,
      players: state.players,
    });

    // tableLostTotal = 100 (Hero cua) + 200 (Bot ga) = 300 -> jackpot adds max(20, round10(30)) = 30 -> 530 pot
    // Triple splits 530: Hero gets floor(530 * 200 / 300) = 353 + remainder 1 = 354; Bot gets floor(530 * 100 / 300) = 176
    assert.equal(settled.roundRecord.jackpotTriggered, true);
    assert.equal(settled.jackpotPotAfter, 500);
    const heroOut = settled.players[0];
    const botOut = settled.players[1];
    assert.equal(heroOut.lastRoundBreakdown?.jackpotShare, 354);
    assert.equal(botOut.lastRoundBreakdown?.jackpotShare, 176);
    assert.equal(heroOut.jackpotsWon, 1);
    assert.equal(heroOut.tripleHits, 1);
    assert.equal(heroOut.charmsRemaining.double_kim_bai, 0);

    // Hero faceProfit on 'bau': base(200*3=600) + triple(200*2=400) + mascot(200) = 1200 -> Kim Bai *2 = 2400 -> Super Finale *2 = 4800
    // Streak 2 (+10% of baseProfit 600 = 60); returned = 200(stake) + 4800 + 60 + 354 = 5414; netDelta = 5414 - 300 = 5114
    assert.equal(heroOut.lastRoundBreakdown?.baseProfit, 600);
    assert.equal(heroOut.lastRoundBreakdown?.streakBonus, 60);
    assert.equal(heroOut.lastRoundBreakdown?.netDelta, 5114);
    assert.equal(heroOut.coins, 1200 + 5114);

    // 2. Golden Die #3 counts as 2 hits + Lucky Charm (+1x) + Lucky Shield (50% loss refund) + Rain (+150)
    const state2 = createBauCuaMatch({
      mode: 'festival_chaos',
      playerCount: 2,
      playerName: 'Hero2',
      isGuest: false,
      seed: 77,
    });
    state2.players[0].bets.tom = 100; // dice[2] = 'tom' -> 2 hits!
    state2.players[0].bets.nai = 150; // loses
    state2.players[0].coins = 1200 - 250;
    state2.players[0].activeCharm = 'lucky_shield';

    const settledGolden = settleBauCuaRound({
      mode: 'festival_chaos',
      roundNumber: 6,
      dice: ['bau', 'cua', 'tom'],
      luckyMascot: 'ga',
      roundEvent: 'golden_die',
      dealerSeatIndex: null,
      jackpotPot: 500,
      players: state2.players,
    });
    // Hero2: tom gets 2 hits -> base=200, returned=100+200=300; shieldRefund=floor(150*0.5)=75 -> total returned=375; netDelta=375-250=125
    assert.equal(settledGolden.players[0].lastRoundBreakdown?.baseProfit, 200);
    assert.equal(settledGolden.players[0].lastRoundBreakdown?.shieldRefund, 75);
    assert.equal(settledGolden.players[0].lastRoundBreakdown?.netDelta, 125);
    assert.equal(settledGolden.players[0].charmsRemaining.lucky_shield, 0);

    // 3. Red Envelope Rain R3 (+150) & Lucky Charm personal +1x
    const state3 = createBauCuaMatch({
      mode: 'festival_chaos',
      playerCount: 2,
      playerName: 'Hero3',
      isGuest: false,
      seed: 88,
    });
    state3.players[0].bets.ca = 100;
    state3.players[0].coins = 1200 - 100;
    state3.players[0].activeCharm = 'lucky_charm';
    state3.players[0].charmFace = 'ca';
    const settledRain = settleBauCuaRound({
      mode: 'festival_chaos',
      roundNumber: 3,
      dice: ['ca', 'bau', 'cua'],
      luckyMascot: 'ga',
      roundEvent: 'red_envelope_rain',
      dealerSeatIndex: null,
      jackpotPot: 500,
      players: state3.players,
    });
    // base=100, charmBonus=100, eventBonus=150 -> netDelta=350
    assert.equal(settledRain.players[0].lastRoundBreakdown?.charmBonus, 100);
    assert.equal(settledRain.players[0].lastRoundBreakdown?.eventBonus, 150);
    assert.equal(settledRain.players[0].lastRoundBreakdown?.netDelta, 350);
  });

  it('handles Rotating Dealer (dealer_duel) and Rescue Stipend (Phát Lộc Cứu Trợ < 50 Xu) cleanly', () => {
    const state = createBauCuaMatch({
      mode: 'dealer_duel',
      playerCount: 3,
      playerName: 'DealerHero',
      isGuest: false,
      seed: 55,
    });
    // Round 1: seat 0 is Dealer! Cannot bet
    const blockedBet = applyBauCuaAction(state, 'p1', {
      type: 'bet',
      face: 'bau',
      amount: 100,
    });
    assert.equal(blockedBet.ok, false);

    // Bots bet 200 each on 'nai' and lose -> dealer collects +400 + 100 stipend = +500!
    state.players[1].bets.nai = 200;
    state.players[1].coins = 1500 - 200;
    state.players[2].bets.nai = 200;
    state.players[2].coins = 1500 - 200;

    const settled = settleBauCuaRound({
      mode: 'dealer_duel',
      roundNumber: 1,
      dice: ['bau', 'cua', 'tom'],
      luckyMascot: 'bau',
      roundEvent: 'none',
      dealerSeatIndex: 0,
      jackpotPot: 0,
      players: state.players,
    });
    assert.equal(settled.players[0].dealerWins, 1);
    assert.equal(settled.players[0].coins, 1500 + 400 + 100);
    assert.equal(settled.players[0].lastRoundDelta, 500);

    // Rescue Stipend test: player drops to 20 Xu before non-final next round -> gets +200 Xu (rescuesUsed = 1)
    let rescueState = createBauCuaMatch({
      mode: 'classic_tet',
      playerCount: 2,
      playerName: 'BrokeHero',
      isGuest: true,
      seed: 90,
    });
    rescueState.players[0].coins = 20;
    rescueState = applyBauCuaAction(rescueState, 'p1', { type: 'shake_reveal' }).state;
    const nextRes = applyBauCuaAction(rescueState, 'p1', { type: 'next_round' });
    assert.equal(nextRes.ok, true);
    assert.equal(nextRes.state.roundNumber, 2);
    assert.equal(nextRes.state.players[0].coins, 220);
    assert.equal(nextRes.state.players[0].rescuesUsed, 1);
    assert.equal(
      nextRes.state.players[0].netProfit,
      220 - rescueState.startingCoins - 200,
    );
  });

  it('plays full 8-round classic_tet and 10-round festival_chaos matches to completion and passes verifyBauCuaResult', () => {
    for (const mode of ['classic_tet', 'festival_chaos', 'dealer_duel'] as const) {
      let state = createBauCuaMatch({
        mode,
        playerCount: 4,
        playerName: 'Tester',
        isGuest: false,
        seed: 2026,
      });

      while (state.phase !== 'finished') {
        const isDealer = state.dealerSeatIndex === 0;
        if (!isDealer && state.players[0].coins >= 50) {
          const betRes = applyBauCuaAction(state, 'p1', {
            type: 'bet',
            face: state.luckyMascot,
            amount: 100,
          });
          assert.equal(betRes.ok, true, betRes.error);
          state = betRes.state;
        }
        const shakeRes = applyBauCuaAction(state, 'p1', {
          type: 'shake_reveal',
        });
        assert.equal(shakeRes.ok, true, shakeRes.error);
        state = shakeRes.state;
        assert.equal(state.phase, 'round_result');

        const nextRes = applyBauCuaAction(state, 'p1', { type: 'next_round' });
        assert.equal(nextRes.ok, true, nextRes.error);
        state = nextRes.state;
      }

      assert.equal(state.phase, 'finished');
      assert.equal(state.roundHistory.length, BAU_CUA_MODE_CONFIGS[mode].totalRounds);
      assert.equal(state.standings.length, 4);

      const standings = computeBauCuaStandings(state);
      assert.equal(standings[0].rank, 1);
      const hotCold = computeFaceHotColdStats(state.roundHistory);
      assert.equal(hotCold.length, 6);

      const verified = verifyBauCuaResult(state, {
        myActorId: 'p1',
        isOffline: true,
      });
      assert.equal(verified.integrityPassed, true);
      assert.equal(verified.violations.length, 0);
      assert.equal(verified.gameSlug, 'baucua');
      assert.equal(verified.digest.length, 64);
    }
  });

  it('supports bet, clear_bets, repeat_bets, bot bets, and normalizes backend room/leaderboard/history payloads', () => {
    let state = createBauCuaMatch({
      mode: 'classic_tet',
      playerCount: 3,
      playerName: 'Hero',
      isGuest: true,
      seed: 314,
    });
    state = applyBauCuaAction(state, 'p1', {
      type: 'bet',
      face: 'bau',
      amount: 100,
    }).state;
    state = applyBauCuaAction(state, 'p1', {
      type: 'bet',
      face: 'cua',
      amount: 50,
    }).state;
    assert.equal(sumBets(state.players[0].bets), 150);
    assert.equal(state.players[0].coins, 850);

    state = applyBauCuaAction(state, 'p1', { type: 'clear_bets' }).state;
    assert.equal(sumBets(state.players[0].bets), 0);
    assert.equal(state.players[0].coins, 1000);

    state = applyBauCuaAction(state, 'p1', {
      type: 'bet',
      face: 'tom',
      amount: 200,
    }).state;
    state = applyBauCuaBotBets(state);
    assert.equal(state.players[1].locked, true);
    state = applyBauCuaAction(state, 'p1', { type: 'shake_reveal' }).state;
    state = applyBauCuaAction(state, 'p1', { type: 'next_round' }).state;
    const rep = applyBauCuaAction(state, 'p1', { type: 'repeat_bets' });
    assert.equal(rep.ok, true);
    assert.equal(rep.state.players[0].bets.tom, 200);

    // Adapter normalization checks
    const normState = normalizeBauCuaGameState(rep.state);
    assert.ok(normState);
    assert.equal(normState.mode, 'classic_tet');

    const normRoom = normalizeBauCuaRoomSnapshot({
      id: 'bc-room-1',
      roomCode: 'BC8888',
      status: 'waiting',
      mode: 'festival_chaos',
      maxPlayers: 8,
      hostActorId: 'p1',
      hostPlayerId: 'u1',
      isHost: true,
      players: [
        { id: 'p1', seatIndex: 0, displayName: 'Host', isHost: true },
      ],
    });
    assert.ok(normRoom);
    assert.equal(normRoom.roomCode, 'BC8888');
    assert.equal(normRoom.maxPlayers, 8);
    assert.equal(normRoom.isHost, true);

    const lb = normalizeBauCuaLeaderboard({
      total: 12,
      entries: [
        {
          playerId: 'u1',
          displayName: 'DaiGiaTet',
          eloRating: 1620,
          wins: 8,
          gamesPlayed: 10,
          bestCoins: 4200,
          tripleHits: 3,
          jackpotsWon: 1,
        },
      ],
      myEntry: {
        rank: 0,
        playerId: 'g1',
        displayName: 'NewGuest',
        eloRating: 1200,
        wins: 0,
        gamesPlayed: 0,
      },
    });
    assert.equal(lb.entries[0].rankTier?.id, 'diamond');
    assert.equal(lb.entries[0].winRate, 80);
    assert.equal(lb.myEntry?.rank, 0);

    const hist = normalizeBauCuaHistory({
      matches: [
        {
          id: 'm1',
          mode: 'festival_chaos',
          winnerName: 'DaiGiaTet',
          placement: 1,
          finalCoins: 3500,
          netProfit: 2300,
          tripleHits: 2,
          jackpotsWon: 1,
          eloDelta: 28,
          durationSec: 180,
        },
      ],
    });
    assert.equal(hist.length, 1);
    assert.equal(hist[0].finalCoins, 3500);
  });

  it('normalizes verbatim Go Bau Cua JSON snapshots (reveal phase, hasRolled:false, dealerSeat -1/1, rollHistory/lastRound/settlements, charmsLeft, lastRoundBets, maxBetForRound)', () => {
    // 1. Pre-roll betting snapshot with hasRolled: false, empty currentDice, dealerSeat: -1, spec fallbacks
    const preRollGoSnap = normalizeBauCuaRoomSnapshot({
      room: {
        id: 'room-go-1',
        roomCode: 'TET888',
        status: 'playing',
        mode: 'festival_chaos',
        maxPlayers: 4,
        isPrivate: false,
        botFill: true,
        hostActorId: 'u-host',
        isHost: true,
        myActorId: 'u-host',
        version: 2,
        players: [
          { id: 'u-host', seatIndex: 0, playerType: 'user', displayName: 'Chủ Sới', isHost: true, isBot: false, ready: true, connected: true },
          { id: 'bot-1', seatIndex: 1, playerType: 'bot', displayName: 'Ông Đồ AI', isHost: false, isBot: true, ready: true, connected: true },
        ],
        gameState: {
          matchId: 'go-match-1',
          mode: 'festival_chaos',
          spec: {
            startingCoins: 1200,
            minBet: 50,
            maxBetPerRound: 500,
            totalRounds: 10,
          },
          phase: 'betting',
          round: 1,
          totalRounds: 10,
          maxBetForRound: 500,
          luckyMascot: 'nai',
          event: 'none',
          dealerSeat: -1,
          jackpotPot: 500,
          currentDice: ['', '', ''],
          hasRolled: false,
          players: [
            {
              id: 'u-host',
              seatIndex: 0,
              playerType: 'user',
              displayName: 'Chủ Sới',
              isBot: false,
              coins: 1200,
              startingCoins: 1200,
              rescuesUsed: 0,
              bets: {},
              lastRoundBets: {},
              locked: false,
              charmsLeft: { double_kim_bai: 1, lucky_shield: 1, lucky_charm: 1 },
              roundStreak: 0,
              bestStreak: 0,
              roundsWon: 0,
              tripleHits: 0,
              jackpotsWon: 0,
              dealerWins: 0,
              lastRoundNet: 0,
            },
          ],
          rollHistory: [],
        },
      },
    });
    assert.ok(preRollGoSnap && preRollGoSnap.gameState);
    assert.equal(preRollGoSnap.botFill, true);
    assert.equal(preRollGoSnap.gameState.phase, 'betting');
    assert.equal(preRollGoSnap.gameState.currentDice, null);
    assert.equal(preRollGoSnap.gameState.dealerSeatIndex, null);
    assert.equal(preRollGoSnap.gameState.startingCoins, 1200);
    assert.equal(preRollGoSnap.gameState.maxBetPerRound, 500);
    assert.equal(preRollGoSnap.gameState.currentRoundMaxBet, 500);

    // 2. Reveal phase snapshot on Super Finale round 10 with dealerSeat: 1, rollHistory, lastRound & settlements
    const revealGoState = normalizeBauCuaGameState({
      matchId: 'go-match-2',
      mode: 'dealer_duel',
      spec: {
        startingCoins: 1500,
        minBet: 50,
        maxBetPerRound: 500,
        totalRounds: 8,
      },
      phase: 'reveal',
      round: 8,
      totalRounds: 8,
      maxBetForRound: 1000,
      luckyMascot: 'bau',
      event: 'super_finale',
      dealerSeat: 1,
      jackpotPot: 950,
      currentDice: ['bau', 'bau', 'bau'],
      hasRolled: true,
      players: [
        {
          id: 'u-p1',
          seatIndex: 0,
          playerType: 'user',
          displayName: 'Đại Gia',
          isBot: false,
          coins: 2950,
          startingCoins: 1500,
          rescuesUsed: 0,
          bets: { bau: 400 },
          lastRoundBets: { bau: 400, cua: 100 },
          locked: true,
          charmsLeft: { double_kim_bai: 0, lucky_shield: 1, lucky_charm: 0 },
          roundStreak: 3,
          bestStreak: 4,
          roundsWon: 5,
          tripleHits: 1,
          jackpotsWon: 1,
          dealerWins: 1,
          lastRoundNet: 1450,
        },
        {
          id: 'u-p2',
          seatIndex: 1,
          playerType: 'bot',
          displayName: 'Nhà Cái AI',
          isBot: true,
          coins: 1100,
          startingCoins: 1500,
          rescuesUsed: 0,
          bets: {},
          lastRoundBets: {},
          locked: true,
          charmsLeft: { double_kim_bai: 1, lucky_shield: 1, lucky_charm: 1 },
          roundStreak: 0,
          bestStreak: 2,
          roundsWon: 2,
          tripleHits: 0,
          jackpotsWon: 0,
          dealerWins: 1,
          lastRoundNet: -400,
        },
      ],
      rollHistory: [
        {
          round: 8,
          dice: ['bau', 'bau', 'bau'],
          isTriple: true,
          luckyMascot: 'bau',
          event: 'super_finale',
          dealerSeat: 1,
          jackpotPotBefore: 950,
          jackpotPotAfter: 500,
          jackpotTriggered: true,
          settlements: [
            {
              playerId: 'u-p1',
              displayName: 'Đại Gia',
              isDealer: false,
              totalBet: 400,
              returned: 1850,
              netDelta: 1450,
              coinsAfter: 2950,
              charmUsed: 'double_kim_bai',
              streakBonus: 120,
              redEnvelopeBonus: 150,
              jackpotShare: 450,
              shieldRefund: 0,
              tripleHit: true,
              streakAfter: 3,
            },
          ],
        },
      ],
      lastRound: {
        round: 8,
        dice: ['bau', 'bau', 'bau'],
        isTriple: true,
        luckyMascot: 'bau',
        event: 'super_finale',
        dealerSeat: 1,
        jackpotPotBefore: 950,
        jackpotPotAfter: 500,
        jackpotTriggered: true,
        settlements: [
          {
            playerId: 'u-p1',
            displayName: 'Đại Gia',
            isDealer: false,
            totalBet: 400,
            returned: 1850,
            netDelta: 1450,
            coinsAfter: 2950,
            charmUsed: 'double_kim_bai',
            streakBonus: 120,
            redEnvelopeBonus: 150,
            jackpotShare: 450,
            shieldRefund: 0,
            tripleHit: true,
            streakAfter: 3,
          },
        ],
      },
    });
    assert.ok(revealGoState);
    assert.equal(revealGoState.phase, 'round_result');
    assert.equal(revealGoState.roundNumber, 8);
    assert.equal(revealGoState.roundEvent, 'super_finale');
    assert.equal(revealGoState.currentRoundMaxBet, 1000);
    assert.equal(revealGoState.dealerSeatIndex, 1);
    assert.deepEqual(revealGoState.currentDice, ['bau', 'bau', 'bau']);
    assert.equal(revealGoState.roundHistory.length, 1);
    assert.equal(revealGoState.roundHistory[0].roundNumber, 8);
    assert.equal(revealGoState.roundHistory[0].dealerSeatIndex, 1);
    assert.equal(revealGoState.roundHistory[0].seatPayouts.length, 1);

    const p1 = revealGoState.players[0];
    assert.equal(p1.charmsRemaining.double_kim_bai, 0);
    assert.equal(p1.charmsRemaining.lucky_charm, 0);
    assert.equal(p1.lastBets.bau, 400);
    assert.equal(p1.lastBets.cua, 100);
    assert.equal(p1.bestRoundStreak, 4);
    assert.equal(p1.lastRoundDelta, 1450);
    assert.ok(p1.lastRoundBreakdown, 'Must hydrate lastRoundBreakdown from lastRound.settlements');
    assert.equal(p1.lastRoundBreakdown?.wagered, 400);
    assert.equal(p1.lastRoundBreakdown?.finalCoins, 2950);
    assert.equal(p1.lastRoundBreakdown?.usedCharm, 'double_kim_bai');
    assert.equal(p1.lastRoundBreakdown?.eventBonus, 150);
    assert.equal(p1.lastRoundBreakdown?.jackpotShare, 450);
    assert.equal(p1.lastRoundBreakdown?.streakBonus, 120);
  });
});
