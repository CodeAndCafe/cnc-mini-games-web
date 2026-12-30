import {
  completeBomberRun,
  startBomberRun,
  submitBomberAction,
  subscribeBomberRoomStream,
} from '@/lib/minigame/bomber/api';
import {
  BOMBER_EASTER_EGG_BY_ID,
  incrementSelfKillCount,
  recordBugShardFound,
  recordStageClear,
  unlockBomberEgg,
} from '@/lib/minigame/bomber/easterEggs';
import {
  applyExternalFridayEasterEgg,
  applyKonamiEasterEgg,
  createBomberMatch,
  stepBomberTick,
} from '@/lib/minigame/bomber/engine';
import { BomberSnapshotSmoother } from '@/lib/minigame/bomber/snapshotSmoother';
import {
  type BomberSfxName,
  playBomberSfx,
} from '@/lib/minigame/bomber/soundFx';
import type {
  BomberDirection,
  BomberEasterEggId,
  BomberFxEvent,
  BomberGameState,
  BomberInputState,
  BomberLocalLaunchConfig,
  BomberPhase,
  BomberPlayerState,
  BomberRoomSnapshot,
} from '@/lib/minigame/bomber/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export interface BomberHudSnapshot {
  matchId: string;
  mode: BomberGameState['mode'];
  mapId: BomberGameState['mapId'];
  stageNumber: number;
  stageNameVi: string;
  phase: BomberPhase;
  elapsedSec: number;
  timeLimitSec: number;
  remainingEnemies: number;
  alivePlayers: number;
  bossNameVi: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  myPlayer: BomberPlayerState | null;
  myActorId: string;
  isOffline: boolean;
  starsEarned: number;
  winnerId: string | null;
  isDraw: boolean;
  maxChain: number;
  bugShardsFound: number;
  easterEggsTriggered: BomberEasterEggId[];
  verifiedResult: GameResultEnvelope | null;
  serverEloDelta: number;
  lastEggToast: { id: BomberEasterEggId; titleVi: string; text: string } | null;
}

export interface BomberControllerOptions {
  initialState?: BomberGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: BomberLocalLaunchConfig;
  roomId?: string;
  myActorId?: string;
  authToken?: string;
  onRematch?: (rematchRoomId: string, room?: BomberRoomSnapshot | null) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
  onEggUnlocked?: (eggId: BomberEasterEggId) => void;
}

export class BomberMatchController {
  public state: BomberGameState;
  public myActorId: string;
  public isOffline: boolean;
  public verifiedResult: GameResultEnvelope | null = null;
  public serverEloDelta = 0;

  private readonly roomId?: string;
  private readonly authToken?: string;
  private readonly onRematch?: BomberControllerOptions['onRematch'];
  private readonly onRoomClosed?: BomberControllerOptions['onRoomClosed'];
  private readonly onMatchFinished?: () => void;
  private readonly onEggUnlocked?: (eggId: BomberEasterEggId) => void;

  private readonly listeners = new Set<() => void>();
  private hudSnapshot: BomberHudSnapshot;
  private unsubscribeStream: (() => void) | null = null;
  private running = false;
  private finishedNotified = false;
  private runId: string | null = null;
  private lastProcessedEventSeq = 0;
  private lastHudSyncMs = 0;
  private lastOnlineMoveSentMs = 0;
  private lastOnlineMoveDir: BomberDirection | null = null;
  private readonly smoother = new BomberSnapshotSmoother();

