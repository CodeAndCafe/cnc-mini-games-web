import { chooseLudoBotMove } from '@/lib/minigame/ludo/aiBot';
import {
  stepLudoAi,
  submitLudoAction,
  subscribeLudoRoomStream,
} from '@/lib/minigame/ludo/api';
import {
  applyLudoMove,
  createLudoMatch,
  rollLudoDice,
  sendLudoEmote,
} from '@/lib/minigame/ludo/engine';
import { playLudoSfx } from '@/lib/minigame/ludo/soundFx';
import { LUDO_EMOTES } from '@/lib/minigame/ludo/themes';
import type {
  LudoAnimSpeed,
  LudoBoardThemeId,
  LudoColor,
  LudoGameEvent,
  LudoGameState,
  LudoLastEmote,
  LudoLegalMove,
  LudoLocalLaunchConfig,
  LudoPhase,
  LudoPlayerState,
  LudoRoomSnapshot,
} from '@/lib/minigame/ludo/types';
import type { GameResultEnvelope } from '@/lib/minigame/verifier/types';

export interface LudoHudSnapshot {
  matchId: string;
  mode: LudoGameState['mode'];
  boardTheme: LudoBoardThemeId;
  phase: LudoPhase;
  turnNumber: number;
  currentTurnIndex: number;
  currentPlayerId: string;
  currentColor: LudoColor;
  myActorId: string;
  isMyTurn: boolean;
  isOffline: boolean;
  dice: number[];
  usedDiceIndices: number[];
  legalMoves: LudoLegalMove[];
  selectedMoveId: string | null;
  hoveredHorseKey: string | null;
  players: LudoPlayerState[];
  winnerId: string | null;
  winnerColor: LudoColor | null;
  isDraw: boolean;
  totalCaptures: number;
  animSpeed: LudoAnimSpeed;
  isAnimating: boolean;
  busyAction: boolean;
  bannerText: string | null;
  activeEmote: { color: LudoColor; text: string } | null;
  verifiedResult: GameResultEnvelope | null;
}

export interface LudoControllerOptions {
  initialState?: LudoGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: LudoLocalLaunchConfig;
  roomId?: string;
  myActorId?: string;
  authToken?: string;
  onRematch?: (rematchRoomId: string, room?: LudoRoomSnapshot | null) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

export class LudoMatchController {
  public state: LudoGameState;
  public myActorId: string;
  public isOffline: boolean;
  public verifiedResult: GameResultEnvelope | null = null;
  public animSpeed: LudoAnimSpeed = 1;
  public isAnimating = false;

  private readonly roomId?: string;
  private readonly authToken?: string;
  private readonly onRematch?: LudoControllerOptions['onRematch'];
  private readonly onRoomClosed?: LudoControllerOptions['onRoomClosed'];
  private readonly onMatchFinished?: () => void;

  private readonly listeners = new Set<() => void>();
  private hudSnapshot: LudoHudSnapshot;
  private unsubscribeStream: (() => void) | null = null;
  private running = false;
  private finishedNotified = false;
  private busyAction = false;
  private lastConsumedEventSeq = 0;
  private lastEmoteSeq = 0;
  private pendingAnimEvents: LudoGameEvent[] = [];

  private selectedMoveId: string | null = null;
  private hoveredHorseKey: string | null = null;
  private bannerText: string | null = null;
  private activeEmote: { color: LudoColor; text: string } | null = null;
  private emoteTimer: ReturnType<typeof setTimeout> | null = null;
  private aiTimer: ReturnType<typeof setTimeout> | null = null;
  private onlineBotTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: LudoControllerOptions) {
    this.roomId = options.roomId;
    this.authToken = options.authToken;
    this.onRematch = options.onRematch;
    this.onRoomClosed = options.onRoomClosed;
    this.onMatchFinished = options.onMatchFinished;
    this.isOffline = !options.roomId;
    this.verifiedResult = options.initialVerifiedResult ?? null;

    if (options.initialState) {
      this.state = options.initialState;
    } else if (options.localConfig) {
      this.state = createLudoMatch(options.localConfig);
    } else {
      this.state = createLudoMatch({
        mode: 'classic_vn',
        boardTheme: 'royal_wood',
        playerCount: 4,
        difficulty: 'medium',
        playerName: 'Kỵ Sĩ',
        isGuest: true,
      });
    }

    this.myActorId =
      options.myActorId &&
      this.state.players.some((p) => p.id === options.myActorId)
        ? options.myActorId
        : (this.state.players[0]?.id ?? 'p1');
    this.lastConsumedEventSeq = this.state.eventSeq;
    this.lastEmoteSeq = this.state.lastEmote?.seq ?? 0;
    this.hudSnapshot = this.buildHud();
  }

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getHud = (): LudoHudSnapshot => this.hudSnapshot;

