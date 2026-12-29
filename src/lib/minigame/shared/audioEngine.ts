/**
 * Unified WebAudio singleton shared across ALL 4 mini-games
 * (Monopoly, Gunny II HD, UNO Studio-HD, Exploding Kittens Studio-HD).
 *
 * Eliminates browser AudioContext limit (~6 contexts) exhaustion by:
 * - Reusing ONE AudioContext + master DynamicsCompressor/Gain bus across all games
 * - Sharing a single cached noise buffer
 * - Automatically suspending after 15 seconds of inactivity or when tab hides
 * - Providing clean `onended` disconnect helpers for oscillators & buffer sources
 */

const IDLE_SUSPEND_MS = 15_000;

class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private visibilityBound = false;

  private bindVisibility(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.suspendNow();
      }
    });
  }

  private scheduleIdleSuspend(): void {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
    }
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      this.suspendNow();
    }, IDLE_SUSPEND_MS);
  }

  public suspendNow(): void {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public acquireContext(
    gainScale = 0.85,
  ): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    this.bindVisibility();

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.masterBus) {
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainScale, this.ctx.currentTime);
      if (typeof this.ctx.createDynamicsCompressor === 'function') {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(4, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
        comp.release.setValueAtTime(0.14, this.ctx.currentTime);
        gain.connect(comp);
        comp.connect(this.ctx.destination);
      } else {
        gain.connect(this.ctx.destination);
      }
      this.masterBus = gain;
    }

    this.scheduleIdleSuspend();
    return { ctx: this.ctx, out: this.masterBus };
  }

  public getNoiseBuffer(ctx: AudioContext, durationSec = 0.7): AudioBuffer {
    const neededSamples = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    if (
      this.noiseBuffer &&
      this.noiseBuffer.sampleRate === ctx.sampleRate &&
      this.noiseBuffer.length >= neededSamples
    ) {
      return this.noiseBuffer;
    }
    const buffer = ctx.createBuffer(1, neededSamples, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < neededSamples; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public autoDisconnect(
    source: AudioScheduledSourceNode,
    ...nodes: AudioNode[]
  ): void {
    source.onended = () => {
      try {
        source.disconnect();
        for (const node of nodes) {
          node.disconnect();
        }
      } catch {
        // Ignore already-disconnected WebAudio nodes
      }
    };
  }

  /** Exposed for unit tests to inspect singleton reuse without leaking contexts. */
  public hasActiveContext(): boolean {
    return this.ctx !== null;
  }
}

export const sharedArcadeAudio = new ArcadeAudioEngine();
