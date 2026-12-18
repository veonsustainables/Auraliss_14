/**
 * Puts each frame together: the air, the robots, their reflection in the floor, the glow of bright parts,
 * the daylight of light sections, and a little film grain. Passes that are not needed are skipped.
 */
import {
  GLSL3, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RawShaderMaterial, Scene, Vector2,
  WebGLRenderTarget, type Camera, type IUniform, type ShaderMaterial, type WebGLRenderer,
} from 'three';
import { fullScreen, noise } from './shared.glsl';

export const MAX_LIGHT = 4;

export function createPicture(renderer: WebGLRenderer, samples: number) {
  const target = (extra = {}) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...extra });
  const air = target(), world = target({ depthBuffer: true, samples }), mirror = target({ depthBuffer: true });
  const glow = [0, 1, 2].map(() => [target(), target()] as const);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new Scene(), quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const pass = (material: ShaderMaterial, to: WebGLRenderTarget | null) => { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, camera); };
  const make = (uniforms: Record<string, IUniform>, fragmentShader: string) => new RawShaderMaterial({ glslVersion: GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: fullScreen, fragmentShader });

  const blur = make({ uFrom: { value: null }, uStep: { value: new Vector2() }, uCut: { value: 0 } }, /* glsl */ `
    precision highp float; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uCut; in vec2 vUv; out vec4 color;
    vec3 get(vec2 o) { vec3 c = texture(uFrom, vUv + o * uStep).rgb; if (uCut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uCut, uCut * 2.2, l); c = min(c, vec3(9.0)); } return c; }
    void main() { color = vec4(get(vec2(0)) * 0.227 + (get(vec2(1.385)) + get(vec2(-1.385))) * 0.316 + (get(vec2(3.231)) + get(vec2(-3.231))) * 0.0703, 1.0); }`);

  const light = { uSections: { value: Array.from({ length: MAX_LIGHT }, () => new Vector2(-9, -9)) }, uDay: { value: 1 } };
  const uniforms = {
    ...light,
    uAir: { value: air.texture }, uWorld: { value: world.texture }, uMirror: { value: mirror.texture },
    uGlowA: { value: glow[0]![0].texture }, uGlowB: { value: glow[1]![0].texture }, uGlowC: { value: glow[2]![0].texture },
    uSize: { value: new Vector2(1, 1) },
    uTime: { value: 0 }, uActors: { value: 0 }, uShow: { value: 1 }, uDark: { value: 0 }, uReflect: { value: 1 }, uLimit: { value: 9 },
  };
  const compose = make(uniforms, /* glsl */ `
    precision highp float;
    uniform sampler2D uAir, uWorld, uMirror, uGlowA, uGlowB, uGlowC;
    uniform vec2 uSections[${MAX_LIGHT}], uSize;
    uniform float uDay, uTime, uActors, uShow, uDark, uReflect, uLimit;
    in vec2 vUv; out vec4 color;
    ${noise}
    /** Keeps hue while bright parts roll off to white. */
    vec3 tone(vec3 c) {
      const float start = 0.8 - 0.04, desat = 0.15;
      float x = min(c.r, min(c.g, c.b)), off = x < 0.08 ? x - 6.25 * x * x : 0.04;
      c -= off; float peak = max(c.r, max(c.g, c.b));
      if (peak < start) return c;
      float d = 1.0 - start, next = 1.0 - d * d / (peak + d - start);
      c *= next / peak;
      return mix(c, vec3(next), 1.0 - 1.0 / (desat * (peak - next) + 1.0));
    }
    vec3 screen(vec3 c) { return mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
    void main() {
      vec4 air = texture(uAir, vUv);
      float y = 1.0 - vUv.y, mist = air.a, aspect = uSize.x / uSize.y;
      // Daylight arrives as fog, never as a hard edge. The fog stays inside the empty space between sections.
      float drift = (fbm(vec2(vUv.x * aspect * 1.5 + uTime * 0.012, vUv.y * 1.4 - uTime * 0.008)) - 0.5) * 0.17, day = 0.0;
      for (int i = 0; i < ${MAX_LIGHT}; i++) day = max(day, smoothstep(uSections[i].x - 0.01, uSections[i].x + 0.16, y + drift) * (1.0 - smoothstep(uSections[i].y - 0.16, uSections[i].y + 0.01, y + drift)));
      day *= uDay;
      vec3 pale = mix(mix(TURQ25, TURQ10, smoothstep(0.0, 0.42, mist)), vec3(1.0), smoothstep(0.35, 0.95, mist));
      vec3 c = mix(air.rgb, pale, day);
      // Where night meets day the fog glows in the colour of the aura.
      c = mix(c, TURQ, day * (1.0 - day) * 2.1 * (0.55 + 0.45 * mist));

      if (uActors > 0.001) {
        // Polished floor: the reflection is softened more the further it is from the feet.
        vec3 back = vec3(0.0); float a = 0.0;
        if (uReflect > 0.0) {
          float j = hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
          for (int i = 0; i < 7; i++) { float k = (float(i) - 3.0 + j) / 3.0; vec4 m = texture(uMirror, vUv + vec2(k * 0.0016, k * 0.0095)); back += m.rgb; a += m.a; }
          back /= 7.0; a /= 7.0;
          vec3 shown = screen(tone(back / max(a, 0.001)));
          c = mix(c, shown, clamp(a, 0.0, 1.0) * mix(0.5, 0.2, day) * uActors * uShow);
        }
        float keep = 1.0 - smoothstep(uLimit - 0.13, uLimit, y);
        vec4 w = texture(uWorld, vUv);
        vec3 solid = screen(tone(w.rgb / max(w.a, 0.001)));
        c = mix(c, solid, clamp(w.a, 0.0, 1.0) * keep * uActors * uShow);
        vec3 halo = texture(uGlowA, vUv).rgb * 0.45 + texture(uGlowB, vUv).rgb * 0.55 + texture(uGlowC, vUv).rgb * 0.6;
        halo = (1.0 - exp(-halo * 0.62)) * keep;
        c += halo * (1.0 - c) * (1.0 - day * 0.82);
      }
      c *= 1.0 - uDark;
      // Grain hides banding in the dark and gives the light some texture.
      c += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 173.0) - 0.5) * mix(0.02, 0.009, day);
      color = vec4(c, 1.0);
    }`);

  return {
    uniforms,
    /** The robots alone, on a transparent ground. */
    layer: world,
    resize(w: number, h: number, ratio: number) {
      const W = Math.round(w * ratio), H = Math.round(h * ratio);
      uniforms.uSize.value.set(W, H);
      // The air has no detail smaller than a hand, so a third of the size is plenty.
      air.setSize(Math.ceil(W / 3), Math.ceil(H / 3));
      world.setSize(W, H);
      mirror.setSize(Math.ceil(W / 2), Math.ceil(H / 2));
      glow.forEach(([a, b], i) => { const s = 4 * 2 ** i; a.setSize(Math.ceil(W / s), Math.ceil(H / s)); b.setSize(Math.ceil(W / s), Math.ceil(H / s)); });
    },
    air(material: ShaderMaterial) { pass(material, air); },
    /** Draws the robots and machines. `reflect` is called around the second, mirrored drawing. */
    world(actors: Scene, view: Camera, reflect: ((on: boolean) => void) | null) {
      renderer.setRenderTarget(world);
      renderer.clear();
      renderer.render(actors, view);
      uniforms.uReflect.value = reflect ? 1 : 0;
      if (reflect) {
        reflect(true);
        renderer.setRenderTarget(mirror);
        renderer.clear();
        renderer.render(actors, view);
        reflect(false);
      }
      let from = world;
      glow.forEach(([a, b], i) => {
        blur.uniforms.uFrom!.value = from.texture;
        blur.uniforms.uCut!.value = i ? 0 : 1.05;
        blur.uniforms.uStep!.value.set(1.3 / a.width, 0);
        pass(blur, b);
        blur.uniforms.uFrom!.value = b.texture;
        blur.uniforms.uCut!.value = 0;
        blur.uniforms.uStep!.value.set(0, 1.3 / a.height);
        pass(blur, a);
        from = a;
      });
    },
    show() { pass(compose, null); },
  };
}
export type Picture = ReturnType<typeof createPicture>;
