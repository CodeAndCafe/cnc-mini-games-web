import {
  MAX_POT_LEVEL,
  NUM_TIERS,
  PROGRESS_MAX,
  type SkyGardenRoomGameState,
  type SkyGardenState,
  TOTAL_PLOTS,
} from '@/lib/minigame/skygarden/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  resolveViewerOutcomeFromEnvelope,
  type VerificationCheck,
  type VerifiedStanding,
} from '@/lib/minigame/verifier/types';

export interface VerifySkyGardenOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

function checkGardenInvariants(g: SkyGardenState): boolean {
  if (
    g.gold < 0 ||
    g.starDust < 0 ||
    g.gems < 0 ||
    g.xp < 0 ||
    g.level < 1 ||
    g.unlockedTiers < 1 ||
    g.unlockedTiers > NUM_TIERS ||
    !Array.isArray(g.plots) ||
    g.plots.length < 48 ||
    g.plots.length > TOTAL_PLOTS
  ) {
    return false;
  }
  for (const pl of g.plots) {
    if (
      pl.potLevel < 0 ||
      pl.potLevel > MAX_POT_LEVEL ||
      pl.progress < 0 ||
      pl.progress > PROGRESS_MAX
    ) {
      return false;
    }
  }
  return true;
}

export function verifySkyGardenResult(
  state: SkyGardenRoomGameState,
  options?: VerifySkyGardenOptions,
): GameResultEnvelope {
  const myActorId = options?.myActorId ?? state.players[0]?.id ?? null;
  const isOffline = Boolean(options?.isOffline);
  const serverVerified = options?.serverVerified ?? null;

  const checks: VerificationCheck[] = [];
  const violations: string[] = [];
  const recordCheck = (code: string, passed: boolean, detail: string) => {
    checks.push({ code, passed, detail });
    if (!passed) violations.push(`${code}: ${detail}`);
  };

  const finishedOk = state.phase === 'finished';
  recordCheck(
    'skygarden.phase_finished',
    finishedOk,
    finishedOk
      ? 'Ván đấu Vườn Mây đã hoàn tất hợp lệ.'
      : `Trạng thái hiện tại "${state.phase}" chưa kết thúc.`,
  );

  const badPlayers: string[] = [];
  for (const p of state.players) {
    if (!p.garden || !checkGardenInvariants(p.garden)) {
      badPlayers.push(p.id);
    }
  }
  recordCheck(
    'skygarden.garden_invariants',
    badPlayers.length === 0,
    badPlayers.length === 0
      ? `Xác thực tài nguyên, chậu (+0..+10) và 10 tầng mây hợp lệ cho ${state.players.length} người chơi.`
      : `Dữ liệu vườn bất thường ở: ${badPlayers.join(', ')}.`,
  );

  const standingsRows = state.finalStandings;
  const standingsOk =
    standingsRows.length === state.players.length && standingsRows.length >= 2;
  const topRow = standingsRows[0] ?? null;
  const winnerOk = Boolean(
    standingsOk &&
      (state.isDraw
        ? !state.winnerId
        : topRow && state.winnerId === topRow.playerId),
  );
  recordCheck(
    'skygarden.standings_and_winner',
    winnerOk,
    winnerOk
      ? state.isDraw
        ? 'Xác nhận HÒA TRẬN Vườn Mây hợp lệ.'
        : `Xác nhận hạng #1 (${topRow?.displayName ?? state.winnerId}) khớp bảng xếp hạng.`
      : 'Bảng xếp hạng hoặc người thắng không đồng nhất.',
  );

  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'skygarden' && serverVerified.integrityPassed;
    recordCheck(
      'skygarden.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp chứng thực máy chủ Vườn Mây (server_verified).'
        : 'Sai lệch với chứng thực máy chủ.',
    );
  }

  const isDraw = Boolean(state.isDraw);
  const standings: VerifiedStanding[] = standingsRows.map((row, idx) => {
    const serverRow = serverVerified?.standings.find(
      (sr) => sr.playerId === row.playerId,
    );
    const outcome: MatchOutcome = isDraw
      ? 'draw'
      : state.mode === 'coop_beanstalk'
        ? state.coopCleared
          ? 'win'
          : 'loss'
        : state.winnerId === row.playerId
          ? 'win'
          : 'loss';
    return {
      playerId: row.playerId,
      displayName: row.displayName,
      rank: serverRow?.rank ?? row.placement ?? idx + 1,
      outcome: serverRow?.outcome ?? outcome,
      score: serverRow?.score ?? row.prosperityScore,
      eloDelta: serverRow?.eloDelta ?? row.eloDelta ?? 0,
      isBot: row.isBot,
    };
  });

  const localOutcome: MatchOutcome = isDraw
    ? 'draw'
    : state.mode === 'coop_beanstalk'
      ? state.coopCleared
        ? 'win'
        : 'loss'
      : myActorId && state.winnerId === myActorId
        ? 'win'
        : 'loss';

  const durationSec =
    serverVerified?.durationSec ??
    Math.max(1, state.lastTickSec - state.startedAtSec || state.matchDurationSec);

  const rankedEligible = serverVerified?.rankedEligible ?? !isOffline;
  const rankedIneligibleReason =
    serverVerified?.rankedIneligibleReason ??
    (isOffline ? 'offline_match' : undefined);

  const digest =
    serverVerified?.digest ||
    computeCanonicalResultDigest({
      gameSlug: 'skygarden',
      matchId: state.matchId,
      mode: state.mode,
      winnerId: isDraw ? null : (state.winnerId ?? null),
      isDraw,
      events: state.eventSeq,
      standings: standings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        outcome: s.outcome,
        score: s.score,
      })),
    });

  return {
    schemaVersion: 1,
    gameSlug: 'skygarden',
    matchId: serverVerified?.matchId || state.matchId || 'skygarden-local',
    mode: state.mode,
    ruleMode: state.mode,
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, myActorId)
      : localOutcome,
    winnerId: isDraw ? null : (state.winnerId ?? null),
    winnerTeam: null,
    isDraw,
    turns: state.eventSeq,
    durationSec,
    rankedEligible,
    ...(rankedIneligibleReason ? { rankedIneligibleReason } : {}),
    integrityPassed: violations.length === 0,
    verificationSource: serverVerified ? 'server_verified' : 'local_verified',
    digest,
    verifiedAt: serverVerified?.verifiedAt || new Date().toISOString(),
    checks: serverVerified
      ? [
          ...serverVerified.checks,
          ...checks.filter(
            (c) => !serverVerified.checks.some((sc) => sc.code === c.code),
          ),
        ]
      : checks,
    violations: serverVerified
      ? Array.from(new Set([...serverVerified.violations, ...violations]))
      : violations,
    standings,
  };
}
