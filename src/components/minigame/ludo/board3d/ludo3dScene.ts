import {
  type Mat4,
  type Vec3,
  buildScreenRay,
  createMat4,
  mat4ComposeTRS,
  mat4Invert,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectWorldToScreen,
} from '@/lib/about/math3d';
import type { LudoMatchController } from '@/lib/minigame/ludo/matchController';
import {
  LUDO_COLOR_PALETTES,
  LUDO_HOME_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  type LudoHorseState,
  LUDO_COLOR_ORDER,
} from '@/lib/minigame/ludo/types';

import {
  bakeLudoBoardAtlasCanvas,
  computeLudoAtlasSignature,
} from '@/components/minigame/ludo/board3d/ludo3dAtlas';
import {
  createLudo3DMeshBundle,
  createLudo3DStaticTextures,
  createLudo3DUniformCache,
  deleteLudo3DMeshBundle,
  dieFaceAngles3D,
  renderLudoGroundEffects3D,
  uploadLudoCanvasTex,
} from '@/components/minigame/ludo/board3d/ludo3dGpu';
import type { LudoMeshGpu } from '@/components/minigame/ludo/board3d/ludo3dMeshes';
import {
  createLudo3DShaderPrograms,
  deleteLudo3DShaderPrograms,
} from '@/components/minigame/ludo/board3d/ludo3dShaders';
import {
  computeHorseFacingYaw3D,
  getHomeStairTopY,
  getHorseWorldBase,
  gridToWorldXZ,
  hexToRgb01,
  LUDO_3D_DEFAULT_DIST,
  LUDO_3D_DEFAULT_FOCUS_Z,
  LUDO_3D_DEFAULT_PITCH,
  LUDO_3D_DEFAULT_YAW,
  LUDO_3D_MAX_DIST,
  LUDO_3D_MAX_PITCH,
  LUDO_3D_MIN_DIST,
  LUDO_3D_MIN_PITCH,
  LUDO_3D_THEME_MATERIALS,
  LUDO_CELL_WORLD,
  LUDO_DIE_HALF_WORLD,
  pickLudoBoard3D,
} from '@/components/minigame/ludo/board3d/ludo3dTypes';
import { LudoAnimationTimeline } from '@/components/minigame/ludo/LudoAnimations';
import type { LudoBoardHitResult } from '@/components/minigame/ludo/LudoBoardRenderer';
import { LudoParticleSystem } from '@/components/minigame/ludo/LudoParticles';

export interface Ludo3DRibbonOverlay {
  visible: boolean;
  text: string;
  screenX: number;
  screenY: number;
  opacity: number;
  comic: boolean;
}

export interface Ludo3DEngineCallbacks {
  onRibbonChange?: (ribbon: Ludo3DRibbonOverlay) => void;
}

export interface Ludo3DEngineHandle {
  resize(width: number, height: number, dpr: number): void;
  stepAndRender(nowMs: number): boolean;
  orbitBy(deltaYaw: number, deltaPitch: number): void;
  zoomBy(deltaDist: number): void;
  rotateQuarterTurn(): void;
  resetView(): void;
  pickAt(localX: number, localY: number): LudoBoardHitResult | null;
  markDirty(): void;
  isBusy(): boolean;
  dispose(): void;
}

