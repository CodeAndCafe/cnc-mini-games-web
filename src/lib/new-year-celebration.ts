export const NEW_YEAR_SEEN_STORAGE_PREFIX = 'cnc_new_year_celebration_seen_';
export const NEW_YEAR_PREVIEW_QUERY_KEY = 'previewNewYear';
export const MIN_PREVIEW_YEAR = 2000;
export const MAX_PREVIEW_YEAR = 2999;

export type NewYearCelebrationStage =
  | 'enter'
  | 'sweep'
  | 'roll'
  | 'celebrate'
  | 'exit';

export interface YearDigitTransition {
  index: number;
  oldDigit: string;
  newDigit: string;
  changed: boolean;
}

export interface YearTransition {
  oldYear: number;
  newYear: number;
  digits: YearDigitTransition[];
}

export interface NewYearTriggerResolution {
  shouldShow: boolean;
  newYear: number | null;
  isPreview: boolean;
  storageKey: string | null;
}

export interface NewYearStageSchedule {
  enterMs: number;
  sweepMs: number;
  rollMs: number;
  celebrateMs: number;
  exitMs: number;
  totalMs: number;
}

export interface NewYearCopyVi {
  farewellPill: string;
  dateBadge: string;
  greetingTitle: string;
  greetingSubtitle: string;
  skipLabel: string;
  dialogAriaLabel: string;
}

export const NORMAL_NEW_YEAR_SCHEDULE: Readonly<NewYearStageSchedule> =
  Object.freeze({
    enterMs: 0,
    sweepMs: 850,
    rollMs: 1500,
    celebrateMs: 2950,
    exitMs: 4550,
    totalMs: 5200,
  });

export const REDUCED_MOTION_NEW_YEAR_SCHEDULE: Readonly<NewYearStageSchedule> =
  Object.freeze({
    enterMs: 0,
    sweepMs: 0,
    rollMs: 0,
    celebrateMs: 450,
    exitMs: 1850,
    totalMs: 2200,
  });

export const MANUAL_DISMISS_EXIT_MS = 320;
export const REDUCED_DISMISS_EXIT_MS = 160;

/**
 * Returns true when `date` falls on January 1st in the client's local timezone.
 */
export function isNewYearsDay(date: Date): boolean {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return false;
  }
  return date.getMonth() === 0 && date.getDate() === 1;
}

/**
 * Returns the per-year localStorage persistence key (e.g. `cnc_new_year_celebration_seen_2027`).
 */
export function getNewYearSeenStorageKey(newYear: number): string {
  return `${NEW_YEAR_SEEN_STORAGE_PREFIX}${Math.trunc(newYear)}`;
}

/**
 * Dynamically computes the transition from `(newYear - 1)` to `newYear`,
 * marking every digit position that changes (supports single-digit changes like
 * `2026 -> 2027` and multi-digit rollovers like `2029 -> 2030` or `2099 -> 2100`).
 */
export function computeYearTransition(newYear: number): YearTransition {
  const safeNewYear = Math.trunc(newYear);
  const oldYear = safeNewYear - 1;
  const oldStrRaw = String(oldYear);
  const newStrRaw = String(safeNewYear);
  const width = Math.max(oldStrRaw.length, newStrRaw.length, 4);
  const oldStr = oldStrRaw.padStart(width, '0');
  const newStr = newStrRaw.padStart(width, '0');

  const digits: YearDigitTransition[] = [];
  for (let i = 0; i < width; i += 1) {
    const oldDigit = oldStr[i];
    const newDigit = newStr[i];
    digits.push({
      index: i,
      oldDigit,
      newDigit,
      changed: oldDigit !== newDigit,
    });
  }

  return {
    oldYear,
    newYear: safeNewYear,
    digits,
  };
}

/**
 * Builds the ordered digit strip rendered inside the 3D mechanical odometer reel.
 * Always starts with `oldDigit`, spins forward through realistic intermediate digits,
 * and lands cleanly on `newDigit`.
 */