  private moveDir: BomberDirection | null = null;
  private pendingPlant = false;
  private pendingDetonate = false;
  private pendingThrow = false;
  private pendingFxQueue: BomberFxEvent[] = [];
  private lastEggToast: BomberHudSnapshot['lastEggToast'] = null;
  private eggToastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: BomberControllerOptions) {
    this.roomId = options.roomId;
    this.authToken = options.authToken;
    this.onRematch = options.onRematch;
    this.onRoomClosed = options.onRoomClosed;
    this.onMatchFinished = options.onMatchFinished;
    this.onEggUnlocked = options.onEggUnlocked;
    this.isOffline = !options.roomId;
    this.verifiedResult = options.initialVerifiedResult ?? null;

    if (options.initialState) {
      this.state = options.initialState;
    } else if (options.localConfig) {
      this.state = createBomberMatch(options.localConfig);
    } else {
      this.state = createBomberMatch({
        mode: 'campaign',
        stageNumber: 1,
        mapId: 'cafe_plaza',
        characterId: 'classic',
        difficulty: 'medium',
        botCount: 3,
        playerName: 'Bomber',
        isGuest: true,
      });
    }

    this.myActorId =
      options.myActorId &&
      this.state.players.some((p) => p.id === options.myActorId)
        ? options.myActorId
        : (this.state.players[0]?.id ?? 'p1');
    this.lastProcessedEventSeq = this.state.eventSeq;
    if (!this.isOffline) {
      this.smoother.accept(this.state, performance.now());
    }
    this.hudSnapshot = this.buildHudSnapshot();
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getHud = (): BomberHudSnapshot => this.hudSnapshot;

  public start(): void {
    if (this.running) return;
    this.running = true;

    if (!this.isOffline && this.roomId) {
      this.unsubscribeStream = subscribeBomberRoomStream(this.roomId, {
        authToken: this.authToken,
        onRoomUpdate: (room) => this.applyServerRoom(room),
        onRematch: (rematchRoomId, room) =>
          this.onRematch?.(rematchRoomId, room),
        onRoomClosed: (reason) => {
          this.stop();
          this.onRoomClosed?.(reason);
        },
      });
    } else if (
      this.state.mode === 'campaign' ||
      this.state.mode === 'survival'
    ) {
      const hero = this.state.players[0];
      void startBomberRun(
        {
          mode: this.state.mode,
          stage: Math.max(1, this.state.stageNumber),
          characterId: hero?.characterId ?? 'classic',
          difficulty: this.state.difficulty,
        },
        { authToken: this.authToken },
      ).then((res) => {
        if (this.running && res.run) {
          this.runId = res.run.runId;
        }
      });
    }

    this.publish(true);
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    this.unsubscribeStream?.();
    this.unsubscribeStream = null;
    if (this.eggToastTimer !== null) {
      clearTimeout(this.eggToastTimer);
      this.eggToastTimer = null;
    }
  }

  public restartLocally(config: BomberLocalLaunchConfig): void {
    this.stop();
    this.isOffline = true;
    this.verifiedResult = null;
    this.serverEloDelta = 0;
    this.finishedNotified = false;
    this.runId = null;
    this.state = createBomberMatch(config);
    this.myActorId = this.state.players[0]?.id ?? 'p1';
    this.lastProcessedEventSeq = 0;
    this.pendingFxQueue = [];
    this.moveDir = null;
    this.pendingPlant = false;
    this.pendingDetonate = false;
    this.pendingThrow = false;
    this.start();
  }

  public setMoveDirection(dir: BomberDirection | null): void {
    this.moveDir = dir;
    if (!this.isOffline && this.roomId && dir) {
      const now = performance.now();
      if (dir !== this.lastOnlineMoveDir || now - this.lastOnlineMoveSentMs > 120) {
        this.lastOnlineMoveDir = dir;
        this.lastOnlineMoveSentMs = now;
        void submitBomberAction(
          this.roomId,
          { action: 'move', direction: dir },
          { authToken: this.authToken },
        );
      }
    } else if (!dir) {
      this.lastOnlineMoveDir = null;
    }
  }

  public requestPlantBomb(): void {
    if (this.state.phase !== 'playing') return;
    if (!this.isOffline && this.roomId) {
      playBomberSfx('bomb_plant');
      void submitBomberAction(
        this.roomId,
        { action: 'place_bomb' },
        { authToken: this.authToken },
      );
      return;
    }
    this.pendingPlant = true;
    playBomberSfx('bomb_plant');
  }

  public requestDetonateRemote(): void {
    if (this.state.phase !== 'playing') return;
    if (!this.isOffline && this.roomId) {
      void submitBomberAction(
        this.roomId,
        { action: 'detonate' },
        { authToken: this.authToken },
      );
      return;
    }
    this.pendingDetonate = true;
  }

  public requestThrowBomb(): void {
    if (this.state.phase !== 'playing') return;
    if (!this.isOffline && this.roomId) {
      void submitBomberAction(
        this.roomId,
        { action: 'throw' },
        { authToken: this.authToken },
      );
      return;
    }
    this.pendingThrow = true;
  }

  public togglePause(): void {
    if (!this.isOffline) return;
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      playBomberSfx('ui_click');
      this.publish(true);
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      playBomberSfx('ui_click');
      this.publish(true);
    }
  }

  public triggerKonamiCode(): void {
    if (this.state.phase !== 'playing') return;
    applyKonamiEasterEgg(this.state, this.myActorId);
    const { newlyUnlocked } = unlockBomberEgg('konami_gold');
    if (newlyUnlocked) {
      this.onEggUnlocked?.('konami_gold');
    }
    playBomberSfx('konami_fanfare');
    this.drainNewEvents();
    this.publish(true);
  }

  public drainFxEvents(): BomberFxEvent[] {
    if (this.pendingFxQueue.length === 0) return [];
    const copy = this.pendingFxQueue;
    this.pendingFxQueue = [];
    return copy;
  }

  public tick(dtSec: number, nowMs: number): void {
    if (!this.running || this.state.phase !== 'playing') return;

    if (this.isOffline) {
      const inputs: Record<string, BomberInputState> = {
        [this.myActorId]: {
          moveDir: this.moveDir,
          plantBomb: this.pendingPlant,
          detonateRemote: this.pendingDetonate,
          throwBomb: this.pendingThrow,
        },
      };
      this.pendingPlant = false;
      this.pendingDetonate = false;
      this.pendingThrow = false;

      this.state = stepBomberTick(this.state, dtSec, inputs);
      this.drainNewEvents();
    } else {
      this.smoother.advance(this.state, nowMs);
      if (
        this.moveDir &&
        this.roomId &&
        nowMs - this.lastOnlineMoveSentMs >= 130
      ) {
        this.lastOnlineMoveSentMs = nowMs;
        void submitBomberAction(
          this.roomId,
          { action: 'move', direction: this.moveDir },
          { authToken: this.authToken },
        );
      }
    }

    const currentPhase = this.state.phase as BomberPhase;
    const isDone =
      currentPhase === 'stage_clear' || currentPhase === 'finished';
    if (isDone && !this.finishedNotified) {
      this.finishedNotified = true;
      this.handleMatchCompletion();
      this.publish(true);
      return;
    }

    if (nowMs - this.lastHudSyncMs >= 120) {
      this.lastHudSyncMs = nowMs;
      this.publish(false);
    }
  }

  private applyServerRoom(room: BomberRoomSnapshot): void {
    if (room.myActorId) {
      this.myActorId = room.myActorId;
    }
    if (room.verifiedResult) {
      this.verifiedResult = room.verifiedResult;
    }
    if (room.gameState) {
      this.state = room.gameState;
      this.smoother.accept(this.state, performance.now());
      this.drainNewEvents();
      if (
        (this.state.phase === 'finished' ||
          this.state.phase === 'stage_clear') &&
        !this.finishedNotified
      ) {
        this.finishedNotified = true;
        this.handleMatchCompletion();
        this.publish(true);
        return;
      }
      // Snapshots arrive 12 times a second: only re-render when the HUD changes.
      this.publish(false);
    }
  }

  private drainNewEvents(): void {
    const fresh = this.state.events.filter(
      (e) => e.seq > this.lastProcessedEventSeq,
    );
    if (fresh.length === 0) return;
    this.lastProcessedEventSeq = fresh[fresh.length - 1].seq;

    for (const evt of fresh) {
      this.pendingFxQueue.push(evt);
      this.playEventSound(evt);

      if (evt.type === 'shard') {
        recordBugShardFound(1);
      } else if (evt.type === 'self_deploy') {
        const { triggeredFridayEgg } = incrementSelfKillCount();
        if (triggeredFridayEgg) {
          applyExternalFridayEasterEgg(this.state, this.myActorId);
          this.onEggUnlocked?.('self_deploy_friday');
        }
      } else if (evt.type === 'egg' && evt.eggId) {
        const { newlyUnlocked } = unlockBomberEgg(evt.eggId);
        if (newlyUnlocked) {
          this.onEggUnlocked?.(evt.eggId);
        }
        const spec = BOMBER_EASTER_EGG_BY_ID[evt.eggId];
        this.lastEggToast = {
          id: evt.eggId,
          titleVi: spec.titleVi,
          text: evt.text ?? spec.effectVi,
        };
        if (this.eggToastTimer !== null) clearTimeout(this.eggToastTimer);
        this.eggToastTimer = setTimeout(() => {
          this.lastEggToast = null;
          this.publish(true);
        }, 4200);
      }
    }
  }

  private playEventSound(evt: BomberFxEvent): void {
    const map: Partial<Record<BomberFxEvent['type'], BomberSfxName>> = {
      boom: 'boom',
      chain: 'chain_blast',
      barrel: 'barrel_boom',
      kick: 'kick_whoosh',
      throw: 'throw_arc',
      portal: 'portal_warp',
      ice: 'ice_shatter',
      pickup: 'powerup',
      shield_break: 'shield_break',
      duck_save: 'duck_quack',
      kitten_meow: 'kitten_meow',
      uno_panic: 'uno_reverse',
      monopoly_jackpot: 'monopoly_coin',
      chicken_toss: 'chicken_cluck',
      egg: 'egg_unlock',
      boss_warn: 'boss_warning',
      boss_hit: 'boss_hit',
      laser: 'laser_zap',
      switch: 'switch_click',
      victory: 'victory',
      defeat: 'defeat',
      shard: 'powerup',
    };
    const sfx = map[evt.type];
    if (sfx) playBomberSfx(sfx);
  }

  private handleMatchCompletion(): void {
    const hero = this.state.players.find((p) => p.id === this.myActorId) ?? this.state.players[0];
    if (
      this.state.mode === 'campaign' &&
      this.state.phase === 'stage_clear' &&
      this.state.stageNumber >= 1
    ) {
      recordStageClear(this.state.stageNumber, this.state.starsEarned || 1);
    }

    if (
      this.isOffline &&
      this.runId &&
      hero &&
      (this.state.mode === 'campaign' || this.state.mode === 'survival')
    ) {
      const targetRunId = this.runId;
      const cleared = this.state.phase === 'stage_clear';
      const dur = Math.max(1, Math.round(this.state.elapsedSec));
      void completeBomberRun(
        targetRunId,
        {
          victory: cleared,
          won: cleared,
          stageReached: Math.max(1, this.state.stageNumber),
          stageCleared: cleared ? Math.max(1, this.state.stageNumber) : 0,
          monstersKilled: hero.monstersKilled,
          cratesBroken: hero.cratesBroken,
          powerupsCollected: hero.powerupsCollected,
          bossKilled: this.state.bossKilled,
          easterEggsFound: this.state.easterEggsTriggered.length,
          easterEggIds: [...this.state.easterEggsTriggered],
          comboMax: this.state.maxChainThisMatch,
          survivalTimeSec: dur,
          durationSec: dur,
        },
        { authToken: this.authToken },
      ).then((res) => {
        if (res.result) {
          this.serverEloDelta = res.result.eloDelta;
          if (res.result.verifiedResult) {
            this.verifiedResult = res.result.verifiedResult;
          }
          this.publish(true);
        }
        this.onMatchFinished?.();
      });
    } else {
      this.onMatchFinished?.();
    }
  }

  private buildHudSnapshot(): BomberHudSnapshot {
    const myPlayer =
      this.state.players.find((p) => p.id === this.myActorId) ??
      this.state.players[0] ??
      null;
    const activeBoss = this.state.enemies.find((e) => e.isBoss && e.alive) ?? null;
    return {
      matchId: this.state.matchId,
      mode: this.state.mode,
      mapId: this.state.mapId,
      stageNumber: this.state.stageNumber,
      stageNameVi: this.state.stageNameVi,
      phase: this.state.phase,
      elapsedSec: Math.floor(this.state.elapsedSec),
      timeLimitSec: this.state.timeLimitSec,
      remainingEnemies: this.state.enemies.filter((e) => e.alive).length,
      alivePlayers: this.state.players.filter((p) => p.alive).length,
      bossNameVi: activeBoss?.nameVi ?? null,
      bossHp: activeBoss?.hp ?? 0,
      bossMaxHp: activeBoss?.maxHp ?? 0,
      bossPhase: activeBoss?.bossPhase ?? 1,
      myPlayer: myPlayer ? { ...myPlayer } : null,
      myActorId: this.myActorId,
      isOffline: this.isOffline,
      starsEarned: this.state.starsEarned,
      winnerId: this.state.winnerId,
      isDraw: this.state.isDraw,
      maxChain: this.state.maxChainThisMatch,
      bugShardsFound: this.state.bugShardsFound,
      easterEggsTriggered: [...this.state.easterEggsTriggered],
      verifiedResult: this.verifiedResult,
      serverEloDelta: this.serverEloDelta,
      lastEggToast: this.lastEggToast,
    };
  }

  private publish(force: boolean): void {
    const next = this.buildHudSnapshot();
    if (
      !force &&
      next.elapsedSec === this.hudSnapshot.elapsedSec &&
      next.remainingEnemies === this.hudSnapshot.remainingEnemies &&
      next.alivePlayers === this.hudSnapshot.alivePlayers &&
      next.phase === this.hudSnapshot.phase &&
      next.myPlayer?.score === this.hudSnapshot.myPlayer?.score &&
      next.myPlayer?.hp === this.hudSnapshot.myPlayer?.hp &&
      next.myPlayer?.bombsMax === this.hudSnapshot.myPlayer?.bombsMax &&
      next.myPlayer?.flameRange === this.hudSnapshot.myPlayer?.flameRange &&
      next.myPlayer?.hasShield === this.hudSnapshot.myPlayer?.hasShield &&
      next.myPlayer?.duckFamiliar === this.hudSnapshot.myPlayer?.duckFamiliar &&
      next.myPlayer?.bombsPlaced === this.hudSnapshot.myPlayer?.bombsPlaced &&
      next.myPlayer?.hasKick === this.hudSnapshot.myPlayer?.hasKick &&
      next.myPlayer?.hasThrow === this.hudSnapshot.myPlayer?.hasThrow &&
      next.myPlayer?.hasRemote === this.hudSnapshot.myPlayer?.hasRemote &&
      next.myPlayer?.hasPierce === this.hudSnapshot.myPlayer?.hasPierce &&
      next.myPlayer?.hasIceBomb === this.hudSnapshot.myPlayer?.hasIceBomb &&
      next.myPlayer?.skullCurse === this.hudSnapshot.myPlayer?.skullCurse &&
      next.matchId === this.hudSnapshot.matchId &&
      next.myActorId === this.hudSnapshot.myActorId &&
      next.verifiedResult === this.hudSnapshot.verifiedResult &&
      next.maxChain === this.hudSnapshot.maxChain &&
      next.bugShardsFound === this.hudSnapshot.bugShardsFound &&
      next.bossNameVi === this.hudSnapshot.bossNameVi &&
      next.bossPhase === this.hudSnapshot.bossPhase &&
      next.bossHp === this.hudSnapshot.bossHp
    ) {
      return;
    }
    this.hudSnapshot = next;
    this.listeners.forEach((listener) => {
      listener();
    });
  }
}
