import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { computeRankTier } from '@/lib/minigame/shared/rankTier';
import {
  isWinterSnowSeason,
  msUntilNextLocalMidnight,
} from '@/lib/winter-season';

import {
  LeaderboardEmptyOrSkeleton,
  LeaderboardPodium,
  LeaderboardRankedList,
  RankTierBadge,
} from '@/components/minigame/shared/LeaderboardPrimitives';
import {
  isArcadeArenaSuppressed,
  shouldDrawSnowfallFrame,
  SNOWFALL_MIN_FRAME_INTERVAL_MS,
  SNOWFALL_SCROLL_PAUSE_MS,
  SNOWFALL_TARGET_FPS,
} from '@/components/winter-snowfall-throttle';

import {
  SNOWFALL_STORAGE_KEY,
  ThemeProvider,
  useTheme,
} from '@/providers/theme-provider';

function ThemeProbe() {
  const { isWinterSeason, snowfallEnabled } = useTheme();
  return React.createElement(
    'span',
    { 'data-winter': String(isWinterSeason), 'data-snow': String(snowfallEnabled) },
    isWinterSeason ? 'snow-on' : 'snow-hidden',
  );
}

describe('WinterSnowfall hidden on Web, 30fps throttling, arena guard, and Light Mode tokens', () => {
  it('hides snowfall on Web across all months and defaults ThemeProvider snowfall off', () => {
    assert.equal(isWinterSnowSeason(new Date(2026, 0, 15)), false);
    assert.equal(isWinterSnowSeason(new Date(2026, 5, 20)), false);
    assert.equal(isWinterSnowSeason(new Date(2026, 11, 30)), false);
    assert.equal(isWinterSnowSeason(new Date('invalid')), false);
    assert.ok(msUntilNextLocalMidnight(new Date(2026, 11, 30, 12, 0, 0)) > 0);
    assert.equal(SNOWFALL_STORAGE_KEY, 'snowfallEnabled');

    const probeHtml = renderToStaticMarkup(
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(ThemeProbe),
      ),
    );
    assert.ok(probeHtml.includes('data-winter="false"'));
    assert.ok(probeHtml.includes('data-snow="false"'));
    assert.ok(probeHtml.includes('snow-hidden'));
  });

  it('throttles frames to ~30fps and pauses drawing during active scroll', () => {
    assert.equal(SNOWFALL_TARGET_FPS, 30);
    assert.ok(
      SNOWFALL_MIN_FRAME_INTERVAL_MS >= 30 &&
        SNOWFALL_MIN_FRAME_INTERVAL_MS <= 33.4,
    );

    let drawnFrames = 0;
    let lastDraw = 0;
    for (let i = 0; i < 60; i += 1) {
      const now = 1000 + i * 16.6667;
      if (shouldDrawSnowfallFrame(now, lastDraw, 0)) {
        drawnFrames += 1;
        lastDraw = now;
      }
    }
    assert.ok(drawnFrames >= 28 && drawnFrames <= 32, `got ${drawnFrames} fps`);

    const scrollStart = 2000;
    const scrollingUntil = scrollStart + SNOWFALL_SCROLL_PAUSE_MS;
    assert.equal(
      shouldDrawSnowfallFrame(scrollStart + 16, 1900, scrollingUntil),
      false,
    );
    assert.equal(
      shouldDrawSnowfallFrame(scrollingUntil - 1, 1900, scrollingUntil),
      false,
    );
    assert.equal(
      shouldDrawSnowfallFrame(scrollingUntil, 1900, scrollingUntil),
      true,
    );
  });

  it('suppresses snowfall while any live Mini-Game arena sets data-arcade-arena="on"', () => {
    const activeDoc = {
      documentElement: {
        getAttribute: (name: string) =>
          name === 'data-arcade-arena' ? 'on' : null,
      },
    } as unknown as Document;
    const idleDoc = {
      documentElement: {
        getAttribute: () => null,
      },
    } as unknown as Document;

    assert.equal(isArcadeArenaSuppressed(activeDoc), true);
    assert.equal(isArcadeArenaSuppressed(idleDoc), false);
    assert.equal(isArcadeArenaSuppressed(null), false);
  });

  it('wires WinterSnowfall light-mode sprites, reduced-motion, header toggle, and distinct Light Mode tokens', () => {
    const root = process.cwd();
    const snowSrc = fs.readFileSync(
      path.join(root, 'src/components/WinterSnowfall.tsx'),
      'utf8',
    );
    assert.equal(snowSrc.includes('prefers-reduced-motion: reduce'), true);
    assert.equal(snowSrc.includes('data-arcade-arena'), true);
    assert.equal(snowSrc.includes('createLightPearlSprite'), true);
    assert.equal(snowSrc.includes('rgba(64, 118, 186, 0.94)'), true);
    assert.equal(snowSrc.includes('pointer-events-none fixed inset-0 z-[5]'), true);
    assert.equal(/[\u2013\u2014]/.test(snowSrc), false);

    const providersSrc = fs.readFileSync(
      path.join(root, 'src/providers/providers.tsx'),
      'utf8',
    );
    assert.equal(
      providersSrc.includes('{isWinterSnowSeason() ? <WinterSnowfallGate /> : null}'),
      true,
    );

    const themeSrc = fs.readFileSync(
      path.join(root, 'src/providers/theme-provider.tsx'),
      'utf8',
    );
    assert.equal(themeSrc.includes('defaultSnowfallEnabled = false'), true);

    const shellSrc = fs.readFileSync(
      path.join(root, 'src/components/ArcadeShellLayout.tsx'),
      'utf8',
    );
    assert.equal(shellSrc.includes('{isWinterSeason ? ('), true);
    assert.equal(shellSrc.includes('Snowflake'), true);
    assert.equal(shellSrc.includes('setSnowfallEnabled'), true);

    const tokensCss = fs.readFileSync(
      path.join(root, 'src/styles/tokens.css'),
      'utf8',
    );
    assert.equal(tokensCss.includes('--surface-card: #ffffff;'), true);
    assert.equal(tokensCss.includes('--surface-elevated: #f3f4f8;'), true);
  });

  it('renders responsive Olympic podium, dual mobile cards + desktop table, and light-mode visible skeletons', () => {
    const tierGold = computeRankTier(1380);
    const podiumHtml = renderToStaticMarkup(
      React.createElement(LeaderboardPodium, {
        accent: 'amber',
        items: [
          {
            key: 'u-1',
            rank: 1,
            displayName: 'TopOne',
            playerType: 'user',
            rankTier: tierGold,
            stats: [
              { label: 'ELO', value: '1500' },
              { label: 'Thắng', value: '20' },
              { label: 'Tỷ Lệ', value: '80%' },
            ],
          },
          {
            key: 'u-2',
            rank: 2,
            displayName: 'TopTwo',
            playerType: 'guest',
            rankTier: tierGold,
            stats: [
              { label: 'ELO', value: '1420' },
              { label: 'Thắng', value: '15' },
              { label: 'Tỷ Lệ', value: '75%' },
            ],
          },
          {
            key: 'u-3',
            rank: 3,
            displayName: 'TopThree',
            playerType: 'user',
            rankTier: tierGold,
            stats: [
              { label: 'ELO', value: '1390' },
              { label: 'Thắng', value: '12' },
              { label: 'Tỷ Lệ', value: '70%' },
            ],
          },
        ],
      }),
    );
    assert.ok(podiumHtml.includes('col-span-2 md:col-span-1 md:order-2'));
    assert.ok(podiumHtml.includes('Hạng #1'));
    assert.ok(podiumHtml.includes('TopOne'));

    const rankedHtml = renderToStaticMarkup(
      React.createElement(LeaderboardRankedList, {
        accent: 'emerald',
        playerColumnLabel: 'Người Chơi',
        sectionBadge: 'Hạng #4 trở đi',
        columns: [{ key: 'elo', label: 'ELO' }],
        rows: [
          {
            key: 'u-4',
            rank: 4,
            displayName: 'RunnerFour',
            playerType: 'user',
            rankTier: tierGold,
            isMe: true,
            primaryMetric: { label: 'ELO', value: '1360' },
            mobileMetrics: [{ label: 'Thắng', value: '10' }],
            cells: { elo: '1360' },
          },
        ],
        total: 4,
        limit: 25,
        offset: 0,
        loading: false,
        onOffsetChange: () => undefined,
      }),
    );
    assert.ok(rankedHtml.includes('Hạng #4 trở đi'));
    assert.ok(rankedHtml.includes('md:hidden'));
    assert.ok(rankedHtml.includes('hidden overflow-x-auto md:block'));
    assert.ok(rankedHtml.includes('border-l-4'));
    assert.ok(rankedHtml.includes('RunnerFour'));

    const skeletonHtml = renderToStaticMarkup(
      React.createElement(LeaderboardEmptyOrSkeleton, {
        loading: true,
        offline: false,
        offlineTitle: 'Offline',
        offlineHint: 'Offline hint',
        emptyTitle: 'Empty',
        emptyHint: 'Empty hint',
        accent: 'amber',
      }),
    );
    assert.ok(skeletonHtml.includes('bg-slate-200/80'));

    const progressHtml = renderToStaticMarkup(
      React.createElement(RankTierBadge, {
        tier: tierGold,
        showProgress: true,
        currentElo: 1380,
      }),
    );
    assert.ok(progressHtml.includes('bg-slate-200/90'));
  });
});
