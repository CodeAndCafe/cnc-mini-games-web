import type { BomberGameState } from '@/lib/minigame/bomber/types';

interface Mover {
  id: string;
  x: number;
  y: number;
}

interface Track {
  /** Where the actor is drawn right now. */
  x: number;
  y: number;
  /** Last position sent by the server. */
  targetX: number;
  targetY: number;
  /** Tile centers still to walk through, so corners are never cut. */
  path: Array<{ x: number; y: number }>;
  tilesPerMs: number;
  stepMs: number;
  lastStepAt: number;
}

const FIRST_STEP_MS = 150;
const MIN_STEP_MS = 80;
const MAX_STEP_MS = 280;
/** Arriving slightly late hides network jitter between two steps. */
const STRETCH = 1.12;
/** Farther than this in one update is a portal, not a walk. */
const TELEPORT_TILES = 2.1;

/**
 * The server moves actors tile by tile about 12 times a second. This glides
 * them between those positions so online matches look as smooth as offline ones.
 * Only x and y change: col, row and every rule stay as the server sent them.
 */
export class BomberSnapshotSmoother {
  private matchId = '';
  private lastFrameAt = 0;
  private readonly tracks = new Map<string, Track>();

  public reset(): void {
    this.tracks.clear();
    this.matchId = '';
  }

  /** Call once for each new server state, before it is drawn. */
  public accept(state: BomberGameState, nowMs: number): void {
    if (state.matchId !== this.matchId) {
      this.tracks.clear();
      this.matchId = state.matchId;
      this.lastFrameAt = nowMs;
    }
    const seen = new Set<string>();
    for (const p of state.players)
      this.acceptMover(`p:${p.id}`, p, nowMs, seen);
    for (const e of state.enemies)
      this.acceptMover(`e:${e.id}`, e, nowMs, seen);
    for (const b of state.bombs) this.acceptMover(`b:${b.id}`, b, nowMs, seen);
    for (const key of Array.from(this.tracks.keys())) {
      if (!seen.has(key)) this.tracks.delete(key);
    }
  }

  /** Call every frame: moves the drawn positions and runs down short timers. */
  public advance(state: BomberGameState, nowMs: number): void {
    const dtMs = Math.max(0, Math.min(100, nowMs - this.lastFrameAt));
    this.lastFrameAt = Math.max(this.lastFrameAt, nowMs);
    if (dtMs === 0) return;
    for (const p of state.players) this.advanceMover(`p:${p.id}`, p, dtMs);
    for (const e of state.enemies) this.advanceMover(`e:${e.id}`, e, dtMs);
    for (const b of state.bombs) {
      this.advanceMover(`b:${b.id}`, b, dtMs);
      b.fuse = Math.max(0, b.fuse - dtMs / 1000);
    }
    for (const blast of state.blasts) {
      blast.timer = Math.max(0, blast.timer - dtMs / 1000);
    }
  }

  private acceptMover(
    key: string,
    mover: Mover,
    nowMs: number,
    seen: Set<string>,
  ): void {
    seen.add(key);
    const { x, y } = mover;
    const track = this.tracks.get(key);
    if (!track) {
      this.tracks.set(key, {
        x,
        y,
        targetX: x,
        targetY: y,
        path: [],
        tilesPerMs: 0,
        stepMs: FIRST_STEP_MS,
        lastStepAt: Number.NEGATIVE_INFINITY,
      });
      return;
    }

    const jump = Math.abs(x - track.targetX) + Math.abs(y - track.targetY);
    if (jump > TELEPORT_TILES) {
      track.x = x;
      track.y = y;
      track.path = [];
    } else if (jump > 0.001) {
      const gap = nowMs - track.lastStepAt;
      track.stepMs =
        gap > MAX_STEP_MS * 1.5
          ? FIRST_STEP_MS
          : track.stepMs * 0.5 +
            Math.max(MIN_STEP_MS, Math.min(MAX_STEP_MS, gap)) * 0.5;
      track.lastStepAt = nowMs;
      track.path.push({ x, y });
      let length = 0;
      let px = track.x;
      let py = track.y;
      for (const point of track.path) {
        length += Math.hypot(point.x - px, point.y - py);
        px = point.x;
        py = point.y;
      }
      track.tilesPerMs = length / (track.stepMs * STRETCH);
    }
    track.targetX = x;
    track.targetY = y;
    mover.x = track.x;
    mover.y = track.y;
  }

  private advanceMover(key: string, mover: Mover, dtMs: number): void {
    const track = this.tracks.get(key);
    if (!track) return;
    let budget = track.tilesPerMs * dtMs;
    while (track.path.length > 0 && budget > 0) {
      const next = track.path[0];
      const dist = Math.hypot(next.x - track.x, next.y - track.y);
      if (dist <= budget) {
        track.x = next.x;
        track.y = next.y;
        track.path.shift();
        budget -= dist;
      } else {
        track.x += ((next.x - track.x) / dist) * budget;
        track.y += ((next.y - track.y) / dist) * budget;
        budget = 0;
      }
    }
    mover.x = track.x;
    mover.y = track.y;
  }
}
