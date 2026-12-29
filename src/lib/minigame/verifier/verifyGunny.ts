import { GUNNY_BOSSES } from '@/lib/minigame/gunny/maps';
import type { GunnyGameState } from '@/lib/minigame/gunny/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  type VerificationCheck,
  type VerifiedStanding,
  resolveViewerOutcomeFromEnvelope,
} from '@/lib/minigame/verifier/types';

export interface VerifyGunnyOptions {
  myActorId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyGunnyResult(
  state: GunnyGameState,
  options?: VerifyGunnyOptions,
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

  // 1. Match finished phase
  recordCheck(
    'gunny.phase_finished',
    state.phase === 'finished',
    state.phase === 'finished'
      ? 'Trận đấu Gunny II đã hoàn tất (finished).'
      : `Trạng thái hiện tại "${state.phase}" chưa hoàn tất.`,
  );

  // 2. HP bounds & non-negative combat stats
  const badHp = state.actors.filter(
    (a) =>
      !Number.isFinite(a.hp) ||
      !Number.isFinite(a.maxHp) ||
      a.maxHp <= 0 ||
      a.hp < 0 ||
      a.hp > a.maxHp ||
      a.damageDealt < 0 ||
      a.kills < 0 ||
      a.pitKos < 0,
  );
  recordCheck(
    'gunny.hp_and_stats_bounds',
    badHp.length === 0,
    badHp.length === 0
      ? `HP và chỉ số chiến đấu của ${state.actors.length} đấu sĩ đều hợp lệ.`
      : `Chỉ số HP/sát thương không hợp lệ ở ${badHp.map((a) => a.id).join(', ')}.`,
  );

  // 3. Alive / dead & Pit-KO consistency
  const inconsistentAlive = state.actors.filter(
    (a) => (a.alive && a.hp <= 0) || (!a.alive && a.hp > 0),
  );
  recordCheck(
    'gunny.alive_dead_consistency',
    inconsistentAlive.length === 0,
    inconsistentAlive.length === 0
      ? 'Trạng thái sống/bị hạ gục & Đào Hố KO nhất quán với HP.'
      : `Mâu thuẫn trạng thái alive/HP ở ${inconsistentAlive.map((a) => a.id).join(', ')}.`,
  );

  // 4. Winner / Mutual-KO Draw consistency
  const team1Alive = state.actors.some((a) => a.team === 1 && a.alive);
  const team2Alive = state.actors.some((a) => a.team === 2 && a.alive);
  const boss =
    state.mode === 'boss_raid'
      ? state.actors.find((a) => a.playerType === 'boss')
      : undefined;
  const isDraw = state.winnerTeam === null;

  let winnerConsistent = true;
  if (isDraw) {
    // True mutual-KO draw requires neither side to remain standing
    winnerConsistent = !team1Alive && !team2Alive;
  } else if (state.mode === 'boss_raid') {
    winnerConsistent =
      state.winnerTeam === 1 ? Boolean(boss && !boss.alive) : !team1Alive;
  } else if (state.winnerTeam === 1) {
    winnerConsistent = !team2Alive && team1Alive;
  } else if (state.winnerTeam === 2) {
    winnerConsistent = !team1Alive && team2Alive;
  } else {
    winnerConsistent = false;
  }

  recordCheck(
    'gunny.winner_or_draw_consistency',
    winnerConsistent,
    winnerConsistent
      ? isDraw
        ? 'Xác nhận HÒA TRẬN (đồng quy vu tận - cả hai phe cùng gục ngã).'
        : `Đội chiến thắng (Team ${state.winnerTeam}) nhất quán với sinh tồn trên bản đồ.`
      : `Kết quả winnerTeam=${String(state.winnerTeam)} mâu thuẫn trạng thái sinh tồn (T1=${team1Alive}, T2=${team2Alive}).`,
  );

  // 5. Turn count validity
  const turnsOk = Number.isInteger(state.turnNumber) && state.turnNumber >= 0;
  recordCheck(
    'gunny.turn_count_valid',
    turnsOk,
    turnsOk
      ? `Số lượt thi đấu hợp lệ (${state.turnNumber} lượt).`
      : `Số lượt không hợp lệ (${state.turnNumber}).`,
  );

  // 6. Cross-verify server verifiedResult
  if (serverVerified) {
    const serverOk =
      serverVerified.gameSlug === 'gunny' &&
      serverVerified.isDraw === isDraw &&
      serverVerified.winnerTeam === state.winnerTeam &&
      serverVerified.integrityPassed;
    recordCheck(
      'gunny.server_cross_check',
      serverOk,
      serverOk
        ? 'Khớp 100% kết quả & ELO từ máy chủ (server_verified).'
        : 'Sai lệch giữa trạng thái cục bộ và chứng thực máy chủ.',
    );
  }

  const bossCleared = state.mode === 'boss_raid' && state.winnerTeam === 1;
  const bossReward =
    bossCleared && state.bossId ? GUNNY_BOSSES[state.bossId].rewardScore : 0;

  const sortedActors = [...state.actors].sort((a, b) => {
    const aWin = !isDraw && a.team === state.winnerTeam ? 1 : 0;
    const bWin = !isDraw && b.team === state.winnerTeam ? 1 : 0;
    if (bWin !== aWin) return bWin - aWin;
    if (b.damageDealt !== a.damageDealt) return b.damageDealt - a.damageDealt;
    return b.kills - a.kills;
  });

  const standings: VerifiedStanding[] = sortedActors.map((actor, idx) => {
    const serverRow = serverVerified?.standings.find(
      (sr) => sr.playerId === actor.id,
    );
    const actorOutcome: MatchOutcome = isDraw
      ? 'draw'
      : actor.team === state.winnerTeam
        ? 'win'
        : 'loss';
    const localScore =
      Math.round(actor.damageDealt * 0.4) +
      actor.kills * 250 +
      actor.pitKos * 350 +
      (actorOutcome === 'win' ? 400 : actorOutcome === 'draw' ? 200 : 100) +
      (actorOutcome === 'win' ? bossReward : 0);

    return {
      playerId: actor.id,
      displayName: actor.displayName,
      rank: serverRow?.rank ?? idx + 1,
      outcome: serverRow?.outcome ?? actorOutcome,
      score: serverRow?.score ?? localScore,
      eloDelta: serverRow?.eloDelta ?? 0,
      isBot: actor.isBot || actor.playerType === 'boss',
    };
  });

  const me =
    state.actors.find((a) => a.id === myActorId) ??
    state.actors.find((a) => a.team === 1 && !a.isBot) ??
    state.actors[0];
  const localOutcome: MatchOutcome = isDraw
    ? 'draw'
    : me && state.winnerTeam === me.team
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
      gameSlug: 'gunny',
      matchId: state.matchId,
      winnerTeam: state.winnerTeam,
      winnerActorId: state.winnerActorId,
      isDraw,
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
    gameSlug: 'gunny',
    matchId: serverVerified?.matchId || state.matchId || 'gunny-local',
    mode: state.mode,
    ruleMode: state.bossId ? `boss:${state.bossId}` : state.mapId,
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, me?.id ?? myActorId)
      : localOutcome,
    winnerId: isDraw ? null : state.winnerActorId,
    winnerTeam: state.winnerTeam,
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
