import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { FALLBACK_MOBILE_RELEASE } from '@/lib/mobile-app/release';

import {
  cacheRelease,
  formatMegabytes,
  isAndroid,
  isAppleMobile,
  markReleaseSeen,
  readCachedRelease,
  readSeenVersionCode,
  RELEASE_RECHECK_MS,
  shouldAnnounceRelease,
  toReleaseNotice,
} from './release-notice';

const DAY_MS = 24 * 60 * 60_000;
const NOW = Date.parse('2027-01-02T00:00:00Z');

describe('new app version notice', () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => items.get(key) ?? null,
          setItem: (key: string, value: string) => items.set(key, value),
        },
      },
    });
  });

  it('announces a version once, and again only for a newer one', () => {
    const release = { versionCode: 20, publishedAt: '2027-01-01T16:00:00Z' };
    assert.equal(
      shouldAnnounceRelease(release, readSeenVersionCode(), NOW),
      true,
    );
    markReleaseSeen(20);
    markReleaseSeen(19);
    assert.equal(readSeenVersionCode(), 20);
    assert.equal(shouldAnnounceRelease(release, 20, NOW), false);
    assert.equal(
      shouldAnnounceRelease({ ...release, versionCode: 21 }, 20, NOW),
      true,
    );
  });

  it('does not call a month-old version new', () => {
    const publishedAt = new Date(NOW - 31 * DAY_MS).toISOString();
    assert.equal(
      shouldAnnounceRelease({ versionCode: 20, publishedAt }, 0, NOW),
      false,
    );
  });

  it('is meant for Android and desktop, never for iPhone or iPad', () => {
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605';
    assert.equal(isAppleMobile('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)'), true);
    assert.equal(isAppleMobile(ipad, 5), true);
    assert.equal(isAppleMobile(ipad, 0), false);
    assert.equal(isAndroid('Mozilla/5.0 (Linux; Android 15; Pixel 9)'), true);
  });

  it('reuses the last answer for half an hour', () => {
    const notice = toReleaseNotice(FALLBACK_MOBILE_RELEASE);
    assert.equal(notice.highlight, FALLBACK_MOBILE_RELEASE.changelog.vi[0]);
    cacheRelease(notice, NOW);
    assert.deepEqual(readCachedRelease(NOW + 60_000), notice);
    assert.equal(readCachedRelease(NOW + RELEASE_RECHECK_MS), null);
    assert.equal(formatMegabytes(10_464_190), '10,0 MB');
  });
});
