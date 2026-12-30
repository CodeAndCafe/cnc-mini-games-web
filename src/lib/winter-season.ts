export const WINTER_SNOW_START_MONTH = 12;
export const WINTER_SNOW_START_DAY = 10;
export const WINTER_SNOW_END_MONTH = 1;
export const WINTER_SNOW_END_DAY = 6;

const MAX_MIDNIGHT_DELAY_MS = 24 * 60 * 60 * 1000;
const MIN_MIDNIGHT_DELAY_MS = 1_000;

/**
 * Snowfall is currently disabled on Web. Kept as a central feature flag so
 * existing localStorage snowfall preferences never mount the Web canvas or
 * header toggle while disabled.
 */
export function isWinterSnowSeason(_date: Date = new Date()): boolean {
  return false;
}

/**
 * Milliseconds from `now` until the next local midnight (plus a 1s buffer).
 */
export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    return MAX_MIDNIGHT_DELAY_MS;
  }
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0,
  );
  const diff = nextMidnight.getTime() - now.getTime();
  return Math.max(MIN_MIDNIGHT_DELAY_MS, Math.min(MAX_MIDNIGHT_DELAY_MS, diff));
}
