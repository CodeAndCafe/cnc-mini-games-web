import { isValidBomberCharacterId } from '@/lib/minigame/bomber/characters';
import { isValidBomberMapId } from '@/lib/minigame/bomber/maps';
import {
  BOMBER_COLS,
  BOMBER_ROWS,
  type BomberDifficulty,
  type BomberGameState,
  type BomberLeaderboardEntry,
  type BomberMatchHistoryItem,
  type BomberMode,
  type BomberRoomPlayer,
  type BomberRoomSnapshot,
} from '@/lib/minigame/bomber/types';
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

function normalizeMode(raw: unknown): BomberMode {
  if (
    raw === 'campaign' ||
    raw === 'ai_battle' ||
    raw === 'online_pvp' ||
    raw === 'survival'
  ) {
    return raw;
  }
  return 'online_pvp';
}

function normalizeDifficulty(raw: unknown): BomberDifficulty {
  if (raw === 'easy' || raw === 'medium' || raw === 'hard') return raw;
  return 'medium';
}

function normalizePlayer(raw: unknown, idx: number): BomberRoomPlayer | null {
  const rec = asRec(raw);
  if (!rec) return null;
  const id = asStr(rec.id).trim();
  if (!id) return null;
  const charRaw = rec.characterId ?? rec.character_id;
  return {
    id,
    seatIndex: asNum(rec.seatIndex ?? rec.seat_index, idx),
    playerType:
      rec.playerType === 'user' || rec.playerType === 'bot'
        ? rec.playerType
        : rec.isBot
          ? 'bot'
          : 'guest',
    playerId:
      typeof rec.playerId === 'string'
        ? rec.playerId
        : typeof rec.player_id === 'string'
          ? rec.player_id
          : null,
    displayName: asStr(rec.displayName ?? rec.display_name, `Bomber ${idx + 1}`),
    characterId: isValidBomberCharacterId(charRaw) ? charRaw : 'classic',
    isHost: Boolean(rec.isHost ?? rec.is_host),
    isBot: Boolean(rec.isBot ?? rec.is_bot),
    ready: Boolean(rec.ready ?? true),
    connected: rec.connected === undefined ? true : Boolean(rec.connected),
  };
}

function mapWireTile(raw: unknown): BomberGameState['grid'][number] {
  if (raw === 'crate') return 'brick';
  if (typeof raw === 'string' && raw.trim()) {
    return raw as BomberGameState['grid'][number];
  }
  return 'empty';
}

function flattenWireGrid(rawGrid: unknown[]): BomberGameState['grid'] {
  if (rawGrid.length > 0 && Array.isArray(rawGrid[0])) {
    const flat: BomberGameState['grid'] = [];
    for (const row of rawGrid) {
      if (Array.isArray(row)) {
        for (const cell of row) {
          flat.push(mapWireTile(cell));
        }
      }
    }
    return flat;
  }
  return rawGrid.map((cell) => mapWireTile(cell));
}

function normalizeWireDirection(raw: unknown): 'up' | 'down' | 'left' | 'right' {
  if (raw === 'up' || raw === 'down' || raw === 'left' || raw === 'right') {
    return raw;
  }
  return 'down';
}

