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
  | 'ui_click'
  | 'decor_chime'
  | 'pet_chirp'
  | 'level_up'
  | 'stage_star'
  | 'booster_magic'
  | 'swipe_tick'
  | 'visitor_bell'
  | 'chest_open'
  | 'radial_pop';

const SKYGARDEN_MUTE_STORAGE_KEY = 'cnc_mg_skygarden_muted_v1';
const GARDEN_CHORD = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51] as const;
// Pentatonic ascending C5..G6 for harvest combo step index 0..8
const PENTATONIC_COMBO_HZ = [
  523.25, // C5 (0)
  587.33, // D5 (1)
  659.25, // E5 (2)
  783.99, // G5 (3)
  880.0, // A5 (4)
  1046.5, // C6 (5)
  1174.66, // D6 (6)
  1318.51, // E6 (7)
  1567.98, // G6 (8)
] as const;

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
    sharedArcadeAudio.autoDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playFilteredNoise(
    ctx: AudioContext,
    out: AudioNode,
    fStart: number,
    fEnd: number,
    dur: number,
    vol: number,
    q = 2.6,
    delay = 0,
  ): void {
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = sharedArcadeAudio.getNoiseBuffer(ctx, Math.max(0.1, dur));
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.max(80, fStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), now + dur);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    sharedArcadeAudio.autoDisconnect(src, filter, gain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playHarvestCombo(stepIndex: number): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const idx = Math.max(0, Math.min(PENTATONIC_COMBO_HZ.length - 1, Math.floor(stepIndex)));
    const base = PENTATONIC_COMBO_HZ[idx];
    // Warm plucked harp fundamental + bright octave shimmer
    this.playTone(ctx, out, base, base * 1.006, 0.22, 'triangle', 0.17, 0);
    this.playTone(ctx, out, base * 2, base * 2.01, 0.14, 'sine', 0.09, 0.018);
    if (idx >= 4) {
      this.playTone(ctx, out, base * 1.5, base * 1.51, 0.16, 'sine', 0.08, 0.036);
    }
  }

  public play(name: SkyGardenSfxName): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;

    switch (name) {
      case 'plant_seed':
        // Soft soil plop + crisp wooden sprout pop
        this.playTone(ctx, out, 210, 115, 0.075, 'sine', 0.17, 0);
        this.playTone(ctx, out, 420, 640, 0.09, 'triangle', 0.14, 0.045);
        this.playTone(ctx, out, 784, 988, 0.07, 'sine', 0.08, 0.095);
        break;
      case 'water_splash':
        // Bubbly water pour + sparkling droplet plinks
        this.playFilteredNoise(ctx, out, 1750, 680, 0.18, 0.15, 2.4, 0);
        this.playTone(ctx, out, 620, 1080, 0.08, 'sine', 0.1, 0.02);
        this.playTone(ctx, out, 790, 1340, 0.08, 'sine', 0.09, 0.07);
        this.playTone(ctx, out, 980, 1520, 0.09, 'sine', 0.08, 0.12);
        break;
      case 'harvest_sparkle':
        GARDEN_CHORD.slice(0, 4).forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.01, 0.19, 'triangle', 0.15, idx * 0.045);
        });
        break;
      case 'rare_mutation':
        GARDEN_CHORD.forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.02, 0.28, 'triangle', 0.17, idx * 0.05);
          this.playTone(ctx, out, f * 2, f * 2.02, 0.16, 'sine', 0.07, idx * 0.05 + 0.02);
        });
        break;
      case 'clear_pest':
        // Snappy net swish + joyful sparkle
        this.playFilteredNoise(ctx, out, 2200, 900, 0.09, 0.13, 3.2, 0);
        this.playTone(ctx, out, 680, 1180, 0.11, 'triangle', 0.15, 0.03);
        break;
      case 'enhance_ok':
        // Metallic anvil ring + triumphant brass-like chord fanfare
        this.playTone(ctx, out, 1480, 1460, 0.12, 'triangle', 0.14, 0);
        this.playTone(ctx, out, 2960, 2920, 0.1, 'sine', 0.08, 0);
        [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, idx) => {
          this.playTone(ctx, out, f, f, 0.24, 'triangle', 0.16, 0.06 + idx * 0.05);
        });
        break;
      case 'enhance_fail':
        // Soft glass/shield pity clink (cozy, non-harsh)
        this.playTone(ctx, out, 880, 620, 0.11, 'sine', 0.11, 0);
        this.playTone(ctx, out, 520, 392, 0.18, 'triangle', 0.11, 0.08);
        break;
      case 'airship_launch':
        // Warm steam whistle + steam puff + soaring brass triad
        this.playFilteredNoise(ctx, out, 1200, 480, 0.28, 0.12, 1.8, 0);
        this.playTone(ctx, out, 440, 587.33, 0.22, 'triangle', 0.17, 0.02);
        this.playTone(ctx, out, 587.33, 659.25, 0.3, 'triangle', 0.17, 0.14);
        this.playTone(ctx, out, 659.25, 880, 0.42, 'sine', 0.18, 0.28);
        this.playTone(ctx, out, 1046.5, 1318.51, 0.35, 'sine', 0.12, 0.36);
        break;
      case 'coin_chime':
        this.playTone(ctx, out, 1318.5, 1567.98, 0.1, 'sine', 0.13, 0);
        this.playTone(ctx, out, 1975.53, 2093, 0.08, 'sine', 0.08, 0.045);
        break;
      case 'victory_fanfare':
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, idx) => {
          this.playTone(ctx, out, f, f, 0.32, 'triangle', 0.18, idx * 0.075);
        });
        break;
      case 'level_up':
      case 'stage_star':
        // Warm cozy fanfare for level up & campaign stars
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.008, 0.25, 'triangle', 0.17, idx * 0.065);
        });
        this.playTone(ctx, out, 1567.98, 1567.98, 0.34, 'sine', 0.13, 0.26);
        break;
      case 'pet_chirp':
        // Cute double harmonic companion chirp
        this.playTone(ctx, out, 980, 1460, 0.08, 'sine', 0.13, 0);
        this.playTone(ctx, out, 1180, 1680, 0.09, 'sine', 0.12, 0.09);
        break;
      case 'decor_chime':
        // Warm wooden thump + crystal wind chime triad
        this.playTone(ctx, out, 220, 140, 0.08, 'triangle', 0.14, 0);
        [1046.5, 1318.51, 1567.98, 2093].forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.005, 0.22, 'sine', 0.09, 0.04 + idx * 0.055);
        });
        break;
      case 'booster_magic':
        // Shimmering magical rising swell
        [587.33, 783.99, 987.77, 1318.51, 1760].forEach((f, idx) => {
          this.playTone(ctx, out, f, f * 1.05, 0.2, 'sine', 0.11, idx * 0.04);
        });
        break;
      case 'swipe_tick':
        this.playTone(ctx, out, 880, 1046.5, 0.045, 'sine', 0.08, 0);
        break;
      case 'visitor_bell':
        this.playTone(ctx, out, 1174.66, 1174.66, 0.22, 'sine', 0.13, 0);
        this.playTone(ctx, out, 1567.98, 1567.98, 0.28, 'sine', 0.12, 0.12);
        break;
      case 'chest_open':
        this.playTone(ctx, out, 392, 523.25, 0.12, 'triangle', 0.15, 0);
        [659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
          this.playTone(ctx, out, f, f, 0.24, 'sine', 0.14, 0.09 + idx * 0.05);
        });
        break;
      case 'radial_pop':
        this.playTone(ctx, out, 520, 780, 0.055, 'triangle', 0.1, 0);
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

export function playSkyGardenHarvestCombo(stepIndex: number): void {
  skyGardenSoundEngine.playHarvestCombo(stepIndex);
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
