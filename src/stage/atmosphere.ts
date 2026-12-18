/** Paints the air: the aura, the floor that mirrors it, light shafts, silk, fog, and any background videos. Drawn small and softened later. */
import { DataTexture, GLSL3, LinearFilter, RawShaderMaterial, Vector2, Vector4, VideoTexture } from 'three';
import { fullScreen, noise } from './shared.glsl';
import { weather, weatherKeys, type Weather } from './weather';

export const MAX_QUIET = 8;
const HOLD = 9, DISSOLVE = 2.4; // seconds

export function createAtmosphere(videos: string[]) {
  const blank = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const air = Object.fromEntries(weatherKeys.map((k) => [k, { value: weather.still[k] }])) as Record<keyof Weather, { value: number }>;
  const uniforms = {
    ...Object.fromEntries(weatherKeys.map((k) => [`air_${k}`, air[k]])),
    uTime: { value: 0 },
    uAspect: { value: 1.6 },
    uPointer: { value: new Vector2() },
    /** Boxes of text, in the same units as the aura. The light stays low behind them. */
    uQuiet: { value: Array.from({ length: MAX_QUIET }, () => new Vector4()) },
    uVideoA: { value: blank as DataTexture | VideoTexture }, uVideoB: { value: blank as DataTexture | VideoTexture },
    uRatio: { value: new Vector2(1.78, 1.78) },
    uVideoMix: { value: 0 }, uVideoOn: { value: 0 },
  };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: fullScreen,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float ${weatherKeys.filter((k) => k !== 'key' && k !== 'rim' && k !== 'motes').map((k) => `air_${k}`).join(', ')};
      uniform float uTime, uAspect, uVideoMix, uVideoOn;
      uniform vec2 uPointer, uRatio;
      uniform vec4 uQuiet[${MAX_QUIET}];
      uniform sampler2D uVideoA, uVideoB;
      in vec2 vUv; out vec4 outColor;
      ${noise}
      /** Light of the aura at a point: x is the turquoise body, y the white heart. */
      vec2 aura(vec2 p, vec2 c, float mist) {
        vec2 q = p - c; float d = length(q), a = atan(q.y, q.x), outside = max(d - air_auraR, 0.0);
        // A soft glow.
        float g = exp(-d * d / (air_auraR * air_auraR * 1.9)), soft = g * 0.6 + exp(-d * 3.0) * 0.2;
        // An air_eclipse: light escapes around a dark disc, and one side burns brighter.
        float side = 0.5 + 0.5 * cos(a - 0.9 - 0.12 * sin(uTime * 0.07));
        float veil = 0.55 + 0.9 * noise(q / max(d, 0.001) * 1.7 + vec2(9.0 + outside * 1.4, uTime * 0.03)) * mist;
        float shine = (0.5 * exp(-outside * 5.2) + 0.55 * exp(-outside * 17.0)) * veil * (0.45 + 0.75 * side);
        float limb = exp(-abs(d - air_auraR) * 130.0) * (0.12 + 1.1 * pow(side, 3.0)) + exp(-abs(d - air_auraR) * 34.0) * 0.4 * side;
        float disc = smoothstep(air_auraR - 0.004, air_auraR + 0.003, d);
        float ring = shine * disc + limb, heart = limb * pow(side, 2.0) * 0.9 + exp(-outside * 44.0) * disc * pow(side, 4.0) * 0.6;
        return vec2(mix(soft, ring, air_eclipse), mix(g * g * 0.16, heart, air_eclipse)) * air_power;
      }
      vec3 film(vec2 uv) {
        vec2 s = vec2(uAspect);
        vec2 a = (uv - 0.5) * (uAspect > uRatio.x ? vec2(1.0, uRatio.x / uAspect) : vec2(uAspect / uRatio.x, 1.0)) + 0.5;
        vec2 b = (uv - 0.5) * (uAspect > uRatio.y ? vec2(1.0, uRatio.y / uAspect) : vec2(uAspect / uRatio.y, 1.0)) + 0.5;
        float la = dot(texture(uVideoA, a).rgb, vec3(0.3, 0.59, 0.11)), lb = dot(texture(uVideoB, b).rgb, vec3(0.3, 0.59, 0.11));
        float edge = noise(uv * 5.0) * 0.7 + noise(uv * 19.0) * 0.3, k = smoothstep(edge - 0.14, edge + 0.14, uVideoMix * 1.3 - 0.15), l = mix(la, lb, k);
        return mix(TURQ * l * 1.1, vec3(1.0), smoothstep(0.75, 1.0, l) * 0.8) * mix(0.78, 0.34, smoothstep(0.45, 0.85, uv.y));
      }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        vec2 c = vec2(air_auraX * uAspect * 0.5, air_auraY) + uPointer * 0.012;
        float t = uTime;
        float far = fbm(p * 1.15 + vec2(t * 0.011, -t * 0.007));
        float mist = fbm(p * 2.0 + far * 1.5 + vec2(-t * 0.016, t * 0.009));
        float thick = mix(1.0, 0.35 + 1.15 * mist, air_fog);

        // Everything below the air_horizon is air_floor: it returns the light, stretched and broken up.
        float depth = air_horizon - p.y, onFloor = smoothstep(0.0, 0.006, depth) * step(0.001, air_floor);
        vec2 light = aura(p, c, mist) * thick;
        if (onFloor > 0.0) {
          float ripple = (noise(vec2(p.x * 4.0, depth * 24.0 + t * 0.05)) - 0.5) * 0.024 * (0.3 + depth * 2.0);
          vec2 r = vec2(p.x + ripple, air_horizon + depth * 0.82 + ripple * 0.6);
          vec2 back = aura(r, c, mist) * (0.34 + 0.5 * exp(-depth * 5.0)) * smoothstep(0.5, 0.0, depth) * (1.0 - 0.85 * smoothstep(-0.22, 0.12, air_horizon));
          back.x += 0.2 * air_power * exp(-pow((p.x - c.x) * 2.2, 2.0)) * exp(-depth * 4.5);
          light = mix(light, back * air_floor, onFloor);
        }
        // A breath of light along the far edge of the air_floor.
        light.x += air_floor * air_power * exp(-abs(depth) * 24.0) * exp(-pow((p.x - c.x) * 1.5, 2.0)) * 0.34 * thick;

        // Shafts: soft, wide and uneven, from an opening above.
        if (air_beams > 0.004) {
          vec2 s = p - vec2(c.x * 0.6 - 0.12, 0.92); float a = atan(s.x, -s.y), l = length(s);
          float shafts = smoothstep(0.42, 0.8, noise(vec2(a * 5.5 + 3.0, t * 0.028))) * 0.75 + smoothstep(0.45, 0.85, noise(vec2(a * 12.0 - 4.0, t * 0.04 + 8.0))) * 0.35;
          light.x += air_beams * shafts * smoothstep(1.75, 0.35, l) * smoothstep(0.95, 0.2, abs(a)) * (0.25 + 0.75 * mist) * mix(0.5, 0.17, onFloor);
        }
        // Silk: folds of a slow, wide fabric.
        if (air_silk > 0.004) {
          vec2 q = p * 1.05 + vec2(0.3, 0.0);
          for (int i = 0; i < 3; i++) q += 0.34 * sin(q.yx * vec2(1.9, 2.3) + vec2(t * 0.045, -t * 0.036) + float(i) * 1.7);
          float fold = sin(q.x * 2.4 + q.y * 3.1), lit = fold * 0.5 + 0.5, crest = pow(lit, 6.0), slope = cos(q.x * 2.4 + q.y * 3.1);
          light += air_silk * vec2(0.05 + 0.2 * lit * lit + 0.2 * crest * (0.6 + 0.4 * slope), 0.1 * pow(lit, 22.0)) * (0.5 + 0.8 * mist) * smoothstep(1.25, 0.2, length(p * vec2(0.75, 1.0)));
        }
        light.x += air_fog * mist * mist * 0.035;

        for (int i = 0; i < ${MAX_QUIET}; i++) {
          vec4 b = uQuiet[i];
          if (b.z <= 0.0) continue;
          vec2 e = abs(p - b.xy) - b.zw;
          light *= mix(0.42, 1.0, smoothstep(-0.05, 0.2, length(max(e, 0.0)) + min(max(e.x, e.y), 0.0)));
        }
        light *= 1.0 - 0.3 * smoothstep(0.45, 1.15, length(p * vec2(0.8, 1.0)));
        vec3 night = TURQ * (1.0 - exp(-light.x * 1.35)) + vec3(1.0) * (1.0 - exp(-light.y * 1.2));
        night = mix(night, film(vUv), uVideoOn);

        // The same air by day. Alpha carries its brightness, red to blue carry the night.
        float sun = exp(-dot(p - c, p - c) / (air_auraR * air_auraR * 2.6)), day = 0.5 * sun + 0.55 * mist + 0.12;
        outColor = vec4(min(night, 1.0), clamp(day, 0.0, 1.0));
      }`,
  });

  /* Optional clips. They always play on their own clock and are never tied to scroll. */
  let wanted = 0, index = 0, clock = 0;
  const clips = videos.map((src) => {
    const el = document.createElement('video');
    Object.assign(el, { src, muted: true, loop: true, playsInline: true, autoplay: true, preload: 'auto' });
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
    const texture = new VideoTexture(el);
    texture.minFilter = LinearFilter;
    return { el, texture };
  });
  const play = () => clips.forEach(({ el }) => void el.play().catch(() => {}));
  if (clips.length) { play(); addEventListener('pointerdown', play, { once: true, passive: true }); }

  return {
    material, uniforms, air,
    setVideo(strength: number) { wanted = strength; },
    update(dt: number): void {
      uniforms.uTime.value += dt;
      if (!clips.length) return;
      const a = clips[index]!, b = clips[(index + 1) % clips.length]!;
      uniforms.uVideoOn.value += ((a.el.readyState >= 2 ? wanted : 0) - uniforms.uVideoOn.value) * (1 - Math.exp(-dt * 2.5));
      if (clips.length > 1 && b.el.readyState >= 2) clock += dt;
      if (clock > HOLD + DISSOLVE) { clock = 0; index = (index + 1) % clips.length; return this.update(0); }
      uniforms.uVideoMix.value = Math.max(0, (clock - HOLD) / DISSOLVE);
      uniforms.uVideoA.value = a.texture;
      uniforms.uVideoB.value = b.texture;
      uniforms.uRatio.value.set(a.el.videoWidth / a.el.videoHeight || 1.78, b.el.videoWidth / b.el.videoHeight || 1.78);
    },
  };
}
