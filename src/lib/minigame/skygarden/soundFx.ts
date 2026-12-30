import { sharedArcadeAudio } from '@/lib/minigame/shared/audioEngine';

export type SkyGardenSfxName =
  | 'plant_seed'
  | 'water_splash'
  | 'harvest_sparkle'
  | 'rare_mutation'
  | 'clear_pest'
  | 'enhance_ok'
  | 'enhance_fail'
  | 'airship_launch'
  | 'coin_chime'
  | 'victory_fanfare'
  | 'ui_click';

const SKYGARDEN_MUTE_STORAGE_KEY = 'cnc_mg_skygarden_muted_v1';
const GARDEN_CHORD = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51] as const;

class SkyGardenSoundEngine {
  private muted: boolean | null = null;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined' || this.isMuted()) return null;
    return sharedArcadeAudio.acquireContext(0.75);
  }

  public prewarm(): void {
    const audio = this.ensureContext();
    if (audio) sharedArcadeAudio.getNoiseBuffer(audio.ctx, 0.35);
  }

  public isMuted(): boolean {
    if (this.muted !== null) return this.muted;
    if (typeof window === 'undefined') return true;
    try {
      this.muted = window.localStorage.getItem(SKYGARDEN_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SKYGARDEN_MUTE_STORAGE_KEY, next ? '1' : '0');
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
    fStart: number,
    fEnd: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, fStart), now);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playSplash(ctx: AudioContext, out: AudioNode, dur = 0.14): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = sharedArcadeAudio.getNoiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(720, now + dur);
    filter.Q.setValueAtTime(2.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public play(name: SkyGardenSfxName): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    switch (name) {
      case 'plant_seed':
        this.playTone(ctx, out, 380, 560, 0.09, 'triangle', 0.15, 0);
        this.playTone(ctx, out, 560, 740, 0.08, 'sine', 0.12, 0.05);
        break;
      case 'water_splash':
        this.playSplash(ctx, out, 0.15);
        this.playTone(ctx, out, 880, 1280, 0.1, 'sine', 0.1, 0.02);
        break;
      case 'harvest_sparkle':
        GARDEN_CHORD.slice(0, 4).forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.01, 0.18, 'sine', 0.16, idx * 0.05);
        });
        break;
      case 'rare_mutation':
        GARDEN_CHORD.forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.03, 0.28, 'triangle', 0.18, idx * 0.055);
        });
        break;
      case 'clear_pest':
        this.playTone(ctx, out, 680, 1120, 0.12, 'triangle', 0.16, 0);
        break;
      case 'enhance_ok':
        [523.25, 783.99, 1046.5, 1567.98].forEach((f, idx) => {
          this.playTone(ctx, out, f, f, 0.22, 'triangle', 0.18, idx * 0.055);
        });
        break;
      case 'enhance_fail':
        this.playTone(ctx, out, 320, 190, 0.2, 'sawtooth', 0.11, 0);
        break;
      case 'airship_launch':
        this.playTone(ctx, out, 293.66, 440, 0.35, 'triangle', 0.2, 0);
        this.playTone(ctx, out, 440, 659.25, 0.4, 'sine', 0.2, 0.16);
        this.playTone(ctx, out, 659.25, 880, 0.45, 'sine', 0.18, 0.32);
        break;
      case 'coin_chime':
        this.playTone(ctx, out, 1318.5, 1567.98, 0.1, 'sine', 0.14, 0);
        break;
      case 'victory_fanfare':
        GARDEN_CHORD.forEach((f, idx) => {
          this.playTone(ctx, out, f, f, 0.3, 'triangle', 0.2, idx * 0.08);
        });
        break;
      case 'ui_click':
        this.playTone(ctx, out, 700, 520, 0.04, 'triangle', 0.09, 0);
        break;
    }
  }
}

const skyGardenSoundEngine = new SkyGardenSoundEngine();

export function playSkyGardenSfx(name: SkyGardenSfxName): void {
  skyGardenSoundEngine.play(name);
}

export function prewarmSkyGardenSfx(): void {
  skyGardenSoundEngine.prewarm();
}

export function isSkyGardenSfxMuted(): boolean {
  return skyGardenSoundEngine.isMuted();
}

export function toggleSkyGardenSfxMuted(): boolean {
  return skyGardenSoundEngine.toggleMuted();
}