  public start(): void {
    if (this.running) return;
    this.running = true;

    if (!this.isOffline && this.roomId) {
      this.unsubscribeStream = subscribeLudoRoomStream(this.roomId, {
        authToken: this.authToken,
        onRoomUpdate: (room) => this.applyServerRoom(room),
        onRematch: (rematchRoomId, room) =>
          this.onRematch?.(rematchRoomId, room),
        onRoomClosed: (reason) => {
          this.stop();
          this.onRoomClosed?.(reason);
        },
      });
      this.scheduleOnlineBotStepIfNeeded();
    } else {
      this.scheduleLocalBotIfNeeded();
    }

    this.publish();
  }

  public stop(): void {
    this.running = false;
    this.unsubscribeStream?.();
    this.unsubscribeStream = null;
    this.clearTimers();
  }

  private clearTimers(): void {
    if (this.aiTimer !== null) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    if (this.onlineBotTimer !== null) {
      clearTimeout(this.onlineBotTimer);
      this.onlineBotTimer = null;
    }
    if (this.emoteTimer !== null) {
      clearTimeout(this.emoteTimer);
      this.emoteTimer = null;
    }
  }

  public restartLocally(config: LudoLocalLaunchConfig): void {
    this.stop();
    this.isOffline = true;
    this.verifiedResult = null;
    this.finishedNotified = false;
    this.busyAction = false;
    this.isAnimating = false;
    this.state = createLudoMatch(config);
    this.myActorId = this.state.players[0]?.id ?? 'p1';
    this.lastConsumedEventSeq = 0;
    this.lastEmoteSeq = 0;
    this.pendingAnimEvents = [];
    this.selectedMoveId = null;
    this.hoveredHorseKey = null;
    this.bannerText = null;
    this.activeEmote = null;
    this.start();
  }

  public setAnimSpeed(speed: LudoAnimSpeed): void {
    this.animSpeed = speed;
    playLudoSfx('ui_click');
    this.publish();
  }

  public setBoardTheme(theme: LudoBoardThemeId): void {
    this.state.boardTheme = theme;
    playLudoSfx('ui_click');
    this.publish();
  }

  public setAnimatingState(active: boolean): void {
    if (this.isAnimating === active) return;
    this.isAnimating = active;
    if (!active && this.running) {
      if (this.isOffline) {
        this.scheduleLocalBotIfNeeded();
      } else {
        this.scheduleOnlineBotStepIfNeeded();
      }
    }
    this.publish();
  }

  public setHoveredHorse(key: string | null): void {
    if (this.hoveredHorseKey === key) return;
    this.hoveredHorseKey = key;
    this.publish();
  }

  public selectMove(moveId: string | null): void {
    this.selectedMoveId = moveId;
    this.publish();
  }

  public selectHorseByIndex(horseIndex: number): void {
    if (this.state.phase !== 'waiting_move') return;
    if (this.state.currentPlayerId !== this.myActorId) return;
    const matches = this.state.legalMoves.filter(
      (m) => m.horseIndex === horseIndex,
    );
    if (matches.length === 0) return;
    if (matches.length === 1) {
      void this.executeMove(matches[0].id);
      return;
    }
    const curIdx = matches.findIndex((m) => m.id === this.selectedMoveId);
    const next = matches[(curIdx + 1) % matches.length] ?? matches[0];
    this.selectedMoveId = next.id;
    playLudoSfx('ui_click');
    this.publish();
  }

  public cycleSelectedMove(): void {
    if (this.state.phase !== 'waiting_move') return;
    if (this.state.currentPlayerId !== this.myActorId) return;
    const moves = this.state.legalMoves;
    if (moves.length === 0) return;
    const idx = moves.findIndex((m) => m.id === this.selectedMoveId);
    this.selectedMoveId = moves[(idx + 1) % moves.length].id;
    playLudoSfx('ui_click');
    this.publish();
  }

  public getPreviewMove(): LudoLegalMove | null {
    if (this.state.phase !== 'waiting_move') return null;
    if (this.state.currentPlayerId !== this.myActorId) return null;
    const moves = this.state.legalMoves;
    if (moves.length === 0) return null;

    if (this.hoveredHorseKey) {
      const [col, hStr] = this.hoveredHorseKey.split(':');
      const hIdx = Number(hStr);
      if (col === this.state.currentColor) {
        const hoverMatch = moves.find((m) => m.horseIndex === hIdx);
        if (hoverMatch) return hoverMatch;
      }
    }

    if (this.selectedMoveId) {
      const found = moves.find((m) => m.id === this.selectedMoveId);
      if (found) return found;
    }

    return moves.length === 1 ? moves[0] : null;
  }

