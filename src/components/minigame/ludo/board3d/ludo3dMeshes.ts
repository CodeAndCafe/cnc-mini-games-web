import {
  type Vec3,
  vec3Cross,
  vec3Normalize,
  vec3Sub,
} from '@/lib/about/math3d';

import {
  LUDO_BOARD_HALF_WORLD,
  LUDO_CELL_WORLD,
  LUDO_CENTER_RING_RADIUS,
  LUDO_DIE_HALF_WORLD,
  LUDO_PLINTH_DEPTH_WORLD,
  LUDO_PLINTH_HALF_WORLD,
} from '@/components/minigame/ludo/board3d/ludo3dTypes';

/* ============================================================================
 * Indexed 3D Mesh Data Types & WebGL2 VAO Helpers
 * ========================================================================== */

export interface LudoMeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array; // uv.x doubles as material tag on solid meshes (0=lacquer, 0.5=obsidian, 1=gold)
  colors: Float32Array;
  indices: Uint16Array;
}

export interface LudoMeshGpu {
  vao: WebGLVertexArrayObject;
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  uvBuf: WebGLBuffer;
  colorBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  indexCount: number;
}

interface MeshBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function createBuilder(): MeshBuilder {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function pushTri(
  b: MeshBuilder,
  a: Vec3,
  c: Vec3,
  d: Vec3,
  col: Vec3,
  uvA: [number, number] = [0, 0],
  uvC: [number, number] = [0, 0],
  uvD: [number, number] = [0, 0],
  nA?: Vec3,
  nC?: Vec3,
  nD?: Vec3,
): void {
  const flatN =
    nA && nC && nD
      ? null
      : vec3Normalize(vec3Cross(vec3Sub(c, a), vec3Sub(d, a)));
  const na = nA ?? flatN ?? [0, 1, 0];
  const nc = nC ?? flatN ?? [0, 1, 0];
  const nd = nD ?? flatN ?? [0, 1, 0];
  const baseIdx = b.positions.length / 3;
  b.positions.push(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  b.normals.push(na[0], na[1], na[2], nc[0], nc[1], nc[2], nd[0], nd[1], nd[2]);
  b.uvs.push(uvA[0], uvA[1], uvC[0], uvC[1], uvD[0], uvD[1]);
  b.colors.push(
    col[0],
    col[1],
    col[2],
    col[0],
    col[1],
    col[2],
    col[0],
    col[1],
    col[2],
  );
  b.indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
}

function pushQuad(
  b: MeshBuilder,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  col: Vec3,
  uv0: [number, number] = [0, 0],
  uv1: [number, number] = [0, 0],
  uv2: [number, number] = [0, 0],
  uv3: [number, number] = [0, 0],
  customNorm?: Vec3,
): void {
  pushTri(b, p0, p1, p2, col, uv0, uv1, uv2, customNorm, customNorm, customNorm);
  pushTri(b, p0, p2, p3, col, uv0, uv2, uv3, customNorm, customNorm, customNorm);
}

function pushBox(
  b: MeshBuilder,
  cx: number,
  cy: number,
  cz: number,
  wx: number,
  wy: number,
  wz: number,
  col: Vec3,
  topCol?: Vec3,
  matTag = 0,
): void {
  const hx = wx * 0.5;
  const hy = wy * 0.5;
  const hz = wz * 0.5;
  const x0 = cx - hx;
  const x1 = cx + hx;
  const y0 = cy - hy;
  const y1 = cy + hy;
  const z0 = cz - hz;
  const z1 = cz + hz;
  const tc = topCol ?? col;
  const uv: [number, number] = [matTag, 0.5];

  pushQuad(b, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tc, uv, uv, uv, uv, [0, 1, 0]);
  pushQuad(b, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, uv, uv, uv, uv, [0, -1, 0]);
  pushQuad(b, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, uv, uv, uv, uv, [0, 0, 1]);
  pushQuad(b, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, uv, uv, uv, uv, [0, 0, -1]);
  pushQuad(b, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, uv, uv, uv, uv, [1, 0, 0]);
  pushQuad(b, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, uv, uv, uv, uv, [-1, 0, 0]);
}

function pushCylinder(
  b: MeshBuilder,
  cx: number,
  yBot: number,
  yTop: number,
  cz: number,
  rBot: number,
  rTop: number,
  segs: number,
  col: Vec3,
  topCol?: Vec3,
  matTag = 0,
): void {
  const tc = topCol ?? col;
  const uv: [number, number] = [matTag, 0.5];
  const topC: Vec3 = [cx, yTop, cz];
  const botC: Vec3 = [cx, yBot, cz];

  for (let i = 0; i < segs; i += 1) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const b0: Vec3 = [cx + c0 * rBot, yBot, cz + s0 * rBot];
    const b1: Vec3 = [cx + c1 * rBot, yBot, cz + s1 * rBot];
    const t0: Vec3 = [cx + c0 * rTop, yTop, cz + s0 * rTop];
    const t1: Vec3 = [cx + c1 * rTop, yTop, cz + s1 * rTop];
    const n0 = vec3Normalize([c0, 0.15, s0]);
    const n1 = vec3Normalize([c1, 0.15, s1]);
    pushTri(b, b0, b1, t1, col, uv, uv, uv, n0, n1, n1);
    pushTri(b, b0, t1, t0, col, uv, uv, uv, n0, n1, n0);
    pushTri(b, topC, t1, t0, tc, uv, uv, uv, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    pushTri(b, botC, b0, b1, col, uv, uv, uv, [0, -1, 0], [0, -1, 0], [0, -1, 0]);
  }
}

function pushTorus(
  b: MeshBuilder,
  cy: number,
  majorR: number,
  minorR: number,
  radSegs: number,
  tubSegs: number,
  col: Vec3,
  matTag = 1,
): void {
  const uv: [number, number] = [matTag, 0.5];
  const sample = (u: number, v: number): { p: Vec3; n: Vec3 } => {
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const cv = Math.cos(v);
    const sv = Math.sin(v);
    const r = majorR + minorR * cv;
    return {
      p: [r * cu, cy + minorR * sv, r * su],
      n: [cv * cu, sv, cv * su],
    };
  };
  for (let i = 0; i < radSegs; i += 1) {
    const u0 = (i / radSegs) * Math.PI * 2;
    const u1 = ((i + 1) / radSegs) * Math.PI * 2;
    for (let j = 0; j < tubSegs; j += 1) {
      const v0 = (j / tubSegs) * Math.PI * 2;
      const v1 = ((j + 1) / tubSegs) * Math.PI * 2;
      const s00 = sample(u0, v0);
      const s10 = sample(u1, v0);
      const s11 = sample(u1, v1);
      const s01 = sample(u0, v1);
      pushTri(b, s00.p, s10.p, s11.p, col, uv, uv, uv, s00.n, s10.n, s11.n);
      pushTri(b, s00.p, s11.p, s01.p, col, uv, uv, uv, s00.n, s11.n, s01.n);
    }
  }
}

/**
 * Smooth-shaded lofted organic tube from an array of cross-section ellipses.
 * Used for the sculpted horse neck, proud chest, curved brow, and tapered muzzle.
 */
interface LoftRing {
  center: Vec3;
  rx: number;
  ry: number;
  rz: number;
  axisY: Vec3; // ring's local "up/depth" axis
  col: Vec3;
}

function pushSmoothLoft(
  b: MeshBuilder,
  rings: readonly LoftRing[],
  segs: number,
  matTag = 0,
  capEnd?: { center: Vec3; normal: Vec3; col: Vec3 },
): void {
  const uv: [number, number] = [matTag, 0.5];
  const grid: Array<Array<{ p: Vec3; n: Vec3; col: Vec3 }>> = [];

  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    const row: Array<{ p: Vec3; n: Vec3; col: Vec3 }> = [];
    for (let s = 0; s < segs; s += 1) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const lx = ca * ring.rx;
      const ly = sa * ring.ry * ring.axisY[1];
      const lz = sa * ring.rz * ring.axisY[2] + sa * ring.ry * ring.axisY[0];
      const px = ring.center[0] + lx;
      const py = ring.center[1] + ly;
      const pz = ring.center[2] + lz;
      const nx = ca / Math.max(0.02, ring.rx);
      const ny = (sa * ring.axisY[1]) / Math.max(0.02, ring.ry);
      const nz = (sa * ring.axisY[2]) / Math.max(0.02, ring.rz);
      row.push({ p: [px, py, pz], n: vec3Normalize([nx, ny, nz]), col: ring.col });
    }
    grid.push(row);
  }

