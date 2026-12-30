import type { Vec3 } from '@/lib/about/math3d';
import { LUDO_COLOR_PALETTES } from '@/lib/minigame/ludo/themes';
import {
  type LudoGameState,
  type LudoHorseState,
  type LudoLegalMove,
  LUDO_COLOR_ORDER,
  LUDO_ENTRY_TRACK,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';

import {
  createLudoDiceAtlasCanvas,
  createLudoStairNumberCanvas,
} from '@/components/minigame/ludo/board3d/ludo3dAtlas';
import {
  type LudoMeshGpu,
  buildLudoBrassFrameMesh,
  buildLudoCrownMesh,
  buildLudoDieMesh,
  buildLudoEffectQuadMesh,
  buildLudoHorseKnightMesh,
  buildLudoParticleMesh,
  buildLudoPlinthMesh,
  buildLudoStairStepMesh,
  buildLudoSurfaceQuad,
  deleteLudoMesh,
  uploadLudoMesh,
} from '@/components/minigame/ludo/board3d/ludo3dMeshes';
import type { Ludo3DShaderPrograms } from '@/components/minigame/ludo/board3d/ludo3dShaders';
import {
  getHomeStairTopY,
  gridToWorldXZ,
  hexToRgb01,
  LUDO_CELL_WORLD,
} from '@/components/minigame/ludo/board3d/ludo3dTypes';
import { stepToGridCenter } from '@/components/minigame/ludo/LudoAnimations';
import type { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export interface Ludo3DMeshBundle {
  plinth: LudoMeshGpu;
  brass: LudoMeshGpu;
  surface: LudoMeshGpu;
  stair: LudoMeshGpu;
  knight: LudoMeshGpu;
  crown: LudoMeshGpu;
  die: LudoMeshGpu;
  fxQuad: LudoMeshGpu;
  particle: LudoMeshGpu;
}

export interface Ludo3DUniformCache {
  solid: {
    model: WebGLUniformLocation | null;
    viewProj: WebGLUniformLocation | null;
    camPos: WebGLUniformLocation | null;
    tint: WebGLUniformLocation | null;
    goldTint: WebGLUniformLocation | null;
    rimColor: WebGLUniformLocation | null;
    metalness: WebGLUniformLocation | null;
    gloss: WebGLUniformLocation | null;
    glow: WebGLUniformLocation | null;
    opacity: WebGLUniformLocation | null;
  };
  tex: {
    model: WebGLUniformLocation | null;
    viewProj: WebGLUniformLocation | null;
    camPos: WebGLUniformLocation | null;
    tex: WebGLUniformLocation | null;
    gloss: WebGLUniformLocation | null;
    ambientBoost: WebGLUniformLocation | null;
    opacity: WebGLUniformLocation | null;
  };
  fx: {
    model: WebGLUniformLocation | null;
    viewProj: WebGLUniformLocation | null;
    color: WebGLUniformLocation | null;
    opacity: WebGLUniformLocation | null;
    mode: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
  };
}

export function uploadLudoCanvasTex(
  gl: WebGL2RenderingContext,
  existing: WebGLTexture | null,
  source: HTMLCanvasElement,
  mipmap = true,
): WebGLTexture | null {
  const tex = existing ?? gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (mipmap) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  return tex;
}

export function createLudo3DMeshBundle(
  gl: WebGL2RenderingContext,
): Ludo3DMeshBundle | null {
  const plinth = uploadLudoMesh(gl, buildLudoPlinthMesh());
  const brass = uploadLudoMesh(gl, buildLudoBrassFrameMesh());
  const surface = uploadLudoMesh(gl, buildLudoSurfaceQuad());
  const stair = uploadLudoMesh(gl, buildLudoStairStepMesh());
  const knight = uploadLudoMesh(gl, buildLudoHorseKnightMesh());
  const crown = uploadLudoMesh(gl, buildLudoCrownMesh());
  const die = uploadLudoMesh(gl, buildLudoDieMesh());
  const fxQuad = uploadLudoMesh(gl, buildLudoEffectQuadMesh());
  const particle = uploadLudoMesh(gl, buildLudoParticleMesh());

  if (
    !plinth ||
    !brass ||
    !surface ||
    !stair ||
    !knight ||
    !crown ||
    !die ||
    !fxQuad ||
    !particle
  ) {
    deleteLudoMesh(gl, plinth);
    deleteLudoMesh(gl, brass);
    deleteLudoMesh(gl, surface);
    deleteLudoMesh(gl, stair);
    deleteLudoMesh(gl, knight);
    deleteLudoMesh(gl, crown);
    deleteLudoMesh(gl, die);
    deleteLudoMesh(gl, fxQuad);
    deleteLudoMesh(gl, particle);
    return null;
  }

  return {
    plinth,
    brass,
    surface,
    stair,
    knight,
    crown,
    die,
    fxQuad,
    particle,
  };
}

export function deleteLudo3DMeshBundle(
  gl: WebGL2RenderingContext,
  bundle: Ludo3DMeshBundle,
): void {
  deleteLudoMesh(gl, bundle.plinth);
  deleteLudoMesh(gl, bundle.brass);
  deleteLudoMesh(gl, bundle.surface);
  deleteLudoMesh(gl, bundle.stair);
  deleteLudoMesh(gl, bundle.knight);
  deleteLudoMesh(gl, bundle.crown);
  deleteLudoMesh(gl, bundle.die);
  deleteLudoMesh(gl, bundle.fxQuad);
  deleteLudoMesh(gl, bundle.particle);
}

export function createLudo3DUniformCache(
  gl: WebGL2RenderingContext,
  progs: Ludo3DShaderPrograms,
): Ludo3DUniformCache {
  return {
    solid: {
      model: gl.getUniformLocation(progs.solid, 'uModel'),
      viewProj: gl.getUniformLocation(progs.solid, 'uViewProj'),
      camPos: gl.getUniformLocation(progs.solid, 'uCamPos'),
      tint: gl.getUniformLocation(progs.solid, 'uTint'),
      goldTint: gl.getUniformLocation(progs.solid, 'uGoldTint'),
      rimColor: gl.getUniformLocation(progs.solid, 'uRimColor'),
      metalness: gl.getUniformLocation(progs.solid, 'uMetalness'),
      gloss: gl.getUniformLocation(progs.solid, 'uGloss'),
      glow: gl.getUniformLocation(progs.solid, 'uGlow'),
      opacity: gl.getUniformLocation(progs.solid, 'uOpacity'),
    },
    tex: {
      model: gl.getUniformLocation(progs.textured, 'uModel'),
      viewProj: gl.getUniformLocation(progs.textured, 'uViewProj'),
      camPos: gl.getUniformLocation(progs.textured, 'uCamPos'),
      tex: gl.getUniformLocation(progs.textured, 'uTex'),
      gloss: gl.getUniformLocation(progs.textured, 'uGloss'),
      ambientBoost: gl.getUniformLocation(progs.textured, 'uAmbientBoost'),
      opacity: gl.getUniformLocation(progs.textured, 'uOpacity'),
    },
    fx: {
      model: gl.getUniformLocation(progs.effect, 'uModel'),
      viewProj: gl.getUniformLocation(progs.effect, 'uViewProj'),
      color: gl.getUniformLocation(progs.effect, 'uColor'),
      opacity: gl.getUniformLocation(progs.effect, 'uOpacity'),
      mode: gl.getUniformLocation(progs.effect, 'uMode'),
      time: gl.getUniformLocation(progs.effect, 'uTime'),
    },
  };
}

export function createLudo3DStaticTextures(gl: WebGL2RenderingContext): {
  diceTex: WebGLTexture | null;
  stairCapTexMap: Map<string, WebGLTexture>;
} {
  const diceCanvas = createLudoDiceAtlasCanvas();
  const diceTex = diceCanvas
    ? uploadLudoCanvasTex(gl, null, diceCanvas, true)
    : null;

  const stairCapTexMap = new Map<string, WebGLTexture>();
  for (const color of LUDO_COLOR_ORDER) {
    const pal = LUDO_COLOR_PALETTES[color];
    for (let rank = 1; rank <= 6; rank += 1) {
      const c = createLudoStairNumberCanvas(
        rank,
        pal.stairFill,
        pal.stairText,
        rank >= 3,
      );
      if (c) {
        const t = uploadLudoCanvasTex(gl, null, c, true);
        if (t) stairCapTexMap.set(`${color}:${rank}`, t);
      }
    }
  }
  return { diceTex, stairCapTexMap };
}

export function dieFaceAngles3D(faceVal: number): { rx: number; rz: number } {
  const val = Math.max(1, Math.min(6, Math.round(faceVal)));
  switch (val) {
    case 1:
      return { rx: 0, rz: 0 };
    case 6:
      return { rx: Math.PI, rz: 0 };
    case 2:
      return { rx: -Math.PI * 0.5, rz: 0 };
    case 5:
      return { rx: Math.PI * 0.5, rz: 0 };
    case 3:
      return { rx: 0, rz: Math.PI * 0.5 };
    case 4:
    default:
      return { rx: 0, rz: -Math.PI * 0.5 };
  }
}

export interface Ludo3DHorseShadowItem {
  horse: LudoHorseState;
  wx: number;
  wy: number;
  wz: number;
  groundY: number;
  selectable: boolean;
  highlighted: boolean;
}

export type Ludo3DDrawFxQuad = (
  x: number,
  y: number,
  z: number,
  sx: number,
  sz: number,
  color: Vec3,
  opacity: number,
  mode: number,
) => void;

export function renderLudoGroundEffects3D(params: {
  state: LudoGameState;
  myActorId: string;
  isBusy: boolean;
  canSelectNow: boolean;
  previewMove: LudoLegalMove | null;
  horses3d: readonly Ludo3DHorseShadowItem[];
  fx: LudoParticleSystem;
  elapsedSec: number;
  drawFxQuad: Ludo3DDrawFxQuad;
}): void {
  const {
    state,
    myActorId,
    isBusy,
    canSelectNow,
    previewMove,
    horses3d,
    fx,
    elapsedSec,
    drawFxQuad,
  } = params;

  if (
    state.phase === 'waiting_roll' &&
    state.currentPlayerId === myActorId &&
    !isBusy
  ) {
    drawFxQuad(0, 0.014, 0, 2.3, 2.3, [0.98, 0.82, 0.24], 0.85, 3);
  }

  for (const item of horses3d) {
    const liftH = Math.max(0, item.wy - item.groundY);
    const shScale = Math.max(0.45, 1 - liftH * 0.35);
    drawFxQuad(
      item.wx,
      item.groundY + 0.008,
      item.wz,
      0.64 * shScale,
      0.64 * shScale,
      [0.02, 0.02, 0.04],
      0.48 * shScale,
      0,
    );

    if (item.selectable || item.highlighted) {
      drawFxQuad(
        item.wx,
        item.groundY + 0.013,
        item.wz,
        item.highlighted ? 0.94 : 0.82,
        item.highlighted ? 0.94 : 0.82,
        item.highlighted ? [1.0, 0.9, 0.25] : [0.95, 0.98, 1.0],
        item.highlighted ? 0.96 : 0.72,
        3,
      );
    }

    if (item.horse.shielded) {
      drawFxQuad(
        item.wx,
        item.groundY + 0.015,
        item.wz,
        0.9,
        0.9,
        [0.22, 0.74, 0.97],
        0.78,
        1,
      );
    }
  }

  if (state.phase !== 'finished') {
    const curPlayer = state.players[state.currentTurnIndex];
    const nearDoorway = curPlayer?.horses.some(
      (h) =>
        h.location === 'track' &&
        h.stepsFromStart >= LUDO_TRACK_LENGTH - 13 &&
        h.stepsFromStart <= LUDO_TRACK_LENGTH - 1,
    );
    if (nearDoorway) {
      const doorPt = stepToGridCenter(
        { zone: 'track', index: LUDO_ENTRY_TRACK[state.currentColor] },
        state.currentColor,
      );
      const [dx, dz] = gridToWorldXZ(doorPt.x, doorPt.y);
      const doorPulse = 0.88 + 0.1 * Math.sin(elapsedSec * 5.2);
      drawFxQuad(dx, 0.015, dz, doorPulse, doorPulse, [0.99, 0.88, 0.28], 0.85, 3);
    }
  }

  if (canSelectNow) {
    for (const mv of state.legalMoves) {
      const lastStep = mv.path[mv.path.length - 1];
      if (!lastStep) continue;
      const pt = stepToGridCenter(lastStep, state.currentColor);
      const [tx, tz] = gridToWorldXZ(pt.x, pt.y);
      const ty =
        lastStep.zone === 'home' ? getHomeStairTopY(lastStep.index) + 0.016 : 0.016;
      const isPreview = previewMove?.id === mv.id;
      const beaconCol: Vec3 = mv.willCapture
        ? [0.94, 0.27, 0.27]
        : mv.willCrown
          ? [0.98, 0.8, 0.08]
          : [0.16, 0.82, 0.56];
      drawFxQuad(
        tx,
        ty,
        tz,
        isPreview ? 0.88 : 0.7,
        isPreview ? 0.88 : 0.7,
        beaconCol,
        isPreview ? 0.98 : 0.62,
        2,
      );
    }

    if (previewMove && previewMove.path.length > 0) {
      const col: Vec3 = previewMove.willCapture
        ? [0.98, 0.35, 0.35]
        : previewMove.willCrown
          ? [1.0, 0.86, 0.2]
          : [0.22, 0.9, 0.65];
      previewMove.path.forEach((step, i) => {
        const pt = stepToGridCenter(step, state.currentColor);
        const [px, pz] = gridToWorldXZ(pt.x, pt.y);
        const py =
          step.zone === 'home' ? getHomeStairTopY(step.index) + 0.02 : 0.02;
        const pulse = 0.72 + 0.28 * Math.sin(elapsedSec * 7.0 - i * 0.55);
        drawFxQuad(px, py, pz, 0.3 * pulse, 0.3 * pulse, col, 0.88, 4);
      });

      if (previewMove.willCapture && previewMove.targetTrack >= 0) {
        const pt = stepToGridCenter(
          { zone: 'track', index: previewMove.targetTrack },
          state.currentColor,
        );
        const [cx, cz] = gridToWorldXZ(pt.x, pt.y);
        drawFxQuad(cx, 0.019, cz, 0.94, 0.94, [0.98, 0.22, 0.22], 0.98, 2);
      }
    }
  }

  for (const sw of fx.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    const [sx, sz] = gridToWorldXZ(sw.x, sw.y);
    const dia = sw.radius * LUDO_CELL_WORLD * 2;
    drawFxQuad(sx, 0.02, sz, dia, dia, hexToRgb01(sw.color), alpha * 0.92, 1);
  }
}
