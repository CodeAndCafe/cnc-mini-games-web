import type { MiniGameSlug } from '@/lib/minigame/registry';

export type MatchOutcome = 'win' | 'loss' | 'draw';
export type VerificationSource =
  | 'server_verified'
  | 'local_verified'
  | 'local_unverified';

export interface VerificationCheck {
  code: string;
  passed: boolean;
  detail: string;
}

export interface VerifiedStanding {
  playerId: string;
  displayName: string;
  rank: number;
  outcome: MatchOutcome;
  score: number;
  eloDelta: number;
  isBot: boolean;
}

export interface GameResultEnvelope {
  schemaVersion: 1;
  gameSlug: MiniGameSlug;
  matchId: string;
  mode: string;
  ruleMode: string;
  outcome: MatchOutcome;
  winnerId: string | null;
  winnerTeam: number | null;
  isDraw: boolean;
  turns: number;
  durationSec: number;
  rankedEligible: boolean;
  rankedIneligibleReason?: string;
  integrityPassed: boolean;
  verificationSource: VerificationSource;
  digest: string;
  verifiedAt: string;
  checks: VerificationCheck[];
  violations: string[];
  standings: VerifiedStanding[];
}

function asRec(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeOutcome(val: unknown): MatchOutcome {
  if (val === 'win' || val === 'loss' || val === 'draw') return val;
  return 'loss';
}

function normalizeSource(val: unknown): VerificationSource {
  if (
    val === 'server_verified' ||
    val === 'local_verified' ||
    val === 'local_unverified'
  ) {
    return val;
  }
  return 'server_verified';
}

const VALID_SLUGS = new Set<MiniGameSlug>([
  'monopoly',
  'gunny',
  'uno',
  'kittens',
  'bomber',
  'ludo',
  'baucua',
  'skygarden',
  'chess',
  'xiangqi',
  'domino',
  'go',
]);

/**
 * Safely normalizes a backend `RoomSnapshotDTO.verifiedResult` payload into
 * the standardized `GameResultEnvelope` contract.
 */
export function normalizeVerifiedResult(
  raw: unknown,
): GameResultEnvelope | null {
  const rec = asRec(raw);
  if (!rec) return null;

  const gameSlugRaw = asStr(rec.gameSlug) as MiniGameSlug;
  if (!VALID_SLUGS.has(gameSlugRaw)) return null;

  const matchId = asStr(rec.matchId).trim();
  const digest = asStr(rec.digest).trim();
  if (!matchId || !digest) return null;

  const rawChecks = Array.isArray(rec.checks) ? rec.checks : [];
  const checks: VerificationCheck[] = rawChecks
    .map((item) => {
      const c = asRec(item);
      if (!c) return null;
      const code = asStr(c.code).trim();
      if (!code) return null;
      return {
        code,
        passed: Boolean(c.passed),
        detail: asStr(c.detail),
      };
    })
    .filter((c): c is VerificationCheck => c !== null);

  const rawViolations = Array.isArray(rec.violations) ? rec.violations : [];
  const violations = rawViolations
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);

  const rawStandings = Array.isArray(rec.standings) ? rec.standings : [];
  const standings: VerifiedStanding[] = rawStandings
    .map((item, idx) => {
      const s = asRec(item);
      if (!s) return null;
      const playerId = asStr(s.playerId).trim();
      if (!playerId) return null;
      return {
        playerId,
        displayName: asStr(s.displayName, playerId),
        rank: Math.max(1, Math.round(asNum(s.rank, idx + 1))),
        outcome: normalizeOutcome(s.outcome),
        score: Math.round(asNum(s.score, 0)),
        eloDelta: Math.round(asNum(s.eloDelta, 0)),
        isBot: Boolean(s.isBot),
      };
    })
    .filter((s): s is VerifiedStanding => s !== null);

  const winnerId =
    typeof rec.winnerId === 'string' && rec.winnerId.trim()
      ? rec.winnerId.trim()
      : null;
  const winnerTeam =
    typeof rec.winnerTeam === 'number' && Number.isFinite(rec.winnerTeam)
      ? rec.winnerTeam
      : null;
  const isDraw = Boolean(rec.isDraw);
  const rankedIneligibleReason = asStr(rec.rankedIneligibleReason).trim();

  return {
    schemaVersion: 1,
    gameSlug: gameSlugRaw,
    matchId,
    mode: asStr(rec.mode, 'standard'),
    ruleMode: asStr(rec.ruleMode, 'official'),
    outcome: isDraw ? 'draw' : normalizeOutcome(rec.outcome),
    winnerId,
    winnerTeam,
    isDraw,
    turns: Math.max(0, Math.round(asNum(rec.turns, 0))),
    durationSec: Math.max(0, Math.round(asNum(rec.durationSec, 0))),
    rankedEligible: Boolean(rec.rankedEligible),
    ...(rankedIneligibleReason ? { rankedIneligibleReason } : {}),
    integrityPassed: Boolean(rec.integrityPassed) && violations.length === 0,
    verificationSource: normalizeSource(rec.verificationSource),
    digest,
    verifiedAt: asStr(rec.verifiedAt) || new Date().toISOString(),
    checks,
    violations,
    standings,
  };
}

/**
 * Resolves the viewer-specific outcome from a server-verified envelope
 * (since server envelopes are room-wide and standings carry each seat's outcome).
 */
export function resolveViewerOutcomeFromEnvelope(
  envelope: GameResultEnvelope,
  viewerActorId: string | null | undefined,
): MatchOutcome {
  if (envelope.isDraw) return 'draw';
  if (viewerActorId) {
    const mine = envelope.standings.find((s) => s.playerId === viewerActorId);
    if (mine) return mine.outcome;
    if (envelope.winnerId) {
      return envelope.winnerId === viewerActorId ? 'win' : 'loss';
    }
  }
  return envelope.outcome;
}
