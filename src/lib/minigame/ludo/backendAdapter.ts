import {
  type LudoBoardThemeId,
  type LudoCaptureTarget,
  type LudoColor,
  type LudoDifficulty,
  type LudoEventType,
  type LudoGameEvent,
  type LudoGameState,
  type LudoHorseState,
  type LudoLastEmote,
  type LudoLeaderboardEntry,
  type LudoLegalMove,
  type LudoMatchHistoryItem,
  type LudoMode,
  type LudoMovePathStep,
  type LudoPhase,
  type LudoPlayerState,
  type LudoRoomPlayer,
  type LudoRoomSnapshot,
  type LudoStanding,
  isValidLudoColor,
  isValidLudoDifficulty,
  isValidLudoMode,
  isValidLudoTheme,
  LUDO_COLOR_ORDER,
} from '@/lib/minigame/ludo/types';
import {
  computeWinRate,
  normalizeRankNumber,
  normalizeRankTier,
} from '@/lib/minigame/shared/rankTier';
import { normalizeVerifiedResult } from '@/lib/minigame/verifier/types';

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

function normalizeColor(raw: unknown, fallbackIdx = 0): LudoColor {
  if (isValidLudoColor(raw)) return raw;
  return LUDO_COLOR_ORDER[fallbackIdx % LUDO_COLOR_ORDER.length];
}

function normalizeMode(raw: unknown): LudoMode {
  return isValidLudoMode(raw) ? raw : 'classic_vn';
}

function normalizeTheme(raw: unknown): LudoBoardThemeId {
  return isValidLudoTheme(raw) ? raw : 'royal_wood';
}

function normalizeDifficulty(raw: unknown): LudoDifficulty {
  return isValidLudoDifficulty(raw) ? raw : 'medium';
}

function normalizePath(
  raw: unknown,
  fallbackColor?: LudoColor,
  fallbackHorseIndex = 0,
): LudoMovePathStep[] {
  if (!Array.isArray(raw)) return [];
  const out: LudoMovePathStep[] = [];
  for (const item of raw) {
    const r = asRec(item);
    if (!r) continue;
    const zoneRaw = asStr(r.zone ?? r.location, 'track');
    const zone: LudoMovePathStep['zone'] =
      zoneRaw === 'stable' || zoneRaw === 'home' ? zoneRaw : 'track';
    const color = isValidLudoColor(r.color)
      ? r.color
      : isValidLudoColor(r.seatColor)
        ? r.seatColor
        : fallbackColor;
    const index =
      zone === 'home'
        ? asNum(r.homeRank ?? r.index ?? r.rank, 1)
        : zone === 'stable'
          ? asNum(r.index ?? r.horseIndex, fallbackHorseIndex)
          : asNum(r.trackPos ?? r.index ?? r.pos, 0);
    out.push({
      zone,
      ...(color ? { color } : {}),
      index,
    });
  }
  return out;
}

function normalizeHorse(
  raw: unknown,
  fallbackIdx: number,
  color: LudoColor,
): LudoHorseState {
  const r = asRec(raw);
  if (!r) {
    return {
      horseIndex: fallbackIdx,
      color,
      location: 'stable',
      trackPos: -1,
      stepsFromStart: -1,
      homeRank: 0,
      locked: false,
      shielded: false,
    };
  }
  const locRaw = asStr(r.location ?? r.zone, 'stable');
  const location: LudoHorseState['location'] =
    locRaw === 'track' || locRaw === 'home' ? locRaw : 'stable';
  const trackPos = asNum(r.trackPos ?? r.track_pos, -1);
  const homeRank = asNum(r.homeRank ?? r.home_rank, 0);
  const rawSteps = r.stepsFromStart ?? r.steps_from_start ?? r.steps;
  return {
    horseIndex: asNum(r.horseIndex ?? r.horse_index ?? r.index, fallbackIdx),
    color: normalizeColor(r.color ?? r.seatColor, LUDO_COLOR_ORDER.indexOf(color)),
    location,
    trackPos: location === 'track' ? trackPos : -1,
    stepsFromStart:
      location === 'track'
        ? asNum(rawSteps, 0)
        : location === 'home'
          ? asNum(rawSteps, 55 + homeRank)
          : -1,
    homeRank: location === 'home' ? homeRank : 0,
    locked: Boolean(r.locked ?? r.crowned),
    shielded: Boolean(r.shielded),
  };
}

