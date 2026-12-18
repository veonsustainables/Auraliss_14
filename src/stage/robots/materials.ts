/** Surfaces shared by the robots and the machines. */
import { Color, MeshPhysicalMaterial, type MeshPhysicalMaterialParameters, type Texture } from 'three';
import { TURQUOISE } from './studio';

/** Values every surface reads. One set per actor, so two robots can stand on different floors. */
export interface Surroundings {
  uFloor: { value: number };
  /** 1 while the reflection is drawn. */
  uMirror: { value: number };
  /** Height, in pixels, over which the reflection fades out. */
  uFade: { value: number };
  uTime: { value: number };
  /** Pixels in a metre, so patterns can be drawn in metres. */
  uUnit: { value: number };
}
export const makeSurroundings = (): Surroundings => ({ uFloor: { value: 0 }, uMirror: { value: 0 }, uFade: { value: 200 }, uTime: { value: 0 }, uUnit: { value: 1 } });

interface Extra {
  /** Extra GLSL that changes `glow`, added light in linear colour. `vLocal` is the point on the part, in metres. */
  glow?: string;
  declare?: string;
  uniforms?: Record<string, { value: unknown }>;
  /** Fine variation in polish, so no surface looks computer-perfect. */
  grain?: number;
}

export function surface(around: Surroundings, env: Texture, params: MeshPhysicalMaterialParameters, extra: Extra = {}) {
  const material = new MeshPhysicalMaterial({ envMap: env, ...params });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, around, extra.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uUnit;\nattribute float aOpen;\nvarying float vOpen;\nvarying vec3 vLocal;\nvarying float vHeight, vAcross;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvOpen = aOpen;\nvLocal = transformed * length(modelMatrix[0].xyz) / uUnit;\nvec4 placed = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nplaced = instanceMatrix * placed;\n#endif\nplaced = modelMatrix * placed;\nvHeight = placed.y;\nvAcross = placed.x / uUnit;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vOpen; varying vec3 vLocal; varying float vHeight, vAcross;
        uniform float uFloor, uMirror, uFade, uTime;
        ${extra.declare ?? ''}
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * (1.0 + ${(extra.grain ?? 0.16).toFixed(3)} * (n3(vLocal * 9.0) + 0.5 * n3(vLocal * 41.0) - 0.75) * 2.0);`)
      .replace('#include <emissivemap_fragment>', `vec3 glow = vec3(0.0);\n${extra.glow ?? ''}\ntotalEmissiveRadiance += glow;`)
      .replace('#include <aomap_fragment>', `
        float open = vOpen * vOpen;
        reflectedLight.indirectDiffuse *= open;
        reflectedLight.indirectSpecular *= mix(open, 1.0, 0.12);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= mix(open, 1.0, 0.2);
        #endif`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (uMirror > 0.5) {
          float below = uFloor - vHeight;
          if (below < -1.0) discard;
          gl_FragColor *= exp(-max(below, 0.0) / uFade) ;
        }`);
  };
  // Each combination of extras is its own program.
  const key = (extra.glow ?? '') + (extra.declare ?? '') + (extra.grain ?? '');
  material.customProgramCacheKey = () => key;
  return material;
}

export const glowColor = (power: number) => `vec3(${TURQUOISE.r.toFixed(4)}, ${TURQUOISE.g.toFixed(4)}, ${TURQUOISE.b.toFixed(4)}) * ${power.toFixed(2)}`;

export function palette(around: Surroundings, env: Texture) {
  return {
    ceramic: surface(around, env, { color: new Color(0.93, 0.945, 0.945), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.07 }),
    graphite: surface(around, env, { color: new Color(0.088, 0.096, 0.096), roughness: 0.4, metalness: 0.92, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
    metal: surface(around, env, { color: new Color(0.55, 0.57, 0.57), roughness: 0.24, metalness: 1 }),
    dark: surface(around, env, { color: new Color(0.012, 0.013, 0.013), roughness: 0.58, metalness: 0.4 }),
    light: surface(around, env, { color: new Color(0, 0, 0), roughness: 1 }, { glow: `glow = ${glowColor(5)};` }),
  };
}
export type Palette = ReturnType<typeof palette>;
