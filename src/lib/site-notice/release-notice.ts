import type { IMobileAppRelease } from '@/lib/mobile-app/release';

export interface ReleaseNotice {
  versionName: string;
  versionCode: number;
  downloadUrl: string;
  sizeBytes: number;
  publishedAt: string;
  highlight: string;
}

const SEEN_KEY = 'cnc-app-release-seen';
const CACHE_KEY = 'cnc-app-release-latest';
const ANNOUNCE_FOR_MS = 30 * 24 * 60 * 60_000;

/** A tab that stays open asks again after this long. */
export const RELEASE_RECHECK_MS = 30 * 60_000;

function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked or full: the notice then shows again next time
  }
}

/** The app is Android only, so iPhone and iPad visitors never see the notice. */
export function isAppleMobile(userAgent: string, maxTouchPoints = 0): boolean {
  return (
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
  );
}

export function isAndroid(userAgent: string): boolean {
  return /Android/i.test(userAgent);
}

export function toReleaseNotice(release: IMobileAppRelease): ReleaseNotice {
  return {
    versionName: release.versionName,
    versionCode: release.versionCode,
    downloadUrl: release.downloadUrl,
    sizeBytes: release.sizeBytes,
    publishedAt: release.publishedAt,
    highlight: release.changelog.vi[0] ?? '',
  };
}

export function shouldAnnounceRelease(
  release: Pick<ReleaseNotice, 'versionCode' | 'publishedAt'>,
  seenVersionCode: number,
  now: number,
): boolean {
  if (release.versionCode <= seenVersionCode) return false;
  const publishedMs = Date.parse(release.publishedAt);
  return Number.isNaN(publishedMs) || now - publishedMs < ANNOUNCE_FOR_MS;
}

export function readSeenVersionCode(): number {
  const value = Number(readItem(SEEN_KEY));
  return Number.isFinite(value) ? value : 0;
}

export function markReleaseSeen(versionCode: number): void {
  if (versionCode > readSeenVersionCode()) {
    writeItem(SEEN_KEY, String(versionCode));
  }
}

export function readCachedRelease(now: number): ReleaseNotice | null {
  try {
    const entry = JSON.parse(readItem(CACHE_KEY) ?? 'null') as {
      at: number;
      release: ReleaseNotice;
    } | null;
    if (!entry) return null;
    const age = now - entry.at;
    if (!(age >= 0 && age < RELEASE_RECHECK_MS)) return null;
    const { release } = entry;
    return release.versionCode > 0 &&
      release.versionName &&
      release.downloadUrl.startsWith('https://')
      ? release
      : null;
  } catch {
    return null;
  }
}

export function cacheRelease(release: ReleaseNotice, now: number): void {
  writeItem(CACHE_KEY, JSON.stringify({ at: now, release }));
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