function normalizeLegalMove(
  raw: unknown,
  idx: number,
  activeColor: LudoColor,
): LudoLegalMove | null {
  const r = asRec(raw);
  if (!r) return null;
  const actRaw = asStr(r.actionType ?? r.action_type, 'move_die');
  const actionType: LudoLegalMove['actionType'] =
    actRaw === 'deploy' || actRaw === 'move_combined' ? actRaw : 'move_die';
  const horseIndex = asNum(r.horseIndex ?? r.horse_index, 0);
  const dieIndex = asNum(r.dieIndex ?? r.die_index, 0);
  const dieValue = asNum(r.dieValue ?? r.die_value, 1);
  const targetTrack = asNum(r.targetTrack ?? r.target_track, -1);
  const targetHomeRank = asNum(r.targetHomeRank ?? r.target_home_rank, 0);
  const rawTargets = Array.isArray(r.captureTargets)
    ? r.captureTargets
    : Array.isArray(r.capture_targets)
      ? r.capture_targets
      : [];
  const captureTargets: LudoCaptureTarget[] = [];
  for (const item of rawTargets) {
    const tRec = asRec(item);
    if (!tRec) continue;
    const tCol = tRec.seatColor ?? tRec.color ?? tRec.seat_color;
    if (!isValidLudoColor(tCol)) continue;
    captureTargets.push({
      trackPos: asNum(tRec.trackPos ?? tRec.track_pos, -1),
      seatColor: tCol,
      horseIndex: asNum(tRec.horseIndex ?? tRec.horse_index, 0),
    });
  }
  const willCapture =
    Boolean(r.willCapture ?? r.will_capture) || captureTargets.length > 0;
  const willCrown = Boolean(r.willCrown ?? r.will_crown);
  const capColorRaw =
    r.captureColor ?? r.captureSeat ?? captureTargets[0]?.seatColor;
  const capHorseRaw =
    r.captureHorseIndex ?? r.captureHorse ?? captureTargets[0]?.horseIndex;
  const normalizedPath = normalizePath(r.path, activeColor, horseIndex);
  const isDoorwayEntry =
    targetHomeRank > 0 &&
    normalizedPath.length > 0 &&
    normalizedPath[0].zone === 'home' &&
    normalizedPath[0].index === 1 &&
    (targetHomeRank === 1 ? normalizedPath.length === 1 : normalizedPath.length === targetHomeRank);
  return {
    id: asStr(r.id, `${actionType}:h${horseIndex}:d${dieIndex}:${idx}`),
    actionType,
    horseIndex,
    dieIndex,
    dieValue,
    path: normalizedPath,
    willCapture,
    ...(isValidLudoColor(capColorRaw) ? { captureColor: capColorRaw } : {}),
    ...(typeof capHorseRaw === 'number' ? { captureHorseIndex: capHorseRaw } : {}),
    ...(captureTargets.length > 0 ? { captureTargets } : {}),
    willCrown,
    targetTrack,
    targetHomeRank,
    labelVi: asStr(
      r.labelVi ?? r.label,
      actionType === 'deploy'
        ? willCapture
          ? `Xuất chuồng Ngựa #${horseIndex + 1} & ĐÁ NGỰA!`
          : `Xuất chuồng Ngựa #${horseIndex + 1}`
        : willCapture
          ? `Ngựa #${horseIndex + 1} ĐÁ NGỰA (+${dieValue})`
          : willCrown
            ? `Ngựa #${horseIndex + 1} VỀ ĐÍCH BẬC ${targetHomeRank} (XX ${dieValue})!`
            : targetHomeRank > 0
              ? isDoorwayEntry
                ? `Ngựa #${horseIndex + 1} vào bậc ${targetHomeRank} (XX ${dieValue})`
                : `Ngựa #${horseIndex + 1} lên bậc ${targetHomeRank} (XX ${dieValue})`
              : `Ngựa #${horseIndex + 1} tiến ${dieValue} ô`,
    ),
  };
}

const LUCKY_EFFECT_SET = new Set<string>([
  'bonus_turn',
  'shield',
  'boost2',
  'jackpot',
]);