export function createLudoWebGL3DEngine(
  canvas: HTMLCanvasElement,
  controller: LudoMatchController,
  callbacks: Ludo3DEngineCallbacks = {},
): Ludo3DEngineHandle | null {
  const isLowPower =
    (typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4) ||
    (typeof window !== 'undefined' && window.innerWidth < 768);

  const gl = canvas.getContext('webgl2', {
    antialias: !isLowPower,
    alpha: true,
    depth: true,
    powerPreference: isLowPower ? 'default' : 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  const progs = createLudo3DShaderPrograms(gl);
  if (!progs) return null;

  const meshes = createLudo3DMeshBundle(gl);
  if (!meshes) {
    deleteLudo3DShaderPrograms(gl, progs);
    return null;
  }

  const {
    plinth: plinthMesh,
    brass: brassMesh,
    surface: surfaceMesh,
    stair: stairMesh,
    knight: knightMesh,
    crown: crownMesh,
    die: dieMesh,
    fxQuad: fxQuadMesh,
    particle: particleMesh,
  } = meshes;

  const uniforms = createLudo3DUniformCache(gl, progs);
  const uSolid = uniforms.solid;
  const uTex = uniforms.tex;
  const uFx = uniforms.fx;

  const atlasCanvas = document.createElement('canvas');
  const atlasResolution = isLowPower ? 1024 : 2048;
  let boardTex: WebGLTexture | null = null;
  let lastAtlasSig = '';
  const { diceTex, stairCapTexMap } = createLudo3DStaticTextures(gl);

  // Timeline, VFX & camera state
  let skippedPulse = false;
  const timeline = new LudoAnimationTimeline();
  const fx = new LudoParticleSystem();
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let yaw = LUDO_3D_DEFAULT_YAW;
  let pitch = LUDO_3D_DEFAULT_PITCH;
  let dist = LUDO_3D_DEFAULT_DIST;
  let targetYaw = LUDO_3D_DEFAULT_YAW;
  let targetPitch = LUDO_3D_DEFAULT_PITCH;
  let targetDist = LUDO_3D_DEFAULT_DIST;
  let viewportW = 640;
  let viewportH = 640;
  let lastFrameMs = 0;
  let elapsedSec = 0;
  let dirty = true;
  let disposed = false;

  const identityMat: Mat4 = createMat4();
  const modelMat: Mat4 = createMat4();
  const projMat: Mat4 = createMat4();
  const viewMat: Mat4 = createMat4();
  const viewProjMat: Mat4 = createMat4();
  const invViewProjMat: Mat4 = createMat4();
  const camPos: Vec3 = [0, 14, 14];

  const updateCamera = (shakeX = 0, shakeZ = 0) => {
    const aspect = viewportW / Math.max(1, viewportH);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    camPos[0] = shakeX + dist * cp * Math.sin(yaw);
    camPos[1] = 0.12 + dist * sp;
    camPos[2] = LUDO_3D_DEFAULT_FOCUS_Z + shakeZ + dist * cp * Math.cos(yaw);

    mat4Perspective(projMat, (39 * Math.PI) / 180, aspect, 0.35, 70);
    mat4LookAt(
      viewMat,
      camPos,
      [shakeX, 0.12, LUDO_3D_DEFAULT_FOCUS_Z + shakeZ],
      [0, 1, 0],
    );
    mat4Multiply(viewProjMat, projMat, viewMat);
    mat4Invert(invViewProjMat, viewProjMat);
  };

  updateCamera();

  const drawSolid = (
    mesh: LudoMeshGpu,
    model: Mat4,
    tint: Vec3,
    goldTint: Vec3,
    rim: Vec3,
    metalness: number,
    gloss: number,
    glow = 0,
    opacity = 1,
  ) => {
    gl.uniformMatrix4fv(uSolid.model, false, model);
    gl.uniform3fv(uSolid.tint, tint);
    gl.uniform3fv(uSolid.goldTint, goldTint);
    gl.uniform3fv(uSolid.rimColor, rim);
    gl.uniform1f(uSolid.metalness, metalness);
    gl.uniform1f(uSolid.gloss, gloss);
    gl.uniform1f(uSolid.glow, glow);
    gl.uniform1f(uSolid.opacity, opacity);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  };

  const drawFxQuad = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sz: number,
    color: Vec3,
    opacity: number,
    mode: number,
  ) => {
    mat4ComposeTRS(modelMat, [x, y, z], [0, 0, 0], [sx, 1, sz]);
    gl.uniformMatrix4fv(uFx.model, false, modelMat);
    gl.uniform3fv(uFx.color, color);
    gl.uniform1f(uFx.opacity, opacity);
    gl.uniform1f(uFx.mode, mode);
    gl.drawElements(gl.TRIANGLES, fxQuadMesh.indexCount, gl.UNSIGNED_SHORT, 0);
  };

  const ensureBoardAtlas = () => {
    const state = controller.state;
    const sig = computeLudoAtlasSignature(state, atlasResolution);
    if (sig === lastAtlasSig && boardTex) return;
    lastAtlasSig = sig;
    bakeLudoBoardAtlasCanvas(atlasCanvas, state, atlasResolution);
    boardTex = uploadLudoCanvasTex(gl, boardTex, atlasCanvas, true);
  };

  const renderFrame = () => {
    ensureBoardAtlas();
    const state = controller.state;
    const hud = controller.getHud();
    const previewMove = controller.getPreviewMove();
    const mat =
      LUDO_3D_THEME_MATERIALS[state.boardTheme] ??
      LUDO_3D_THEME_MATERIALS.royal_wood;

    // Subtle capture impact camera shake
    let shakeX = 0;
    let shakeZ = 0;
    if (fx.shakeTime > 0 && fx.shakeIntensity > 0) {
      const mag = fx.shakeIntensity * 0.024 * (fx.shakeTime / 0.32);
      shakeX = (Math.random() - 0.5) * 2 * mag;
      shakeZ = (Math.random() - 0.5) * 2 * mag;
    }
    updateCamera(shakeX, shakeZ);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 1. Opaque Solid Meshes: Plinth, Brass Hardware, 3D Stepped Home Stairs, 16 Sculpted 3D Horse Knights & Crowns
    gl.useProgram(progs.solid);
    gl.uniformMatrix4fv(uSolid.viewProj, false, viewProjMat);
    gl.uniform3fv(uSolid.camPos, camPos);

    drawSolid(
      plinthMesh,
      identityMat,
      mat.woodTop,
      mat.brassBright,
      mat.rimTint,
      0.16,
      0.42,
    );
    drawSolid(
      brassMesh,
      identityMat,
      mat.brassMid,
      mat.brassBright,
      mat.brassBright,
      0.86,
      0.88,
    );

    // 4x6 Ascending 3D Stepped Home Staircases (1..6)
    for (const color of LUDO_COLOR_ORDER) {
      const pal = LUDO_COLOR_PALETTES[color];
      const baseRgb = hexToRgb01(pal.stairFill);
      LUDO_HOME_GRID_COORDS[color].forEach((coord, idx) => {
        const rank = idx + 1;
        const topY = getHomeStairTopY(rank);
        const [wx, wz] = gridToWorldXZ(coord.col + 0.5, coord.row + 0.5);
        const stairGlow = fx.stairGlows.find(
          (g) => g.color === color && g.rank === rank,
        );
        mat4ComposeTRS(modelMat, [wx, 0.002, wz], [0, 0, 0], [1, topY, 1]);
        drawSolid(
          stairMesh,
          modelMat,
          stairGlow ? [1.0, 0.94, 0.55] : baseRgb,
          mat.brassBright,
          rank >= 3 ? [1.0, 0.9, 0.45] : baseRgb,
          0.14,
          0.62,
          stairGlow ? 0.9 : 0,
        );
      });
    }

    // Group co-occupying track horses so Safe Star tiles never clip
    const trackGroups = new Map<string, string[]>();
    for (const p of state.players) {
      for (const h of p.horses) {
        if (h.location === 'track' && h.trackPos >= 0) {
          const tk = String(h.trackPos);
          const list = trackGroups.get(tk) ?? [];
          list.push(`${h.color}:${h.horseIndex}`);
          trackGroups.set(tk, list);
        }
      }
    }

    const canSelectNow =
      !timeline.isBusy &&
      state.phase === 'waiting_move' &&
      state.currentPlayerId === controller.myActorId;
    const movableIds = new Set(
      canSelectNow ? state.legalMoves.map((m) => m.horseIndex) : [],
    );

    interface Horse3DRender {
      horse: LudoHorseState;
      wx: number;
      wy: number;
      wz: number;
      groundY: number;
      yaw: number;
      tiltX: number;
      scaleXZ: number;
      scaleY: number;
      selectable: boolean;
      highlighted: boolean;
    }

    const horses3d: Horse3DRender[] = [];
    for (const p of state.players) {
      for (const h of p.horses) {
        const key = `${h.color}:${h.horseIndex}`;
        const ov = timeline.horseOverrides.get(key);
        const base = getHorseWorldBase(h);
        let wx = base[0];
        let groundY = base[1];
        let wz = base[2];
        let lift = 0;
        let sx = 1;
        let sy = 1;
        let tiltX = 0;
        let horseYaw = computeHorseFacingYaw3D(h);

        if (ov) {
          const [ox, oz] = gridToWorldXZ(ov.x, ov.y);
          wx = ox;
          wz = oz;
          groundY = 0.006;
          lift = ov.lift * LUDO_CELL_WORLD * 0.92;
          sx = ov.scaleX;
          sy = ov.scaleY;
          if (Math.abs(ov.rotation) > 0.5) {
            // Knockback spin!
            horseYaw += ov.rotation;
            tiltX = 0.45 * Math.sin(ov.rotation);
          } else {
            tiltX = ov.isAirborne ? 0.16 : 0;
          }
        } else if (h.location === 'track' && h.trackPos >= 0) {
          const peers = trackGroups.get(String(h.trackPos));
          if (peers && peers.length > 1) {
            const slotIdx = peers.indexOf(key);
            const ang = (slotIdx / peers.length) * Math.PI * 2 - Math.PI / 4;
            wx += Math.cos(ang) * 0.14;
            wz += Math.sin(ang) * 0.14;
          }
        }

        const selectable =
          canSelectNow &&
          p.id === controller.myActorId &&
          movableIds.has(h.horseIndex);
        const highlighted =
          hud.hoveredHorseKey === key ||
          (previewMove !== null &&
            p.color === state.currentColor &&
            previewMove.horseIndex === h.horseIndex);

        const idleBob =
          !ov && selectable && !reducedMotion
            ? Math.max(0, Math.sin(elapsedSec * 5.8 + h.horseIndex * 1.4)) * 0.085
            : 0;

        horses3d.push({
          horse: h,
          wx,
          wy: groundY + lift + idleBob,
          wz,
          groundY,
          yaw: horseYaw,
          tiltX,
          scaleXZ: sx * (highlighted ? 1.1 : 1.0),
          scaleY: sy * (highlighted ? 1.1 : 1.0),
          selectable,
          highlighted,
        });
      }
    }

    // Draw all sculpted 3D Horse Knights & Golden Crowns
    for (const item of horses3d) {
      const pal = LUDO_COLOR_PALETTES[item.horse.color];
      const rgb: Vec3 =
        item.horse.color === 'yellow'
          ? [0.98, 0.78, 0.14]
          : hexToRgb01(pal.primary);
      const rim = hexToRgb01(pal.light);

      mat4ComposeTRS(
        modelMat,
        [item.wx, item.wy, item.wz],
        [item.tiltX, item.yaw, 0],
        [item.scaleXZ, item.scaleY, item.scaleXZ],
      );
      drawSolid(
        knightMesh,
        modelMat,
        rgb,
        [1.0, 0.86, 0.36],
        item.highlighted ? [1.0, 0.94, 0.52] : rim,
        0.16,
        0.9,
        item.highlighted ? 0.65 : item.selectable ? 0.24 : 0.06,
      );

      if (item.horse.locked) {
        const crownY =
          item.wy + 1.06 + Math.sin(elapsedSec * 4.2 + item.horse.horseIndex) * 0.04;
        mat4ComposeTRS(
          modelMat,
          [item.wx, crownY, item.wz],
          [0, elapsedSec * 1.4 + item.horse.horseIndex, 0],
          [1, 1, 1],
        );
        drawSolid(
          crownMesh,
          modelMat,
          [1.0, 0.88, 0.36],
          [1.0, 0.94, 0.58],
          [1.0, 0.94, 0.58],
          0.92,
          0.92,
          0.25,
        );
      }
    }

    // 3D Particle Bursts (dust, capture sparks, confetti, victory fireworks!)
    if (fx.particles.length > 0) {
      for (const pt of fx.particles) {
        const [px, pz] = gridToWorldXZ(pt.x, pt.y);
        const py = 0.28 + Math.abs(Math.sin(pt.rotation)) * 0.85 * pt.alpha;
        const sc = Math.max(0.45, pt.size * 6.5);
        mat4ComposeTRS(
          modelMat,
          [px, py, pz],
          [pt.rotation, pt.rotation * 1.3, 0],
          [sc, sc, sc],
        );
        const pCol = hexToRgb01(pt.color);
        drawSolid(
          particleMesh,
          modelMat,
          pCol,
          [1, 0.9, 0.45],
          pCol,
          0.4,
          0.8,
          0.35,
        );
      }
    }

    // 2. Opaque Textured Pass: 2048px Tabletop Atlas + 24 Numbered Stair Caps + 3D Tumbling Dice
    gl.useProgram(progs.textured);
    gl.uniformMatrix4fv(uTex.viewProj, false, viewProjMat);
    gl.uniform3fv(uTex.camPos, camPos);
    gl.uniform1i(uTex.tex, 0);
    gl.activeTexture(gl.TEXTURE0);

    if (boardTex) {
      gl.bindTexture(gl.TEXTURE_2D, boardTex);
      gl.uniformMatrix4fv(uTex.model, false, identityMat);
      gl.uniform1f(uTex.gloss, 0.22);
      gl.uniform1f(uTex.ambientBoost, 1.0);
      gl.uniform1f(uTex.opacity, 1.0);
      gl.bindVertexArray(surfaceMesh.vao);
      gl.drawElements(gl.TRIANGLES, surfaceMesh.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    // Crisp numbered 1..6 top plates resting cleanly atop each 3D stair step
    gl.bindVertexArray(fxQuadMesh.vao);
    gl.uniform1f(uTex.gloss, 0.3);
    gl.uniform1f(uTex.ambientBoost, 0.92);
    gl.uniform1f(uTex.opacity, 1.0);
    const stairCapSize = LUDO_CELL_WORLD * 0.78;
    for (const color of LUDO_COLOR_ORDER) {
      LUDO_HOME_GRID_COORDS[color].forEach((coord, idx) => {
        const rank = idx + 1;
        const capTex = stairCapTexMap.get(`${color}:${rank}`);
        if (!capTex) return;
        const [wx, wz] = gridToWorldXZ(coord.col + 0.5, coord.row + 0.5);
        const topY = getHomeStairTopY(rank) + 0.005;
        gl.bindTexture(gl.TEXTURE_2D, capTex);
        mat4ComposeTRS(
          modelMat,
          [wx, topY, wz],
          [0, 0, 0],
          [stairCapSize, 1, stairCapSize],
        );
        gl.uniformMatrix4fv(uTex.model, false, modelMat);
        gl.drawElements(gl.TRIANGLES, fxQuadMesh.indexCount, gl.UNSIGNED_SHORT, 0);
      });
    }

    // 3D Tumbling Physical Dice in the Center Courtyard!
    const diceVals = timeline.diceVisual.active
      ? timeline.diceVisual.values
      : state.dice.length > 0
        ? state.dice
        : state.mode === 'classic_vn'
          ? [1, 6]
          : [6];
    if (diceTex && diceVals.length > 0) {
      const isRolling =
        timeline.diceVisual.active && timeline.diceVisual.progress < 1;
      const p = timeline.diceVisual.progress;
      gl.bindTexture(gl.TEXTURE_2D, diceTex);
      gl.uniform1f(uTex.gloss, 0.72);
      gl.uniform1f(uTex.ambientBoost, 0.7);
      gl.uniform1f(uTex.opacity, 1.0);
      gl.bindVertexArray(dieMesh.vao);

      diceVals.forEach((val, idx) => {
        const dieScale = isRolling ? 1.0 : 0.74;
        const baseSpread =
          diceVals.length === 1 ? 0 : idx === 0 ? -0.25 : 0.25;
        const launchBias = isRolling ? (1 - p) * (1 - p) : 0;
        const dx = baseSpread + launchBias * (idx === 0 ? -0.65 : 0.65);
        const dz =
          (diceVals.length === 1 ? 0 : idx === 0 ? 0.08 : -0.08) +
          launchBias * (idx === 0 ? 0.45 : -0.45);
        const dy =
          LUDO_DIE_HALF_WORLD * dieScale +
          0.02 +
          (isRolling ? timeline.diceVisual.lift * 0.68 : 0);

        const target = dieFaceAngles3D(val);
        let rx = target.rx;
        let ry = idx === 0 ? 0.28 : -0.34;
        let rz = target.rz;
        if (isRolling && p < 0.85) {
          const spin = (1 - p / 0.85) * Math.PI * (idx === 0 ? 5.2 : -5.8);
          rx += spin;
          ry += spin * 0.75;
          rz += spin * 0.6;
        }
        mat4ComposeTRS(
          modelMat,
          [dx, dy, dz],
          [rx, ry, rz],
          [dieScale, dieScale, dieScale],
        );
        gl.uniformMatrix4fv(uTex.model, false, modelMat);
        gl.drawElements(gl.TRIANGLES, dieMesh.indexCount, gl.UNSIGNED_SHORT, 0);
      });
    }

    // 3. Translucent Ground Effects Pass (AO Contact Shadows, Selection Rings, Target Beacons, Shockwaves)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    gl.useProgram(progs.effect);
    gl.uniformMatrix4fv(uFx.viewProj, false, viewProjMat);
    gl.uniform1f(uFx.time, elapsedSec);
    gl.bindVertexArray(fxQuadMesh.vao);

    renderLudoGroundEffects3D({
      state,
      myActorId: controller.myActorId,
      isBusy: timeline.isBusy,
      canSelectNow,
      previewMove,
      horses3d,
      fx,
      elapsedSec,
      drawFxQuad,
    });

    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };

  return {
    resize(width, height, dpr) {
      viewportW = Math.max(240, width);
      viewportH = Math.max(240, height);
      const nextW = Math.max(1, Math.round(viewportW * dpr));
      const nextH = Math.max(1, Math.round(viewportH * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      updateCamera();
      dirty = true;
    },

    stepAndRender(nowMs) {
      if (disposed) return false;
      const dt =
        lastFrameMs > 0
          ? Math.min(0.05, Math.max(0.004, (nowMs - lastFrameMs) / 1000))
          : 0.016;
      lastFrameMs = nowMs;
      elapsedSec += dt;

      // Drain controller events into animation timeline & particles
      const fresh = controller.drainAnimationEvents();
      if (fresh.length > 0) {
        timeline.enqueueEvents(fresh, fx, reducedMotion);
        dirty = true;
      }

      const fireworksActive =
        controller.state.phase === 'finished' && !reducedMotion;
      fx.update(dt, fireworksActive);
      if (fx.hitstopTimer <= 0) {
        timeline.update(dt, controller.animSpeed, fx);
      }
      controller.setAnimatingState(timeline.isBusy);

      // Spring-damped orbit camera smoothing
      let camMoving = false;
      const spring = reducedMotion ? 1 : 1 - Math.exp(-9.5 * dt);
      const dYaw = targetYaw - yaw;
      const dPitch = targetPitch - pitch;
      const dDist = targetDist - dist;
      if (
        Math.abs(dYaw) > 0.0008 ||
        Math.abs(dPitch) > 0.0008 ||
        Math.abs(dDist) > 0.004
      ) {
        yaw += dYaw * spring;
        pitch += dPitch * spring;
        dist += dDist * spring;
        camMoving = true;
      } else {
        yaw = targetYaw;
        pitch = targetPitch;
        dist = targetDist;
      }

      // Project latest floating celebration ribbon into DOM overlay (zero setState!)
      if (callbacks.onRibbonChange) {
        const latestRibbon = fx.ribbons[fx.ribbons.length - 1];
        if (latestRibbon) {
          const [rx, rz] = gridToWorldXZ(latestRibbon.x, latestRibbon.y);
          const proj = projectWorldToScreen(
            [rx, 1.15, rz],
            viewProjMat,
            viewportW,
            viewportH,
          );
          const op = Math.min(
            1,
            (latestRibbon.life / latestRibbon.maxLife) * 2.2,
          );
          callbacks.onRibbonChange({
            visible: proj.visible && op > 0.04,
            text: latestRibbon.text,
            screenX: proj.x,
            screenY: proj.y,
            opacity: op,
            comic: Boolean(latestRibbon.comicBurst),
          });
        } else {
          callbacks.onRibbonChange({
            visible: false,
            text: '',
            screenX: 0,
            screenY: 0,
            opacity: 0,
            comic: false,
          });
        }
      }

      const fxActive =
        fx.particles.length > 0 ||
        fx.shockwaves.length > 0 ||
        fx.ribbons.length > 0 ||
        fx.stairGlows.length > 0 ||
        fx.shakeTime > 0;
      const activeTurnPulse =
        !reducedMotion &&
        controller.state.currentPlayerId === controller.myActorId &&
        (controller.state.phase === 'waiting_move' ||
          controller.state.phase === 'waiting_roll');
      const moving =
        camMoving || timeline.isBusy || fxActive || fireworksActive;
      const animating = moving || activeTurnPulse;

      // Waiting for the player only pulses a highlight: half the frame rate looks the same
      // and halves the GPU work (phones were getting warm on an idle board).
      skippedPulse = !moving && !dirty && activeTurnPulse && !skippedPulse;
      if ((animating && !skippedPulse) || dirty) {
        renderFrame();
        dirty = false;
      }

      return animating;
    },

    orbitBy(deltaYaw, deltaPitch) {
      targetYaw += deltaYaw;
      targetPitch = Math.max(
        LUDO_3D_MIN_PITCH,
        Math.min(LUDO_3D_MAX_PITCH, targetPitch + deltaPitch),
      );
      dirty = true;
    },

    zoomBy(deltaDist) {
      targetDist = Math.max(
        LUDO_3D_MIN_DIST,
        Math.min(LUDO_3D_MAX_DIST, targetDist + deltaDist),
      );
      dirty = true;
    },

    rotateQuarterTurn() {
      const snapped = Math.round(targetYaw / (Math.PI * 0.5)) * (Math.PI * 0.5);
      targetYaw = snapped + Math.PI * 0.5;
      dirty = true;
    },

    resetView() {
      targetYaw = LUDO_3D_DEFAULT_YAW;
      targetPitch = LUDO_3D_DEFAULT_PITCH;
      targetDist = LUDO_3D_DEFAULT_DIST;
      dirty = true;
    },

    pickAt(localX, localY) {
      if (timeline.isBusy) return null;
      const ray = buildScreenRay(
        localX,
        localY,
        viewportW,
        viewportH,
        invViewProjMat,
      );
      return pickLudoBoard3D(ray, controller.state, controller.myActorId);
    },

    markDirty() {
      dirty = true;
    },

    isBusy() {
      return timeline.isBusy;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      timeline.reset();
      fx.reset();
      deleteLudo3DMeshBundle(gl, meshes);
      if (boardTex) gl.deleteTexture(boardTex);
      if (diceTex) gl.deleteTexture(diceTex);
      stairCapTexMap.forEach((tex) => gl.deleteTexture(tex));
      stairCapTexMap.clear();
      deleteLudo3DShaderPrograms(gl, progs);
    },
  };
}
