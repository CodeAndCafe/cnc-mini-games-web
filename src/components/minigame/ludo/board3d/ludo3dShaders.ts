import { linkProgram } from '@/lib/about/webgl2/shaders-gpu';

/* ============================================================================
 * 1. Multi-Material Lacquered Wood / Enamel / Gold PBR-Lite Shader
 *    aUv.x encodes material slot:
 *      0.0 -> Glossy Enamel Lacquer / Wood (tinted by uTint)
 *      0.5 -> Glossy Dark Obsidian (eyes)
 *      1.0 -> Polished Antique Gold / Brass (collars, clasps, crowns)
 * ========================================================================== */

const SOLID_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;
layout(location = 3) in vec3 aColor;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vVertColor;
out float vMatTag;

void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vVertColor = aColor;
  vMatTag = aUv.x;
  gl_Position = uViewProj * world;
}
`;

const SOLID_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vVertColor;
in float vMatTag;

uniform vec3 uCamPos;
uniform vec3 uTint;
uniform vec3 uGoldTint;
uniform vec3 uRimColor;
uniform float uMetalness;
uniform float uGloss;
uniform float uGlow;
uniform float uOpacity;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.42, 0.88, 0.52));
  vec3 L2 = normalize(vec3(-0.65, 0.48, -0.54));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);

  float isGold = smoothstep(0.75, 0.95, vMatTag);
  float isObsidian = smoothstep(0.32, 0.48, vMatTag) * (1.0 - smoothstep(0.54, 0.72, vMatTag));

  float metal = mix(uMetalness, 0.9, isGold);
  float gloss = mix(uGloss, 0.92, max(isGold, isObsidian));

  float specPow = mix(22.0, 96.0, gloss);
  float spec1 = pow(max(dot(N, H1), 0.0), specPow);
  float spec2 = pow(max(dot(N, H2), 0.0), specPow * 0.5);

  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);

  vec3 base = vVertColor * uTint;
  base = mix(base, uGoldTint, isGold);
  base = mix(base, vec3(0.05, 0.07, 0.11), isObsidian);

  vec3 skyCol = vec3(0.48, 0.52, 0.62);
  vec3 groundCol = vec3(0.16, 0.13, 0.11);
  vec3 hemi = mix(groundCol, skyCol, N.y * 0.5 + 0.5);

  vec3 lit = base * (hemi * 0.52 + diff1 * 0.76 * vec3(1.0, 0.97, 0.9) + diff2 * 0.28 * vec3(0.74, 0.84, 1.0));
  vec3 specCol = mix(vec3(1.0, 0.99, 0.95), base, metal * 0.62);
  lit += spec1 * specCol * mix(0.45, 0.95, max(metal, gloss * 0.5));
  lit += spec2 * vec3(0.78, 0.88, 1.0) * mix(0.12, 0.36, metal);
  lit += fresnel * mix(uRimColor, uGoldTint, isGold) * mix(0.24, 0.56, metal);
  lit += uRimColor * uGlow * 0.32;

  fragColor = vec4(lit, uOpacity);
}
`;

/* ============================================================================
 * 2. Textured Studio Shader (2048px Canonical Board Atlas + 3D Dice + Stair Numbers)
 * ========================================================================== */

const TEXTURED_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec2 vUv;

void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorldPos = world.xyz;
  vWorldNorm = normalize(mat3(uModel) * aNorm);
  vUv = aUv;
  gl_Position = uViewProj * world;
}
`;

const TEXTURED_FS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec2 vUv;

uniform sampler2D uTex;
uniform vec3 uCamPos;
uniform float uGloss;
uniform float uAmbientBoost;
uniform float uOpacity;

out vec4 fragColor;

void main() {
  vec4 texel = texture(uTex, vUv);
  if (texel.a < 0.02) discard;

  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.4, 0.9, 0.46));
  vec3 L2 = normalize(vec3(-0.6, 0.55, -0.5));

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  vec3 H1 = normalize(L1 + V);
  float spec1 = pow(max(dot(N, H1), 0.0), mix(18.0, 60.0, uGloss));

  float ambient = mix(0.64, 0.82, uAmbientBoost);
  vec3 col = texel.rgb * (ambient + diff1 * 0.36 * vec3(1.0, 0.98, 0.94) + diff2 * 0.14 * vec3(0.84, 0.9, 1.0));
  col += vec3(1.0, 0.97, 0.88) * spec1 * mix(0.08, 0.36, uGloss);

  fragColor = vec4(col, texel.a * uOpacity);
}
`;