function normalizeLastEmote(raw: unknown): LudoLastEmote | null {
  const r = asRec(raw);
  if (!r) return null;
  const seq = asNum(r.seq, 0);
  const playerId = asStr(r.playerId ?? r.player_id).trim();
  const emoteId = asStr(r.emoteId ?? r.emote_id).trim();
  if (seq <= 0 || !playerId || !emoteId) return null;
  return {
    seq,
    playerId,
    emoteId,
    ...(typeof r.sentAt === 'string' ? { sentAt: r.sentAt } : {}),
  };
}

function localizeGoEventText(
  type: LudoEventType,
  rawText: unknown,
  rawDetail: unknown,
  dice: number[] | undefined,
  homeRank: number | undefined,
): string | undefined {
  if (typeof rawText === 'string' && rawText.trim()) {
    return rawText.trim();
  }
  const detail = typeof rawDetail === 'string' ? rawDetail.trim() : '';
  switch (detail) {
    case 'triple_double_bust':
      return 'TAM ĐÔI - MẤT LƯỢT!';
    case 'double':
      return dice && dice.length >= 2
        ? `ĐÔI ${dice[0]}-${dice[1]}!`
        : 'TUNG ĐÔI!';
    case 'one_six':
      return 'RA CHUỒNG 1-6!';
    case 'six_bonus':
      return 'XÚC XẮC 6!';
    case 'blocked':
      return 'Không có nước đi hợp lệ';
    case 'bonus_turn':
      return type === 'tile_lucky' ? 'Ô BÍ ẨN: +1 LƯỢT!' : '+1 LƯỢT!';
    case 'shield':
      return 'KHIÊN BẢO VỆ!';
    case 'boost2':
      return 'Ô BÍ ẨN: PHI VỌT +2!';
    case 'jackpot':
      return 'JACKPOT +300 ĐIỂM!';
    case '+3':
      return 'TĂNG TỐC +3!';
    case 'all_horses_crowned':
      return 'VÔ ĐỊCH 4 VƯƠNG MIỆN!';
    case 'forfeit':
      return 'CHIẾN THẮNG DO ĐỐI THỦ RỜI BÀN!';
    case 'turn_limit':
      return 'HẾT GIỚI HẠN LƯỢT ĐẤU!';
    default:
      break;
  }
  if (type === 'horse_capture') return 'ĐÁ BAY!';
  if (type === 'horse_crown' && homeRank && homeRank > 0) {
    return `VỀ ĐÍCH BẬC ${homeRank}!`;
  }
  if (type === 'triple_double_bust') return 'TAM ĐÔI - MẤT LƯỢT!';
  // Never leak raw machine-token identifiers into Vietnamese UI
  if (!detail || /^[a-z0-9_+:-]+$/i.test(detail)) {
    return undefined;
  }
  return detail;
}

