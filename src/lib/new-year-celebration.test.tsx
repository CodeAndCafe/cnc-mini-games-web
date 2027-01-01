import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  computeYearTransition,
  createNewYearCelebrationController,
  getNewYearCopyVi,
  getNewYearSeenStorageKey,
  hasSeenNewYearCelebration,
  isNewYearsDay,
  MANUAL_DISMISS_EXIT_MS,
  markNewYearCelebrationSeen,
  type NewYearCelebrationStage,
  type NewYearTimerHost,
  type NewYearVisualStage,
  NORMAL_NEW_YEAR_SCHEDULE,
  parsePreviewNewYearParam,
  REDUCED_MOTION_NEW_YEAR_SCHEDULE,
  resolveNewYearCelebrationTrigger,
} from '@/lib/new-year-celebration';

import {
  NewYearCelebrationOverlay,
  NewYearCelebrationView,
} from '@/components/new-year/NewYearCelebrationOverlay';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem'> {
  private readonly store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  size(): number {
    return this.store.size;
  }
}

class FakeTimerScheduler {
  nowMs = 0;
  private nextId = 1;
  private readonly queue = new Map<number, { fireAt: number; fn: () => void }>();

  readonly host: NewYearTimerHost = {
    setTimeout: (fn, ms) => {
      const id = this.nextId;
      this.nextId += 1;
      this.queue.set(id, { fireAt: this.nowMs + Math.max(0, ms), fn });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout: (rawId) => {
      this.queue.delete(rawId as unknown as number);
    },
  };

  pendingCount(): number {
    return this.queue.size;
  }

  advanceBy(deltaMs: number): void {
    const target = this.nowMs + deltaMs;
    let hasMore = true;
    while (hasMore) {
      let nextEntry: [number, { fireAt: number; fn: () => void }] | null = null;
      this.queue.forEach((task, id) => {
        if (task.fireAt <= target) {
          if (!nextEntry || task.fireAt < nextEntry[1].fireAt) {
            nextEntry = [id, task];
          }
        }
      });
      if (!nextEntry) {
        hasMore = false;
        this.nowMs = target;
        return;
      }
      const [id, task] = nextEntry as [
        number,
        { fireAt: number; fn: () => void },
      ];
      this.queue.delete(id);
      this.nowMs = task.fireAt;
      task.fn();
    }
  }
}

describe('Annual January 1st New Year Trigger & Dynamic Digit Transitions', () => {
  it('matches January 1st strictly in client local time across years and stays silent on Dec 31 / Jan 2', () => {
    assert.equal(isNewYearsDay(new Date(2027, 0, 1, 0, 0, 0)), true);
    assert.equal(isNewYearsDay(new Date(2027, 0, 1, 23, 59, 59)), true);
    assert.equal(isNewYearsDay(new Date(2028, 0, 1, 12, 0, 0)), true);
    assert.equal(isNewYearsDay(new Date(2030, 0, 1, 8, 30, 0)), true);

    assert.equal(isNewYearsDay(new Date(2026, 11, 31, 23, 59, 59)), false);
    assert.equal(isNewYearsDay(new Date(2027, 0, 2, 0, 0, 0)), false);
    assert.equal(isNewYearsDay(new Date(2027, 1, 1, 12, 0, 0)), false);
    assert.equal(isNewYearsDay(new Date('invalid')), false);
  });

  it('dynamically computes single-digit and multi-digit rollovers (2026->2027, 2027->2028, 2029->2030, 2099->2100)', () => {
    const t2027 = computeYearTransition(2027);
    assert.equal(t2027.oldYear, 2026);
    assert.equal(t2027.newYear, 2027);
    assert.deepEqual(
      t2027.digits.map((d) => `${d.oldDigit}->${d.newDigit}:${d.changed}`),
      ['2->2:false', '0->0:false', '2->2:false', '6->7:true'],
    );

    const t2028 = computeYearTransition(2028);
    assert.equal(t2028.oldYear, 2027);
    assert.deepEqual(
      t2028.digits.map((d) => d.changed),
      [false, false, false, true],
    );

    const t2030 = computeYearTransition(2030);
    assert.equal(t2030.oldYear, 2029);
    assert.deepEqual(
      t2030.digits.map((d) => `${d.oldDigit}->${d.newDigit}:${d.changed}`),
      ['2->2:false', '0->0:false', '2->3:true', '9->0:true'],
    );

    const t2100 = computeYearTransition(2100);
    assert.equal(t2100.oldYear, 2099);
    assert.deepEqual(
      t2100.digits.map((d) => d.changed),
      [false, true, true, true],
    );
  });

  it('persists seen flag once per year and automatically re-triggers on next year Jan 1', () => {
    const storage = new MemoryStorage();
    const jan1_2027 = new Date(2027, 0, 1, 9, 0, 0);
    const jan1_2028 = new Date(2028, 0, 1, 0, 5, 0);
    const dec31_2026 = new Date(2026, 11, 31, 23, 55, 0);

    // Dec 31 does not trigger
    const decRes = resolveNewYearCelebrationTrigger({
      now: dec31_2026,
      storage,
    });
    assert.equal(decRes.shouldShow, false);

    // First visit on Jan 1, 2027 triggers
    const first2027 = resolveNewYearCelebrationTrigger({
      now: jan1_2027,
      storage,
    });
    assert.deepEqual(first2027, {
      shouldShow: true,
      newYear: 2027,
      isPreview: false,
      storageKey: 'cnc_new_year_celebration_seen_2027',
    });

    // Marking seen prevents replay on reload on Jan 1, 2027
    assert.equal(markNewYearCelebrationSeen(2027, storage), true);
    assert.equal(hasSeenNewYearCelebration(2027, storage), true);
    const second2027 = resolveNewYearCelebrationTrigger({
      now: jan1_2027,
      storage,
    });
    assert.equal(second2027.shouldShow, false);

    // Next year Jan 1, 2028 automatically triggers again with its own storage key
    const first2028 = resolveNewYearCelebrationTrigger({
      now: jan1_2028,
      storage,
    });
    assert.deepEqual(first2028, {
      shouldShow: true,
      newYear: 2028,
      isPreview: false,
      storageKey: 'cnc_new_year_celebration_seen_2028',
    });

    // Resilient against throwing private-mode localStorage
    const brokenStorage: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: () => {
        throw new Error('QuotaExceededError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    assert.equal(hasSeenNewYearCelebration(2027, brokenStorage), false);
    assert.equal(markNewYearCelebrationSeen(2027, brokenStorage), false);
  });

  it('supports QA ?previewNewYear=1 and ?previewNewYear=YYYY without touching localStorage', () => {
    const storage = new MemoryStorage();
    const dec31_2026 = new Date(2026, 11, 31, 18, 0, 0);
    const jan1_2027 = new Date(2027, 0, 1, 10, 0, 0);

    // In December, ?previewNewYear=1 previews currentYear -> currentYear + 1
    assert.equal(parsePreviewNewYearParam('?previewNewYear=1', dec31_2026), 2027);
    // On Jan 1, ?previewNewYear=1 previews (currentYear - 1) -> currentYear
    assert.equal(parsePreviewNewYearParam('?previewNewYear=1', jan1_2027), 2027);
    // Explicit year 2000..2999 works on any date
    assert.equal(
      parsePreviewNewYearParam('?foo=bar&previewNewYear=2030', dec31_2026),
      2030,
    );
    // Invalid query params are rejected cleanly
    assert.equal(parsePreviewNewYearParam('?previewNewYear=1999', dec31_2026), null);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=3000', dec31_2026), null);
    assert.equal(parsePreviewNewYearParam('?previewNewYear=abc', dec31_2026), null);

    // Preview bypasses already-seen flag and never reads/writes storage
    markNewYearCelebrationSeen(2027, storage);
    const previewRes = resolveNewYearCelebrationTrigger({
      now: dec31_2026,
      search: '?previewNewYear=2027',
      storage,
    });
    assert.deepEqual(previewRes, {
      shouldShow: true,
      newYear: 2027,
      isPreview: true,
      storageKey: null,
    });

    const forceRes = resolveNewYearCelebrationTrigger({
      now: dec31_2026,
      forcePreviewYear: 2030,
      storage,
    });
    assert.deepEqual(forceRes, {
      shouldShow: true,
      newYear: 2030,
      isPreview: true,
      storageKey: null,
    });
  });
});

describe('New Year Choreography Lifecycle, Dismiss & Reduced Motion', () => {
  it('runs enter -> sweep -> roll -> celebrate -> exit -> auto-unmount cleanly and marks seen', () => {
    const scheduler = new FakeTimerScheduler();
    const storage = new MemoryStorage();
    const stages: NewYearCelebrationStage[] = [];
    let finishedCount = 0;

    const controller = createNewYearCelebrationController({
      newYear: 2027,
      isPreview: false,
      reducedMotion: false,
      storage,
      timers: scheduler.host,
      onStageChange: (s) => stages.push(s),
      onFinish: () => {
        finishedCount += 1;
      },
    });

    controller.start();
    assert.deepEqual(stages, ['enter']);
    // Marked seen immediately upon start so reload won't replay
    assert.equal(storage.getItem(getNewYearSeenStorageKey(2027)), '1');

    scheduler.advanceBy(NORMAL_NEW_YEAR_SCHEDULE.sweepMs);
    assert.equal(controller.getStage(), 'sweep');

    scheduler.advanceBy(
      NORMAL_NEW_YEAR_SCHEDULE.rollMs - NORMAL_NEW_YEAR_SCHEDULE.sweepMs,
    );
    assert.equal(controller.getStage(), 'roll');

    scheduler.advanceBy(
      NORMAL_NEW_YEAR_SCHEDULE.celebrateMs - NORMAL_NEW_YEAR_SCHEDULE.rollMs,
    );
    assert.equal(controller.getStage(), 'celebrate');

    scheduler.advanceBy(
      NORMAL_NEW_YEAR_SCHEDULE.exitMs - NORMAL_NEW_YEAR_SCHEDULE.celebrateMs,
    );
    assert.equal(controller.getStage(), 'exit');
    assert.equal(finishedCount, 0);

    scheduler.advanceBy(
      NORMAL_NEW_YEAR_SCHEDULE.totalMs - NORMAL_NEW_YEAR_SCHEDULE.exitMs,
    );
    assert.deepEqual(stages, ['enter', 'sweep', 'roll', 'celebrate', 'exit']);
    assert.equal(finishedCount, 1);
    assert.equal(controller.isFinished(), true);
    assert.equal(scheduler.pendingCount(), 0);
  });

  it('supports immediate Skip / Escape dismiss and cleans up all pending timers without leaking', () => {
    const scheduler = new FakeTimerScheduler();
    const storage = new MemoryStorage();
    const stages: NewYearCelebrationStage[] = [];
    let finished = false;

    const controller = createNewYearCelebrationController({
      newYear: 2027,
      isPreview: false,
      reducedMotion: false,
      storage,
      timers: scheduler.host,
      onStageChange: (s) => stages.push(s),
      onFinish: () => {
        finished = true;
      },
    });

    controller.start();
    scheduler.advanceBy(NORMAL_NEW_YEAR_SCHEDULE.sweepMs + 50);
    assert.equal(controller.getStage(), 'sweep');

    // User presses Escape or clicks "Bỏ qua"
    controller.dismiss();
    assert.equal(controller.getStage(), 'exit');
    assert.equal(finished, false);

    scheduler.advanceBy(MANUAL_DISMISS_EXIT_MS);
    assert.equal(finished, true);
    assert.equal(scheduler.pendingCount(), 0);
    assert.deepEqual(stages, ['enter', 'sweep', 'exit']);

    // Preview mode dismiss never writes to storage
    const previewStorage = new MemoryStorage();
    const previewController = createNewYearCelebrationController({
      newYear: 2030,
      isPreview: true,
      reducedMotion: false,
      storage: previewStorage,
      timers: scheduler.host,
      onStageChange: () => {},
      onFinish: () => {},
    });
    previewController.start();
    previewController.dismiss();
    scheduler.advanceBy(MANUAL_DISMISS_EXIT_MS);
    assert.equal(previewStorage.size(), 0);
  });

  it('respects prefers-reduced-motion with a single calm change and auto-unmount', () => {
    const scheduler = new FakeTimerScheduler();
    const stages: NewYearCelebrationStage[] = [];
    let finished = false;

    const controller = createNewYearCelebrationController({
      newYear: 2027,
      isPreview: true,
      reducedMotion: true,
      timers: scheduler.host,
      onStageChange: (s) => stages.push(s),
      onFinish: () => {
        finished = true;
      },
    });

    controller.start();
    assert.deepEqual(stages, ['enter']);
    scheduler.advanceBy(REDUCED_MOTION_NEW_YEAR_SCHEDULE.celebrateMs);
    assert.equal(controller.getStage(), 'celebrate');
    scheduler.advanceBy(
      REDUCED_MOTION_NEW_YEAR_SCHEDULE.totalMs -
        REDUCED_MOTION_NEW_YEAR_SCHEDULE.celebrateMs,
    );
    assert.deepEqual(stages, ['enter', 'celebrate', 'exit']);
    assert.equal(finished, true);
    assert.equal(scheduler.pendingCount(), 0);
  });

  it('never starts the timeline when it was skipped before the first frame', () => {
    const scheduler = new FakeTimerScheduler();
    const stages: NewYearCelebrationStage[] = [];
    const controller = createNewYearCelebrationController({
      newYear: 2027,
      isPreview: true,
      reducedMotion: false,
      timers: scheduler.host,
      onStageChange: (s) => stages.push(s),
      onFinish: () => {},
    });

    controller.dismiss();
    controller.start();
    scheduler.advanceBy(10_000);
    assert.deepEqual(stages, ['exit']);
    assert.equal(controller.isFinished(), true);
  });

  it('cancels every timer cleanly on dispose()', () => {
    const scheduler = new FakeTimerScheduler();
    let finished = false;
    const controller = createNewYearCelebrationController({
      newYear: 2027,
      isPreview: true,
      reducedMotion: false,
      timers: scheduler.host,
      onStageChange: () => {},
      onFinish: () => {
        finished = true;
      },
    });

    controller.start();
    assert.ok(scheduler.pendingCount() > 0);
    controller.dispose();
    assert.equal(scheduler.pendingCount(), 0);
    scheduler.advanceBy(10_000);
    assert.equal(finished, false);
  });
});

describe('New Year Overlay SSR Safety, Vietnamese Copy & Repo Invariants', () => {
  it('renders empty on SSR (zero hydration mismatch) and uses Vietnamese copy', () => {
    // Root overlay MUST render null on SSR even when given Jan 1 / forcePreviewYear
    const ssrHtml = renderToStaticMarkup(
      React.createElement(NewYearCelebrationOverlay, {
        now: new Date(2027, 0, 1, 0, 1, 0),
        forcePreviewYear: 2027,
      }),
    );
    assert.equal(ssrHtml, '');

    const copy = getNewYearCopyVi(2026, 2027);
    assert.equal(copy.farewell, 'Tạm biệt 2026');
    assert.equal(copy.welcome, 'Chào 2027');
    assert.equal(copy.greetingTitle, 'Chúc Mừng Năm Mới 2027');
    assert.equal(
      copy.greetingSubtitle,
      'Bùng nổ ván đấu mới cùng Code & Cafe Mini-Games',
    );
    assert.equal(copy.skipLabel, 'Bỏ qua');
  });

  const render = (
    newYear: number,
    stage: NewYearCelebrationStage,
    visualStage: NewYearVisualStage,
    reducedMotion = false,
  ) =>
    renderToStaticMarkup(
      React.createElement(NewYearCelebrationView, {
        transition: computeYearTransition(newYear),
        stage,
        visualStage,
        reducedMotion,
        onSkip: () => {},
      }),
    );
  const statusLines = (html: string) =>
    Array.from(
      html.matchAll(/class="cnc-ny-line [^"]*">([^<]*)</g),
      (match) => match[1],
    );
  /** Digits as text. The unchanged zero is drawn as the eclipse. */
  const shownDigits = (html: string) =>
    Array.from(
      html.matchAll(/class="cnc-ny-digit[^"]*">([^<]*)</g),
      (match) => match[1],
    ).join('');

  it('never puts two status lines or two digits of one window in the DOM together', () => {
    const expected: Array<[NewYearVisualStage, string[], string, string]> = [
      ['enter', ['Tạm biệt 2026'], '226', '0'],
      ['sweep', ['Tạm biệt 2026'], '226', '0'],
      ['roll', [], '227', '0'],
      ['celebrate', ['Chào 2027'], '227', '1'],
    ];

    for (const [visualStage, lines, digits, celebrated] of expected) {
      // While exiting the picture stays exactly as it was
      for (const stage of [visualStage, 'exit'] as const) {
        const html = render(2027, stage, visualStage);
        assert.deepEqual(statusLines(html), lines, `${stage}/${visualStage}`);
        assert.equal(shownDigits(html), digits, `${stage}/${visualStage}`);
        assert.ok(html.includes(`data-ny-stage="${stage}"`));
        assert.ok(html.includes(`data-ny-celebrated="${celebrated}"`));
        assert.equal(html.match(/cnc-ny-slot--eclipse/g)?.length, 1);
      }
    }

    const html = render(2027, 'celebrate', 'celebrate');
    assert.ok(html.includes('Chúc Mừng Năm Mới 2027'));
    assert.ok(
      html.includes('Bùng nổ ván đấu mới cùng Code &amp; Cafe Mini-Games'),
    );
    assert.ok(html.includes('Bỏ qua'));
  });

  it('changes several digits at once and only draws an unchanged zero as the eclipse', () => {
    const before = render(2030, 'sweep', 'sweep');
    assert.equal(before.match(/data-ny-changed="true"/g)?.length, 2);
    assert.equal(shownDigits(before), '229');
    const after = render(2030, 'roll', 'roll');
    assert.equal(shownDigits(after), '230');
    assert.equal(after.match(/cnc-ny-slot--eclipse/g)?.length, 1);
    assert.equal(shownDigits(render(2100, 'roll', 'roll')), '2100');
  });

  it('marks reduced motion and skips the sweep and roll states', () => {
    const html = render(2027, 'celebrate', 'celebrate', true);
    assert.ok(html.includes('data-ny-reduced-motion="1"'));
    assert.ok(html.includes('data-ny-swept="0"'));
    assert.ok(html.includes('data-ny-rolled="0"'));
    assert.deepEqual(statusLines(html), ['Chào 2027']);
  });

  it('verifies root mount, stylesheet import, <= 900 lines, and zero Unicode em/en-dashes', () => {
    const root = process.cwd();
    const files = [
      'src/lib/new-year-celebration.ts',
      'src/components/new-year/NewYearCelebrationOverlay.tsx',
      'src/styles/new-year-celebration.css',
    ];

    for (const rel of files) {
      const raw = fs.readFileSync(path.join(root, rel), 'utf8');
      const lines = raw.split(/\r?\n/).length;
      assert.ok(lines <= 900, `${rel} has ${lines} lines (must be <= 900)`);
      assert.equal(
        /[\u2013\u2014]/.test(raw),
        false,
        `${rel} must not contain Unicode em-dash or en-dash`,
      );
    }

    const css = fs.readFileSync(
      path.join(root, 'src/styles/new-year-celebration.css'),
      'utf8',
    );
    const images = Array.from(
      css.matchAll(/url\('(\/images\/new-year\/[^']+)'\)/g),
      (match) => match[1],
    );
    assert.equal(images.length, 2);
    for (const image of images) {
      assert.ok(fs.existsSync(path.join(root, 'public', image)), image);
    }

    const rootRouteSrc = fs.readFileSync(
      path.join(root, 'src/routes/__root.tsx'),
      'utf8',
    );
    assert.ok(rootRouteSrc.includes('<NewYearCelebrationOverlay />'));

    const appCssSrc = fs.readFileSync(
      path.join(root, 'src/styles/app.css'),
      'utf8',
    );
    assert.ok(appCssSrc.includes("./new-year-celebration.css'"));
  });
});
