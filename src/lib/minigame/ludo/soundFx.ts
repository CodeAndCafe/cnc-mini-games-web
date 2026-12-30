import { sharedArcadeAudio } from '@/lib/minigame/shared/audioEngine';

export type LudoSfxName =
  | 'dice_clatter'
  | 'dice_double_fanfare'
  | 'horse_hop'
  | 'horse_deploy'
  | 'horse_capture_whoosh'
  | 'horse_capture_thud'
  | 'stair_chime'
  | 'crown_lock'
  | 'tile_boost'
  | 'tile_lucky'
  | 'bonus_turn'
  | 'bust_wah'
  | 'victory_fanfare'
  | 'defeat_tone'
  | 'ui_click';

const LUDO_MUTE_STORAGE_KEY = 'cnc_mg_ludo_muted_v1';

const STAIR_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

class LudoSoundEngine {
  private muted: boolean | null = null;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined' || this.isMuted()) return null;
    return sharedArcadeAudio.acquireContext(0.8);
  }

  public prewarm(): void {
    const audio = this.ensureContext();
    if (audio) {
      sharedArcadeAudio.getNoiseBuffer(audio.ctx, 0.35);
    }
  }

  public isMuted(): boolean {
    if (this.muted !== null) return this.muted;
    if (typeof window === 'undefined') return true;
    try {
      this.muted = window.localStorage.getItem(LUDO_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LUDO_MUTE_STORAGE_KEY, next ? '1' : '0');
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
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playWoodClack(
    ctx: AudioContext,
    out: AudioNode,
    pitch: number,
    volume: number,
    delaySec = 0,
  ): void {
    const now = ctx.currentTime + delaySec;
    const buf = sharedArcadeAudio.getNoiseBuffer(ctx, 0.08);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(pitch, now);
    filter.Q.setValueAtTime(4.5, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + 0.065);
  }

  public play(name: LudoSfxName, stepIndex = 0): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    switch (name) {
      case 'dice_clatter': {
        const pitch = 950 + (stepIndex % 4) * 180;
        this.playWoodClack(ctx, out, pitch, 0.24, 0);
        this.playTone(ctx, out, 380 + stepIndex * 35, 190, 0.045, 'triangle', 0.14);
        break;
      }
      case 'dice_double_fanfare':
        this.playTone(ctx, out, 523.25, 523.25, 0.11, 'triangle', 0.18, 0);
        this.playTone(ctx, out, 659.25, 659.25, 0.11, 'triangle', 0.18, 0.07);
        this.playTone(ctx, out, 783.99, 1046.5, 0.22, 'sine', 0.22, 0.14);
        break;
      case 'horse_hop': {
        // Ascending clip-clop hoof sound
        const base = 310 + Math.min(10, Math.max(0, stepIndex)) * 28;
        this.playWoodClack(ctx, out, 760 + stepIndex * 45, 0.16, 0);
        this.playTone(ctx, out, base, base * 1.28, 0.065, 'triangle', 0.14, 0);
        break;
      }
      case 'horse_deploy':
        this.playTone(ctx, out, 330, 660, 0.14, 'triangle', 0.18, 0);
        this.playTone(ctx, out, 523.25, 880, 0.18, 'sine', 0.18, 0.09);
        break;
      case 'horse_capture_whoosh':
        this.playTone(ctx, out, 680, 150, 0.28, 'sawtooth', 0.18, 0);
        this.playWoodClack(ctx, out, 1400, 0.26, 0);
        break;
      case 'horse_capture_thud':
        this.playTone(ctx, out, 190, 58, 0.16, 'sine', 0.28, 0);
        this.playWoodClack(ctx, out, 420, 0.22, 0);
        break;
      case 'stair_chime': {
        const note =
          STAIR_NOTES[
            Math.max(0, Math.min(STAIR_NOTES.length - 1, stepIndex))
          ];
        this.playTone(ctx, out, note, note * 1.01, 0.22, 'sine', 0.2, 0);
        this.playTone(ctx, out, note * 2, note * 2, 0.12, 'triangle', 0.08, 0.02);
        break;
      }
      case 'crown_lock':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          this.playTone(ctx, out, freq, freq, 0.2, 'triangle', 0.2, idx * 0.07);
        });
        break;
      case 'tile_boost':
        this.playTone(ctx, out, 440, 1180, 0.22, 'sawtooth', 0.15, 0);
        break;
      case 'tile_lucky':
        this.playTone(ctx, out, 587.33, 880, 0.12, 'sine', 0.18, 0);
        this.playTone(ctx, out, 880, 1318.5, 0.18, 'sine', 0.2, 0.1);
        break;
      case 'bonus_turn':
        this.playTone(ctx, out, 659.25, 880, 0.12, 'triangle', 0.16, 0);
        this.playTone(ctx, out, 880, 1046.5, 0.18, 'sine', 0.18, 0.09);
        break;
      case 'bust_wah':
        this.playTone(ctx, out, 392, 277.18, 0.18, 'sawtooth', 0.16, 0);
        this.playTone(ctx, out, 277.18, 174.61, 0.26, 'sawtooth', 0.16, 0.15);
        break;
      case 'victory_fanfare':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          this.playTone(ctx, out, f, f, 0.28, 'triangle', 0.22, idx * 0.09);
        });
        break;
      case 'defeat_tone':
        this.playTone(ctx, out, 349.23, 293.66, 0.2, 'triangle', 0.16, 0);
        this.playTone(ctx, out, 261.63, 196.0, 0.34, 'sine', 0.18, 0.18);
        break;
      case 'ui_click':
        this.playTone(ctx, out, 620, 440, 0.04, 'triangle', 0.1, 0);
        break;
    }
  }
}

const ludoSoundEngine = new LudoSoundEngine();

export function playLudoSfx(name: LudoSfxName, stepIndex = 0): void {
  ludoSoundEngine.play(name, stepIndex);
}

export function prewarmLudoSfx(): void {
  ludoSoundEngine.prewarm();
}

export function isLudoSfxMuted(): boolean {
  return ludoSoundEngine.isMuted();
}

export function toggleLudoSfxMuted(): boolean {
  return ludoSoundEngine.toggleMuted();
}