function normalizeEvent(raw: unknown, idx: number): LudoGameEvent | null {
  const r = asRec(raw);
  if (!r) return null;
  const rawType = asStr(r.type, 'horse_hop');
  const detailStr = typeof r.detail === 'string' ? r.detail.trim() : '';
  const type = (
    rawType === 'triple_double' ||
    (rawType === 'no_moves' && detailStr === 'triple_double_bust')
      ? 'triple_double_bust'
      : rawType
  ) as LudoEventType;
  const colorRaw = r.color ?? r.seatColor;
  const color = isValidLudoColor(colorRaw) ? colorRaw : undefined;
  const targetColorRaw = r.targetColor ?? r.targetSeat;
  const targetHorseRaw = r.targetHorseIndex ?? r.targetHorse;
  const horseIdx = typeof r.horseIndex === 'number' ? r.horseIndex : undefined;
  const path = Array.isArray(r.path)
    ? normalizePath(r.path, color, horseIdx ?? 0)
    : undefined;
  const firstTrack = path?.find((st) => st.zone === 'track')?.index;
  const lastTrack = path
    ? [...path].reverse().find((st) => st.zone === 'track')?.index
    : undefined;
  const toHomeRankRaw = r.toHomeRank ?? r.homeRank;
  const toHomeRank =
    typeof toHomeRankRaw === 'number' && toHomeRankRaw > 0
      ? toHomeRankRaw
      : undefined;
  const dice = Array.isArray(r.dice)
    ? r.dice.map((d) => asNum(d, 1))
    : undefined;
  const luckyEffectRaw =
    typeof r.luckyEffect === 'string'
      ? r.luckyEffect
      : type === 'tile_lucky' && LUCKY_EFFECT_SET.has(detailStr)
        ? detailStr
        : undefined;
  const text = localizeGoEventText(type, r.text, r.detail, dice, toHomeRank);

  return {
    seq: asNum(r.seq, idx + 1),
    type,
    ...(typeof r.playerId === 'string' ? { playerId: r.playerId } : {}),
    ...(color ? { color } : {}),
    ...(horseIdx !== undefined ? { horseIndex: horseIdx } : {}),
    ...(isValidLudoColor(targetColorRaw)
      ? { targetColor: targetColorRaw }
      : {}),
    ...(typeof targetHorseRaw === 'number'
      ? { targetHorseIndex: targetHorseRaw }
      : {}),
    ...(dice ? { dice } : {}),
    ...(path ? { path } : {}),
    ...(typeof r.fromTrack === 'number'
      ? { fromTrack: r.fromTrack }
      : type === 'horse_capture' && firstTrack !== undefined
        ? { fromTrack: firstTrack }
        : {}),
    ...(typeof r.toTrack === 'number'
      ? { toTrack: r.toTrack }
      : lastTrack !== undefined
        ? { toTrack: lastTrack }
        : {}),
    ...(toHomeRank !== undefined ? { toHomeRank } : {}),
    ...(luckyEffectRaw
      ? { luckyEffect: luckyEffectRaw as LudoGameEvent['luckyEffect'] }
      : {}),
    ...(typeof r.emoteId === 'string' ? { emoteId: r.emoteId } : {}),
    ...(text ? { text } : {}),
  };
}

