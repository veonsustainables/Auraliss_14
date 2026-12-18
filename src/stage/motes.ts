/** Dust in the light: a small number of soft points at different depths. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, Points, RawShaderMaterial, Sphere, Vector2 } from 'three';
import { MAX_LIGHT } from './picture';
import { noise } from './shared.glsl';

export function createMotes(count: number, sections: { value: Vector2[] }) {
  const seed = new Float32Array(count * 4);
  let s = 11;
  const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < seed.length; i++) seed[i] = random();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(seed, 4));
  geometry.boundingSphere = new Sphere();
  const uniforms = { uSections: sections, uTime: { value: 0 }, uScroll: { value: 0 }, uAspect: { value: 1 }, uHeight: { value: 900 }, uMotes: { value: 0 }, uAura: { value: new Vector2() }, uPointer: { value: new Vector2() }, uDay: { value: 1 } };
  const points = new Points(geometry, new RawShaderMaterial({
    glslVersion: GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, uniforms,
    vertexShader: /* glsl */ `
      precision highp float;
      in vec4 position; out float vA; out float vSoft; out float vY;
      uniform float uTime, uScroll, uAspect, uHeight, uMotes; uniform vec2 uAura, uPointer;
      void main() {
        float z = position.z, t = uTime, k = position.w * 6.283;
        vec2 p = vec2(position.x * 1.2 - 0.1, position.y);
        p.x += sin(t * 0.06 + k) * 0.03 + sin(t * 0.021 + k * 3.0) * 0.04 + uPointer.x * 0.012 * z;
        p.y = fract(p.y + t * (0.0016 + 0.003 * z) + sin(t * 0.05 + k * 2.0) * 0.012 + uScroll * (0.04 + 0.22 * z)) * 1.16 - 0.08;
        vec2 c = (p - 0.5) * vec2(uAspect, 1.0);
        float near = exp(-dot(c - uAura, c - uAura) * 3.2);
        float blink = 0.5 + 0.5 * sin(t * (0.25 + 0.5 * position.w) + k * 5.0);
        vSoft = smoothstep(0.55, 1.0, z);
        vA = uMotes * (0.1 + 0.9 * near) * (0.25 + 0.75 * blink) * mix(0.5, 0.1, vSoft);
        vY = 1.0 - p.y;
        gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
        gl_PointSize = uHeight * mix(0.0022, 0.017, pow(z, 5.0));
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in float vA, vSoft, vY; out vec4 color; uniform vec2 uSections[${MAX_LIGHT}]; uniform float uDay;
      ${noise}
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0, a = mix(exp(-d * d * 5.0), smoothstep(1.0, 0.72, d) * 0.6, vSoft) * vA, day = 0.0;
        for (int i = 0; i < ${MAX_LIGHT}; i++) day = max(day, smoothstep(uSections[i].x - 0.16, uSections[i].x, vY) * (1.0 - smoothstep(uSections[i].y, uSections[i].y + 0.16, vY)));
        color = vec4(mix(TURQ, vec3(1.0), 0.45) * a * (1.0 - day * uDay), 1.0);
      }`,
  }));
  points.frustumCulled = false;
  return { points, uniforms };
}