  for (let r = 0; r < rings.length - 1; r += 1) {
    const cur = grid[r];
    const nxt = grid[r + 1];
    for (let s = 0; s < segs; s += 1) {
      const s1 = (s + 1) % segs;
      const p00 = cur[s];
      const p10 = cur[s1];
      const p11 = nxt[s1];
      const p01 = nxt[s];
      pushTri(b, p00.p, p10.p, p11.p, p00.col, uv, uv, uv, p00.n, p10.n, p11.n);
      pushTri(b, p00.p, p11.p, p01.p, p00.col, uv, uv, uv, p00.n, p11.n, p01.n);
    }
  }

  if (capEnd && grid.length > 0) {
    const last = grid[grid.length - 1];
    for (let s = 0; s < segs; s += 1) {
      const s1 = (s + 1) % segs;
      pushTri(
        b,
        capEnd.center,
        last[s1].p,
        last[s].p,
        capEnd.col,
        uv,
        uv,
        uv,
        capEnd.normal,
        last[s1].n,
        last[s].n,
      );
    }
  }
}

function finalize(b: MeshBuilder): LudoMeshData {
  return {
    positions: new Float32Array(b.positions),
    normals: new Float32Array(b.normals),
    uvs: new Float32Array(b.uvs),
    colors: new Float32Array(b.colors),
    indices: new Uint16Array(b.indices),
  };
}