/* ============================================================================
 * 3. Procedural Ground Effects Shader (AO Shadow, Selection Halo, Target Beacon, Shockwave)
 * ========================================================================== */

const EFFECT_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 2) in vec2 aUv;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec2 vUv;

void main() {
  vUv = aUv;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}
`;

const EFFECT_FS = `#version 300 es
precision highp float;

in vec2 vUv;

uniform vec3 uColor;
uniform float uOpacity;
uniform float uMode; // 0=AO contact shadow, 1=shockwave ring, 2=pulsing target beacon, 3=selection halo, 4=path orb
uniform float uTime;

out vec4 fragColor;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);

  if (uMode < 0.5) {
    float a = smoothstep(1.0, 0.15, d) * uOpacity;
    if (a <= 0.005) discard;
    fragColor = vec4(uColor, a);
    return;
  }

  if (uMode < 1.5) {
    float ring = smoothstep(0.64, 0.84, d) * (1.0 - smoothstep(0.86, 1.0, d));
    float a = ring * uOpacity;
    if (a <= 0.005) discard;
    fragColor = vec4(uColor, a);
    return;
  }

  if (uMode < 2.5) {
    float pulse = 0.78 + 0.22 * sin(uTime * 6.8);
    float ring = smoothstep(0.62, 0.78, d) * (1.0 - smoothstep(0.84, 0.98, d));
    float fill = smoothstep(0.76, 0.0, d) * 0.38;
    float a = (ring + fill) * uOpacity * pulse;
    if (a <= 0.005) discard;
    fragColor = vec4(uColor, a);
    return;
  }

  if (uMode < 3.5) {
    float ang = atan(p.y, p.x);
    float sweep = 0.65 + 0.35 * sin(ang * 3.0 - uTime * 4.5);
    float ring = smoothstep(0.66, 0.82, d) * (1.0 - smoothstep(0.86, 1.0, d));
    float inner = smoothstep(0.8, 0.1, d) * 0.24;
    float a = (ring * sweep + inner) * uOpacity;
    if (a <= 0.005) discard;
    fragColor = vec4(uColor, a);
    return;
  }

  // Mode 4: glowing path step orb
  float a = smoothstep(1.0, 0.22, d) * uOpacity;
  if (a <= 0.005) discard;
  fragColor = vec4(uColor, a);
}
`;

export interface Ludo3DShaderPrograms {
  solid: WebGLProgram;
  textured: WebGLProgram;
  effect: WebGLProgram;
}

export function createLudo3DShaderPrograms(
  gl: WebGL2RenderingContext,
): Ludo3DShaderPrograms | null {
  const solid = linkProgram(gl, SOLID_VS, SOLID_FS);
  const textured = linkProgram(gl, TEXTURED_VS, TEXTURED_FS);
  const effect = linkProgram(gl, EFFECT_VS, EFFECT_FS);
  if (!solid || !textured || !effect) {
    if (solid) gl.deleteProgram(solid);
    if (textured) gl.deleteProgram(textured);
    if (effect) gl.deleteProgram(effect);
    return null;
  }
  return { solid, textured, effect };
}

export function deleteLudo3DShaderPrograms(
  gl: WebGL2RenderingContext,
  progs: Ludo3DShaderPrograms | null,
): void {
  if (!progs) return;
  gl.deleteProgram(progs.solid);
  gl.deleteProgram(progs.textured);
  gl.deleteProgram(progs.effect);
}
