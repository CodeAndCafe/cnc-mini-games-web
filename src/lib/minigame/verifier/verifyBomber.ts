import type { BomberGameState } from '@/lib/minigame/bomber/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  resolveViewerOutcomeFromEnvelope,
  type VerificationCheck,
  type VerifiedStanding,
} from '@/lib/minigame/verifier/types';

export interface VerifyBomberOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyBomberResult(
  state: BomberGameState,
  options?: VerifyBomberOptions,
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
  const isTerminal = state.phase === 'stage_clear' || state.phase === 'finished';
  recordCheck(
    'bomber.phase_finished',
    isTerminal,
    isTerminal
      ? `Trận đấu Đặt Boom HD đã kết thúc hợp lệ (${state.phase}).`
      : `Trạng thái hiện tại "${state.phase}" chưa hoàn tất.`,
  );

  // 2. Grid dimensions & player stat bounds
  const expectedTiles = state.cols * state.rows;
  const gridOk =
    state.cols === 15 && state.rows === 11 && state.grid.length === expectedTiles;
  recordCheck(
    'bomber.grid_dimensions',
    gridOk,
    gridOk
      ? 'Bản đồ 15x11 (165 ô) nguyên vẹn.'
      : `Kích thước lưới không hợp lệ (${state.cols}x${state.rows}, len=${state.grid.length}).`,
  );

  const badPlayers = state.players.filter(
    (p) =>
      p.hp < 0 ||
      p.hp > p.maxHp ||
      p.score < 0 ||
      p.kills < 0 ||
      p.monstersKilled < 0 ||
      p.cratesBroken < 0 ||
      (p.alive && p.hp <= 0) ||
      (!p.alive && p.hp > 0),
  );
  recordCheck(
    'bomber.player_stats_and_hp',
    badPlayers.length === 0,
    badPlayers.length === 0
      ? `Chỉ số HP và điểm số của ${state.players.length} chiến binh hợp lệ.`
      : `Mâu thuẫn HP/điểm ở ${badPlayers.map((p) => p.id).join(', ')}.`,
  );

  // 3. Winner / Draw / Stage Clear consistency
  const isCampaign = state.mode === 'campaign' || state.mode === 'survival';
  const alivePlayers = state.players.filter((p) => p.alive);
  const aliveEnemies = state.enemies.filter((e) => e.alive);
  let outcomeOk = true;
  if (isCampaign) {
    if (state.phase === 'stage_clear') {
      outcomeOk =
        aliveEnemies.length === 0 &&
        Boolean(state.players[0]?.alive) &&
        state.winnerId === state.players[0]?.id;
    } else if (state.phase === 'finished') {
      outcomeOk = state.winnerId === null;
    }
  } else if (state.isDraw) {
    outcomeOk = state.winnerId === null && alivePlayers.length !== 1;
  } else {
    outcomeOk =
      alivePlayers.length === 1 && state.winnerId === alivePlayers[0].id;
  }

  recordCheck(
    'bomber.outcome_consistency',
    outcomeOk,
    outcomeOk
      ? state.isDraw
        ? 'Xác nhận HÒA TRẬN (không còn chiến binh độc nhất sinh tồn).'
        : state.phase === 'stage_clear'
          ? `Xác nhận vượt Màn ${state.stageNumber} (${state.starsEarned} sao).`
          : 'Kết quả người thắng khớp 100% trạng thái sinh tồn trên bản đồ.'
      : `Kết quả winnerId=${String(state.winnerId)} mâu thuẫn với trạng thái đấu trường.`,
  );

  // 4. Cross-check server verifiedResult when present
  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'bomber' && serverVerified.integrityPassed;
    recordCheck(
      'bomber.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp chứng thực máy chủ Đặt Boom HD (server_verified).'
        : 'Sai lệch với chứng thực máy chủ.',
    );
  }

  const sortedPlayers = [...state.players].sort((a, b) => {
    const aWin = !state.isDraw && a.id === state.winnerId ? 1 : 0;
    const bWin = !state.isDraw && b.id === state.winnerId ? 1 : 0;
    if (bWin !== aWin) return bWin - aWin;
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (b.eliminatedOrder !== a.eliminatedOrder) {
      return b.eliminatedOrder - a.eliminatedOrder;
    }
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
      eloDelta: serverRow?.eloDelta ?? 0,
      isBot: p.isBot,
    };
  });

  const localOutcome: MatchOutcome = state.isDraw
    ? 'draw'
    : myActorId && state.winnerId === myActorId
      ? 'win'
      : 'loss';

  const durationSec =
    serverVerified?.durationSec ?? Math.max(0, Math.round(state.elapsedSec));
  const rankedEligible = serverVerified?.rankedEligible ?? !isOffline;
  const rankedIneligibleReason =
    serverVerified?.rankedIneligibleReason ??
    (isOffline ? 'offline_match' : undefined);

  const digest =
    serverVerified?.digest ||
    computeCanonicalResultDigest({
      gameSlug: 'bomber',
      matchId: state.matchId,
      mode: state.mode,
      stageNumber: state.stageNumber,
      winnerId: state.winnerId,
      isDraw: state.isDraw,
      starsEarned: state.starsEarned,
      standings: standings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        outcome: s.outcome,
        score: s.score,
      })),
    });

  return {
    schemaVersion: 1,
    gameSlug: 'bomber',
    matchId: serverVerified?.matchId || state.matchId || 'bomber-local',
    mode: state.mode,
    ruleMode: isCampaign ? `stage:${state.stageNumber}` : state.mapId,
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, myActorId)
      : localOutcome,
    winnerId: state.isDraw ? null : state.winnerId,
    winnerTeam: null,
    isDraw: state.isDraw,
    turns: Math.max(1, Math.round(state.elapsedSec)),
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