export function normalizeBomberGameState(raw: unknown): BomberGameState | null {
  const rec = asRec(raw);
  if (!rec || !Array.isArray(rec.grid) || !Array.isArray(rec.players)) {
    return null;
  }
  const mapRaw = rec.mapId ?? rec.map_id;
  const tick = asNum(rec.tick, 0);
  const rawPhase = asStr(rec.phase, 'playing');
  const phase: BomberGameState['phase'] =
    rawPhase === 'match_over' || rawPhase === 'finished'
      ? 'finished'
      : rawPhase === 'stage_clear'
        ? 'stage_clear'
        : rawPhase === 'paused'
          ? 'paused'
          : 'playing';

  const players: BomberGameState['players'] = rec.players
    .map((item, idx): BomberGameState['players'][number] | null => {
      const p = asRec(item);
      if (!p) return null;
      const alive = Boolean(p.alive);
      const rawX = asNum(p.x, 1);
      const rawY = asNum(p.y, 1);
      const isIntCoord =
        typeof p.col !== 'number' && Number.isInteger(rawX) && Number.isInteger(rawY);
      const col = typeof p.col === 'number' ? p.col : Math.floor(rawX);
      const row = typeof p.row === 'number' ? p.row : Math.floor(rawY);
      const charRaw = p.characterId ?? p.character_id;
      const maxHp = Math.max(1, asNum(p.maxHp, 1));
      const hp = typeof p.hp === 'number' ? p.hp : alive ? maxHp : 0;
      return {
        id: asStr(p.id, `p-${idx + 1}`),
        playerType:
          p.playerType === 'user' || p.playerType === 'bot'
            ? p.playerType
            : p.isBot
              ? 'bot'
              : 'guest',
        playerId: typeof p.playerId === 'string' ? p.playerId : null,
        displayName: asStr(p.displayName, `Bomber ${idx + 1}`),
        characterId: isValidBomberCharacterId(charRaw) ? charRaw : 'classic',
        x: isIntCoord ? rawX + 0.5 : rawX,
        y: isIntCoord ? rawY + 0.5 : rawY,
        col,
        row,
        facing: normalizeWireDirection(p.facing),
        alive,
        hp,
        maxHp,
        isBot: Boolean(p.isBot),
        botDifficulty: normalizeDifficulty(p.botDifficulty),
        bombsMax: Math.max(1, asNum(p.bombsMax ?? p.maxBombs, 1)),
        bombsPlaced: asNum(p.bombsPlaced, 0),
        flameRange: Math.max(1, asNum(p.flameRange, 2)),
        speed: asNum(p.speed, 4.3),
        hasShield: Boolean(p.hasShield),
        hasKick: Boolean(p.hasKick ?? p.canKick),
        hasThrow: Boolean(p.hasThrow ?? p.canThrow),
        hasRemote: Boolean(p.hasRemote),
        hasPierce: Boolean(p.hasPierce),
        hasIceBomb: Boolean(p.hasIceBomb),
        invulnTimer: asNum(p.invulnTimer, asNum(p.starTicks, 0) / 12),
        caffeineTimer: asNum(p.caffeineTimer, 0),
        skullCurse:
          asNum(p.skullTicks, 0) > 0
            ? 'slow'
            : ((p.skullCurse as BomberGameState['players'][number]['skullCurse']) ??
              null),
        skullTimer: asNum(p.skullTimer, asNum(p.skullTicks, 0) / 12),
        duckFamiliar: Boolean(p.duckFamiliar),
        nextBombKitten: Boolean(p.nextBombKitten),
        nextThrowChicken: Boolean(p.nextThrowChicken),
        afkTimer: asNum(p.afkTimer, 0),
        afkNapTriggered: Boolean(p.afkNapTriggered),
        score: asNum(p.score, 0),
        kills: asNum(p.kills, 0),
        monstersKilled: asNum(p.monstersKilled, 0),
        cratesBroken: asNum(p.cratesBroken, 0),
        powerupsCollected: asNum(p.powerupsCollected, 0),
        selfKills: asNum(p.selfKills, 0),
        eliminatedOrder: asNum(p.eliminatedOrder, 0),
        portalCooldown: asNum(p.portalCooldown, 0) / 12,
        slideDir: null,
      };
    })
    .filter((p): p is BomberGameState['players'][number] => p !== null);

  const rawBombs = Array.isArray(rec.bombs) ? rec.bombs : [];
  const bombs: BomberGameState['bombs'] = rawBombs
    .map((item, idx): BomberGameState['bombs'][number] | null => {
      const b = asRec(item);
      if (!b) return null;
      const rawX = asNum(b.x, 1);
      const rawY = asNum(b.y, 1);
      const col = typeof b.col === 'number' ? b.col : Math.floor(rawX);
      const row = typeof b.row === 'number' ? b.row : Math.floor(rawY);
      const fuse =
        typeof b.fuse === 'number' ? b.fuse : asNum(b.fuseTicks, 24) / 12;
      const kind: BomberGameState['bombs'][number]['kind'] =
        b.kind === 'remote' || b.remote
          ? 'remote'
          : b.kind === 'ice' || b.iceBomb
            ? 'ice'
            : b.kind === 'pierce' || b.pierce
              ? 'pierce'
              : b.kind === 'kitten'
                ? 'kitten'
                : 'normal';
      return {
        id: String(b.id ?? `b-${idx}`),
        ownerId: asStr(b.ownerId),
        col,
        row,
        x: typeof b.col === 'number' ? rawX : col + 0.5,
        y: typeof b.row === 'number' ? rawY : row + 0.5,
        fuse,
        maxFuse: asNum(b.maxFuse, 2.5),
        range: Math.max(1, asNum(b.range, 2)),
        kind,
        sliding: null,
        thrown: null,
        portalCooldown: 0,
        passableByOwner: false,
      };
    })
    .filter((b): b is BomberGameState['bombs'][number] => b !== null);

  const rawBlasts = Array.isArray(rec.blasts)
    ? rec.blasts
    : Array.isArray(rec.explosions)
      ? rec.explosions
      : [];
  const blasts: BomberGameState['blasts'] = rawBlasts
    .map((item, idx) => {
      const ex = asRec(item);
      if (!ex) return null;
      const col = asNum(ex.col ?? ex.x, 0);
      const row = asNum(ex.row ?? ex.y, 0);
      const timer =
        typeof ex.timer === 'number' ? ex.timer : Math.max(0.1, asNum(ex.ttl, 5) / 12);
      return {
        id: String(ex.id ?? `ex-${idx}`),
        col,
        row,
        timer,
        maxTimer: asNum(ex.maxTimer, 0.58),
        ownerId: asStr(ex.ownerId),
        kind: ex.iceBomb ? 'ice' : ('fire' as const),
        isCenter: Boolean(ex.isCenter),
      };
    })
    .filter((ex): ex is BomberGameState['blasts'][number] => ex !== null);

  const rawItems = Array.isArray(rec.visibleItems)
    ? rec.visibleItems
    : Array.isArray(rec.powerUps)
      ? rec.powerUps
      : [];
  const visibleItems: BomberGameState['visibleItems'] = rawItems
    .map((item, idx) => {
      const it = asRec(item);
      if (!it) return null;
      return {
        id: String(it.id ?? `pu-${idx}`),
        col: asNum(it.col ?? it.x, 0),
        row: asNum(it.row ?? it.y, 0),
        kind: asStr(it.kind, 'bomb') as BomberGameState['visibleItems'][number]['kind'],
        ttl: asNum(it.ttl, 20),
      };
    })
    .filter((it): it is BomberGameState['visibleItems'][number] => it !== null);

  return {
    matchId: asStr(rec.matchId ?? rec.match_id, 'bomber-online'),
    mode: normalizeMode(rec.mode),
    mapId: isValidBomberMapId(mapRaw) ? mapRaw : 'cafe_plaza',
    stageNumber: asNum(rec.stageNumber ?? rec.stage_number, 0),
    stageNameVi: asStr(rec.stageNameVi ?? rec.stage_name_vi, 'Đấu Trường Online'),
    difficulty: normalizeDifficulty(rec.difficulty),
    phase,
    tick,
    elapsedSec: asNum(rec.elapsedSec ?? rec.elapsed_sec, tick / 12),
    timeLimitSec: asNum(rec.timeLimitSec ?? rec.time_limit_sec, 180),
    cols: asNum(rec.cols, BOMBER_COLS),
    rows: asNum(rec.rows, BOMBER_ROWS),
    grid: flattenWireGrid(rec.grid),
    crateTags: (asRec(rec.crateTags) ?? {}) as Record<string, string>,
    hiddenItems: {},
    visibleItems,
    players,
    enemies: Array.isArray(rec.enemies)
      ? (rec.enemies as BomberGameState['enemies'])
      : [],
    bombs,
    blasts,
    gatesOpen: Boolean(rec.gatesOpen),
    lavaCycleTimer: asNum(rec.lavaCycleTimer, 0),
    lavaTelegraph: Boolean(rec.lavaTelegraph),
    lavaActive: Boolean(rec.lavaActive),
    laserCycleTimer: asNum(rec.laserCycleTimer, 0),
    laserTelegraph: Boolean(rec.laserTelegraph),
    laserActive: Boolean(rec.laserActive),
    torchlightRadius: asNum(rec.torchlightRadius, 0),
    suddenDeathStarted: Boolean(rec.suddenDeathStarted ?? rec.suddenDeathActive),
    suddenDeathStep: asNum(rec.suddenDeathStep ?? rec.suddenDeathCursor, 0),
    suddenDeathTimer: asNum(rec.suddenDeathTimer, 0),
    maxChainThisMatch: asNum(rec.maxChainThisMatch ?? rec.comboMax, 0),
    starsEarned: asNum(rec.starsEarned, 0),
    winnerId: typeof rec.winnerId === 'string' && rec.winnerId.trim() ? rec.winnerId : null,
    isDraw: Boolean(rec.isDraw),
    bossKilled: Boolean(rec.bossKilled),
    easterEggsTriggered: Array.isArray(rec.easterEggsTriggered)
      ? (rec.easterEggsTriggered as BomberGameState['easterEggsTriggered'])
      : [],
    bugShardsFound: asNum(rec.bugShardsFound, 0),
    rainbowTrail: Boolean(rec.rainbowTrail),
    eventSeq: asNum(rec.eventSeq, 0),
    events: [],
    rngState: 0,
    startedAt: asStr(rec.startedAt, new Date().toISOString()),
    finishedAt: typeof rec.finishedAt === 'string' ? rec.finishedAt : null,
    nextEntityId: asNum(rec.nextEntityId, 100),
  };
}

