import type { BoardSoundEffect } from '@/lib/minigame/board/boardTypes';
import { sharedArcadeAudio } from '@/lib/minigame/shared/audioEngine';

const MUTE_KEY = 'cnc_board_sfx_muted_v1';

export function isBoardSfxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function toggleBoardSfxMuted(): boolean {
  const next = !isBoardSfxMuted();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

function playWoodImpact(
  ctx: AudioContext,
  out: AudioNode,
  freq: number,
  endFreq: number,
  durSec: number,
  volume: number,
  noiseAmt = 0.25,
): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durSec);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);
  osc.connect(gain);
  gain.connect(out);
  sharedArcadeAudio.autoDisconnect(osc, gain);
  osc.start(now);
  osc.stop(now + durSec + 0.01);

  if (noiseAmt > 0) {
    const src = ctx.createBufferSource();
    src.buffer = sharedArcadeAudio.getNoiseBuffer(ctx, 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 2.8, now);
    filter.Q.setValueAtTime(2.2, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(volume * noiseAmt, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + durSec * 0.65);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    sharedArcadeAudio.autoDisconnect(src, filter, nGain);
    src.start(now);
    src.stop(now + durSec * 0.7);
  }
}

function playTone(
  ctx: AudioContext,
  out: AudioNode,
  freq: number,
  startOffsetSec: number,
  durSec: number,
  volume: number,
  type: OscillatorType = 'sine',
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durSec);
  osc.connect(gain);
  gain.connect(out);
  sharedArcadeAudio.autoDisconnect(osc, gain);
  osc.start(start);
  osc.stop(start + durSec + 0.02);
}

export function playBoardSfx(sfx: BoardSoundEffect): void {
  if (isBoardSfxMuted()) return;
  const handle = sharedArcadeAudio.acquireContext(0.8);
  if (!handle) return;
  const { ctx, out } = handle;

  switch (sfx) {
    case 'chess_move':
      playWoodImpact(ctx, out, 230, 88, 0.085, 0.24, 0.22);
      break;
    case 'chess_capture':
      playWoodImpact(ctx, out, 360, 105, 0.11, 0.3, 0.42);
      playTone(ctx, out, 620, 0.01, 0.07, 0.08, 'triangle');
      break;
    case 'chess_check':
      playTone(ctx, out, 587.33, 0, 0.18, 0.18, 'triangle');
      playTone(ctx, out, 880, 0.09, 0.26, 0.16, 'sine');
      break;
    case 'xiangqi_move':
      playWoodImpact(ctx, out, 310, 115, 0.09, 0.26, 0.35);
      break;
    case 'xiangqi_capture':
      playWoodImpact(ctx, out, 460, 125, 0.12, 0.32, 0.48);
      playTone(ctx, out, 740, 0.01, 0.08, 0.1, 'triangle');
      break;
    case 'domino_place':
      playWoodImpact(ctx, out, 720, 260, 0.065, 0.22, 0.5);
      break;
    case 'domino_draw':
      playWoodImpact(ctx, out, 520, 210, 0.05, 0.14, 0.4);
      break;
    case 'go_stone':
      // Crisp slate-on-hinoki snap
      playWoodImpact(ctx, out, 980, 290, 0.055, 0.24, 0.55);
      playTone(ctx, out, 1480, 0, 0.04, 0.07, 'sine');
      break;
    case 'go_capture':
      playWoodImpact(ctx, out, 920, 260, 0.06, 0.22, 0.5);
      playTone(ctx, out, 1240, 0.055, 0.06, 0.09, 'sine');
      playTone(ctx, out, 1520, 0.11, 0.08, 0.08, 'sine');
      break;
    case 'victory':
      playTone(ctx, out, 523.25, 0, 0.24, 0.15, 'triangle');
      playTone(ctx, out, 659.25, 0.09, 0.28, 0.15, 'triangle');
      playTone(ctx, out, 783.99, 0.18, 0.34, 0.16, 'triangle');
      playTone(ctx, out, 1046.5, 0.28, 0.52, 0.18, 'sine');
      break;
    case 'defeat':
      playTone(ctx, out, 392, 0, 0.24, 0.14, 'triangle');
      playTone(ctx, out, 349.23, 0.14, 0.28, 0.13, 'triangle');
      playTone(ctx, out, 293.66, 0.28, 0.42, 0.12, 'sine');
      break;
    case 'ui_click':
      playTone(ctx, out, 680, 0, 0.035, 0.07, 'sine');
      break;
  }
}
