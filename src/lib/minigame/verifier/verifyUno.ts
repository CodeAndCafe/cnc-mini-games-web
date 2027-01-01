import { verifyUnoConservation } from '@/lib/minigame/uno/engine';
import type { UnoMatchState } from '@/lib/minigame/uno/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  resolveViewerOutcomeFromEnvelope,
  type VerificationCheck,
  type VerifiedStanding,
} from '@/lib/minigame/verifier/types';

export interface VerifyUnoOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyUnoResult(
  state: UnoMatchState,
  options?: VerifyUnoOptions,
): GameResultEnvelope {
  const myActorId = options?.myActorId ?? null;
  const isOffline = Boolean(options?.isOffline);
  const serverVerified = options?.serverVerified ?? null;

  const checks: VerificationCheck[] = [];
  const violations: string[] = [];

  const recordCheck = (code: string, passed: boolean, detail: string) => {
    checks.push({ code, passed, detail });
    if (!passed) violations.push(`${code}: ${detail}`);
  };

  // 1. Phase finished
  recordCheck(
    'uno.phase_finished',
    state.phase === 'match_over',
    state.phase === 'match_over'
      ? 'Trận đấu UNO Studio-HD đã hoàn tất (match_over).'
      : `Trạng thái hiện tại "${state.phase}" chưa kết thúc trận.`,
  );

  // 2. Deck conservation (full card-ID check locally, count conservation when online viewer-projected)
  const expectedDeckSize = state.mode === 'no_mercy' ? 168 : 108;
  const hasFullLocalDeck =
    state.drawPile.length === state.drawPileCount &&
    state.discardPile.length === state.discardCount &&
    state.players.every((p) => p.hand.length === p.cardCount);

  if (hasFullLocalDeck) {
    const conservation = verifyUnoConservation(state);
    const exactSizeOk =
      conservation.valid && conservation.total === expectedDeckSize;
    recordCheck(
      'uno.card_conservation',
      exactSizeOk,
      exactSizeOk
        ? `Bảo toàn chuẩn ${conservation.total}/${expectedDeckSize} lá bài duy nhất.`
        : `Lỗi bảo toàn bài: total=${conservation.total}, expected=${expectedDeckSize}, duplicates=${conservation.duplicates.length}.`,
    );
  } else {
    const handSum = state.players.reduce((acc, p) => acc + p.cardCount, 0);
    const totalCounts = state.drawPileCount + state.discardCount + handSum;
    const nonNegative =
      state.drawPileCount >= 0 &&
      state.discardCount >= 0 &&
      state.players.every((p) => p.cardCount >= 0);
    const countsOk = nonNegative && totalCounts === expectedDeckSize;
    recordCheck(
      'uno.card_count_conservation',
      countsOk,
      countsOk
        ? `Tổng số đếm lá bài khớp ${totalCounts}/${expectedDeckSize} lá.`
        : `Tổng số đếm lá bài sai lệch: ${totalCounts}/${expectedDeckSize}.`,
    );
  }

  // 3. Standings & winner consistency
  const fallbackStandings = [...state.players]
    .sort((a, b) => b.score - a.score || a.cardCount - b.cardCount)
    .map((p, idx) => ({
      playerId: p.id,
      displayName: p.displayName,
      rank: idx + 1,
      score: p.score,
      cardsRemaining: p.cardCount,
      eloDelta: 0,
      isAi: p.isAi,
    }));

  const rawStandings =
    state.standings.length > 0 ? state.standings : fallbackStandings;

  const winnerId = state.matchWinnerId ?? null;
  const isDraw = winnerId === null;
  const rank1 = rawStandings[0] ?? null;
  const winnerPlayer = winnerId
    ? state.players.find((p) => p.id === winnerId) ?? null
    : null;

  const winnerOk =
    isDraw ||
    (Boolean(winnerPlayer) && rank1 !== null && rank1.playerId === winnerId);
  recordCheck(
    'uno.winner_matches_rank1',
    winnerOk,
    winnerOk
      ? winnerId
        ? `Nhà vô địch (${winnerId}) khớp hạng #1.`
        : 'Trận đấu kết thúc hòa.'
      : `matchWinnerId (${winnerId}) không khớp hạng #1 (${rank1?.playerId ?? 'none'}).`,
  );

  // 4. Target score & non-negative score check
  const scoresValid = rawStandings.every(
    (s) =>
      Number.isFinite(s.score) && s.score >= 0 && s.cardsRemaining >= 0,
  );
  const targetScoreOk =
    scoresValid &&
    (isDraw ||
      state.rules.targetScore <= 0 ||
      state.roundWinReason === 'last_standing' ||
      Boolean(winnerPlayer && winnerPlayer.score >= state.rules.targetScore));
  recordCheck(
    'uno.score_and_target_integrity',
    targetScoreOk,
    targetScoreOk
      ? state.rules.targetScore > 0
        ? `Điểm số hợp lệ và đạt mục tiêu ${state.rules.targetScore} điểm.`
        : 'Điểm số ván nhanh hợp lệ.'
      : 'Điểm số âm hoặc nhà vô địch chưa đạt ngưỡng điểm mục tiêu.',
  );

  // 5. Cross-verify server verifiedResult
  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'uno' &&
      serverVerified.winnerId === winnerId &&
      serverVerified.integrityPassed;
    recordCheck(
      'uno.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp 100% chứng thực kết quả từ máy chủ (server_verified).'
        : 'Sai lệch giữa dữ liệu cục bộ và chứng thực máy chủ.',
    );
  }

  const standings: VerifiedStanding[] = rawStandings.map((row, idx) => {
    const serverRow = serverVerified?.standings.find(
      (sr) => sr.playerId === row.playerId,
    );
    const outcome: MatchOutcome = isDraw
      ? 'draw'
      : row.playerId === winnerId
        ? 'win'
        : 'loss';
    return {
      playerId: row.playerId,
      displayName: row.displayName,
      rank: serverRow?.rank ?? row.rank ?? idx + 1,
      outcome: serverRow?.outcome ?? outcome,
      score: serverRow?.score ?? row.score,
      eloDelta:
        serverRow?.eloDelta ??
        (typeof row.eloDelta === 'number' ? row.eloDelta : 0),
      isBot: row.isAi,
    };
  });

  const localOutcome: MatchOutcome = isDraw
    ? 'draw'
    : myActorId && winnerId === myActorId
      ? 'win'
      : 'loss';

  const startedMs = state.startedAt ? Date.parse(state.startedAt) : NaN;
  const finishedMs = state.finishedAt ? Date.parse(state.finishedAt) : NaN;
  const durationSec =
    serverVerified?.durationSec ??
    (Number.isFinite(startedMs) && Number.isFinite(finishedMs)
      ? Math.max(0, Math.round((finishedMs - startedMs) / 1000))
      : 0);

  const rankedEligible = serverVerified?.rankedEligible ?? !isOffline;
  const rankedIneligibleReason =
    serverVerified?.rankedIneligibleReason ??
    (isOffline ? 'offline_match' : undefined);

  const digest =
    serverVerified?.digest ||
    computeCanonicalResultDigest({
      gameSlug: 'uno',
      matchId: state.matchId,
      mode: state.mode,
      winnerId,
      turns: state.turnNumber,
      roundNumber: state.roundNumber,
      standings: standings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        score: s.score,
      })),
    });

  return {
    schemaVersion: 1,
    gameSlug: 'uno',
    matchId: serverVerified?.matchId || state.matchId || 'uno-local',
    mode: state.mode,
    ruleMode:
      state.rules.targetScore > 0 ? `target_${state.rules.targetScore}` : 'quick',
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, myActorId)
      : localOutcome,
    winnerId,
    winnerTeam: null,
    isDraw,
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
