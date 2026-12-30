import { sharedArcadeAudio } from '@/lib/minigame/shared/audioEngine';

export type BomberSfxName =
  | 'bomb_plant'
  | 'bomb_tick'
  | 'boom'
  | 'chain_blast'
  | 'barrel_boom'
  | 'kick_whoosh'
  | 'throw_arc'
  | 'portal_warp'
  | 'ice_shatter'
  | 'powerup'
  | 'skull_curse'
  | 'shield_break'
  | 'duck_quack'
  | 'kitten_meow'
  | 'uno_reverse'
  | 'monopoly_coin'
  | 'chicken_cluck'
  | 'konami_fanfare'
  | 'egg_unlock'
  | 'boss_warning'
  | 'boss_hit'
  | 'laser_zap'
  | 'switch_click'
  | 'victory'
  | 'defeat'
  | 'ui_click';

const SOUND_MUTE_STORAGE_KEY = 'cnc_mg_bomber_muted_v1';

class BomberSoundEngine {
  private muted: boolean | null = null;

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined' || this.isMuted()) return null;
    return sharedArcadeAudio.acquireContext(0.8);
  }

  public prewarm(): void {
    const audio = this.ensureContext();
    if (audio) {
      sharedArcadeAudio.getNoiseBuffer(audio.ctx, 0.55);
    }
  }

  public isMuted(): boolean {
    if (this.muted !== null) return this.muted;
    if (typeof window === 'undefined') return true;
    try {
      this.muted = window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    }
  }

  public toggleMute(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  public play(name: BomberSfxName): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    try {
      switch (name) {
        case 'bomb_plant':
          this.playTone(ctx, out, now, 'sine', 240, 120, 0.08, 0.2);
          break;
        case 'bomb_tick':
          this.playTone(ctx, out, now, 'triangle', 880, 740, 0.04, 0.08);
          break;
        case 'boom':
          this.playNoise(ctx, out, now, 0.28, 520, 0.36);
          this.playTone(ctx, out, now, 'sine', 145, 30, 0.28, 0.34);
          break;
        case 'chain_blast':
        case 'barrel_boom':
          this.playNoise(ctx, out, now, 0.42, 760, 0.42);
          this.playTone(ctx, out, now, 'sawtooth', 190, 26, 0.38, 0.32);
          break;
        case 'kick_whoosh':
          this.playNoise(ctx, out, now, 0.14, 1800, 0.18);
          this.playTone(ctx, out, now, 'triangle', 320, 620, 0.11, 0.16);
          break;
        case 'throw_arc':
          this.playTone(ctx, out, now, 'sine', 340, 760, 0.18, 0.16);
          break;
        case 'portal_warp':
          this.playChime(ctx, out, now, [440, 659.25, 987.77, 1318.5], 0.045, 0.14);
          break;
        case 'ice_shatter':
          this.playNoise(ctx, out, now, 0.16, 3600, 0.2);
          this.playChime(ctx, out, now, [1760, 1396.9, 1046.5], 0.045, 0.15);
          break;
        case 'powerup':
          this.playChime(ctx, out, now, [523.25, 659.25, 783.99, 1046.5], 0.055, 0.18);
          break;
        case 'skull_curse':
          this.playChime(ctx, out, now, [311.13, 277.18, 233.08, 185.0], 0.08, 0.18);
          break;
        case 'shield_break':
          this.playNoise(ctx, out, now, 0.15, 2400, 0.22);
          this.playTone(ctx, out, now, 'triangle', 680, 260, 0.14, 0.18);
          break;
        case 'duck_quack':
          this.playTone(ctx, out, now, 'sawtooth', 540, 380, 0.09, 0.18);
          this.playTone(ctx, out, now + 0.1, 'sawtooth', 580, 340, 0.1, 0.16);
          break;
        case 'kitten_meow':
          this.playTone(ctx, out, now, 'triangle', 680, 1180, 0.12, 0.18);
          this.playTone(ctx, out, now + 0.12, 'triangle', 1180, 520, 0.18, 0.16);
          break;
        case 'uno_reverse':
          this.playChime(ctx, out, now, [783.99, 659.25, 987.77, 1174.66], 0.06, 0.18);
          break;
        case 'monopoly_coin':
          this.playChime(ctx, out, now, [987.77, 1318.51, 1567.98], 0.06, 0.2);
          break;
        case 'chicken_cluck':
          this.playTone(ctx, out, now, 'square', 620, 920, 0.07, 0.14);
          this.playTone(ctx, out, now + 0.08, 'square', 780, 480, 0.09, 0.14);
          break;
        case 'konami_fanfare':
        case 'egg_unlock':
          this.playChime(
            ctx,
            out,
            now,
            [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98],
            0.075,
            0.22,
          );
          break;
        case 'boss_warning':
          this.playChime(ctx, out, now, [220, 185, 220, 164.8], 0.11, 0.24);
          break;
        case 'boss_hit':
          this.playNoise(ctx, out, now, 0.22, 900, 0.3);
          this.playTone(ctx, out, now, 'sawtooth', 260, 88, 0.22, 0.24);
          break;
        case 'laser_zap':
          this.playTone(ctx, out, now, 'sawtooth', 1420, 320, 0.18, 0.18);
          break;
        case 'switch_click':
          this.playTone(ctx, out, now, 'square', 840, 1120, 0.05, 0.12);
          break;
        case 'victory':
          this.playChime(
            ctx,
            out,
            now,
            [523.25, 659.25, 783.99, 1046.5, 1318.51],
            0.1,
            0.22,
          );
          break;
        case 'defeat':
          this.playChime(ctx, out, now, [349.23, 311.13, 261.63, 196], 0.14, 0.2);
          break;
        case 'ui_click':
          this.playTone(ctx, out, now, 'sine', 700, 480, 0.04, 0.09);
          break;
      }
    } catch {
      // Never break gameplay on audio synthesis errors
    }
  }

  private playTone(
    ctx: AudioContext,
    out: AudioNode,
    start: number,
    type: OscillatorType,
    fromHz: number,
    toHz: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(out);
    sharedArcadeAudio.autoDisconnect(osc, gain);
    osc.start(start);
    osc.stop(start + duration + 0.015);
  }

  private playNoise(
    ctx: AudioContext,
    out: AudioNode,
    start: number,
    duration: number,
    filterHz: number,
    volume: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = sharedArcadeAudio.getNoiseBuffer(ctx, Math.max(0.5, duration));
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    sharedArcadeAudio.autoDisconnect(src, filter, gain);
    src.start(start);
    src.stop(start + duration + 0.02);
  }

  private playChime(
    ctx: AudioContext,
    out: AudioNode,
    start: number,
    notes: number[],
    stepSec: number,
    volume: number,
  ): void {
    notes.forEach((hz, idx) => {
      const t = start + idx * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 2);
      osc.connect(gain);
      gain.connect(out);
      sharedArcadeAudio.autoDisconnect(osc, gain);
      osc.start(t);
      osc.stop(t + stepSec * 2.1);
    });
  }
}

const bomberSoundSingleton = new BomberSoundEngine();

export function playBomberSfx(name: BomberSfxName): void {
  bomberSoundSingleton.play(name);
}

export function prewarmBomberSfx(): void {
  bomberSoundSingleton.prewarm();
}

export function isBomberSfxMuted(): boolean {
  return bomberSoundSingleton.isMuted();
}

export function toggleBomberSfxMuted(): boolean {
  return bomberSoundSingleton.toggleMute();
}