export function normalizeBomberRoomSnapshot(
  raw: unknown,
): BomberRoomSnapshot | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const rec = asRec(outer.room) ?? outer;
  const id = asStr(rec.id).trim();
  if (!id) return null;

  const rawPlayers = Array.isArray(rec.players) ? rec.players : [];
  const players = rawPlayers
    .map((p, i) => normalizePlayer(p, i))
    .filter((p): p is BomberRoomPlayer => p !== null);

  const mapRaw = rec.mapId ?? rec.map_id;
  const statusRaw = asStr(rec.status, 'waiting');
  const status: BomberRoomSnapshot['status'] =
    statusRaw === 'playing' || statusRaw === 'finished' ? statusRaw : 'waiting';

  const myActorRaw = rec.myActorId ?? outer.myActorId ?? rec.my_actor_id;
  const hostActorRaw = rec.hostActorId ?? rec.host_actor_id;
  const hostPlayerRaw = rec.hostPlayerId ?? rec.host_player_id;
  const isHostRaw = rec.isHost ?? outer.isHost;

  return {
    id,
    roomCode: asStr(rec.roomCode ?? rec.room_code, id.slice(0, 6).toUpperCase()),
    ...(typeof rec.name === 'string' && rec.name.trim()
      ? { name: rec.name.trim() }
      : {}),
    status,
    mode: normalizeMode(rec.mode),
    mapId: isValidBomberMapId(mapRaw) ? mapRaw : 'cafe_plaza',
    maxPlayers: Math.max(2, Math.min(4, asNum(rec.maxPlayers ?? rec.max_players, 4))),
    botDifficulty: normalizeDifficulty(
      rec.aiDifficulty ?? rec.botDifficulty ?? rec.bot_difficulty,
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
    gameState: normalizeBomberGameState(rec.gameState ?? rec.game_state),
    verifiedResult: normalizeVerifiedResult(
      rec.verifiedResult ?? rec.verified_result ?? outer.verifiedResult,
    ),
    createdAt: asStr(rec.createdAt ?? rec.created_at, new Date().toISOString()),
    updatedAt: asStr(rec.updatedAt ?? rec.updated_at, new Date().toISOString()),
  };
}