export function buildDigitRollSequence(
  oldDigit: string,
  newDigit: string,
  extraCycles = 1,
): string[] {
  const start = Number.parseInt(oldDigit, 10);
  const target = Number.parseInt(newDigit, 10);
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(target) ||
    start < 0 ||
    start > 9 ||
    target < 0 ||
    target > 9
  ) {
    return [oldDigit, newDigit];
  }

  const cycles = Math.max(0, Math.min(3, Math.trunc(extraCycles)));
  const forwardDelta = (target - start + 10) % 10;
  const totalSteps = cycles * 10 + (forwardDelta === 0 ? 10 : forwardDelta);
  const strip: string[] = [];
  for (let step = 0; step <= totalSteps; step += 1) {
    strip.push(String((start + step) % 10));
  }
  return strip;
}

export function isValidPreviewYear(year: unknown): year is number {
  return (
    typeof year === 'number' &&
    Number.isInteger(year) &&
    year >= MIN_PREVIEW_YEAR &&
    year <= MAX_PREVIEW_YEAR
  );
}

/**
 * Parses non-intrusive QA query parameters:
 * - `?previewNewYear=1` (or `true`): transitions `currentYear -> currentYear + 1`
 *   in December, or `(currentYear - 1) -> currentYear` otherwise (including Jan 1).
 * - `?previewNewYear=2027`: transitions `(year - 1) -> year` for any 4-digit year `2000..2999`.
 */
export function parsePreviewNewYearParam(
  search: string,
  now: Date = new Date(),
): number | null {
  if (!search || typeof search !== 'string') return null;
  const trimmed = search.trim();
  if (!trimmed) return null;

  let rawValue: string | null = null;
  try {
    const query = trimmed.startsWith('?') ? trimmed.slice(1) : trimmed;
    rawValue = new URLSearchParams(query).get(NEW_YEAR_PREVIEW_QUERY_KEY);
  } catch {
    return null;
  }

  if (!rawValue) return null;
  const normalized = rawValue.trim().toLowerCase();
  if (!normalized) return null;

  if (normalized === '1' || normalized === 'true') {
    const baseNow =
      now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
    const year =
      baseNow.getMonth() === 11
        ? baseNow.getFullYear() + 1
        : baseNow.getFullYear();
    return isValidPreviewYear(year) ? year : null;
  }

  if (/^\d{4}$/.test(normalized)) {
    const parsed = Number.parseInt(normalized, 10);
    return isValidPreviewYear(parsed) ? parsed : null;
  }

  return null;
}

function resolveDefaultStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function hasSeenNewYearCelebration(
  newYear: number,
  storage: Pick<Storage, 'getItem'> | null | undefined = resolveDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    return Boolean(storage.getItem(getNewYearSeenStorageKey(newYear)));
  } catch {
    return false;
  }
}

export function markNewYearCelebrationSeen(
  newYear: number,
  storage: Pick<Storage, 'setItem'> | null | undefined = resolveDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(getNewYearSeenStorageKey(newYear), '1');
    return true;
  } catch {
    return false;
  }
}

export interface ResolveTriggerOptions {
  now?: Date;
  search?: string;
  forcePreviewYear?: number;
  storage?: Pick<Storage, 'getItem'> | null;
}

/**
 * Evaluates whether the New Year celebration overlay should be displayed.
 * Preview modes (`forcePreviewYear` or `?previewNewYear=...`) NEVER read or mutate storage.
 */
export function resolveNewYearCelebrationTrigger(
  options: ResolveTriggerOptions = {},
): NewYearTriggerResolution {
  const now = options.now ?? new Date();

  if (isValidPreviewYear(options.forcePreviewYear)) {
    return {
      shouldShow: true,
      newYear: options.forcePreviewYear,
      isPreview: true,
      storageKey: null,
    };
  }

  const previewYear = parsePreviewNewYearParam(options.search ?? '', now);
  if (previewYear !== null) {
    return {
      shouldShow: true,
      newYear: previewYear,
      isPreview: true,
      storageKey: null,
    };
  }

  if (!isNewYearsDay(now)) {
    return {
      shouldShow: false,
      newYear: null,
      isPreview: false,
      storageKey: null,
    };
  }

  const newYear = now.getFullYear();
  const storageKey = getNewYearSeenStorageKey(newYear);
  const alreadySeen = hasSeenNewYearCelebration(newYear, options.storage);

  return {
    shouldShow: !alreadySeen,
    newYear,
    isPreview: false,
    storageKey,
  };
}

