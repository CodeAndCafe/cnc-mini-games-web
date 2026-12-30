import { computeBauCuaStandings } from '@/lib/minigame/baucua/engine';
import { BAU_CUA_RESCUE_STIPEND } from '@/lib/minigame/baucua/rules';
import {
  type BauCuaGameState,
  isValidBauCuaFace,
} from '@/lib/minigame/baucua/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  type VerificationCheck,
  type VerifiedStanding,
  resolveViewerOutcomeFromEnvelope,
} from '@/lib/minigame/verifier/types';

export interface VerifyBauCuaOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyBauCuaResult(
  state: BauCuaGameState,
  options?: VerifyBauCuaOptions,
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
    'baucua.phase_finished',
    finishedOk,
    finishedOk
      ? 'Ván đấu Bầu Cua Tôm Cá 3D đã hoàn tất hợp lệ.'
      : `Trạng thái hiện tại "${state.phase}" chưa kết thúc.`,
  );

  // 2. Round count & valid 6-face dice rolls
  let badRounds = 0;
  for (const rec of state.roundHistory) {
    if (
      rec.dice.length !== 3 ||
      !rec.dice.every((d) => isValidBauCuaFace(d)) ||
      !isValidBauCuaFace(rec.luckyMascot)
    ) {
      badRounds += 1;
    }
  }
  const roundsOk =
    state.roundHistory.length >= 1 &&
    state.roundHistory.length <= state.totalRounds &&
    badRounds === 0;
  recordCheck(
    'baucua.rounds_and_dice_valid',
    roundsOk,
    roundsOk
      ? `Xác thực ${state.roundHistory.length}/${state.totalRounds} ván lắc bát với 3 viên xúc xắc hợp lệ.`
      : `Lịch sử ván đấu bất thường (${state.roundHistory.length}/${state.totalRounds}, lỗi ${badRounds}).`,
  );

  // 3. Coin non-negativity & canonical netProfit reconciliation
  const badPlayers: string[] = [];
  for (const p of state.players) {
    const expectedProfit =
      p.coins - p.startingCoins - p.rescuesUsed * BAU_CUA_RESCUE_STIPEND;
    if (
      p.coins < 0 ||
      p.rescuesUsed < 0 ||
      p.tripleHits < 0 ||
      p.jackpotsWon < 0 ||
      p.netProfit !== expectedProfit
    ) {
      badPlayers.push(p.id);
    }
  }
  recordCheck(
    'baucua.coins_and_profit_bounds',
    badPlayers.length === 0,
    badPlayers.length === 0
      ? `Số dư Xu và lợi nhuận ròng của ${state.players.length} người chơi khớp chuẩn kế toán.`
      : `Dữ liệu Xu/lợi nhuận bất thường ở: ${badPlayers.join(', ')}.`,
  );

  // 4. Winner consistency against canonical tie-break standings
  const canonicalStandings =
    state.standings.length === state.players.length
      ? state.standings
      : computeBauCuaStandings(state);
  const topPlayer = canonicalStandings[0] ?? null;
  const winnerOk = state.isDraw
    ? state.winnerId === null
    : Boolean(topPlayer && state.winnerId === topPlayer.playerId);
  recordCheck(
    'baucua.winner_matches_rank1',
    winnerOk,
    winnerOk
      ? state.isDraw
        ? 'Xác nhận HÒA TRẬN hợp lệ theo tiêu chí phân hạng.'
        : `Xác nhận nhà vô địch hạng #1 (${topPlayer?.displayName ?? state.winnerId}) khớp bảng xếp hạng.`
      : `winnerId=${String(state.winnerId)} không khớp hạng #1 (${String(topPlayer?.playerId)}).`,
  );

  // 5. Server cross-check
  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'baucua' && serverVerified.integrityPassed;
    recordCheck(
      'baucua.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp chứng thực máy chủ Bầu Cua Tôm Cá 3D (server_verified).'
        : 'Sai lệch với chứng thực máy chủ.',
    );
  }

  const standings: VerifiedStanding[] = canonicalStandings.map((row, idx) => {
    const serverRow = serverVerified?.standings.find(
      (sr) => sr.playerId === row.playerId,
    );
    const playerOutcome: MatchOutcome = state.isDraw
      ? 'draw'
      : state.winnerId === row.playerId
        ? 'win'
        : 'loss';
    return {
      playerId: row.playerId,
      displayName: row.displayName,
      rank: serverRow?.rank ?? idx + 1,
      outcome: serverRow?.outcome ?? playerOutcome,
      score: serverRow?.score ?? Math.round(row.finalCoins),
      eloDelta: serverRow?.eloDelta ?? row.eloDelta ?? 0,
      isBot: row.isBot,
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
      : Math.max(1, state.roundHistory.length * 12));

  const rankedEligible = serverVerified?.rankedEligible ?? !isOffline;
  const rankedIneligibleReason =
    serverVerified?.rankedIneligibleReason ??
    (isOffline ? 'offline_match' : undefined);

  const digest =
    serverVerified?.digest ||
    computeCanonicalResultDigest({
      gameSlug: 'baucua',
      matchId: state.matchId,
      mode: state.mode,
      winnerId: state.winnerId,
      isDraw: state.isDraw,
      rounds: state.roundHistory.length,
      standings: standings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        outcome: s.outcome,
        score: s.score,
      })),
    });

  return {
    schemaVersion: 1,
    gameSlug: 'baucua',
    matchId: serverVerified?.matchId || state.matchId || 'baucua-local',
    mode: state.mode,
    ruleMode: state.mode,
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, myActorId)
      : localOutcome,
    winnerId: state.isDraw ? null : state.winnerId,
    winnerTeam: null,
    isDraw: state.isDraw,
    turns: state.roundHistory.length,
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
