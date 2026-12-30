import { sharedArcadeAudio } from '@/lib/minigame/shared/audioEngine';

export type BauCuaSfxName =
  | 'chip_clink'
  | 'chip_clear'
  | 'charm_activate'
  | 'bowl_descend'
  | 'bowl_rattle'
  | 'peek_heartbeat'
  | 'bowl_whoosh'
  | 'win_chime'
  | 'triple_gong'
  | 'lose_thud'
  | 'victory_fanfare'
  | 'ui_click';

const BAUCUA_MUTE_STORAGE_KEY = 'cnc_mg_baucua_muted_v1';

// Vietnamese pentatonic scale (C5 - D5 - E5 - G5 - A5 - C6)
const TET_PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

class BauCuaSoundEngine {
  private muted: boolean | null = null;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined' || this.isMuted()) return null;
    return sharedArcadeAudio.acquireContext(0.8);
  }

  public prewarm(): void {
    const audio = this.ensureContext();
    if (audio) {
      sharedArcadeAudio.getNoiseBuffer(audio.ctx, 0.4);
    }
  }

  public isMuted(): boolean {
    if (this.muted !== null) return this.muted;
    if (typeof window === 'undefined') return true;
    try {
      this.muted = window.localStorage.getItem(BAUCUA_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(BAUCUA_MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    }
  }

  public toggleMuted(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        now + durationSec,
      );
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    bandHz: number,
    q: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
  ): void {
    const now = ctx.currentTime + delaySec;
    const buf = sharedArcadeAudio.getNoiseBuffer(ctx, Math.max(0.06, durationSec));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(bandHz, now);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + durationSec + 0.015);
  }

  public play(name: BauCuaSfxName, stepIndex = 0): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    switch (name) {
      case 'chip_clink': {
        const pitch = 1480 + Math.min(4, Math.max(0, stepIndex)) * 220;
        this.playTone(ctx, out, pitch, pitch * 1.05, 0.09, 'sine', 0.16, 0);
        this.playTone(
          ctx,
          out,
          pitch * 1.5,
          pitch * 1.48,
          0.07,
          'triangle',
          0.1,
          0.012,
        );
        break;
      }
      case 'chip_clear':
        this.playTone(ctx, out, 620, 290, 0.12, 'triangle', 0.14, 0);
        break;
      case 'charm_activate':
        [659.25, 880, 1046.5, 1318.5].forEach((freq, idx) => {
          this.playTone(ctx, out, freq, freq * 1.02, 0.22, 'sine', 0.16, idx * 0.055);
        });
        break;
      case 'bowl_descend':
        this.playNoiseBurst(ctx, out, 1650, 5.5, 0.065, 0.25, 0);
        this.playTone(ctx, out, 280, 115, 0.09, 'triangle', 0.2, 0);
        break;
      case 'bowl_rattle': {
        // 5 rhythmic porcelain dice-clatter shakes
        for (let i = 0; i < 6; i += 1) {
          const delay = i * 0.12;
          const hz = 1200 + ((i + stepIndex) % 3) * 340;
          this.playNoiseBurst(ctx, out, hz, 4.2, 0.055, 0.22, delay);
          this.playTone(ctx, out, 460 + (i % 3) * 90, 230, 0.045, 'triangle', 0.12, delay);
        }
        break;
      }
      case 'peek_heartbeat':
        this.playTone(ctx, out, 128, 62, 0.11, 'sine', 0.22, 0);
        this.playTone(ctx, out, 112, 56, 0.09, 'sine', 0.14, 0.14);
        break;
      case 'bowl_whoosh':
        this.playNoiseBurst(ctx, out, 900, 1.4, 0.24, 0.18, 0);
        this.playTone(ctx, out, 340, 880, 0.2, 'sine', 0.16, 0.02);
        break;
      case 'win_chime':
        TET_PENTATONIC.slice(0, 5).forEach((freq, idx) => {
          this.playTone(ctx, out, freq, freq, 0.2, 'triangle', 0.18, idx * 0.065);
        });
        break;
      case 'triple_gong':
        // Resonant Tet festival gong + rapid firecracker pops
        this.playTone(ctx, out, 196, 188, 0.95, 'triangle', 0.3, 0);
        this.playTone(ctx, out, 392, 376, 0.72, 'sine', 0.2, 0.01);
        this.playTone(ctx, out, 587.33, 570, 0.55, 'sine', 0.14, 0.02);
        for (let i = 0; i < 5; i += 1) {
          this.playNoiseBurst(ctx, out, 2200 + i * 260, 2.5, 0.045, 0.24, 0.12 + i * 0.085);
        }
        break;
      case 'lose_thud':
        this.playTone(ctx, out, 240, 125, 0.16, 'triangle', 0.16, 0);
        break;
      case 'victory_fanfare':
        TET_PENTATONIC.forEach((freq, idx) => {
          this.playTone(ctx, out, freq, freq, 0.3, 'triangle', 0.22, idx * 0.085);
        });
        this.playTone(ctx, out, 1046.5, 1318.5, 0.45, 'sine', 0.22, 0.52);
        break;
      case 'ui_click':
        this.playTone(ctx, out, 680, 460, 0.04, 'triangle', 0.1, 0);
        break;
    }
  }
}

const bauCuaSoundEngine = new BauCuaSoundEngine();

export function playBauCuaSfx(name: BauCuaSfxName, stepIndex = 0): void {
  bauCuaSoundEngine.play(name, stepIndex);
}

export function prewarmBauCuaSfx(): void {
  bauCuaSoundEngine.prewarm();
}

export function isBauCuaSfxMuted(): boolean {
  return bauCuaSoundEngine.isMuted();
}

export function toggleBauCuaSfxMuted(): boolean {
  return bauCuaSoundEngine.toggleMuted();
}