export function normalizeLudoGameState(raw: unknown): LudoGameState | null {
  const rec = asRec(raw);
  if (!rec || !Array.isArray(rec.players)) return null;

  const rawPhase = asStr(rec.phase, 'awaiting_roll');
  const phase: LudoPhase =
    rawPhase === 'finished' || rawPhase === 'match_over'
      ? 'finished'
      : rawPhase === 'waiting_move' || rawPhase === 'awaiting_move'
        ? 'waiting_move'
        : 'waiting_roll';

  const rawStandings = Array.isArray(rec.standings)
    ? rec.standings
    : Array.isArray(rec.finalStandings)
      ? rec.finalStandings
      : [];
  const eloByPlayer = new Map<string, number>();
  const standings: LudoStanding[] = rawStandings
    .map((item, idx): LudoStanding | null => {
      const s = asRec(item);
      if (!s) return null;
      const pid = asStr(s.playerId, `p-${idx + 1}`);
      if (typeof s.eloDelta === 'number') {
        eloByPlayer.set(pid, s.eloDelta);
      }
      return {
        playerId: pid,
        displayName: asStr(s.displayName, `Kỵ Sĩ ${idx + 1}`),
        color: normalizeColor(s.color ?? s.seatColor, idx),
        rank: asNum(s.rank ?? s.placement, idx + 1),
        horsesFinished: asNum(s.horsesFinished, 0),
        captures: asNum(s.captures, 0),
        score: asNum(s.score, 0),
        isBot: Boolean(s.isBot),
      };
    })
    .filter((s): s is LudoStanding => s !== null);

  const players: LudoPlayerState[] = rec.players
    .map((item, idx): LudoPlayerState | null => {
      const p = asRec(item);
      if (!p) return null;
      const id = asStr(p.id, `p-${idx + 1}`);
      const color = normalizeColor(p.color ?? p.seatColor ?? p.seat_color, idx);
      const rawHorses = Array.isArray(p.horses) ? p.horses : [];
      const horses: LudoHorseState[] = Array.from({ length: 4 }, (_, hi) =>
        normalizeHorse(rawHorses[hi], hi, color),
      );
      const eloDelta =
        typeof p.eloDelta === 'number' ? p.eloDelta : eloByPlayer.get(id);
      return {
        id,
        seatIndex: asNum(p.seatIndex ?? p.seat_index, idx),
        playerType:
          p.playerType === 'user' || p.playerType === 'bot'
            ? p.playerType
            : p.isBot
              ? 'bot'
              : 'guest',
        playerId: typeof p.playerId === 'string' ? p.playerId : null,
        displayName: asStr(p.displayName, `Kỵ Sĩ ${idx + 1}`),
        color,
        isBot: Boolean(p.isBot),
        botDifficulty: normalizeDifficulty(p.botDifficulty ?? p.aiDifficulty),
        horses,
        horsesFinished: asNum(
          p.horsesFinished ?? p.horses_finished,
          horses.filter((h) => h.locked).length,
        ),
        captures: asNum(p.captures, 0),
        timesCaptured: asNum(p.timesCaptured ?? p.times_captured, 0),
        doubleRolls: asNum(p.doubleRolls ?? p.double_rolls, 0),
        score: asNum(p.score, 0),
        ...(eloDelta !== undefined ? { eloDelta } : {}),
      };
    })
    .filter((p): p is LudoPlayerState => p !== null);

  if (players.length === 0) return null;

  const currentTurnIndex = Math.max(
    0,
    Math.min(
      players.length - 1,
      asNum(
        rec.currentTurnIndex ?? rec.currentTurnSeat ?? rec.currentPlayerIndex,
        0,
      ),
    ),
  );
  const currentPlayer = players[currentTurnIndex] ?? players[0];

  const dice = Array.isArray(rec.dice) ? rec.dice.map((d) => asNum(d, 1)) : [];
  let usedDiceIndices: number[] = [];
  if (Array.isArray(rec.usedDiceIndices)) {
    usedDiceIndices = rec.usedDiceIndices.map((i) => asNum(i, 0));
  } else if (Array.isArray(rec.diceUsed)) {
    usedDiceIndices = rec.diceUsed
      .map((used, i) => (used ? i : -1))
      .filter((i) => i >= 0);
  }

  const rawLegal = Array.isArray(rec.legalMoves) ? rec.legalMoves : [];
  const legalMoves = rawLegal
    .map((m, i) => normalizeLegalMove(m, i, currentPlayer.color))
    .filter((m): m is LudoLegalMove => m !== null);

  const rawEvents = Array.isArray(rec.lastEvents)
    ? rec.lastEvents
    : Array.isArray(rec.events)
      ? rec.events
      : [];
  const lastEvents = rawEvents
    .map((e, i) => normalizeEvent(e, i))
    .filter((e): e is LudoGameEvent => e !== null);

  const winnerId =
    typeof rec.winnerId === 'string' && rec.winnerId.trim()
      ? rec.winnerId.trim()
      : null;

  return {
    matchId: asStr(rec.matchId ?? rec.id, 'ludo-online'),
    mode: normalizeMode(rec.mode),
    boardTheme: normalizeTheme(rec.boardTheme ?? rec.board_theme),
    phase,
    turnNumber: Math.max(1, asNum(rec.turnNumber, 1)),
    currentTurnIndex,
    currentPlayerId: asStr(
      rec.currentPlayerId ?? rec.currentTurnId,
      currentPlayer.id,
    ),
    currentColor: normalizeColor(
      rec.currentColor,
      LUDO_COLOR_ORDER.indexOf(currentPlayer.color),
    ),
    dice,
    usedDiceIndices,
    pendingBonusTurn: Boolean(rec.pendingBonusTurn ?? rec.bonusTurnEarned),
    consecutiveDoubles: asNum(rec.consecutiveDoubles, 0),
    turnDeadlineMs: asNum(rec.turnDeadlineMs, Date.now() + 25_000),
    players,
    legalMoves,
    eventSeq: asNum(
      rec.eventSeq,
      lastEvents.length > 0 ? lastEvents[lastEvents.length - 1].seq : 0,
    ),
    lastEvents,
    winnerId,
    winnerColor: isValidLudoColor(rec.winnerColor)
      ? rec.winnerColor
      : (players.find((p) => p.id === winnerId)?.color ?? null),
    isDraw: Boolean(rec.isDraw),
    ...(typeof (rec.endReason ?? rec.end_reason) === 'string' &&
    asStr(rec.endReason ?? rec.end_reason).trim()
      ? { endReason: asStr(rec.endReason ?? rec.end_reason).trim() }
      : {}),
    ...(normalizeLastEmote(rec.lastEmote ?? rec.last_emote)
      ? { lastEmote: normalizeLastEmote(rec.lastEmote ?? rec.last_emote) }
      : {}),
    standings,
    totalCaptures: asNum(rec.totalCaptures, 0),
    rngState: 0,
    startedAt: asStr(rec.startedAt, new Date().toISOString()),
    finishedAt: typeof rec.finishedAt === 'string' ? rec.finishedAt : null,
  };
}

