import { verifyKittensConservation } from '@/lib/minigame/kittens/engineHelpers';
import type { KittensMatchState } from '@/lib/minigame/kittens/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  type VerificationCheck,
  type VerifiedStanding,
  resolveViewerOutcomeFromEnvelope,
} from '@/lib/minigame/verifier/types';

export interface VerifyKittensOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyKittensResult(
  state: KittensMatchState,
  options?: VerifyKittensOptions,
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
    'kittens.phase_finished',
    state.phase === 'match_over',
    state.phase === 'match_over'
      ? 'Trận đấu Mèo Nổ Đại Chiến HD đã kết thúc (match_over).'
      : `Trạng thái hiện tại "${state.phase}" chưa kết thúc.`,
  );

  // 2. Deck conservation (full unique-ID check locally, count check when online viewer-projected)
  const hasFullLocalDeck =
    state.drawPile.length === state.drawPileCount &&
    state.discardPile.length === state.discardCount &&
    state.players.every((p) => p.hand.length === p.cardCount);

  if (hasFullLocalDeck) {
    const conservation = verifyKittensConservation(state);
    recordCheck(
      'kittens.card_conservation',
      conservation.valid,
      conservation.valid
        ? `Bảo toàn chuẩn ${conservation.actualTotal}/${conservation.expectedTotal} lá bài duy nhất.`
        : `Lỗi bảo toàn bộ bài: actual=${conservation.actualTotal}, expected=${conservation.expectedTotal}, duplicates=${conservation.duplicateIds.length}.`,
    );
  } else {
    const handSum = state.players.reduce((acc, p) => acc + p.cardCount, 0);
    const pendingExtras =
      (state.pendingBombCard ? 1 : 0) + (state.pendingBuryCard ? 1 : 0);
    const totalCounts =
      state.drawPileCount + state.discardCount + handSum + pendingExtras;
    const nonNegative =
      state.drawPileCount >= 0 &&
      state.discardCount >= 0 &&
      state.players.every((p) => p.cardCount >= 0);
    const countsOk =
      nonNegative &&
      (state.totalDeckSize <= 0 || totalCounts === state.totalDeckSize);
    recordCheck(
      'kittens.card_count_conservation',
      countsOk,
      countsOk
        ? `Tổng số đếm lá bài nhất quán (${totalCounts}/${state.totalDeckSize}).`
        : `Tổng số đếm lá bài sai lệch (${totalCounts}/${state.totalDeckSize}).`,
    );
  }

  // 3. Survivor count check (<= 1 alive survivor at match_over)
  const alivePlayers = state.players.filter((p) => p.alive);
  const survivorCountOk = alivePlayers.length <= 1;
  recordCheck(
    'kittens.survivor_count',
    survivorCountOk,
    survivorCountOk
      ? alivePlayers.length === 1
        ? `Còn đúng 1 chú mèo sống sót cuối cùng (${alivePlayers[0].displayName}).`
        : 'Không còn người sống sót (Hòa sinh tồn).'
      : `Vẫn còn ${alivePlayers.length} người sống sót khi kết thúc trận.`,
  );

  // 4. Winner matches lone survivor (or draw when 0 survivors)
  const isDraw = alivePlayers.length === 0 && state.winnerId === null;
  const winnerId = isDraw
    ? null
    : (state.winnerId ?? alivePlayers[0]?.id ?? null);
  const winnerMatchesSurvivor = isDraw
    ? state.winnerId === null
    : alivePlayers.length === 1 && winnerId === alivePlayers[0].id;
  recordCheck(
    'kittens.winner_matches_survivor',
    winnerMatchesSurvivor,
    winnerMatchesSurvivor
      ? isDraw
        ? 'Xác nhận hòa trận do không còn người sống sót.'
        : `Nhà vô địch (${winnerId}) khớp chính xác người sống sót cuối cùng.`
      : `winnerId (${String(state.winnerId)}) không khớp danh sách người sống sót.`,
  );

  // 5. Standings monotonicity & non-negative telemetry
  const fallbackStandings = [...state.players]
    .sort((a, b) =>
      a.alive !== b.alive
        ? a.alive
          ? -1
          : 1
        : b.eliminatedOrder - a.eliminatedOrder,
    )
    .map((p, idx) => ({
      playerId: p.id,
      displayName: p.displayName,
      rank: idx + 1,
      survived: p.alive,
      defusesUsed: p.defusesUsed,
      nopesPlayed: p.nopesPlayed,
      combosPlayed: p.combosPlayed,
      cardsDrawn: p.cardsDrawn,
      eloDelta: 0,
      isAi: p.isAi,
    }));

  const rawStandings =
    state.standings.length > 0 ? state.standings : fallbackStandings;

  const statsValid = rawStandings.every(
    (row) =>
      row.defusesUsed >= 0 &&
      row.nopesPlayed >= 0 &&
      row.combosPlayed >= 0 &&
      row.cardsDrawn >= 0,
  );
  const rank1SurvivedOk =
    isDraw || (rawStandings.length > 0 && rawStandings[0].survived);
  recordCheck(
    'kittens.standings_integrity',
    statsValid && rank1SurvivedOk,
    statsValid && rank1SurvivedOk
      ? 'Thứ hạng sinh tồn và chỉ số Gỡ Bom/NOPE/Combo hợp lệ.'
      : 'Dữ liệu bảng tổng sắp hoặc thứ hạng người sống sót không nhất quán.',
  );

  // 6. Cross-verify server verifiedResult
  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'kittens' &&
      serverVerified.winnerId === winnerId &&
      serverVerified.integrityPassed;
    recordCheck(
      'kittens.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp 100% chứng thực kết quả từ máy chủ (server_verified).'
        : 'Sai lệch giữa trạng thái cục bộ và chứng thực máy chủ.',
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
    const localScore =
      (row.survived ? 500 : 100) +
      row.defusesUsed * 120 +
      row.nopesPlayed * 80 +
      row.combosPlayed * 90;

    return {
      playerId: row.playerId,
      displayName: row.displayName,
      rank: serverRow?.rank ?? row.rank ?? idx + 1,
      outcome: serverRow?.outcome ?? outcome,
      score: serverRow?.score ?? localScore,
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
      gameSlug: 'kittens',
      matchId: state.matchId,
      mode: state.mode,
      winnerId,
      isDraw,
      turns: state.turnNumber,
      standings: standings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        outcome: s.outcome,
      })),
    });

  return {
    schemaVersion: 1,
    gameSlug: 'kittens',
    matchId: serverVerified?.matchId || state.matchId || 'kittens-local',
    mode: state.mode,
    ruleMode: state.mode,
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
