import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import {
  getBossRushRoster,
  pickDeterministicMutators,
  TIMED_RAID_TURN_LIMIT,
} from '@/lib/minigame/gunny/bossModes';
import { createBossActor } from '@/lib/minigame/gunny/bossShared';
import {
  computeBaseDelay,
  computeMaxEnergy,
  pushBattleLog,
} from '@/lib/minigame/gunny/combat';
import { createDefaultTurnBuffs } from '@/lib/minigame/gunny/items';
import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import { createGunnyRng } from '@/lib/minigame/gunny/physics';
import { buildMapTerrain, GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type {
  AvatarId,
  BossId,
  GunnyActorState,
  GunnyBotDifficulty,
  GunnyGameState,
  GunnyMode,
  GunnyPveMode,
  GunnyPvpFormat,
  GunnyTeam,
  MapId,
  WeaponId,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import {
  createInitialItemCharges,
  GUNNY_AVATAR_LIST,
  GUNNY_WEAPON_LIST,
  GUNNY_WEAPONS,
} from '@/lib/minigame/gunny/weapons';

export interface CreateGunnyMatchOptions {
  mode: GunnyMode;
  pvpFormat?: GunnyPvpFormat;
  pveMode?: GunnyPveMode;
  bossRushCount?: 3 | 5;
  mapId: MapId;
  bossId?: BossId;
  playerName: string;
  playerId?: string;
  isGuest?: boolean;
  weaponId: WeaponId;
  avatarId: AvatarId;
  /** Total players (PvP: 2|3|4, PvE: 1|2|3|4). Overrides legacy teamSize when provided. */
  maxPlayers?: 1 | 2 | 3 | 4;
  /** Number of AI allies in PvE (0..3). */
  allyBotCount?: 0 | 1 | 2 | 3;
  /** Legacy size flag (1 or 2; still honored for backward compatibility). */
  teamSize?: 1 | 2 | 3 | 4;
  botDifficulty?: GunnyBotDifficulty;
  seed?: number;
}

const BOT_NAMES_VN = [
  'Gà Thiện Xạ',
  'Lão Đại Gulu',
  'Sát Thủ Gió',
  'Pháo Thủ Hỏa Long',
  'Cung Thủ Tuyết Sơn',
  'Thần Gạch 99',
] as const;

export function buildPlayerActor(params: {
  id: string;
  playerType: 'user' | 'guest' | 'bot';
  playerId: string | null;
  displayName: string;
  team: GunnyTeam;
  weaponId: WeaponId;
  avatarId: AvatarId;
  botDifficulty?: GunnyBotDifficulty;
  spawnX: number;
  spawnY: number;
  facing: -1 | 1;
  terrain: GunnyTerrain;
  initialDelayOffset: number;
}): GunnyActorState {
  const w = GUNNY_WEAPONS[params.weaponId];
  const attack = GUNNY_WORLD.BASE_ATTACK + w.attack;
  const defence = GUNNY_WORLD.BASE_DEFENCE + w.defence;
  const agility = GUNNY_WORLD.BASE_AGILITY + w.agility;
  const lucky = GUNNY_WORLD.BASE_LUCKY + w.lucky;
  const baseGuard = GUNNY_WORLD.BASE_GUARD + Math.floor(w.defence * 0.25);
  const maxEnergy = computeMaxEnergy(agility, false);
  const groundY =
    params.terrain.findSurfaceNear(params.spawnX, params.spawnY) ??
    params.spawnY;

  return {
    id: params.id,
    playerType: params.playerType,
    playerId: params.playerId,
    displayName: params.displayName,
    team: params.team,
    isBot: params.playerType === 'bot',
    botDifficulty: params.botDifficulty,
    weaponId: params.weaponId,
    avatarId: params.avatarId,
    x: params.spawnX,
    y: groundY,
    facing: params.facing,
    angle: Math.round((w.minAngle + w.maxAngle) / 2),
    lastPower: null,
    hp: GUNNY_WORLD.BASE_HP,
    maxHp: GUNNY_WORLD.BASE_HP,
    alive: true,
    grade: GUNNY_WORLD.BASE_GRADE,
    baseDamage: w.baseDamage,
    baseGuard,
    attack,
    defence,
    agility,
    lucky,
    delay: Math.max(
      0,
      computeBaseDelay(agility, attack) + params.initialDelayOffset,
    ),
    energy: maxEnergy,
    maxEnergy,
    dander: 0,
    powActive: false,
    flyCooldown: 0,
    itemCharges: createInitialItemCharges(),
    statuses: {
      frozenTurns: 0,
      hideTurns: 0,
      noHoleTurns: 0,
      burnTurns: 0,
      burnDamage: 0,
      sealTurns: 0,
      fatigueTurns: 0,
      armorBuffTurns: 0,
    },
    turnBuffs: createDefaultTurnBuffs(),
    damageDealt: 0,
    kills: 0,
    pitKos: 0,
    bestHit: 0,
    bossKilled: false,
    connected: true,
    ready: true,
  };
}

export function createGunnyMatch(
  options: CreateGunnyMatchOptions,
): GunnyGameState {
  const seed = options.seed ?? (Date.now() & 0x7fffffff);
  const rng = createGunnyRng(seed);
  const isBoss = options.mode === 'boss_raid';
  const pveMode: GunnyPveMode = isBoss
    ? options.pveMode ?? 'campaign'
    : 'campaign';
  const bossRushCount: 3 | 5 | undefined =
    isBoss && pveMode === 'boss_rush' ? options.bossRushCount ?? 3 : undefined;
  const rushRoster =
    isBoss && pveMode === 'boss_rush'
      ? getBossRushRoster(bossRushCount)
      : null;

  const initialBossId: BossId | undefined = isBoss
    ? rushRoster
      ? rushRoster[0]
      : options.bossId ?? 'ant_queen'
    : undefined;

  const effectiveMapId: MapId =
    isBoss && initialBossId
      ? GUNNY_BOSSES[initialBossId].mapId
      : options.mapId;
  const mapSpec = GUNNY_MAPS[effectiveMapId];
  const terrain = buildMapTerrain(effectiveMapId);
  const difficulty: GunnyBotDifficulty = options.botDifficulty ?? 'medium';

  const diffLabel =
    difficulty === 'hard'
      ? 'Cao Thủ'
      : difficulty === 'easy'
        ? 'Tập Sự'
        : 'Chiến Binh';

  const actors: GunnyActorState[] = [];
  const humanId = options.playerId || 'player_1';
  let pvpFormat: GunnyPvpFormat = 'teams';

  if (isBoss) {
    const squadSize = Math.max(
      1,
      Math.min(
        4,
        options.allyBotCount !== undefined
          ? 1 + options.allyBotCount
          : options.maxPlayers ?? options.teamSize ?? 1,
      ),
    );
    const p1Spawn = mapSpec.playerSpawns[0];
    actors.push(
      buildPlayerActor({
        id: humanId,
        playerType: options.isGuest ? 'guest' : 'user',
        playerId: options.playerId ?? null,
        displayName: options.playerName.trim() || 'Xạ Thủ Gà',
        team: 1,
        weaponId: options.weaponId,
        avatarId: options.avatarId,
        spawnX: p1Spawn.x,
        spawnY: p1Spawn.y,
        facing: 1,
        terrain,
        initialDelayOffset: -120,
      }),
    );

    for (let i = 1; i < squadSize; i += 1) {
      const sp = mapSpec.playerSpawns[i] ?? {
        x: Math.min(640, p1Spawn.x + i * 130),
        y: p1Spawn.y,
      };
      const wId =
        GUNNY_WEAPON_LIST[rng.nextInt(0, GUNNY_WEAPON_LIST.length - 1)].id;
      const aId =
        GUNNY_AVATAR_LIST[rng.nextInt(0, GUNNY_AVATAR_LIST.length - 1)].id;
      actors.push(
        buildPlayerActor({
          id: `ally_bot_${i}`,
          playerType: 'bot',
          playerId: null,
          displayName: `Đồng Đội ${BOT_NAMES_VN[(i + rng.nextInt(0, 5)) % BOT_NAMES_VN.length]}`,
          team: 1,
          weaponId: wId,
          avatarId: aId,
          botDifficulty: difficulty,
          spawnX: sp.x,
          spawnY: sp.y,
          facing: 1,
          terrain,
          initialDelayOffset: 30 + i * 45,
        }),
      );
    }

    const bossActor = createBossActor(
      initialBossId ?? 'ant_queen',
      terrain,
      mapSpec.bossSpawn.x,
      mapSpec.bossSpawn.y,
      { squadCount: squadSize, pveMode },
    );
    bossActor.delay = (actors[0]?.delay ?? 1200) + 220;
    actors.push(bossActor);
  } else {
    const totalPlayers = Math.max(
      2,
      Math.min(
        4,
        options.maxPlayers ??
          (options.teamSize === 2 ? 4 : options.teamSize === 3 ? 3 : 2),
      ),
    );
    pvpFormat =
      options.pvpFormat ?? (totalPlayers === 3 ? 'ffa' : 'teams');
    if (totalPlayers === 3) pvpFormat = 'ffa';

    if (pvpFormat === 'ffa') {
      for (let i = 0; i < totalPlayers; i += 1) {
        const sp = mapSpec.ffaSpawns[i] ?? mapSpec.playerSpawns[i % 4];
        const team = ((i % 4) + 1) as GunnyTeam;
        const facing: -1 | 1 = sp.x < GUNNY_WORLD.WORLD_WIDTH / 2 ? 1 : -1;
        if (i === 0) {
          actors.push(
            buildPlayerActor({
              id: humanId,
              playerType: options.isGuest ? 'guest' : 'user',
              playerId: options.playerId ?? null,
              displayName: options.playerName.trim() || 'Xạ Thủ Gà',
              team,
              weaponId: options.weaponId,
              avatarId: options.avatarId,
              spawnX: sp.x,
              spawnY: sp.y,
              facing,
              terrain,
              initialDelayOffset: -120,
            }),
          );
        } else {
          const wId =
            GUNNY_WEAPON_LIST[rng.nextInt(0, GUNNY_WEAPON_LIST.length - 1)].id;
          const aId =
            GUNNY_AVATAR_LIST[rng.nextInt(0, GUNNY_AVATAR_LIST.length - 1)].id;
          actors.push(
            buildPlayerActor({
              id: `enemy_bot_${i}`,
              playerType: 'bot',
              playerId: null,
              displayName: `${BOT_NAMES_VN[(i + rng.nextInt(0, 5)) % BOT_NAMES_VN.length]} (${diffLabel})`,
              team,
              weaponId: wId,
              avatarId: aId,
              botDifficulty: difficulty,
              spawnX: sp.x,
              spawnY: sp.y,
              facing,
              terrain,
              initialDelayOffset: 40 + i * 55,
            }),
          );
        }
      }
    } else {
      const perTeam = totalPlayers >= 4 ? 2 : 1;
      actors.push(
        buildPlayerActor({
          id: humanId,
          playerType: options.isGuest ? 'guest' : 'user',
          playerId: options.playerId ?? null,
          displayName: options.playerName.trim() || 'Xạ Thủ Gà',
          team: 1,
          weaponId: options.weaponId,
          avatarId: options.avatarId,
          spawnX: mapSpec.playerSpawns[0].x,
          spawnY: mapSpec.playerSpawns[0].y,
          facing: 1,
          terrain,
          initialDelayOffset: -120,
        }),
      );
      for (let i = 1; i < perTeam; i += 1) {
        const sp = mapSpec.playerSpawns[i];
        const wId =
          GUNNY_WEAPON_LIST[rng.nextInt(0, GUNNY_WEAPON_LIST.length - 1)].id;
        const aId =
          GUNNY_AVATAR_LIST[rng.nextInt(0, GUNNY_AVATAR_LIST.length - 1)].id;
        actors.push(
          buildPlayerActor({
            id: `ally_bot_${i}`,
            playerType: 'bot',
            playerId: null,
            displayName: `Đồng Đội ${BOT_NAMES_VN[rng.nextInt(0, 5)]}`,
            team: 1,
            weaponId: wId,
            avatarId: aId,
            botDifficulty: difficulty,
            spawnX: sp.x,
            spawnY: sp.y,
            facing: 1,
            terrain,
            initialDelayOffset: 40,
          }),
        );
      }
      for (let i = 0; i < perTeam; i += 1) {
        const sp = mapSpec.enemySpawns[i];
        const wId =
          GUNNY_WEAPON_LIST[rng.nextInt(0, GUNNY_WEAPON_LIST.length - 1)].id;
        const aId =
          GUNNY_AVATAR_LIST[rng.nextInt(0, GUNNY_AVATAR_LIST.length - 1)].id;
        actors.push(
          buildPlayerActor({
            id: `enemy_bot_${i + 1}`,
            playerType: 'bot',
            playerId: null,
            displayName: `${BOT_NAMES_VN[(i + rng.nextInt(0, 5)) % BOT_NAMES_VN.length]} (${diffLabel})`,
            team: 2,
            weaponId: wId,
            avatarId: aId,
            botDifficulty: difficulty,
            spawnX: sp.x,
            spawnY: sp.y,
            facing: -1,
            terrain,
            initialDelayOffset: 60 + i * 90,
          }),
        );
      }
    }
  }

  const minDelay = Math.min(...actors.map((a) => a.delay));
  for (const a of actors) a.delay = Math.max(0, a.delay - minDelay);
  actors.sort((a, b) => a.delay - b.delay);

  const initWindTenths = rng.nextInt(
    Math.round(mapSpec.windMinTenths * 0.55),
    Math.round(mapSpec.windMaxTenths * 0.55),
  );
  const nextWindTenths = rng.nextInt(
    mapSpec.windMinTenths,
    mapSpec.windMaxTenths,
  );
  const activeMutators =
    isBoss && pveMode === 'chaos_mutator'
      ? pickDeterministicMutators(seed, 0)
      : [];

  const state: GunnyGameState = {
    matchId: `gunny_${seed}_${Date.now().toString(36)}`,
    mode: options.mode,
    pvpFormat,
    ...(isBoss ? { pveMode } : {}),
    ...(bossRushCount ? { bossRushCount } : {}),
    mapId: effectiveMapId,
    bossId: initialBossId,
    terrainSeed: seed,
    rngState: rng.state,
    phase: 'aiming',
    turnNumber: 1,
    roundNumber: 1,
    activeActorId: actors[0].id,
    windTenths: initWindTenths,
    nextWindTenths,
    wind: initWindTenths / 10,
    turnStartedAt: Date.now(),
    turnTimeLimitSec: GUNNY_WORLD.DEFAULT_TURN_SECONDS,
    actors,
    craters: [],
    crystalWalls: [],
    hazardZones: [],
    activeMutators,
    ...(rushRoster
      ? { bossWaveIndex: 1, bossWaveTotal: rushRoster.length }
      : {}),
    ...(isBoss && pveMode === 'timed_raid'
      ? { raidTurnLimit: TIMED_RAID_TURN_LIMIT, raidTurnsUsed: 0 }
      : {}),
    lastShotReplay: null,
    bossBannerAlert:
      isBoss && initialBossId
        ? `${GUNNY_BOSSES[initialBossId].titleVi}: ${GUNNY_BOSSES[initialBossId].nameVi} đã xuất hiện!`
        : null,
    winnerTeam: null,
    winnerActorId: null,
    finishedReason: null,
    battleLog: [],
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };

  pushBattleLog(
    state,
    'system',
    `Trận đấu bắt đầu tại ${mapSpec.nameVi}! Gió hiện tại: ${state.wind >= 0 ? '+' : ''}${state.wind.toFixed(1)}.`,
  );
  return state;
}