function normalizeRoomPlayer(raw: unknown, idx: number): LudoRoomPlayer | null {
  const r = asRec(raw);
  if (!r) return null;
  const id = asStr(r.id).trim();
  if (!id) return null;
  return {
    id,
    seatIndex: asNum(r.seatIndex ?? r.seat_index, idx),
    playerType:
      r.playerType === 'user' || r.playerType === 'bot'
        ? r.playerType
        : r.isBot
          ? 'bot'
          : 'guest',
    playerId: typeof r.playerId === 'string' ? r.playerId : null,
    displayName: asStr(r.displayName, `Kỵ Sĩ ${idx + 1}`),
    color: normalizeColor(r.color ?? r.seatColor ?? r.seat_color, idx),
    isHost: Boolean(r.isHost ?? r.is_host),
    isBot: Boolean(r.isBot ?? r.is_bot),
    ready: r.ready === undefined ? true : Boolean(r.ready),
    connected: r.connected === undefined ? true : Boolean(r.connected),
  };
}

export function normalizeLudoRoomSnapshot(
  raw: unknown,
): LudoRoomSnapshot | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const rec = asRec(outer.room) ?? outer;
  const id = asStr(rec.id).trim();
  if (!id) return null;

  const rawPlayers = Array.isArray(rec.players) ? rec.players : [];
  const players = rawPlayers
    .map((p, i) => normalizeRoomPlayer(p, i))
    .filter((p): p is LudoRoomPlayer => p !== null);

  const statusRaw = asStr(rec.status, 'waiting');
  const status: LudoRoomSnapshot['status'] =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';

  const myActorRaw = rec.myActorId ?? outer.myActorId ?? rec.my_actor_id;
  const hostActorRaw = rec.hostActorId ?? rec.host_actor_id;
  const hostPlayerRaw = rec.hostPlayerId ?? rec.host_player_id;
  const isHostRaw = rec.isHost ?? outer.isHost;

  return {
    id,
    roomCode: asStr(
      rec.roomCode ?? rec.room_code,
      id.slice(0, 6).toUpperCase(),
    ),
    ...(typeof rec.name === 'string' && rec.name.trim()
      ? { name: rec.name.trim() }
      : {}),
    status,
    mode: normalizeMode(rec.mode),
    boardTheme: normalizeTheme(rec.boardTheme ?? rec.board_theme),
    maxPlayers: Math.max(
      2,
      Math.min(4, asNum(rec.maxPlayers ?? rec.max_players, 4)),
    ),
    aiDifficulty: normalizeDifficulty(
      rec.aiDifficulty ?? rec.botDifficulty ?? rec.ai_difficulty,
    ),
    isPrivate: Boolean(rec.isPrivate ?? rec.is_private),
    hasPassword: Boolean(rec.hasPassword ?? rec.has_password),
    hostActorId: asStr(hostActorRaw, players[0]?.id ?? ''),
    ...(typeof hostPlayerRaw === 'string' && hostPlayerRaw.trim()
      ? { hostPlayerId: hostPlayerRaw.trim() }
      : {}),
    myActorId:
      typeof myActorRaw === 'string' && myActorRaw.trim()
        ? myActorRaw.trim()
        : null,
    ...(typeof isHostRaw === 'boolean' ? { isHost: isHostRaw } : {}),
    version: asNum(rec.version, 1),
    rematchRoomId:
      typeof rec.rematchRoomId === 'string' && rec.rematchRoomId.trim()
        ? rec.rematchRoomId.trim()
        : null,
    players,
    gameState: normalizeLudoGameState(rec.gameState ?? rec.game_state),
    ...(normalizeLastEmote(rec.lastEmote ?? rec.last_emote ?? outer.lastEmote)
      ? {
          lastEmote: normalizeLastEmote(
            rec.lastEmote ?? rec.last_emote ?? outer.lastEmote,
          ),
        }
      : {}),
    verifiedResult: normalizeVerifiedResult(
      rec.verifiedResult ?? rec.verified_result ?? outer.verifiedResult,
    ),
    createdAt: asStr(rec.createdAt ?? rec.created_at, new Date().toISOString()),
    updatedAt: asStr(rec.updatedAt ?? rec.updated_at, new Date().toISOString()),
  };
}

