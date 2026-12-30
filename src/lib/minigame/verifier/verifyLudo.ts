import {
  type LudoGameState,
  LUDO_HORSES_PER_PLAYER,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  type VerificationCheck,
  type VerifiedStanding,
  resolveViewerOutcomeFromEnvelope,
} from '@/lib/minigame/verifier/types';

export interface VerifyLudoOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyLudoResult(
  state: LudoGameState,
  options?: VerifyLudoOptions,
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

  // 1. Terminal phase check
  const finishedOk = state.phase === 'finished';
  recordCheck(
    'ludo.phase_finished',
    finishedOk,
    finishedOk
      ? 'Ván đấu Cờ Cá Ngựa HD đã kết thúc hợp lệ.'
      : `Trạng thái hiện tại "${state.phase}" chưa hoàn tất.`,
  );

  // 2. Horse count, bounds, and crown rank conservation
  const badPlayers: string[] = [];
  for (const p of state.players) {
    if (p.horses.length !== LUDO_HORSES_PER_PLAYER || p.captures < 0 || p.score < 0) {
      badPlayers.push(p.id);
      continue;
    }
    const lockedRanks = new Set<number>();
    let badHorse = false;
    for (const h of p.horses) {
      if (h.location === 'track') {
        if (h.trackPos < 0 || h.trackPos >= LUDO_TRACK_LENGTH) badHorse = true;
      } else if (h.location === 'home') {
        if (h.homeRank < 1 || h.homeRank > 6) badHorse = true;
        if (h.locked) {
          if (h.homeRank < 3 || h.homeRank > 6 || lockedRanks.has(h.homeRank)) {
            badHorse = true;
          }
          lockedRanks.add(h.homeRank);
        }
      }
    }
    if (badHorse || lockedRanks.size !== p.horsesFinished) {
      badPlayers.push(p.id);
    }
  }
  recordCheck(
    'ludo.horse_and_crown_bounds',
    badPlayers.length === 0,
    badPlayers.length === 0
      ? `Vị trí 4 quân ngựa và vương miện bậc 6-5-4-3 của ${state.players.length} kỳ thủ hợp lệ.`
      : `Dữ liệu quân ngựa bất thường ở ${badPlayers.join(', ')}.`,
  );

  // 3. Winner / Draw consistency (allow online forfeit / turn_limit wins with < 4 crowns)
  let outcomeOk = true;
  const requiresAllCrowns =
    !state.endReason || state.endReason === 'all_horses_crowned';
  if (state.isDraw) {
    outcomeOk = state.winnerId === null;
  } else {
    const winner = state.players.find((p) => p.id === state.winnerId);
    outcomeOk = Boolean(
      winner &&
        (!requiresAllCrowns || winner.horsesFinished === LUDO_HORSES_PER_PLAYER),
    );
  }
  recordCheck(
    'ludo.winner_crown_consistency',
    outcomeOk,
    outcomeOk
      ? state.isDraw
        ? 'Xác nhận HÒA TRẬN hợp lệ.'
        : requiresAllCrowns
          ? 'Xác nhận nhà vô địch đã khóa trọn bộ 4 vương miện (6-5-4-3).'
          : `Xác nhận kết quả thắng hợp lệ (${state.endReason}).`
      : `winnerId=${String(state.winnerId)} không khớp trạng thái 4 ngựa về đích.`,
  );

  // 4. Server cross-check
  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'ludo' && serverVerified.integrityPassed;
    recordCheck(
      'ludo.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp chứng thực máy chủ Cờ Cá Ngựa HD (server_verified).'
        : 'Sai lệch với chứng thực máy chủ.',
    );
  }

  const sortedPlayers = [...state.players].sort((a, b) => {
    const aWin = !state.isDraw && a.id === state.winnerId ? 1 : 0;
    const bWin = !state.isDraw && b.id === state.winnerId ? 1 : 0;
    if (bWin !== aWin) return bWin - aWin;
    if (b.horsesFinished !== a.horsesFinished) {
      return b.horsesFinished - a.horsesFinished;
    }
    if (b.captures !== a.captures) return b.captures - a.captures;
    return b.score - a.score;
  });

  const standings: VerifiedStanding[] = sortedPlayers.map((p, idx) => {
    const serverRow = serverVerified?.standings.find(
      (sr) => sr.playerId === p.id,
    );
    const playerOutcome: MatchOutcome = state.isDraw
      ? 'draw'
      : state.winnerId === p.id
        ? 'win'
        : 'loss';
    return {
      playerId: p.id,
      displayName: p.displayName,
      rank: serverRow?.rank ?? idx + 1,
      outcome: serverRow?.outcome ?? playerOutcome,
      score: serverRow?.score ?? Math.round(p.score),
      eloDelta: serverRow?.eloDelta ?? p.eloDelta ?? 0,
      isBot: p.isBot,
    };
  });

  const localOutcome: MatchOutcome = state.isDraw
    ? 'draw'
    : myActorId && state.winnerId === myActorId
      ? 'win'
      : 'loss';

  const startMs = Date.parse(state.startedAt);
  const endMs = state.finishedAt ? Date.parse(state.finishedAt) : Date.now();
  const durationSec =
    serverVerified?.durationSec ??
    (Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(1, Math.round((endMs - startMs) / 1000))
      : Math.max(1, state.turnNumber * 4));

  const rankedEligible = serverVerified?.rankedEligible ?? !isOffline;
  const rankedIneligibleReason =
    serverVerified?.rankedIneligibleReason ??
    (isOffline ? 'offline_match' : undefined);

  const digest =
    serverVerified?.digest ||
    computeCanonicalResultDigest({
      gameSlug: 'ludo',
      matchId: state.matchId,
      mode: state.mode,
      boardTheme: state.boardTheme,
      winnerId: state.winnerId,
      isDraw: state.isDraw,
      turns: state.turnNumber,
      standings: standings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        outcome: s.outcome,
        score: s.score,
      })),
    });

  return {
    schemaVersion: 1,
    gameSlug: 'ludo',
    matchId: serverVerified?.matchId || state.matchId || 'ludo-local',
    mode: state.mode,
    ruleMode: state.mode,
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, myActorId)
      : localOutcome,
    winnerId: state.isDraw ? null : state.winnerId,
    winnerTeam: null,
    isDraw: state.isDraw,
    turns: state.turnNumber,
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
