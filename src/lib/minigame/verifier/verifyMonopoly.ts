import { MONOPOLY_CONSTANTS } from '@/lib/minigame/monopoly/boardData';
import {
  computePlayerNetWorth,
  getTotalBankInventoryCheck,
} from '@/lib/minigame/monopoly/rulesHelpers';
import { computeFinalStandings } from '@/lib/minigame/monopoly/scoring';
import type { MonopolyGameState } from '@/lib/minigame/monopoly/types';
import { computeCanonicalResultDigest } from '@/lib/minigame/verifier/digest';
import {
  type GameResultEnvelope,
  type MatchOutcome,
  type VerificationCheck,
  type VerifiedStanding,
  resolveViewerOutcomeFromEnvelope,
} from '@/lib/minigame/verifier/types';

export interface VerifyMonopolyOptions {
  localPlayerId?: string | null;
  isOffline?: boolean;
  serverVerified?: GameResultEnvelope | null;
}

export function verifyMonopolyResult(
  state: MonopolyGameState,
  options?: VerifyMonopolyOptions,
): GameResultEnvelope {
  const localPlayerId = options?.localPlayerId ?? null;
  const isOffline = Boolean(options?.isOffline);
  const serverVerified = options?.serverVerified ?? null;

  const checks: VerificationCheck[] = [];
  const violations: string[] = [];

  const recordCheck = (code: string, passed: boolean, detail: string) => {
    checks.push({ code, passed, detail });
    if (!passed) violations.push(`${code}: ${detail}`);
  };

  // 1. Match completion phase
  recordCheck(
    'monopoly.phase_finished',
    state.phase === 'game_over',
    state.phase === 'game_over'
      ? 'Trận đấu đã kết thúc hợp lệ (game_over).'
      : `Trạng thái hiện tại "${state.phase}" chưa kết thúc.`,
  );

  // 2. Non-negative player cash & valid tile bounds (0..39)
  const badCash = state.players.filter(
    (p) => !Number.isFinite(p.cash) || p.cash < 0,
  );
  recordCheck(
    'monopoly.cash_non_negative',
    badCash.length === 0,
    badCash.length === 0
      ? `Tất cả ${state.players.length} người chơi có số dư hợp lệ (>= 0).`
      : `Phát hiện số dư âm/không hợp lệ ở ${badCash.map((p) => p.id).join(', ')}.`,
  );

  const badTiles = state.players.filter(
    (p) => !Number.isInteger(p.position) || p.position < 0 || p.position > 39,
  );
  recordCheck(
    'monopoly.tile_bounds',
    badTiles.length === 0,
    badTiles.length === 0
      ? 'Vị trí mọi linh vật đều nằm trong phạm vi 0..39.'
      : `Vị trí ô không hợp lệ ở ${badTiles.map((p) => `${p.id}@${p.position}`).join(', ')}.`,
  );

  // 3. Bank house/hotel conservation (<= 32 houses, <= 12 hotels)
  const inventory = getTotalBankInventoryCheck(state);
  const bankOk =
    inventory.housesValid &&
    inventory.hotelsValid &&
    inventory.housesOnBoard <= MONOPOLY_CONSTANTS.MAX_BANK_HOUSES &&
    inventory.hotelsOnBoard <= MONOPOLY_CONSTANTS.MAX_BANK_HOTELS &&
    state.bankHousesRemaining >= 0 &&
    state.bankHotelsRemaining >= 0;
  recordCheck(
    'monopoly.bank_building_caps',
    bankOk,
    bankOk
      ? `Ngân hàng bảo toàn: ${inventory.housesOnBoard}/32 nhà, ${inventory.hotelsOnBoard}/12 khách sạn.`
      : `Vượt giới hạn ngân hàng: ${inventory.housesOnBoard}/32 nhà, ${inventory.hotelsOnBoard}/12 khách sạn.`,
  );

  // 4. Unique & valid property ownership (no orphaned or bankrupt owners)
  const playerMap = new Map(state.players.map((p) => [p.id, p]));
  const badOwners: string[] = [];
  for (const [tileKey, prop] of Object.entries(state.properties)) {
    if (!prop.ownerId) continue;
    const owner = playerMap.get(prop.ownerId);
    if (!owner) {
      badOwners.push(`tile#${tileKey}:unknown(${prop.ownerId})`);
    } else if (owner.bankrupt) {
      badOwners.push(`tile#${tileKey}:bankrupt(${prop.ownerId})`);
    }
    if (prop.houses < 0 || prop.houses > 4 || (prop.hotel && prop.houses > 0)) {
      badOwners.push(`tile#${tileKey}:buildings(${prop.houses}/${prop.hotel})`);
    }
  }
  recordCheck(
    'monopoly.property_ownership_integrity',
    badOwners.length === 0,
    badOwners.length === 0
      ? 'Quyền sở hữu & số nhà/khách sạn trên 40 ô nhất quán.'
      : `Sở hữu tài sản bất thường: ${badOwners.slice(0, 4).join(', ')}.`,
  );

  // 5. Standings monotonicity & net worth check
  const hasStateStandings = state.standings.length > 0;
  const effectiveStandings = hasStateStandings
    ? state.standings
    : computeFinalStandings(state, state.winnerId);

  let monotonicOk = effectiveStandings.length === state.players.length;
  let seenBankrupt = false;
  let prevBankruptOrder = Infinity;
  let netWorthOk = true;
  for (let i = 0; i < effectiveStandings.length; i += 1) {
    const row = effectiveStandings[i];
    const player = playerMap.get(row.playerId);
    if (!player || row.placement !== i + 1) {
      monotonicOk = false;
      break;
    }
    if (player.bankrupt) {
      seenBankrupt = true;
      const bOrder = player.bankruptOrder ?? 0;
      if (bOrder > prevBankruptOrder) {
        monotonicOk = false;
      }
      prevBankruptOrder = bOrder;
    } else {
      if (seenBankrupt) {
        monotonicOk = false;
      }
      const computedWorth = computePlayerNetWorth(state, player.id);
      if (Math.abs(row.netWorth - computedWorth) > 1) {
        netWorthOk = false;
      }
    }
  }
  recordCheck(
    'monopoly.standings_monotonic',
    monotonicOk,
    monotonicOk
      ? 'Thứ hạng xếp hạng tuân thủ nguyên tắc còn sống > phá sản đảo ngược.'
      : 'Thứ hạng standings không khớp thứ tự phá sản hoặc thiếu người chơi.',
  );
  recordCheck(
    'monopoly.net_worth_accuracy',
    netWorthOk,
    netWorthOk
      ? 'Tài sản ròng từng người chơi khớp chính xác tiền mặt + đất + công trình.'
      : 'Sai lệch tài sản ròng giữa trạng thái bàn và bảng tổng sắp.',
  );

  // 6. Winner matches rank #1
  const rank1 = effectiveStandings[0] ?? null;
  const winnerId = state.winnerId ?? rank1?.playerId ?? null;
  const isDraw = winnerId === null;
  const winnerOk =
    isDraw || (rank1 !== null && rank1.playerId === winnerId);
  recordCheck(
    'monopoly.winner_matches_rank1',
    winnerOk,
    winnerOk
      ? winnerId
        ? `Nhà vô địch (${winnerId}) khớp hạng #1.`
        : 'Trận đấu kết thúc hòa.'
      : `winnerId (${winnerId}) không khớp hạng #1 (${rank1?.playerId ?? 'none'}).`,
  );

  // 7. Cross-verify server verifiedResult when available
  if (serverVerified) {
    const serverMatchOk =
      serverVerified.gameSlug === 'monopoly' &&
      serverVerified.winnerId === winnerId &&
      serverVerified.integrityPassed;
    recordCheck(
      'monopoly.server_cross_check',
      serverMatchOk,
      serverMatchOk
        ? 'Khớp 100% chứng thực máy chủ (server_verified).'
        : 'Phát hiện sai lệch giữa dữ liệu cục bộ và chứng thực máy chủ.',
    );
  }

  const verifiedStandings: VerifiedStanding[] = effectiveStandings.map((s) => {
    const serverRow = serverVerified?.standings.find(
      (sr) => sr.playerId === s.playerId,
    );
    const outcome: MatchOutcome = isDraw
      ? 'draw'
      : s.playerId === winnerId
        ? 'win'
        : 'loss';
    return {
      playerId: s.playerId,
      displayName: s.displayName,
      rank: s.placement,
      outcome,
      score: serverRow?.score ?? s.score,
      eloDelta: serverRow?.eloDelta ?? s.eloDelta,
      isBot: s.playerType === 'bot',
    };
  });

  const viewerOutcome: MatchOutcome = isDraw
    ? 'draw'
    : localPlayerId
      ? localPlayerId === winnerId
        ? 'win'
        : 'loss'
      : 'win';

  const rankedEligible =
    serverVerified?.rankedEligible ??
    (!isOffline && state.ruleMode === 'official');
  const rankedIneligibleReason =
    serverVerified?.rankedIneligibleReason ??
    (isOffline
      ? 'offline_match'
      : state.ruleMode !== 'official'
        ? 'house_rules'
        : undefined);

  const startedMs = state.startedAt ? Date.parse(state.startedAt) : NaN;
  const finishedMs = state.finishedAt ? Date.parse(state.finishedAt) : NaN;
  const durationSec =
    serverVerified?.durationSec ??
    (Number.isFinite(startedMs) && Number.isFinite(finishedMs)
      ? Math.max(0, Math.round((finishedMs - startedMs) / 1000))
      : 0);

  const verificationSource = serverVerified
    ? 'server_verified'
    : hasStateStandings
      ? 'local_verified'
      : 'local_unverified';

  const digest =
    serverVerified?.digest ||
    computeCanonicalResultDigest({
      gameSlug: 'monopoly',
      matchId: state.gameId,
      winnerId,
      turns: state.turnNumber,
      standings: verifiedStandings.map((s) => ({
        id: s.playerId,
        rank: s.rank,
        score: s.score,
      })),
    });

  const envelope: GameResultEnvelope = {
    schemaVersion: 1,
    gameSlug: 'monopoly',
    matchId: serverVerified?.matchId || state.gameId || 'monopoly-local',
    mode: state.mode,
    ruleMode: state.ruleMode,
    outcome: serverVerified
      ? resolveViewerOutcomeFromEnvelope(serverVerified, localPlayerId)
      : viewerOutcome,
    winnerId,
    winnerTeam: null,
    isDraw,
    turns: state.turnNumber,
    durationSec,
    rankedEligible,
    ...(rankedIneligibleReason ? { rankedIneligibleReason } : {}),
    integrityPassed: violations.length === 0,
    verificationSource,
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
    standings: verifiedStandings,
  };

  return envelope;
}