  public async rollDice(): Promise<void> {
    if (this.busyAction || this.isAnimating) return;
    if (this.state.phase !== 'waiting_roll') return;
    if (this.state.currentPlayerId !== this.myActorId) return;

    if (this.isOffline) {
      const res = rollLudoDice(this.state, this.myActorId);
      if (res.ok) {
        this.afterLocalStateChanged();
      }
      return;
    }

    if (!this.roomId) return;
    this.busyAction = true;
    this.publish();
    const res = await submitLudoAction(
      this.roomId,
      { action: 'roll' },
      { authToken: this.authToken },
    );
    this.busyAction = false;
    if (res.room) {
      this.applyServerRoom(res.room);
    } else {
      this.publish();
    }
  }

  public async executeMove(moveId: string): Promise<void> {
    if (this.busyAction || this.isAnimating) return;
    if (this.state.phase !== 'waiting_move') return;
    if (this.state.currentPlayerId !== this.myActorId) return;

    const move = this.state.legalMoves.find((m) => m.id === moveId);
    if (!move) return;

    if (this.isOffline) {
      const res = applyLudoMove(this.state, this.myActorId, moveId);
      if (res.ok) {
        this.selectedMoveId = null;
        this.afterLocalStateChanged();
      }
      return;
    }

    if (!this.roomId) return;
    this.busyAction = true;
    this.publish();
    const res = await submitLudoAction(
      this.roomId,
      {
        action: 'move',
        moveId: move.id,
        horseIndex: move.horseIndex,
        dieIndex: move.dieIndex,
      },
      { authToken: this.authToken },
    );
    this.busyAction = false;
    this.selectedMoveId = null;
    if (res.room) {
      this.applyServerRoom(res.room);
    } else {
      this.publish();
    }
  }

  public quickAction(): void {
    if (this.state.currentPlayerId !== this.myActorId) return;
    if (this.state.phase === 'waiting_roll') {
      void this.rollDice();
      return;
    }
    if (this.state.phase === 'waiting_move') {
      const target =
        this.state.legalMoves.find((m) => m.id === this.selectedMoveId) ??
        this.state.legalMoves[0];
      if (target) {
        void this.executeMove(target.id);
      }
    }
  }

  public sendEmote(emoteId: string, label: string): void {
    if (this.isOffline) {
      sendLudoEmote(this.state, this.myActorId, emoteId);
      const me = this.state.players.find((p) => p.id === this.myActorId);
      if (me) {
        this.showEmote(me.color, label);
      }
      return;
    }
    if (this.roomId) {
      void submitLudoAction(
        this.roomId,
        { action: 'send_emote', emoteId },
        { authToken: this.authToken },
      );
      const me = this.state.players.find((p) => p.id === this.myActorId);
      if (me) {
        this.showEmote(me.color, label);
      }
    }
  }

  public drainAnimationEvents(): LudoGameEvent[] {
    if (this.pendingAnimEvents.length === 0) return [];
    const batch = this.pendingAnimEvents;
    this.pendingAnimEvents = [];
    return batch;
  }

  private showEmote(color: LudoColor, text: string): void {
    this.activeEmote = { color, text };
    if (this.emoteTimer !== null) clearTimeout(this.emoteTimer);
    this.emoteTimer = setTimeout(() => {
      this.activeEmote = null;
      this.publish();
    }, 2400);
    this.publish();
  }

  private consumeNewEvents(): void {
    const fresh = this.state.lastEvents.filter(
      (e) => e.seq > this.lastConsumedEventSeq,
    );
    if (fresh.length === 0) return;
    this.lastConsumedEventSeq = fresh[fresh.length - 1].seq;

    for (const evt of fresh) {
      if (evt.type === 'emote' && evt.color && evt.emoteId) {
        this.showEmote(evt.color, evt.text ?? evt.emoteId);
        continue;
      }
      this.pendingAnimEvents.push(evt);
      if (evt.text) {
        this.bannerText = evt.text;
      }
    }
  }

  private afterLocalStateChanged(): void {
    this.consumeNewEvents();
    if (
      this.state.phase === 'waiting_move' &&
      this.state.currentPlayerId === this.myActorId &&
      this.state.legalMoves.length === 1
    ) {
      this.selectedMoveId = this.state.legalMoves[0].id;
    } else if (this.state.phase !== 'waiting_move') {
      this.selectedMoveId = null;
    }

    if (this.state.phase === 'finished' && !this.finishedNotified) {
      this.finishedNotified = true;
      this.onMatchFinished?.();
    }

    this.publish();
    this.scheduleLocalBotIfNeeded();
  }

  private consumeServerEmote(emote?: LudoLastEmote | null): void {
    if (!emote || emote.seq <= this.lastEmoteSeq) return;
    this.lastEmoteSeq = emote.seq;
    const sender = this.state.players.find((p) => p.id === emote.playerId);
    if (!sender) return;
    const found = LUDO_EMOTES.find((e) => e.id === emote.emoteId);
    const crossPlayFallback: Record<string, string> = {
      nice: 'Nước hay!',
      sweat: 'Toát mồ hôi!',
      laugh: 'Haha!',
    };
    const label =
      found?.label ?? crossPlayFallback[emote.emoteId] ?? emote.emoteId;
    this.showEmote(sender.color, label);
  }

