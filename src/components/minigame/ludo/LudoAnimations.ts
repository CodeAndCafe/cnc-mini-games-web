import { isDoubleOrOneSix } from '@/lib/minigame/ludo/rules';
import { playLudoSfx } from '@/lib/minigame/ludo/soundFx';
import {
  LUDO_COLOR_PALETTES,
  LUDO_HOME_GRID_COORDS,
  LUDO_STABLE_SLOTS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  LUDO_ENTRY_TRACK,
  LUDO_TRACK_LENGTH,
  type LudoColor,
  type LudoGameEvent,
  type LudoMovePathStep,
} from '@/lib/minigame/ludo/types';

import type { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export interface LudoHorseVisualOverride {
  x: number; // grid coords 0..15 (center of tile = col + 0.5)
  y: number;
  lift: number; // vertical hop altitude in grid units
  scaleX: number;
  scaleY: number;
  rotation: number;
  trail: Array<{ x: number; y: number; alpha: number }>;
  isAirborne: boolean;
}

export interface LudoDiceVisualState {
  active: boolean;
  values: number[];
  displayValues: number[];
  progress: number; // 0..1
  lift: number;
  rotations: number[];
  offsetsX: number[];
  offsetsY: number[];
  goldenAura: boolean;
  bustFlash: boolean;
}

export function stepToGridCenter(
  step: LudoMovePathStep,
  fallbackColor: LudoColor,
): { x: number; y: number } {
  if (step.zone === 'stable') {
    const color = step.color ?? fallbackColor;
    const slot = LUDO_STABLE_SLOTS[color][step.index % 4];
    return { x: slot.col + 0.5, y: slot.row + 0.5 };
  }
  if (step.zone === 'home') {
    const color = step.color ?? fallbackColor;
    const rankIdx = Math.max(0, Math.min(5, step.index - 1));
    const cell = LUDO_HOME_GRID_COORDS[color][rankIdx];
    return { x: cell.col + 0.5, y: cell.row + 0.5 };
  }
  const idx = ((step.index % 56) + 56) % 56;
  const cell = LUDO_TRACK_GRID_COORDS[idx];
  return { x: cell.col + 0.5, y: cell.row + 0.5 };
}

export function buildLudoEventHopPoints(
  evt: LudoGameEvent,
  fallbackColor: LudoColor = 'red',
): Array<{ x: number; y: number; homeRank?: number }> {
  if (!evt.path || evt.path.length === 0) return [];
  const color = evt.color ?? fallbackColor;
  const points: Array<{ x: number; y: number; homeRank?: number }> = [];
  const firstStep = evt.path[0];

  if (evt.type === 'horse_deploy') {
    if (firstStep.zone !== 'stable' && evt.horseIndex !== undefined) {
      points.push(
        stepToGridCenter(
          { zone: 'stable', color, index: evt.horseIndex },
          color,
        ),
      );
    }
  } else if (evt.fromTrack !== undefined && evt.fromTrack >= 0) {
    points.push(stepToGridCenter({ zone: 'track', index: evt.fromTrack }, color));
  } else if (firstStep.zone === 'track') {
    const prevTrack =
      (firstStep.index + LUDO_TRACK_LENGTH - 1) % LUDO_TRACK_LENGTH;
    points.push(stepToGridCenter({ zone: 'track', index: prevTrack }, color));
  } else if (firstStep.zone === 'home') {
    const prevStep: LudoMovePathStep =
      firstStep.index > 1
        ? { zone: 'home', color, index: firstStep.index - 1 }
        : { zone: 'track', index: LUDO_ENTRY_TRACK[color] };
    points.push(stepToGridCenter(prevStep, color));
  }

  for (const st of evt.path) {
    const pt = stepToGridCenter(st, color);
    points.push({
      x: pt.x,
      y: pt.y,
      ...(st.zone === 'home' ? { homeRank: st.index } : {}),
    });
  }

  return points;
}

export interface LudoScheduledSweepCapture {
  triggerStepIndex: number; // 0-based index into hop_sequence segment (points[idx] -> points[idx+1])
  key: string;
  victimColor: LudoColor;
  attackerColor: LudoColor;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

interface ActiveKnockbackTask {
  key: string;
  victimColor: LudoColor;
  attackerColor: LudoColor;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsed: number;
  duration: number;
  starAccum: number;
  started: boolean;
}

type ActiveAnimationTask =
  | {
      kind: 'dice';
      dice: number[];
      color: LudoColor;
      text?: string;
      elapsed: number;
      duration: number;
      bouncesPlayed: number;
      isBust: boolean;
    }
  | {
      kind: 'hop_sequence';
      key: string;
      color: LudoColor;
      points: Array<{ x: number; y: number; homeRank?: number; trackIndex?: number }>;
      stepIndex: number;
      stepElapsed: number;
      stepDuration: number;
      isDeploy: boolean;
      trail: Array<{ x: number; y: number; alpha: number }>;
      ribbonText?: string;
      sweepCaptures: LudoScheduledSweepCapture[];
    }
  | ({ kind: 'capture_knockback' } & ActiveKnockbackTask);

export class LudoAnimationTimeline {
  private queue: ActiveAnimationTask[] = [];
  private current: ActiveAnimationTask | null = null;
  private activeKnockbacks: ActiveKnockbackTask[] = [];
  public horseOverrides = new Map<string, LudoHorseVisualOverride>();
  public diceVisual: LudoDiceVisualState = {
    active: false,
    values: [],
    displayValues: [],
    progress: 1,
    lift: 0,
    rotations: [0, 0],
    offsetsX: [-0.65, 0.65],
    offsetsY: [0, 0],
    goldenAura: false,
    bustFlash: false,
  };

  public get isBusy(): boolean {
    return (
      this.current !== null ||
      this.queue.length > 0 ||
      this.activeKnockbacks.length > 0
    );
  }

  public reset(): void {
    this.queue = [];
    this.current = null;
    this.activeKnockbacks = [];
    this.horseOverrides.clear();
    this.diceVisual.active = false;
  }

  public enqueueEvents(
    events: readonly LudoGameEvent[],
    fx: LudoParticleSystem,
    reducedMotion: boolean,
  ): void {
    // Bind pass-through sweep captures directly to the matching hop step so
    // each swept victim bursts & flies back to stable the exact instant the
    // galloping horse crosses their square!
    const attachedCaptureIndices = new Set<number>();
    const hopCaptureMap = new Map<number, LudoGameEvent[]>();

    for (let i = 0; i < events.length; i += 1) {
      const evt = events[i];
      if (evt.type !== 'horse_capture') continue;
      const capTrack =
        evt.fromTrack ??
        evt.toTrack ??
        evt.path?.find((st) => st.zone === 'track')?.index;
      if (capTrack === undefined) continue;

      // Search nearest matching hop/deploy/boost/lucky-boost event in this batch
      let bestHopIdx = -1;
      for (let j = i - 1; j >= 0; j -= 1) {
        const cand = events[j];
        if (
          (cand.type === 'horse_hop' ||
            cand.type === 'horse_deploy' ||
            cand.type === 'tile_boost' ||
            cand.type === 'tile_lucky') &&
          cand.color === evt.color &&
          cand.horseIndex === evt.horseIndex &&
          cand.path?.some((st) => st.zone === 'track' && st.index === capTrack)
        ) {
          bestHopIdx = j;
          break;
        }
      }
      if (bestHopIdx < 0) {
        for (let j = i + 1; j < events.length; j += 1) {
          const cand = events[j];
          if (
            (cand.type === 'horse_hop' ||
              cand.type === 'horse_deploy' ||
              cand.type === 'tile_boost' ||
              cand.type === 'tile_lucky') &&
            cand.color === evt.color &&
            cand.horseIndex === evt.horseIndex &&
            cand.path?.some((st) => st.zone === 'track' && st.index === capTrack)
          ) {
            bestHopIdx = j;
            break;
          }
        }
      }
      if (bestHopIdx >= 0) {
        attachedCaptureIndices.add(i);
        const list = hopCaptureMap.get(bestHopIdx) ?? [];
        list.push(evt);
        hopCaptureMap.set(bestHopIdx, list);
      }
    }

    for (let i = 0; i < events.length; i += 1) {
      if (attachedCaptureIndices.has(i)) continue;
      this.enqueueSingleEvent(
        events[i],
        fx,
        reducedMotion,
        hopCaptureMap.get(i),
      );
    }
  }

  private enqueueHopFromEvent(
    evt: LudoGameEvent,
    color: LudoColor,
    fx: LudoParticleSystem,
    reducedMotion: boolean,
    ribbonText?: string,
    stepDurationOverride?: number,
    attachedCaptures?: readonly LudoGameEvent[],
  ): void {
    if (evt.horseIndex === undefined) return;
    const pal = LUDO_COLOR_PALETTES[color];
    const key = `${color}:${evt.horseIndex}`;
    const rawPoints = buildLudoEventHopPoints(evt, color);
    const points = rawPoints.map((pt, ptIdx) => {
      // Align trackIndex from evt.path so sweep captures match exact hop segments
      const pathOffset = rawPoints.length - (evt.path?.length ?? 0);
      const pathStep = ptIdx >= pathOffset ? evt.path?.[ptIdx - pathOffset] : undefined;
      return {
        ...pt,
        ...(pathStep?.zone === 'track' ? { trackIndex: pathStep.index } : {}),
      };
    });

    if (points.length >= 2 && !reducedMotion) {
      const isDeploy = evt.type === 'horse_deploy';
      if (!this.horseOverrides.has(key)) {
        this.horseOverrides.set(key, {
          x: points[0].x,
          y: points[0].y,
          lift: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          trail: [],
          isAirborne: false,
        });
      }

      const sweepCaptures: LudoScheduledSweepCapture[] = [];
      if (attachedCaptures && attachedCaptures.length > 0) {
        for (const cap of attachedCaptures) {
          if (!cap.targetColor || cap.targetHorseIndex === undefined) continue;
          const capTrack =
            cap.fromTrack ??
            cap.toTrack ??
            cap.path?.find((st) => st.zone === 'track')?.index;
          if (capTrack === undefined) continue;
          const hitPtIdx = points.findIndex(
            (p, idx) => idx > 0 && p.trackIndex === capTrack,
          );
          const triggerStepIndex =
            hitPtIdx > 0 ? hitPtIdx - 1 : Math.max(0, points.length - 2);
          const fromPt = stepToGridCenter(
            { zone: 'track', index: capTrack },
            cap.targetColor,
          );
          const toPt = stepToGridCenter(
            {
              zone: 'stable',
              color: cap.targetColor,
              index: cap.targetHorseIndex,
            },
            cap.targetColor,
          );
          const victimKey = `${cap.targetColor}:${cap.targetHorseIndex}`;
          // Hold victim visually on its track tile until our horse actually crosses it!
          this.horseOverrides.set(victimKey, {
            x: fromPt.x,
            y: fromPt.y,
            lift: 0,
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            trail: [],
            isAirborne: false,
          });
          sweepCaptures.push({
            triggerStepIndex,
            key: victimKey,
            victimColor: cap.targetColor,
            attackerColor: color,
            fromX: fromPt.x,
            fromY: fromPt.y,
            toX: toPt.x,
            toY: toPt.y,
          });
        }
      }

      this.queue.push({
        kind: 'hop_sequence',
        key,
        color,
        points,
        stepIndex: 0,
        stepElapsed: 0,
        stepDuration:
          stepDurationOverride ??
          (isDeploy ? 0.36 : evt.type === 'tile_boost' ? 0.13 : 0.18),
        isDeploy,
        trail: [],
        ribbonText,
        sweepCaptures,
      });
    } else {
      const last = points[points.length - 1];
      if (last) {
        fx.spawnDustPuff(last.x, last.y, pal.light);
        if (ribbonText) fx.spawnRibbon(last.x, last.y - 0.5, ribbonText);
      }
      if (attachedCaptures) {
        for (const cap of attachedCaptures) {
          const capTrack =
            cap.fromTrack ??
            cap.toTrack ??
            cap.path?.find((st) => st.zone === 'track')?.index;
          if (capTrack !== undefined && cap.targetColor) {
            const pt = stepToGridCenter(
              { zone: 'track', index: capTrack },
              cap.targetColor,
            );
            fx.spawnCaptureBurst(pt.x, pt.y, pal.primary);
          }
        }
        if (attachedCaptures.length > 0) {
          playLudoSfx('horse_capture_thud');
        }
      }
      playLudoSfx(evt.type === 'horse_deploy' ? 'horse_deploy' : 'horse_hop');
    }
  }

  private enqueueSingleEvent(
    evt: LudoGameEvent,
    fx: LudoParticleSystem,
    reducedMotion: boolean,
    attachedCaptures?: readonly LudoGameEvent[],
  ): void {
    const color = evt.color ?? 'red';
    const pal = LUDO_COLOR_PALETTES[color];

    if (evt.type === 'dice_roll' && evt.dice && evt.dice.length > 0) {
      if (reducedMotion) {
        this.diceVisual = {
          active: true,
          values: [...evt.dice],
          displayValues: [...evt.dice],
          progress: 1,
          lift: 0,
          rotations: [0, 0],
          offsetsX: evt.dice.length === 1 ? [0] : [-0.65, 0.65],
          offsetsY: [0, 0],
          goldenAura:
            evt.dice.length >= 2
              ? isDoubleOrOneSix(evt.dice)
              : evt.dice[0] === 6,
          bustFlash: false,
        };
        playLudoSfx('dice_clatter', 0);
        if (evt.text) fx.spawnRibbon(7.5, 6.2, evt.text, '#fef08a', '#1e293b');
        return;
      }
      this.queue.push({
        kind: 'dice',
        dice: [...evt.dice],
        color,
        text: evt.text,
        elapsed: 0,
        duration: 0.72,
        bouncesPlayed: 0,
        isBust: false,
      });
      return;
    }

    if (evt.type === 'triple_double_bust') {
      playLudoSfx('bust_wah');
      fx.triggerShake(7, 0.35);
      fx.spawnRibbon(
        7.5,
        6.0,
        evt.text ?? 'TAM ĐÔI - MẤT LƯỢT!',
        '#fecaca',
        '#991b1b',
        true,
      );
      return;
    }

    if (
      (evt.type === 'horse_deploy' ||
        evt.type === 'horse_hop' ||
        evt.type === 'tile_boost') &&
      evt.horseIndex !== undefined &&
      evt.path &&
      evt.path.length > 0
    ) {
      this.enqueueHopFromEvent(
        evt,
        color,
        fx,
        reducedMotion,
        evt.text,
        undefined,
        attachedCaptures,
      );
      return;
    }

    const captureTrack =
      evt.fromTrack ??
      evt.toTrack ??
      evt.path?.find((st) => st.zone === 'track')?.index;
    if (
      evt.type === 'horse_capture' &&
      evt.targetColor &&
      evt.targetHorseIndex !== undefined &&
      captureTrack !== undefined
    ) {
      const fromPt = stepToGridCenter(
        { zone: 'track', index: captureTrack },
        evt.targetColor,
      );
      const toPt = stepToGridCenter(
        {
          zone: 'stable',
          color: evt.targetColor,
          index: evt.targetHorseIndex,
        },
        evt.targetColor,
      );
      const key = `${evt.targetColor}:${evt.targetHorseIndex}`;
      if (reducedMotion) {
        fx.spawnCaptureBurst(fromPt.x, fromPt.y, pal.primary);
        playLudoSfx('horse_capture_thud');
        return;
      }
      this.horseOverrides.set(key, {
        x: fromPt.x,
        y: fromPt.y,
        lift: 0,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        trail: [],
        isAirborne: false,
      });
      this.queue.push({
        kind: 'capture_knockback',
        key,
        victimColor: evt.targetColor,
        attackerColor: color,
        fromX: fromPt.x,
        fromY: fromPt.y,
        toX: toPt.x,
        toY: toPt.y,
        elapsed: 0,
        duration: 0.68,
        starAccum: 0,
        started: false,
      });
      return;
    }

    if (evt.type === 'horse_crown' && evt.toHomeRank) {
      const pt = stepToGridCenter(
        { zone: 'home', color, index: evt.toHomeRank },
        color,
      );
      playLudoSfx('crown_lock');
      fx.pulseStair(color, evt.toHomeRank);
      fx.spawnCrownConfetti(pt.x, pt.y, 32);
      fx.spawnRibbon(
        pt.x,
        pt.y - 0.6,
        evt.text ?? `VỀ ĐÍCH BẬC ${evt.toHomeRank}!`,
        '#fef08a',
        '#854d0e',
        true,
      );
      return;
    }

    if (evt.type === 'tile_lucky') {
      const luckyTrack =
        evt.fromTrack ??
        (evt.path && evt.path.length > 0 && evt.path[0].zone === 'track'
          ? (evt.path[0].index + LUDO_TRACK_LENGTH - 1) % LUDO_TRACK_LENGTH
          : evt.toTrack);
      if (luckyTrack !== undefined) {
        const pt = stepToGridCenter({ zone: 'track', index: luckyTrack }, color);
        playLudoSfx('tile_lucky');
        fx.spawnShockwave(pt.x, pt.y, '#c084fc', 1.8);
        fx.spawnCrownConfetti(pt.x, pt.y, 14);
        fx.spawnRibbon(
          pt.x,
          pt.y - 0.5,
          evt.text ?? 'Ô BÍ ẨN!',
          '#f5d0fe',
          '#581c87',
        );
      }
      if (evt.horseIndex !== undefined && evt.path && evt.path.length > 0) {
        this.enqueueHopFromEvent(
          evt,
          color,
          fx,
          reducedMotion,
          undefined,
          0.14,
          attachedCaptures,
        );
      }
      return;
    }

    if (evt.type === 'bonus_turn') {
      playLudoSfx('bonus_turn');
      fx.spawnRibbon(7.5, 5.4, evt.text ?? '+1 LƯỢT!', '#fde047', '#0f172a');
      return;
    }

    if (evt.type === 'match_win') {
      playLudoSfx('victory_fanfare');
      fx.spawnFireworkBurst(4.5, 4.5);
      fx.spawnFireworkBurst(10.5, 4.5);
      fx.spawnFireworkBurst(7.5, 7.5);
      fx.spawnRibbon(
        7.5,
        6.5,
        evt.text ?? 'CHIẾN THẮNG!',
        '#fef08a',
        '#b45309',
        true,
      );
    }
  }

  private stepKnockback(
    kb: ActiveKnockbackTask,
    scaledDt: number,
    fx: LudoParticleSystem,
  ): boolean {
    if (!kb.started) {
      kb.started = true;
      const atkPal = LUDO_COLOR_PALETTES[kb.attackerColor];
      fx.spawnCaptureBurst(kb.fromX, kb.fromY, atkPal.primary);
      playLudoSfx('horse_capture_whoosh');
    }

    kb.elapsed += scaledDt;
    const p = Math.min(1, kb.elapsed / kb.duration);
    const x = kb.fromX + (kb.toX - kb.fromX) * p;
    const y = kb.fromY + (kb.toY - kb.fromY) * p;
    const lift = Math.sin(p * Math.PI) * 3.1;
    const spin = p * Math.PI * 5.2;

    kb.starAccum += scaledDt;
    if (kb.starAccum >= 0.065 && p < 0.92) {
      kb.starAccum = 0;
      fx.spawnDizzyStar(x, y - lift * 0.5);
    }

    const landSquash = p > 0.88 ? Math.sin(((p - 0.88) / 0.12) * Math.PI) : 0;
    this.horseOverrides.set(kb.key, {
      x,
      y,
      lift,
      scaleX: 1 + landSquash * 0.28,
      scaleY: 1 - landSquash * 0.25,
      rotation: spin,
      trail: [],
      isAirborne: lift > 0.1,
    });

    if (p >= 1) {
      playLudoSfx('horse_capture_thud');
      fx.spawnDustPuff(
        kb.toX,
        kb.toY,
        LUDO_COLOR_PALETTES[kb.victimColor].light,
        9,
      );
      this.horseOverrides.delete(kb.key);
      return true;
    }
    return false;
  }

  public update(
    dtSec: number,
    speedMultiplier: number,
    fx: LudoParticleSystem,
  ): void {
    const scaledDt = dtSec * speedMultiplier;

    // Advance all concurrent pass-through sweep knockback flights in parallel!
    for (let i = this.activeKnockbacks.length - 1; i >= 0; i -= 1) {
      if (this.stepKnockback(this.activeKnockbacks[i], scaledDt, fx)) {
        this.activeKnockbacks.splice(i, 1);
      }
    }

    if (!this.current && this.queue.length > 0) {
      this.current = this.queue.shift() ?? null;
    }
    if (!this.current) return;

    const task = this.current;

    if (task.kind === 'dice') {
      task.elapsed += scaledDt;
      const p = Math.min(1, task.elapsed / task.duration);
      // 3 damped parabolic bounces
      let lift = 0;
      let bounceStage = 0;
      if (p < 0.48) {
        const u = p / 0.48;
        lift = Math.sin(u * Math.PI) * 1.9;
        bounceStage = 1;
      } else if (p < 0.78) {
        const u = (p - 0.48) / 0.3;
        lift = Math.sin(u * Math.PI) * 0.85;
        bounceStage = 2;
      } else {
        const u = (p - 0.78) / 0.22;
        lift = Math.sin(u * Math.PI) * 0.28;
        bounceStage = 3;
      }

      if (bounceStage > task.bouncesPlayed) {
        task.bouncesPlayed = bounceStage;
        playLudoSfx('dice_clatter', bounceStage);
      }

      const scrambling = p < 0.82;
      const displayValues = scrambling
        ? task.dice.map((_, i) => ((Math.floor(task.elapsed * 26) + i * 2) % 6) + 1)
        : [...task.dice];

      const spread = task.dice.length === 1 ? [0] : [-0.72, 0.72];
      const launchBias = (1 - p) * (1 - p);

      this.diceVisual = {
        active: true,
        values: [...task.dice],
        displayValues,
        progress: p,
        lift,
        rotations: task.dice.map((_, i) =>
          scrambling ? (1 - p) * Math.PI * (i === 0 ? 5.5 : -6.2) : 0,
        ),
        offsetsX: spread.map((s, i) => s + launchBias * (i === 0 ? -1.4 : 1.4)),
        offsetsY: task.dice.map((_, i) => launchBias * (i === 0 ? 1.1 : -0.9)),
        goldenAura:
          p >= 0.82 &&
          (task.dice.length >= 2
            ? isDoubleOrOneSix(task.dice)
            : task.dice[0] === 6),
        bustFlash: task.isBust,
      };

      if (p >= 1) {
        if (this.diceVisual.goldenAura) {
          playLudoSfx('dice_double_fanfare');
          fx.spawnShockwave(7.5, 7.5, '#facc15', 2.4);
        }
        if (task.text) {
          fx.spawnRibbon(
            7.5,
            5.7,
            task.text,
            '#fef08a',
            LUDO_COLOR_PALETTES[task.color].dark,
          );
        }
        this.current = null;
      }
      return;
    }

    if (task.kind === 'hop_sequence') {
      task.stepElapsed += scaledDt;
      const segDur = task.stepDuration;
      const rawT = Math.min(1, task.stepElapsed / segDur);
      // Smooth ease-in-out
      const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;

      const from = task.points[task.stepIndex];
      const to = task.points[task.stepIndex + 1];
      if (!from || !to) {
        this.horseOverrides.delete(task.key);
        this.current = null;
        return;
      }

      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      const arcHeight = task.isDeploy ? 1.95 : 0.68;
      const lift = Math.sin(rawT * Math.PI) * arcHeight;

      // Takeoff & landing squash-and-stretch!
      let scaleX = 1;
      let scaleY = 1;
      if (rawT < 0.16) {
        const u = rawT / 0.16;
        scaleX = 1 - 0.14 * Math.sin(u * Math.PI);
        scaleY = 1 + 0.18 * Math.sin(u * Math.PI);
      } else if (rawT > 0.82) {
        const u = (rawT - 0.82) / 0.18;
        scaleX = 1 + 0.2 * Math.sin(u * Math.PI);
        scaleY = 1 - 0.18 * Math.sin(u * Math.PI);
      }

      const forwardTilt = Math.sign(to.x - from.x) * Math.sin(rawT * Math.PI) * 0.16;

      task.trail.push({ x, y: y - lift * 0.35, alpha: 0.72 });
      if (task.trail.length > 10) task.trail.shift();
      for (const tr of task.trail) {
        tr.alpha = Math.max(0, tr.alpha - dtSec * 2.2);
      }

      this.horseOverrides.set(task.key, {
        x,
        y,
        lift,
        scaleX,
        scaleY,
        rotation: forwardTilt,
        trail: [...task.trail],
        isAirborne: lift > 0.08,
      });

      if (rawT >= 1) {
        const pal = LUDO_COLOR_PALETTES[task.color];
        fx.spawnDustPuff(to.x, to.y, pal.light, task.isDeploy ? 10 : 5);
        if (task.isDeploy) {
          playLudoSfx('horse_deploy');
          fx.spawnShockwave(to.x, to.y, '#facc15', 1.75);
          if (task.ribbonText) {
            fx.spawnRibbon(to.x, to.y - 0.6, task.ribbonText, '#fef08a', pal.dark);
          }
        } else if (to.homeRank && to.homeRank >= 1) {
          fx.pulseStair(task.color, to.homeRank);
          playLudoSfx('stair_chime', to.homeRank - 1);
        } else {
          playLudoSfx('horse_hop', task.stepIndex);
        }

        // Launch any sweep-kick victims standing on THIS exact tile right on impact!
        if (task.sweepCaptures.length > 0) {
          const hitNow = task.sweepCaptures.filter(
            (sc) => sc.triggerStepIndex === task.stepIndex,
          );
          for (const sc of hitNow) {
            const kb: ActiveKnockbackTask = {
              key: sc.key,
              victimColor: sc.victimColor,
              attackerColor: sc.attackerColor,
              fromX: sc.fromX,
              fromY: sc.fromY,
              toX: sc.toX,
              toY: sc.toY,
              elapsed: 0,
              duration: 0.62,
              starAccum: 0,
              started: false,
            };
            // Trigger immediate burst & launch spinning flight concurrently
            this.stepKnockback(kb, 0, fx);
            this.activeKnockbacks.push(kb);
          }
        }

        task.stepIndex += 1;
        task.stepElapsed = 0;

        if (task.stepIndex >= task.points.length - 1) {
          if (!task.isDeploy && task.ribbonText) {
            fx.spawnRibbon(to.x, to.y - 0.55, task.ribbonText, '#bae6fd', '#0c4a6e');
            playLudoSfx('tile_boost');
          }
          this.horseOverrides.delete(task.key);
          this.current = null;
        }
      }
      return;
    }

    if (task.kind === 'capture_knockback') {
      if (this.stepKnockback(task, scaledDt, fx)) {
        this.current = null;
      }
    }
  }
}