export function getNewYearStageSchedule(
  reducedMotion: boolean,
): NewYearStageSchedule {
  return reducedMotion
    ? REDUCED_MOTION_NEW_YEAR_SCHEDULE
    : NORMAL_NEW_YEAR_SCHEDULE;
}

export function getNewYearCopyVi(
  oldYear: number,
  newYear: number,
): NewYearCopyVi {
  return {
    farewellPill: `Tạm biệt ${oldYear}`,
    dateBadge: `01 · 01 · ${newYear}`,
    greetingTitle: `Chúc Mừng Năm Mới ${newYear}!`,
    greetingSubtitle: 'Bùng nổ ván đấu mới cùng Code & Cafe Mini-Games',
    skipLabel: 'Bỏ qua',
    dialogAriaLabel: `Chào đón năm mới ${newYear}`,
  };
}

export interface NewYearTimerHost {
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
}

export interface NewYearControllerOptions {
  newYear: number;
  isPreview: boolean;
  reducedMotion: boolean;
  storage?: Pick<Storage, 'setItem'> | null;
  timers?: NewYearTimerHost;
  onStageChange: (stage: NewYearCelebrationStage) => void;
  onFinish: () => void;
}

export interface NewYearCelebrationController {
  start: () => void;
  dismiss: () => void;
  dispose: () => void;
  getStage: () => NewYearCelebrationStage;
  isFinished: () => boolean;
}

/**
 * Deterministic choreography controller managing stage transitions,
 * reduced-motion pacing, instant Skip/Escape dismissal, persistence marking,
 * and guaranteed timer cleanup on unmount.
 */
export function createNewYearCelebrationController(
  options: NewYearControllerOptions,
): NewYearCelebrationController {
  const timerHost: NewYearTimerHost = options.timers ?? {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id) => globalThis.clearTimeout(id),
  };

  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  let stage: NewYearCelebrationStage = 'enter';
  let finished = false;
  let started = false;
  let dismissing = false;

  const clearAllTimers = () => {
    pendingTimers.forEach((id) => {
      timerHost.clearTimeout(id);
    });
    pendingTimers.clear();
  };

  const schedule = (delayMs: number, fn: () => void) => {
    const id = timerHost.setTimeout(() => {
      pendingTimers.delete(id);
      if (finished) return;
      fn();
    }, delayMs);
    pendingTimers.add(id);
  };

  const setStage = (next: NewYearCelebrationStage) => {
    if (finished || stage === next) return;
    stage = next;
    options.onStageChange(next);
  };

  const finishNow = () => {
    if (finished) return;
    finished = true;
    clearAllTimers();
    options.onFinish();
  };

  const persistIfNeeded = () => {
    if (!options.isPreview) {
      markNewYearCelebrationSeen(options.newYear, options.storage);
    }
  };

  return {
    start() {
      if (started || finished) return;
      started = true;
      persistIfNeeded();

      const timing = getNewYearStageSchedule(options.reducedMotion);
      options.onStageChange('enter');

      if (options.reducedMotion) {
        schedule(timing.celebrateMs, () => setStage('celebrate'));
        schedule(timing.exitMs, () => setStage('exit'));
        schedule(timing.totalMs, finishNow);
        return;
      }

      schedule(timing.sweepMs, () => setStage('sweep'));
      schedule(timing.rollMs, () => setStage('roll'));
      schedule(timing.celebrateMs, () => setStage('celebrate'));
      schedule(timing.exitMs, () => setStage('exit'));
      schedule(timing.totalMs, finishNow);
    },

    dismiss() {
      if (finished || dismissing) return;
      dismissing = true;
      persistIfNeeded();
      clearAllTimers();
      setStage('exit');
      const exitDuration = options.reducedMotion
        ? REDUCED_DISMISS_EXIT_MS
        : MANUAL_DISMISS_EXIT_MS;
      schedule(exitDuration, finishNow);
    },

    dispose() {
      finished = true;
      clearAllTimers();
    },

    getStage() {
      return stage;
    },

    isFinished() {
      return finished;
    },
  };
}