  private applyServerRoom(room: LudoRoomSnapshot): void {
    if (room.myActorId) {
      this.myActorId = room.myActorId;
    }
    if (room.verifiedResult) {
      this.verifiedResult = room.verifiedResult;
    }
    if (room.gameState) {
      this.state = room.gameState;
      this.consumeNewEvents();
      this.consumeServerEmote(room.lastEmote ?? room.gameState.lastEmote);
      if (
        this.state.phase === 'waiting_move' &&
        this.state.currentPlayerId === this.myActorId &&
        this.state.legalMoves.length === 1
      ) {
        this.selectedMoveId = this.state.legalMoves[0].id;
      }
      if (this.state.phase === 'finished' && !this.finishedNotified) {
        this.finishedNotified = true;
        this.onMatchFinished?.();
      }
      this.publish();
      this.scheduleOnlineBotStepIfNeeded();
    } else if (room.lastEmote) {
      this.consumeServerEmote(room.lastEmote);
    }
  }

  private scheduleLocalBotIfNeeded(): void {
    if (!this.running || !this.isOffline) return;
    if (this.state.phase === 'finished' || this.isAnimating) return;

    const current = this.state.players[this.state.currentTurnIndex];
    if (!current || !current.isBot) return;

    if (this.aiTimer !== null) clearTimeout(this.aiTimer);
    const delayMs = Math.round(520 / this.animSpeed);
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      if (!this.running || this.isAnimating || this.state.phase === 'finished') {
        return;
      }
      const actor = this.state.players[this.state.currentTurnIndex];
      if (!actor || !actor.isBot) return;

      if (this.state.phase === 'waiting_roll') {
        rollLudoDice(this.state, actor.id);
        this.afterLocalStateChanged();
      } else if (this.state.phase === 'waiting_move') {
        const chosen = chooseLudoBotMove(
          this.state,
          this.state.currentTurnIndex,
          actor.botDifficulty,
        );
        if (chosen) {
          applyLudoMove(this.state, actor.id, chosen.id);
          this.afterLocalStateChanged();
        }
      }
    }, delayMs);
  }

  private scheduleOnlineBotStepIfNeeded(): void {
    if (!this.running || this.isOffline || !this.roomId) return;
    if (this.state.phase === 'finished' || this.isAnimating) return;

    const current = this.state.players[this.state.currentTurnIndex];
    if (!current || !current.isBot) return;

    if (this.onlineBotTimer !== null) clearTimeout(this.onlineBotTimer);
    const targetRoomId = this.roomId;
    this.onlineBotTimer = setTimeout(() => {
      this.onlineBotTimer = null;
      if (!this.running || this.isAnimating || this.state.phase === 'finished') {
        return;
      }
      void stepLudoAi(targetRoomId, { authToken: this.authToken }).then(
        (res) => {
          if (res.room) {
            this.applyServerRoom(res.room);
          }
        },
      );
    }, Math.round(620 / this.animSpeed));
  }

  private buildHud(): LudoHudSnapshot {
    return {
      matchId: this.state.matchId,
      mode: this.state.mode,
      boardTheme: this.state.boardTheme,
      phase: this.state.phase,
      turnNumber: this.state.turnNumber,
      currentTurnIndex: this.state.currentTurnIndex,
      currentPlayerId: this.state.currentPlayerId,
      currentColor: this.state.currentColor,
      myActorId: this.myActorId,
      isMyTurn:
        this.state.phase !== 'finished' &&
        this.state.currentPlayerId === this.myActorId,
      isOffline: this.isOffline,
      dice: [...this.state.dice],
      usedDiceIndices: [...this.state.usedDiceIndices],
      legalMoves: [...this.state.legalMoves],
      selectedMoveId: this.selectedMoveId,
      hoveredHorseKey: this.hoveredHorseKey,
      players: this.state.players.map((p) => ({
        ...p,
        horses: p.horses.map((h) => ({ ...h })),
      })),
      winnerId: this.state.winnerId,
      winnerColor: this.state.winnerColor,
      isDraw: this.state.isDraw,
      totalCaptures: this.state.totalCaptures,
      animSpeed: this.animSpeed,
      isAnimating: this.isAnimating,
      busyAction: this.busyAction,
      bannerText: this.bannerText,
      activeEmote: this.activeEmote,
      verifiedResult: this.verifiedResult,
    };
  }

  private publish(): void {
    this.hudSnapshot = this.buildHud();
    this.listeners.forEach((fn) => {
      fn();
    });
  }
}