export function normalizeBomberLeaderboard(
  raw: unknown,
): {
  entries: BomberLeaderboardEntry[];
  total: number;
  myEntry: BomberLeaderboardEntry | null;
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
  ): BomberLeaderboardEntry | null => {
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
      displayName: asStr(r.displayName ?? r.display_name, 'Bomber'),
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
      campaignBestStage: asNum(r.campaignBestStage ?? r.campaign_best_stage, 0),
      campaignClears: asNum(r.campaignClears ?? r.campaign_clears, 0),
      survivalBestScore: asNum(r.survivalBestScore ?? r.survival_best_score, 0),
      bestScore: asNum(r.bestScore ?? r.best_score, 0),
      totalKills: asNum(r.totalKills ?? r.total_kills, 0),
      bossKills: asNum(r.bossKills ?? r.boss_kills, 0),
      easterEggsTotal: asNum(r.easterEggsTotal ?? r.easter_eggs_total, 0),
      currentStreak: asNum(r.currentStreak ?? r.current_streak, 0),
      bestStreak: asNum(r.bestStreak ?? r.best_streak, 0),
      rankTier: normalizeRankTier(r.rankTier ?? r.rank_tier, eloRating),
    };
  };

  const offset = asNum(rec.offset, 0);
  const entries = list
    .map((item, idx) => parseEntry(item, offset + idx + 1))
    .filter((e): e is BomberLeaderboardEntry => e !== null);
  const myEntry = parseEntry(rec.myEntry ?? rec.my_entry, 0);
  return {
    entries,
    total: asNum(rec.total, entries.length),
    myEntry,
  };
}

export function normalizeBomberHistory(raw: unknown): BomberMatchHistoryItem[] {
  const rec = asRec(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(rec?.items)
      ? rec.items
      : Array.isArray(rec?.matches)
        ? rec.matches
        : [];
  return list
    .map((item) => {
      const r = asRec(item);
      if (!r) return null;
      const id = asStr(r.id ?? r.matchId ?? r.match_id).trim();
      if (!id) return null;
      const mapRaw = r.mapId ?? r.map_id;
      return {
        id,
        mode: normalizeMode(r.mode),
        mapId: isValidBomberMapId(mapRaw) ? mapRaw : 'cafe_plaza',
        stageReached: asNum(r.stageReached ?? r.stage_reached, 0),
        winnerName: asStr(r.winnerName ?? r.winner_name, 'Bomber'),
        placement: asNum(r.placement, 1),
        score: asNum(r.score, 0),
        kills: asNum(r.kills, 0),
        eloDelta: asNum(r.eloDelta ?? r.elo_delta, 0),
        durationSec: asNum(r.durationSec ?? r.duration_sec, 0),
        finishedAt: asStr(r.finishedAt ?? r.finished_at, new Date().toISOString()),
      };
    })
    .filter((m): m is BomberMatchHistoryItem => m !== null);
}
