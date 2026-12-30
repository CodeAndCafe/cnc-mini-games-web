import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { normalizeBauCuaLeaderboard } from '@/lib/minigame/baucua/backendAdapter';
import { normalizeBomberLeaderboard } from '@/lib/minigame/bomber/backendAdapter';
import { normalizeGunnyLeaderboardPayload } from '@/lib/minigame/gunny/backendAdapter';
import { normalizeKittensLeaderboardPayload } from '@/lib/minigame/kittens/backendAdapter';
import { normalizeLudoLeaderboard } from '@/lib/minigame/ludo/backendAdapter';
import { normalizeLeaderboardPayload } from '@/lib/minigame/monopoly/backendAdapter';
import {
  normalizeArcadeLeaderboardPayload,
  normalizeArcadeProfileRanksPayload,
} from '@/lib/minigame/shared/arcadeLeaderboardApi';
import {
  computeArcadePower,
  computeRankTier,
  computeWinRate,
  formatRankDisplay,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';
import { normalizeSkyGardenLeaderboard } from '@/lib/minigame/skygarden/leaderboardAdapter';
import { normalizeUnoLeaderboardPayload } from '@/lib/minigame/uno/backendAdapter';

describe('Canonical 7-Tier ELO Rank System & Arcade Power Formula', () => {
  it('maps exact ELO boundaries across all 7 Vietnamese tiers with 1:1 progress percentages', () => {
    const bronze = computeRankTier(900);
    assert.equal(bronze.id, 'bronze');
    assert.equal(bronze.labelVi, 'Đồng');
    assert.equal(bronze.minElo, 0);
    assert.equal(bronze.nextTierElo, 1150);
    assert.equal(bronze.progressPct, Math.floor((900 * 100) / 1150));

    const silver = computeRankTier(1200);
    assert.equal(silver.id, 'silver');
    assert.equal(silver.labelVi, 'Bạc');
    assert.equal(silver.minElo, 1150);
    assert.equal(silver.nextTierElo, 1300);
    assert.equal(silver.progressPct, 33);

    const gold = computeRankTier(1300);
    assert.equal(gold.id, 'gold');
    assert.equal(gold.labelVi, 'Vàng');
    assert.equal(gold.progressPct, 0);

    const platinum = computeRankTier(1450);
    assert.equal(platinum.id, 'platinum');
    assert.equal(platinum.labelVi, 'Bạch Kim');

    const diamond = computeRankTier(1600);
    assert.equal(diamond.id, 'diamond');
    assert.equal(diamond.labelVi, 'Kim Cương');
    assert.equal(diamond.nextTierElo, 1800);

    const master = computeRankTier(1999);
    assert.equal(master.id, 'master');
    assert.equal(master.labelVi, 'Cao Thủ');
    assert.equal(master.progressPct, 99);

    const challenger = computeRankTier(2000);
    assert.equal(challenger.id, 'challenger');
    assert.equal(challenger.labelVi, 'Thách Đấu');
    assert.equal(challenger.nextTierElo, null);
    assert.equal(challenger.progressPct, 100);
  });

  it('enforces Rank 0 display rule, winRate math, and exact Arcade Power formula', () => {
    assert.equal(formatRankDisplay(0), 'Chưa xếp hạng');
    assert.equal(formatRankDisplay(-1), 'Chưa xếp hạng');
    assert.equal(formatRankDisplay(7), '#7');

    assert.equal(computeWinRate(0, 0), 0);
    assert.equal(computeWinRate(3, 4), 75);

    const power = computeArcadePower([1200, 1500, 1800], 10);
    assert.equal(power.avgElo, 1500);
    assert.equal(power.bestElo, 1800);
    assert.equal(
      power.arcadePower,
      Math.round(1500 * 0.65 + 1800 * 0.35) + 2 * 45 + 20,
    );

    const fallbackTier = normalizeRankTier({ id: 'invalid' }, 1525);
    assert.equal(fallbackTier.id, 'platinum');
  });
});

describe('Global Arcade Hall of Fame & All 8 Per-Game Leaderboard Adapters', () => {
  it('normalizes global arcade leaderboard and 8-game profile ranks cleanly', () => {
    const lb = normalizeArcadeLeaderboardPayload(
      {
        total: 42,
        limit: 25,
        offset: 0,
        entries: [
          {
            rank: 1,
            playerType: 'user',
            playerId: 'u1',
            displayName: 'ArcadeKing',
            arcadePower: 1850,
            avgElo: 1620,
            bestElo: 1820,
            peakElo: 1900,
            totalMatches: 40,
            totalWins: 28,
            totalLosses: 12,
            gamesPlayedCount: 4,
            bestGame: 'kittens',
            games: {
              kittens: { elo: 1820, matches: 15, wins: 12 },
              uno: { elo: 1550, matches: 10, wins: 7 },
            },
          },
        ],
        myEntry: {
          rank: 0,
          playerType: 'guest',
          playerId: 'g1',
          displayName: 'GuestUnranked',
          arcadePower: 1200,
          avgElo: 1200,
          bestElo: 1200,
          totalMatches: 0,
          totalWins: 0,
        },
      },
      {
        filter: 'all',
        sort: 'arcade_power',
        game: 'all',
        search: '',
        limit: 25,
        offset: 0,
      },
    );

    assert.equal(lb.total, 42);
    assert.equal(lb.entries[0].rankTier.id, 'master');
    assert.equal(lb.entries[0].winRate, 70);
    assert.equal(lb.entries[0].games.kittens?.rankTier.id, 'master');
    assert.equal(lb.myEntry?.rank, 0);

    const profile = normalizeArcadeProfileRanksPayload({
      totalArcadePlayers: 42,
      overall: {
        rank: 5,
        playerType: 'user',
        playerId: 'u2',
        displayName: 'Hero',
        arcadePower: 1520,
        avgElo: 1410,
        bestElo: 1550,
        totalMatches: 12,
        totalWins: 8,
        gamesPlayedCount: 3,
        bestGame: 'gunny',
      },
      games: {
        gunny: {
          ranked: true,
          rank: 3,
          totalPlayers: 19,
          elo: 1550,
          peakElo: 1610,
          matches: 6,
          wins: 5,
          losses: 1,
          bestStreak: 4,
        },
      },
    });

    assert.equal(profile.totalArcadePlayers, 42);
    assert.equal(profile.overall?.rank, 5);
    assert.equal(profile.games.gunny.rank, 3);
    assert.equal(profile.games.gunny.rankTier.id, 'platinum');
    assert.equal(profile.games.ludo.ranked, false);
    assert.equal(profile.games.ludo.rank, 0);
    assert.equal(profile.games.baucua.ranked, false);
    assert.equal(profile.games.baucua.rank, 0);
    assert.equal(profile.games.skygarden.ranked, false);
    assert.equal(profile.games.skygarden.rank, 0);
  });

  it('keeps myEntry.rank === 0 when unranked and fills rankTier + default 1200 ELO across all 8 adapters', () => {
    const monopoly = normalizeLeaderboardPayload(
      {
        entries: [{ playerId: 'u1', displayName: 'TyPhu', elo: 1650, wins: 8, gamesPlayed: 10 }],
        myEntry: { rank: 0, playerId: 'g1', displayName: 'NewGuest', elo: 1200, wins: 0, gamesPlayed: 0 },
      },
      { filter: 'all', ruleMode: 'official', sort: 'elo', limit: 25, offset: 0 },
    );
    assert.equal(monopoly.entries[0].rankTier?.id, 'diamond');
    assert.equal(monopoly.myEntry?.rank, 0);

    const gunny = normalizeGunnyLeaderboardPayload(
      {
        entries: [{ playerId: 'u1', displayName: 'XaThu', eloRating: 1350, wins: 5, gamesPlayed: 10, totalKills: 9 }],
        myEntry: { rank: 0, playerId: 'g1', displayName: 'GuestG', eloRating: 1200, wins: 0, gamesPlayed: 0 },
      },
      { filter: 'all', sort: 'elo', limit: 25, offset: 0 },
    );
    assert.equal(gunny.entries[0].rankTier?.id, 'gold');
    assert.equal(gunny.entries[0].winRate, 50);
    assert.equal(gunny.entries[0].totalKills, 9);
    assert.equal(gunny.myEntry?.rank, 0);

    const uno = normalizeUnoLeaderboardPayload(
      {
        entries: [{ playerId: 'u1', displayName: 'UnoPro', eloRating: 1850, wins: 6, matchesPlayed: 8 }],
        myEntry: { rank: 0, playerId: 'g1', displayName: 'GuestU', eloRating: 1200, wins: 0, matchesPlayed: 0 },
      },
      { mode: 'all', filter: 'all', limit: 25, offset: 0 },
    );
    assert.equal(uno.entries[0].rankTier?.id, 'master');
    assert.equal(uno.entries[0].winRate, 75);
    assert.equal(uno.myEntry?.rank, 0);

    const kittens = normalizeKittensLeaderboardPayload(
      {
        entries: [{ playerId: 'u1', displayName: 'CatKing', eloRating: 2100, wins: 9, matchesPlayed: 10 }],
        myEntry: { rank: 0, playerId: 'g1', displayName: 'GuestK', eloRating: 1200, wins: 0, matchesPlayed: 0 },
      },
      { mode: 'all', filter: 'all', limit: 25, offset: 0 },
    );
    assert.equal(kittens.entries[0].rankTier?.id, 'challenger');
    assert.equal(kittens.entries[0].winRate, 90);
    assert.equal(kittens.myEntry?.rank, 0);

    const bomber = normalizeBomberLeaderboard({
      entries: [{ playerId: 'u1', displayName: 'BomberAce', wins: 4, matchesPlayed: 5 }],
      myEntry: { playerId: 'g1', displayName: 'GuestB', wins: 0, matchesPlayed: 0 },
    });
    assert.equal(bomber.entries[0].eloRating, 1200);
    assert.equal(bomber.entries[0].rankTier?.id, 'silver');
    assert.equal(bomber.entries[0].winRate, 80);
    assert.equal(bomber.myEntry?.rank, 0);

    const ludo = normalizeLudoLeaderboard({
      entries: [{ playerId: 'u1', displayName: 'KySi', eloRating: 1480, wins: 3, matchesPlayed: 6, classicVnWins: 2, turboArcadeWins: 1 }],
      myEntry: { playerId: 'g1', displayName: 'GuestL', wins: 0, matchesPlayed: 0 },
    });
    assert.equal(ludo.entries[0].rankTier?.id, 'platinum');
    assert.equal(ludo.entries[0].classicVnWins, 2);
    assert.equal(ludo.entries[0].turboArcadeWins, 1);
    assert.equal(ludo.myEntry?.rank, 0);

    const baucua = normalizeBauCuaLeaderboard({
      entries: [
        {
          playerId: 'u1',
          displayName: 'DaiGiaTet',
          eloRating: 1640,
          wins: 7,
          gamesPlayed: 10,
          bestCoins: 4200,
          tripleHits: 3,
          jackpotsWon: 1,
        },
      ],
      myEntry: {
        playerId: 'g1',
        displayName: 'GuestBC',
        wins: 0,
        gamesPlayed: 0,
      },
    });
    assert.equal(baucua.entries[0].rankTier?.id, 'diamond');
    assert.equal(baucua.entries[0].bestCoins, 4200);
    assert.equal(baucua.entries[0].tripleHits, 3);
    assert.equal(baucua.myEntry?.rank, 0);

    const skygarden = normalizeSkyGardenLeaderboard({
      entries: [
        {
          playerId: 'u1',
          displayName: 'TienMay',
          eloRating: 1710,
          wins: 8,
          gamesPlayed: 10,
          bestProsperity: 9800,
          hybridsBred: 6,
          airshipsLaunched: 4,
        },
      ],
      myEntry: {
        playerId: 'g1',
        displayName: 'GuestSG',
        wins: 0,
        gamesPlayed: 0,
      },
    });
    assert.equal(skygarden.entries[0].rankTier?.id, 'diamond');
    assert.equal(skygarden.entries[0].bestProsperity, 9800);
    assert.equal(skygarden.entries[0].hybridsBred, 6);
    assert.equal(skygarden.myEntry?.rank, 0);
  });
});
