/** Murmur, the listening agent. Many slivers of light that fly as one flock, and gather where something changes. */
import { AdditiveBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OctahedronGeometry, ShaderMaterial, Sphere } from 'three';
import { Actor, type View } from '../actor';
import { makeSurroundings } from '../robots/materials';
import { follow, Spring, wander } from '../robots/motion';
import type { Direction } from '../score';

const vertexShader = /* glsl */ `
  attribute vec4 aSeed; uniform float uClock, uWave, uFocus; varying vec3 vN, vV; varying float vHot, vHeight, vTone;
  /** The path of one sliver through the flock. */
  vec3 path(float t, vec4 s) {
    float a = s.x * 6.2832, lane = pow(s.y, 0.6), turn = t * (0.5 - 0.22 * lane);
    vec3 p = vec3(cos(a + turn) * lane, (s.z - 0.5) * 0.85 * (1.1 - lane * 0.5), sin(a + turn) * lane);
    // The whole flock folds over itself, stretches and draws together.
    p.y += 0.34 * sin(p.x * 2.1 + t * 0.62) + 0.16 * sin(p.z * 3.0 - t * 0.47);
    float c = cos(p.y * 1.5 + t * 0.21), n = sin(p.y * 1.5 + t * 0.21);
    p.xz = mat2(c, -n, n, c) * p.xz;
    p.x *= 0.82 + 0.24 * sin(t * 0.33 + p.y * 1.8);
    p *= 0.66 + 0.1 * sin(t * 0.41 + p.x * 2.2);
    p += 0.035 * vec3(sin(t * 1.3 + s.w * 40.0), cos(t * 1.1 + s.x * 37.0), sin(t * 0.9 + s.y * 43.0));
    // Listening: the flock becomes a signal.
    float x = (s.x - 0.5) * 2.3, env = exp(-x * x * 1.1);
    float y = (sin(x * 9.0 - t * 1.6) * 0.5 + sin(x * 17.0 + t * 1.1) * 0.28 + sin(x * 31.0 - t * 2.3) * 0.12) * env * 0.62;
    vec3 wave = vec3(x * 0.8, y * (0.25 + s.y * 0.85) + (s.w - 0.5) * 0.05, (s.z - 0.5) * 0.26);
    p = mix(p, wave, smoothstep(0.0, 1.0, clamp(uWave * 1.7 - s.y * 0.7, 0.0, 1.0)));
    // Something changed here: part of the flock gathers around the spot.
    float called = step(s.w, 0.34) * smoothstep(0.0, 1.0, clamp(uFocus * 1.6 - s.y * 0.6, 0.0, 1.0)), r = 0.05 + 0.13 * s.y, q = t * (1.4 + s.x) + a, e = asin(s.z * 2.0 - 1.0);
    return mix(p, vec3(0.42, 0.24, 0.1) + r * vec3(cos(q) * cos(e), sin(e), sin(q) * cos(e)), called);
  }
  void main() {
    vec3 p = path(uClock, aSeed), z = normalize(path(uClock + 0.05, aSeed) - p + vec3(1e-5)), x = normalize(cross(vec3(0.0, 1.0, 0.0), z)), y = cross(z, x);
    float size = 0.011 + 0.011 * aSeed.w, roll = aSeed.x * 6.0 + uClock * (0.8 + aSeed.y);
    mat2 spin = mat2(cos(roll), -sin(roll), sin(roll), cos(roll));
    vec3 o = position * vec3(0.62, 0.16, 2.5) * size, n = normal / vec3(0.62, 0.16, 2.5);
    o.xy = spin * o.xy;
    n.xy = spin * n.xy;
    vec4 w = modelMatrix * vec4(p + mat3(x, y, z) * o, 1.0);
    vN = normalize(mat3(modelMatrix) * (mat3(x, y, z) * n));
    vV = normalize(cameraPosition - w.xyz);
    vHeight = w.y;
    vHot = step(aSeed.w, 0.34) * uFocus;
    vTone = aSeed.z;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const fragmentShader = /* glsl */ `
  uniform float uLight, uMirror, uFloor, uFade; varying vec3 vN, vV; varying float vHot, vHeight, vTone;
  void main() {
    vec3 n = normalize(vN), turquoise = vec3(0.0252, 0.7231, 0.5972);
    float flash = pow(max(dot(reflect(-vV, n), normalize(vec3(-0.35, 0.75, 0.55))), 0.0), 12.0), face = abs(dot(n, vV));
    vec3 c = mix(turquoise, vec3(0.75, 1.0, 0.95), vTone * 0.45) * (0.16 + 0.42 * face) + vec3(1.0) * flash * 2.6;
    c = mix(c, vec3(1.0) * (0.6 + flash * 3.0) + turquoise * 1.6, vHot * 0.8) * uLight;
    if (uMirror > 0.5) c *= exp(-max(uFloor - vHeight, 0.0) / uFade);
    gl_FragColor = vec4(c, 0.75);
  }`;

export class MurmurActor extends Actor {
  private group = new Group();
  private clock = 0;
  protected override travels = true;
  private yaw = new Spring(0, 1.5, 1);
  private state = { uClock: { value: 0 }, uWave: { value: 0 }, uFocus: { value: 0 }, uLight: { value: 1 } };
  protected override grounded = false;

  constructor(small: boolean) {
    const around = makeSurroundings(), count = small ? 900 : 2200;
    super('murmur', [around], 1.75, 1.75);
    const sliver = new OctahedronGeometry(1, 0), g = new InstancedBufferGeometry();
    g.setAttribute('position', sliver.attributes.position!);
    g.setAttribute('normal', sliver.attributes.normal!);
    g.instanceCount = count;
    g.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => Math.random()), 4));
    g.boundingSphere = new Sphere();
    const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...around, ...this.state }, transparent: true, depthWrite: true, blending: AdditiveBlending, premultipliedAlpha: true, vertexShader, fragmentShader }));
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.root.add(this.group);
  }
  enter() { /* It never lands. */ }

  perform(ask: Direction, { dt, time }: View) {
    const u = this.state, g = this.group, s = this.scale;
    this.clock += dt * (ask.speed ?? 1);
    u.uClock.value = this.clock;
    u.uWave.value += ((ask.shape ?? 0) - u.uWave.value) * follow(1.5, dt);
    u.uFocus.value += ((ask.focus ?? 0) - u.uFocus.value) * follow(1.7, dt);
    u.uLight.value += ((ask.light ?? 1) - u.uLight.value) * follow(2, dt);
    g.scale.setScalar(s);
    g.position.set(this.spot.x + wander(time * 0.25, 2) * 0.04 * s, this.floor + (0.95 + wander(time * 0.3, 5) * 0.05) * s, 0);
    g.rotation.y = this.yaw.to((ask.yaw ?? 0) * (Math.PI / 180), dt);
  }
  protected override get turned() { return this.group; }
}