export function normalizeLudoLeaderboard(raw: unknown): {
  entries: LudoLeaderboardEntry[];
  total: number;
  myEntry: LudoLeaderboardEntry | null;
} {
  const rec = asRec(raw);
  if (!rec) return { entries: [], total: 0, myEntry: null };
  const list = Array.isArray(rec.entries)
    ? rec.entries
    : Array.isArray(rec.items)
      ? rec.items
      : [];

  const parseEntry = (
    item: unknown,
    fallbackRank: number,
  ): LudoLeaderboardEntry | null => {
    const r = asRec(item);
    if (!r) return null;
    const playerId = asStr(r.playerId ?? r.player_id).trim();
    if (!playerId) return null;
    const eloRating = asNum(r.eloRating ?? r.elo_rating, 1200);
    const matchesPlayed = asNum(r.matchesPlayed ?? r.matches_played, 0);
    const wins = asNum(r.wins, 0);
    return {
      rank: normalizeRankNumber(r.rank, fallbackRank),
      playerType:
        r.playerType === 'user' || r.player_type === 'user' ? 'user' : 'guest',
      playerId,
      displayName: asStr(r.displayName ?? r.display_name, 'Kỵ Sĩ'),
      username: typeof r.username === 'string' ? r.username : null,
      eloRating,
      peakElo: Math.max(eloRating, asNum(r.peakElo ?? r.peak_elo, eloRating)),
      matchesPlayed,
      wins,
      losses: asNum(r.losses, Math.max(0, matchesPlayed - wins)),
      winRate:
        typeof r.winRate === 'number' && Number.isFinite(r.winRate)
          ? r.winRate
          : computeWinRate(wins, matchesPlayed),
      classicVnWins: asNum(r.classicVnWins ?? r.classic_vn_wins, 0),
      turboArcadeWins: asNum(r.turboArcadeWins ?? r.turbo_arcade_wins, 0),
      totalCaptures: asNum(r.totalCaptures ?? r.total_captures, 0),
      totalHorsesFinished: asNum(
        r.totalHorsesFinished ?? r.total_horses_finished,
        0,
      ),
      bestScore: asNum(r.bestScore ?? r.best_score, 0),
      currentStreak: asNum(r.currentStreak ?? r.current_streak, 0),
      bestStreak: asNum(r.bestStreak ?? r.best_streak, 0),
      rankTier: normalizeRankTier(r.rankTier ?? r.rank_tier, eloRating),
    };
  };

  const offset = asNum(rec.offset, 0);
  const entries = list
    .map((item, idx) => parseEntry(item, offset + idx + 1))
    .filter((e): e is LudoLeaderboardEntry => e !== null);
  const myEntry = parseEntry(rec.myEntry ?? rec.my_entry, 0);
  return {
    entries,
    total: asNum(rec.total, entries.length),
    myEntry,
  };
}

export function normalizeLudoHistory(raw: unknown): LudoMatchHistoryItem[] {
  const rec = asRec(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(rec?.matches)
      ? rec.matches
      : Array.isArray(rec?.items)
        ? rec.items
        : [];
  return list
    .map((item): LudoMatchHistoryItem | null => {
      const r = asRec(item);
      if (!r) return null;
      const id = asStr(r.id ?? r.matchId ?? r.match_id).trim();
      if (!id) return null;
      return {
        id,
        mode: normalizeMode(r.mode),
        boardTheme: normalizeTheme(r.boardTheme ?? r.board_theme),
        winnerName: asStr(r.winnerName ?? r.winner_name, 'Kỵ Sĩ'),
        placement: asNum(r.placement, 1),
        horsesFinished: asNum(r.horsesFinished ?? r.horses_finished, 0),
        captures: asNum(r.captures, 0),
        score: asNum(r.score, 0),
        eloDelta: asNum(r.eloDelta ?? r.elo_delta, 0),
        durationSec: asNum(r.durationSec ?? r.duration_sec, 0),
        finishedAt: asStr(
          r.finishedAt ?? r.finished_at,
          new Date().toISOString(),
        ),
      };
    })
    .filter((h): h is LudoMatchHistoryItem => h !== null);
}