export function uploadLudoMesh(
  gl: WebGL2RenderingContext,
  data: LudoMeshData,
): LudoMeshGpu | null {
  const vao = gl.createVertexArray();
  const posBuf = gl.createBuffer();
  const normBuf = gl.createBuffer();
  const uvBuf = gl.createBuffer();
  const colorBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  if (!vao || !posBuf || !normBuf || !uvBuf || !colorBuf || !idxBuf) {
    return null;
  }
  gl.bindVertexArray(vao);

  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.normals, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.uvs, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
  gl.bufferData(gl.ARRAY_BUFFER, data.colors, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

  gl.bindVertexArray(null);
  return {
    vao,
    posBuf,
    normBuf,
    uvBuf,
    colorBuf,
    idxBuf,
    indexCount: data.indices.length,
  };
}

export function deleteLudoMesh(
  gl: WebGL2RenderingContext,
  mesh: LudoMeshGpu | null,
): void {
  if (!mesh) return;
  gl.deleteVertexArray(mesh.vao);
  gl.deleteBuffer(mesh.posBuf);
  gl.deleteBuffer(mesh.normBuf);
  gl.deleteBuffer(mesh.uvBuf);
  gl.deleteBuffer(mesh.colorBuf);
  gl.deleteBuffer(mesh.idxBuf);
}

/* ============================================================================
 * 1. Beveled Lacquered Wooden Board Plinth
 * ========================================================================== */

export function buildLudoPlinthMesh(): LudoMeshData {
  const b = createBuilder();
  const h = LUDO_PLINTH_HALF_WORLD;
  const bevel = 0.24;
  const topY = -0.006;
  const midTopY = -0.11;
  const midBotY = -LUDO_PLINTH_DEPTH_WORLD + 0.09;
  const botY = -LUDO_PLINTH_DEPTH_WORLD;

  // Neutral shade multipliers tinted per theme in shader
  const topCol: Vec3 = [1.0, 1.0, 1.0];
  const sideCol: Vec3 = [0.72, 0.7, 0.68];
  const deepCol: Vec3 = [0.46, 0.44, 0.42];

  const oct = (r: number, ch: number, y: number): Vec3[] => [
    [-r + ch, y, -r],
    [r - ch, y, -r],
    [r, y, -r + ch],
    [r, y, r - ch],
    [r - ch, y, r],
    [-r + ch, y, r],
    [-r, y, r - ch],
    [-r, y, -r + ch],
  ];

  const innerTop = oct(h - bevel * 0.7, bevel * 0.65, topY);
  const outerTop = oct(h, bevel, midTopY);
  const outerBot = oct(h + 0.08, bevel * 1.15, midBotY);
  const innerBot = oct(h - 0.12, bevel * 0.8, botY);

  const topC: Vec3 = [0, topY, 0];
  const botC: Vec3 = [0, botY, 0];

  for (let i = 0; i < 8; i += 1) {
    const nxt = (i + 1) % 8;
    pushTri(b, topC, innerTop[nxt], innerTop[i], topCol, [0, 0], [0, 0], [0, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    pushQuad(b, innerTop[i], innerTop[nxt], outerTop[nxt], outerTop[i], topCol);
    pushQuad(b, outerTop[i], outerTop[nxt], outerBot[nxt], outerBot[i], sideCol);
    pushQuad(b, outerBot[i], outerBot[nxt], innerBot[nxt], innerBot[i], deepCol);
    pushTri(b, botC, innerBot[i], innerBot[nxt], deepCol, [0, 0], [0, 0], [0, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
  }

  return finalize(b);
}

/* ============================================================================
 * 2. Antique-Brass Perimeter Frame, Corner Clasps & Center Courtyard Bezel
 * ========================================================================== */

export function buildLudoBrassFrameMesh(): LudoMeshData {
  const b = createBuilder();
  const bright: Vec3 = [1.0, 0.96, 0.86];
  const mid: Vec3 = [0.88, 0.82, 0.68];

  const railMid = LUDO_BOARD_HALF_WORLD + 0.13;
  const railLen = (LUDO_BOARD_HALF_WORLD + 0.25) * 2;
  const railW = 0.22;
  const railH = 0.11;

  pushBox(b, 0, 0.042, -railMid, railLen, railH, railW, mid, bright, 1);
  pushBox(b, 0, 0.042, railMid, railLen, railH, railW, mid, bright, 1);
  pushBox(b, -railMid, 0.042, 0, railW, railH, railLen - railW * 2, mid, bright, 1);
  pushBox(b, railMid, 0.042, 0, railW, railH, railLen - railW * 2, mid, bright, 1);

  // 4 Embossed Brass Corner Clasps
  const clasp = LUDO_BOARD_HALF_WORLD + 0.31;
  const corners: readonly [number, number][] = [
    [-clasp, -clasp],
    [clasp, -clasp],
    [clasp, clasp],
    [-clasp, clasp],
  ];
  for (const [cx, cz] of corners) {
    pushCylinder(b, cx, 0.0, 0.1, cz, 0.25, 0.19, 10, mid, bright, 1);
    pushCylinder(b, cx, 0.1, 0.145, cz, 0.13, 0.06, 10, bright, bright, 1);
  }

  // Central Trophy Courtyard Gold Medallion Bezel Ring
  pushTorus(b, 0.045, LUDO_CENTER_RING_RADIUS, 0.044, 36, 8, bright, 1);

  return finalize(b);
}

/* ============================================================================
 * 3. Board Tabletop UV Surface Quad
 * ========================================================================== */

export function buildLudoSurfaceQuad(): LudoMeshData {
  const b = createBuilder();
  const h = LUDO_BOARD_HALF_WORLD;
  const y = 0.004;
  const w: Vec3 = [1, 1, 1];
  pushQuad(
    b,
    [-h, y, h],
    [h, y, h],
    [h, y, -h],
    [-h, y, -h],
    w,
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1, 0],
  );
  return finalize(b);
}

/* ============================================================================
 * 4. Beveled 3D Home Staircase Step Block (Unit Height 0..1)
 * ========================================================================== */

export function buildLudoStairStepMesh(): LudoMeshData {
  const b = createBuilder();
  const s = LUDO_CELL_WORLD * 0.86;
  const top: Vec3 = [1.0, 1.0, 1.0];
  const side: Vec3 = [0.74, 0.74, 0.74];
  pushBox(b, 0, 0.5, 0, s, 1.0, s, side, top, 0);
  // Subtle chamfered rim around the top of each stair block
  const rimH = 0.12;
  const rimW = 0.045;
  const half = s * 0.5 - rimW * 0.5;
  pushBox(b, 0, 1.0 - rimH * 0.5, -half, s, rimH, rimW, [0.95, 0.9, 0.7], top, 1);
  pushBox(b, 0, 1.0 - rimH * 0.5, half, s, rimH, rimW, [0.95, 0.9, 0.7], top, 1);
  pushBox(b, -half, 1.0 - rimH * 0.5, 0, rimW, rimH, s - rimW * 2, [0.95, 0.9, 0.7], top, 1);
  pushBox(b, half, 1.0 - rimH * 0.5, 0, rimW, rimH, s - rimW * 2, [0.95, 0.9, 0.7], top, 1);
  return finalize(b);
}

/* ============================================================================
 * 5. Sculpted Multi-Part 3D Royal Horse / Chess-Knight Figurine Mesh
 *    Local origin at pedestal bottom y=0, total height ~0.99, facing +Z.
 *    Material channel encoded in uv.x:
 *      0.0 = Glossy Lacquered Body (tinted by player color)
 *      0.5 = Dark Glossy Obsidian Eye
 *      1.0 = Polished Antique Gold Collar & Saddle Crest
 * ========================================================================== */

export function buildLudoHorseKnightMesh(): LudoMeshData {
  const b = createBuilder();
  const bodyTone: Vec3 = [1.0, 1.0, 1.0];
  const maneTone: Vec3 = [1.14, 1.12, 1.1];
  const baseDark: Vec3 = [0.8, 0.8, 0.82];
  const goldCol: Vec3 = [0.98, 0.84, 0.38];
  const eyeCol: Vec3 = [0.06, 0.08, 0.12];

  // A. Turned circular wooden/lacquer pedestal (lathe profile y=0..0.19)
  const latheRings: ReadonlyArray<{ y: number; r: number; col: Vec3 }> = [
    { y: 0.0, r: 0.258, col: baseDark },
    { y: 0.032, r: 0.27, col: bodyTone },
    { y: 0.066, r: 0.236, col: baseDark },
    { y: 0.112, r: 0.198, col: bodyTone },
    { y: 0.156, r: 0.214, col: bodyTone },
    { y: 0.186, r: 0.188, col: bodyTone },
  ];
  const radSegs = 18;
  for (let i = 0; i < latheRings.length - 1; i += 1) {
    const r0 = latheRings[i];
    const r1 = latheRings[i + 1];
    const dy = r1.y - r0.y;
    const dr = r0.r - r1.r;
    for (let s = 0; s < radSegs; s += 1) {
      const a0 = (s / radSegs) * Math.PI * 2;
      const a1 = ((s + 1) / radSegs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const p00: Vec3 = [c0 * r0.r, r0.y, s0 * r0.r];
      const p10: Vec3 = [c1 * r0.r, r0.y, s1 * r0.r];
      const p11: Vec3 = [c1 * r1.r, r1.y, s1 * r1.r];
      const p01: Vec3 = [c0 * r1.r, r1.y, s0 * r1.r];
      const n0 = vec3Normalize([c0 * dy, dr, s0 * dy]);
      const n1 = vec3Normalize([c1 * dy, dr, s1 * dy]);
      pushTri(b, p00, p10, p11, r1.col, [0, 0], [0, 0], [0, 0], n0, n1, n1);
      pushTri(b, p00, p11, p01, r1.col, [0, 0], [0, 0], [0, 0], n0, n1, n0);
    }
  }
  // Closed bottom cap
  for (let s = 0; s < radSegs; s += 1) {
    const a0 = (s / radSegs) * Math.PI * 2;
    const a1 = ((s + 1) / radSegs) * Math.PI * 2;
    const r = latheRings[0].r;
    pushTri(
      b,
      [0, 0, 0],
      [Math.cos(a0) * r, 0, Math.sin(a0) * r],
      [Math.cos(a1) * r, 0, Math.sin(a1) * r],
      baseDark,
      [0, 0],
      [0, 0],
      [0, 0],
      [0, -1, 0],
      [0, -1, 0],
      [0, -1, 0],
    );
  }

  // B. Metallic Antique-Gold Collar Torus Ring (y=0.19)
  pushTorus(b, 0.19, 0.178, 0.028, 20, 6, goldCol, 1);

  // C. Lofted Muscular Arched Horse Torso, Proud Chest & Sweeping Neck
  const neckRings: LoftRing[] = [
    { center: [0, 0.19, 0.0], rx: 0.158, ry: 0.01, rz: 0.178, axisY: [0, 0, 1], col: baseDark },
    { center: [0, 0.28, 0.026], rx: 0.15, ry: 0.01, rz: 0.19, axisY: [0, 0, 1], col: bodyTone },
    { center: [0, 0.38, 0.036], rx: 0.136, ry: 0.01, rz: 0.174, axisY: [0, 0, 1], col: bodyTone },
    { center: [0, 0.49, 0.014], rx: 0.122, ry: 0.01, rz: 0.152, axisY: [0, 0, 1], col: bodyTone },
    { center: [0, 0.6, -0.022], rx: 0.11, ry: 0.01, rz: 0.138, axisY: [0, 0, 1], col: bodyTone },
    { center: [0, 0.71, -0.03], rx: 0.102, ry: 0.01, rz: 0.132, axisY: [0, 0, 1], col: bodyTone },
    { center: [0, 0.8, -0.008], rx: 0.092, ry: 0.01, rz: 0.118, axisY: [0, 0, 1], col: maneTone },
    { center: [0, 0.855, 0.024], rx: 0.062, ry: 0.01, rz: 0.078, axisY: [0, 0, 1], col: maneTone },
  ];
  pushSmoothLoft(b, neckRings, 14, 0, {
    center: [0, 0.88, 0.034],
    normal: [0, 1, 0],
    col: maneTone,
  });

  // D. Lofted Sculpted Horse Head, Brow, Cheek & Tapered Muzzle (+Z forward)
  const headRings: LoftRing[] = [
    { center: [0, 0.74, 0.02], rx: 0.098, ry: 0.104, rz: 0.01, axisY: [0, 1, 0], col: bodyTone },
    { center: [0, 0.71, 0.105], rx: 0.088, ry: 0.092, rz: 0.01, axisY: [0, 1, 0], col: bodyTone },
    { center: [0, 0.655, 0.188], rx: 0.07, ry: 0.074, rz: 0.01, axisY: [0, 1, 0], col: bodyTone },
    { center: [0, 0.605, 0.26], rx: 0.056, ry: 0.06, rz: 0.01, axisY: [0, 1, 0], col: maneTone },
    { center: [0, 0.575, 0.308], rx: 0.044, ry: 0.048, rz: 0.01, axisY: [0, 1, 0], col: maneTone },
  ];
  pushSmoothLoft(b, headRings, 12, 0, {
    center: [0, 0.57, 0.33],
    normal: [0, -0.15, 0.98],
    col: maneTone,
  });

  // E. Flowing Sculpted Crested Mane Ridge sweeping down the rear -Z curve
  const maneSpine: ReadonlyArray<[number, number, number]> = [
    [0.24, -0.165, 0.048],
    [0.36, -0.155, 0.056],
    [0.48, -0.168, 0.064],
    [0.6, -0.19, 0.068],
    [0.72, -0.192, 0.064],
    [0.82, -0.145, 0.052],
  ];
  for (let i = 0; i < maneSpine.length - 1; i += 1) {
    const [y0, z0, w0] = maneSpine[i];
    const [y1, z1, w1] = maneSpine[i + 1];
    const zBack0 = z0 - 0.072;
    const zBack1 = z1 - 0.078;
    const fl0: Vec3 = [-w0, y0, z0 + 0.04];
    const fr0: Vec3 = [w0, y0, z0 + 0.04];
    const fl1: Vec3 = [-w1, y1, z1 + 0.04];
    const fr1: Vec3 = [w1, y1, z1 + 0.04];
    const ridge0: Vec3 = [0, y0, zBack0];
    const ridge1: Vec3 = [0, y1, zBack1];
    pushQuad(b, fl0, ridge0, ridge1, fl1, maneTone);
    pushQuad(b, ridge0, fr0, fr1, ridge1, maneTone);
  }

  // F. Sculpted Pair of Pointed Ears crowning the poll
  for (const side of [-1, 1] as const) {
    const tip: Vec3 = [side * 0.072, 1.0, 0.018];
    const bF: Vec3 = [side * 0.052, 0.82, 0.058];
    const bB: Vec3 = [side * 0.056, 0.82, -0.025];
    const bO: Vec3 = [side * 0.095, 0.81, 0.015];
    const bI: Vec3 = [side * 0.02, 0.83, 0.015];
    pushTri(b, bF, bO, tip, maneTone);
    pushTri(b, bO, bB, tip, bodyTone);
    pushTri(b, bB, bI, tip, bodyTone);
    pushTri(b, bI, bF, tip, maneTone);
  }

  // G. Golden Ornamental Saddle / Chest Crest Medallion
  pushBox(b, 0, 0.31, 0.195, 0.14, 0.068, 0.042, goldCol, goldCol, 1);

  // H. Glossy Obsidian Eyes on left & right brow planes
  for (const side of [-1, 1] as const) {
    pushBox(b, side * 0.084, 0.72, 0.118, 0.026, 0.032, 0.032, eyeCol, eyeCol, 0.5);
  }

  return finalize(b);
}

/* ============================================================================
 * 6. Gleaming 5-Point Royal Mini Crown (for Locked Finishers 6->5->4->3)
 * ========================================================================== */

export function buildLudoCrownMesh(): LudoMeshData {
  const b = createBuilder();
  const gold: Vec3 = [1.0, 0.88, 0.36];
  const goldDeep: Vec3 = [0.82, 0.62, 0.14];
  pushTorus(b, 0.025, 0.125, 0.022, 16, 6, gold, 1);

  const spikes = 5;
  for (let i = 0; i < spikes; i += 1) {
    const a = (i / spikes) * Math.PI * 2;
    const aL = a - 0.35;
    const aR = a + 0.35;
    const pL: Vec3 = [Math.cos(aL) * 0.12, 0.03, Math.sin(aL) * 0.12];
    const pR: Vec3 = [Math.cos(aR) * 0.12, 0.03, Math.sin(aR) * 0.12];
    const tip: Vec3 = [Math.cos(a) * 0.155, 0.185, Math.sin(a) * 0.155];
    const inner: Vec3 = [Math.cos(a) * 0.085, 0.04, Math.sin(a) * 0.085];
    pushTri(b, pL, pR, tip, gold, [1, 0.5], [1, 0.5], [1, 0.5]);
    pushTri(b, pR, inner, tip, goldDeep, [1, 0.5], [1, 0.5], [1, 0.5]);
    pushTri(b, inner, pL, tip, goldDeep, [1, 0.5], [1, 0.5], [1, 0.5]);
  }
  return finalize(b);
}

/* ============================================================================
 * 7. 3D UV-Mapped Ivory Die (3x2 Pip Atlas, Opposite Faces Sum to 7)
 * ========================================================================== */

export function buildLudoDieMesh(size = LUDO_DIE_HALF_WORLD * 2): LudoMeshData {
  const b = createBuilder();
  const h = size * 0.5;
  const w: Vec3 = [1, 1, 1];
  const pad = 0.012;

  const faceUvs = (
    faceVal: number,
  ): [[number, number], [number, number], [number, number], [number, number]] => {
    const idx = faceVal - 1;
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const u0 = col / 3 + pad;
    const u1 = (col + 1) / 3 - pad;
    const v0 = row / 2 + pad;
    const v1 = (row + 1) / 2 - pad;
    return [
      [u0, v1],
      [u1, v1],
      [u1, v0],
      [u0, v0],
    ];
  };

  // +Y=1, -Y=6, +Z=2, -Z=5, +X=3, -X=4
  const uv1 = faceUvs(1);
  pushQuad(b, [-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h], w, uv1[0], uv1[1], uv1[2], uv1[3], [0, 1, 0]);
  const uv6 = faceUvs(6);
  pushQuad(b, [-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h], w, uv6[0], uv6[1], uv6[2], uv6[3], [0, -1, 0]);
  const uv2 = faceUvs(2);
  pushQuad(b, [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h], w, uv2[0], uv2[1], uv2[2], uv2[3], [0, 0, 1]);
  const uv5 = faceUvs(5);
  pushQuad(b, [h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h], w, uv5[0], uv5[1], uv5[2], uv5[3], [0, 0, -1]);
  const uv3 = faceUvs(3);
  pushQuad(b, [h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h], w, uv3[0], uv3[1], uv3[2], uv3[3], [1, 0, 0]);
  const uv4 = faceUvs(4);
  pushQuad(b, [-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h], w, uv4[0], uv4[1], uv4[2], uv4[3], [-1, 0, 0]);

  return finalize(b);
}

/* ============================================================================
 * 8. Unit Ground Effect Quad & Octahedral Particle Prism
 * ========================================================================== */

export function buildLudoEffectQuadMesh(): LudoMeshData {
  const b = createBuilder();
  const w: Vec3 = [1, 1, 1];
  pushQuad(
    b,
    [-0.5, 0, 0.5],
    [0.5, 0, 0.5],
    [0.5, 0, -0.5],
    [-0.5, 0, -0.5],
    w,
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
    [0, 1, 0],
  );
  return finalize(b);
}

export function buildLudoParticleMesh(radius = 0.08): LudoMeshData {
  const b = createBuilder();
  const w: Vec3 = [1, 1, 1];
  const top: Vec3 = [0, radius * 1.4, 0];
  const bot: Vec3 = [0, -radius * 1.4, 0];
  const xp: Vec3 = [radius, 0, 0];
  const xm: Vec3 = [-radius, 0, 0];
  const zp: Vec3 = [0, 0, radius];
  const zm: Vec3 = [0, 0, -radius];
  pushTri(b, top, zp, xp, w);
  pushTri(b, top, xp, zm, w);
  pushTri(b, top, zm, xm, w);
  pushTri(b, top, xm, zp, w);
  pushTri(b, bot, xp, zp, w);
  pushTri(b, bot, zm, xp, w);
  pushTri(b, bot, xm, zm, w);
  pushTri(b, bot, zp, xm, w);
  return finalize(b);
}
