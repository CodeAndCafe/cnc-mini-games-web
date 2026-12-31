/**
 * Keeps the garden responsive while it is saved on the server.
 *
 * Every action is applied on the device at once and queued. The queue is sent one action at a
 * time. The visible garden is always the last confirmed server garden plus the queued actions,
 * so a slow or reordered reply can never undo what the player just did. Unsent actions survive
 * a reload and are sent with the time they were made.
 *
 * Shared byte for byte by the web client and the Android web shell, so it imports nothing.
 */

export interface SyncAction {
  actionId?: string;
  type: string;
  atSec?: number;
}

export interface SyncResult {
  success: boolean;
  messageVi: string;
  affectedPlots?: number[];
}

export type SyncApply<R> = { ok: true; result: R } | { ok: false; error: string };

export type SyncReply<G, R> =
  | { status: 'ok'; garden: G; result: R | null }
  | { status: 'rejected'; error: string }
  | { status: 'offline' };

export interface GardenSyncOptions<G, A extends SyncAction, R extends SyncResult> {
  clone: (g: G) => G;
  /** Changes g in place. */
  apply: (g: G, action: A, nowSec: number) => SyncApply<R>;
  advance: (g: G, nowSec: number) => void;
  /** Grows with every action, so an older copy that arrives late can be recognised. */
  seq: (g: G) => number;
  send: (action: A) => Promise<SyncReply<G, R>>;
  fetch: () => Promise<{ status: 'ok'; garden: G } | { status: 'offline' }>;
  onChange: (g: G) => void;
  /** The server did not accept an action that had already been shown. */
  onRejected: (action: A, error: string) => void;
  /** The server finished an action with a different outcome than the device predicted. */
  onCorrected?: (action: A, result: R) => void;
  loadQueue: () => A[];
  saveQueue: (queue: A[]) => void;
  nowSec?: () => number;
}

const RETRY_MS = [2000, 5000, 10000, 20000, 30000];
const MAX_QUEUE = 600;

export class GardenSync<G, A extends SyncAction, R extends SyncResult> {
  private readonly o: GardenSyncOptions<G, A, R>;
  /** Last garden the server confirmed, or the saved copy until the first reply. */
  private base: G;
  private view: G;
  private queue: Array<{ action: A; predicted: boolean | null }>;
  private connected = false;
  private running = false;
  private stopped = true;
  private retry = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(saved: G, options: GardenSyncOptions<G, A, R>) {
    this.o = options;
    this.base = options.clone(saved);
    this.view = saved;
    this.queue = options.loadQueue().map((action) => ({ action, predicted: null }));
  }

  public get garden(): G {
    return this.view;
  }

  public get online(): boolean {
    return this.connected;
  }

  public get pending(): number {
    return this.queue.length;
  }

  public start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    void this.pump();
  }

  public stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Try again now, for example when the browser says the network is back. */
  public wake(): void {
    if (this.stopped) return;
    this.retry = 0;
    void this.pump();
  }

  public tick(): void {
    const next = this.o.clone(this.view);
    this.o.advance(next, this.now());
    this.view = next;
    this.o.onChange(next);
  }

  public act(action: A): SyncApply<R> {
    const atSec = this.now();
    const next = this.o.clone(this.view);
    const res = this.o.apply(next, action, atSec);
    if (!res.ok) return res;
    this.view = next;
    this.queue.push({ action: { ...action, atSec }, predicted: res.result.success });
    if (this.queue.length > MAX_QUEUE) this.queue.shift();
    this.persist();
    this.o.onChange(next);
    if (this.connected || !this.timer) void this.pump();
    return res;
  }

  /** Adopts a garden the server returned from another call, such as helping a neighbour. */
  public adopt(garden: G): void {
    if (this.connected && this.o.seq(garden) < this.o.seq(this.base)) return;
    this.base = garden;
    this.rebuild();
  }

  /** Changes made only on the device, when a helper has no server to talk to. */
  public replaceLocal(garden: G): void {
    this.view = garden;
    if (!this.connected && this.queue.length === 0) this.base = this.o.clone(garden);
    this.o.onChange(garden);
  }

  private now(): number {
    return this.o.nowSec ? this.o.nowSec() : Math.floor(Date.now() / 1000);
  }

  private persist(): void {
    this.o.saveQueue(this.queue.map((q) => q.action));
  }

  private rebuild(): void {
    const next = this.o.clone(this.base);
    for (const q of this.queue) this.o.apply(next, q.action, q.action.atSec ?? this.now());
    this.o.advance(next, this.now());
    this.view = next;
    this.o.onChange(next);
  }

  private async pump(): Promise<void> {
    if (this.running || this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.running = true;
    try {
      while (!this.stopped) {
        const head = this.queue[0];
        if (!head) {
          if (this.connected) return;
          const res = await this.o.fetch();
          if (this.stopped) return;
          if (res.status === 'offline') return this.later();
          this.connected = true;
          this.retry = 0;
          this.base = res.garden;
          this.rebuild();
          continue;
        }
        const reply = await this.o.send(head.action);
        if (this.stopped) return;
        if (reply.status === 'offline') {
          this.connected = false;
          return this.later();
        }
        this.retry = 0;
        const at = this.queue.indexOf(head);
        if (at >= 0) this.queue.splice(at, 1);
        this.persist();
        if (reply.status === 'ok') {
          const first = !this.connected;
          this.connected = true;
          if (this.o.seq(reply.garden) >= this.o.seq(this.base) || first) this.base = reply.garden;
          if (reply.result && head.predicted !== null && reply.result.success !== head.predicted) {
            this.o.onCorrected?.(head.action, reply.result);
          }
        } else {
          this.o.onRejected(head.action, reply.error);
          // Without a confirmed garden to fall back on, ask for one once the queue is empty.
          if (!this.connected) continue;
        }
        this.rebuild();
      }
    } finally {
      this.running = false;
    }
  }

  private later(): void {
    const wait = RETRY_MS[Math.min(this.retry, RETRY_MS.length - 1)];
    this.retry += 1;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.pump();
    }, wait);
  }
}
