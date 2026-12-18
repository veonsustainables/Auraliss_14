/** Kiln, the building agent. 125 blocks around a light. At rest it keeps rearranging itself; asked to, it takes the form of what it builds. */
import { Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Texture } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Actor, type View } from '../actor';
import { openTo } from '../machines/parts';
import { makeSurroundings, palette } from '../robots/materials';
import { clamp, follow, mix, Spring, wander } from '../robots/motion';
import type { Direction } from '../score';

const COUNT = 125, GAP = 0.212;
/** Position, then size. */
type Place = [number, number, number, number, number, number];

/** A solid cube, five blocks to a side. */
const cube: Place[] = Array.from({ length: COUNT }, (_, i) => [((i % 5) - 2) * GAP, ((Math.floor(i / 5) % 5) - 2) * GAP, (Math.floor(i / 25) - 2) * GAP, 1, 1, 1]);

/** A screen: a bar, a menu, two panels and a chart. Spare blocks wait behind it. */
const screen: Place[] = (() => {
  const out: Place[] = [], u = 0.135;
  const put = (x: number, y: number, z = 0, w = 1) => out.push([(x - 7) * u, (4.5 - y) * u, z, w * 0.62, 0.62, 0.35]);
  for (let x = 0; x < 15; x++) put(x, 0, 0.03);
  for (let y = 1; y < 10; y++) put(0, y);
  for (const from of [2, 9]) for (let x = from; x < from + 6; x++) for (let y = 2; y < 5; y++) put(x, y, 0.05);
  [2, 3, 1, 4, 3, 4, 2, 3, 4, 4, 3, 4, 4].forEach((h, i) => { for (let y = 0; y < h; y++) put(i + 2, 9 - y, 0.1, 0.9); });
  while (out.length < COUNT) { const k = out.length, a = k * 2.4; out.push([Math.cos(a) * 1.05, Math.sin(a * 1.3) * 0.66, -0.32 - (k % 5) * 0.07, 0.3, 0.3, 0.3]); }
  return out.slice(0, COUNT);
})();

/** A rising stair: work in progress. */
const stair: Place[] = Array.from({ length: COUNT }, (_, i) => { const a = i * 0.235, r = 0.34 + (i % 3) * 0.16; return [Math.cos(a) * r, -0.82 + i * 0.0134, Math.sin(a) * r, 0.86, 0.36, 0.86]; });

const FORMS = [cube, screen, stair];

export class KilnActor extends Actor {
  private group = new Group();
  private sets: { mesh: InstancedMesh; ids: number[] }[] = [];
  private blocks = Array.from({ length: COUNT }, (_, i) => ({ at: new Vector3(cube[i]![0], cube[i]![1], cube[i]![2]), speed: new Vector3(), size: new Vector3(1, 1, 1), delay: (i * 0.618) % 1 }));
  protected override travels = true;
  private yaw = new Spring(0, 1.6, 1);
  private level = new Spring(0, 2, 1);
  private turn = 0.6;
  private form = 0;
  private since = 9;
  private slide = { axis: 0, row: 0, way: 1, t: 9 };
  private spark: Mesh;

  constructor(env: Texture, small: boolean) {
    const around = makeSurroundings(), m = palette(around, env);
    super('kiln', [around], 1.75, 1.75);
    const shape = openTo(new RoundedBoxGeometry(0.19, 0.19, 0.19, small ? 2 : 3, 0.026));
    const ids = { ceramic: [] as number[], graphite: [] as number[], light: [] as number[] };
    for (let i = 0; i < COUNT; i++) { const r = (i * 7919) % 100; ids[r < 6 ? 'light' : r < 58 ? 'graphite' : 'ceramic'].push(i); }
    for (const kind of ['ceramic', 'graphite', 'light'] as const) {
      const mesh = new InstancedMesh(shape, m[kind], ids[kind].length);
      mesh.frustumCulled = false;
      this.sets.push({ mesh, ids: ids[kind] });
      this.group.add(mesh);
    }
    this.spark = new Mesh(openTo(new IcosahedronGeometry(0.16, 4)), m.light);
    this.group.add(this.spark);
    this.root.add(this.group);
  }
  enter() { /* It is always at work. */ }

  perform(ask: Direction, { dt, time }: View) {
    this.around[0]!.uTime.value = time;
    const form = clamp(Math.round(ask.shape ?? 0), 0, FORMS.length - 1), places = FORMS[form]!;
    if (form !== this.form) { this.form = form; this.since = 0; }
    this.since += dt;
    // At rest, one layer at a time slides out, waits, and returns: it is always trying something.
    const s = this.slide;
    s.t += dt * (ask.speed ?? 1) * 0.52;
    if (s.t > 1.25) Object.assign(s, { axis: Math.floor(Math.random() * 3), row: Math.floor(Math.random() * 5), way: Math.random() < 0.5 ? -1 : 1, t: 0 });
    const push = Math.sin(Math.PI * clamp(s.t)) ** 2 * GAP * 1.35 * s.way;
    this.blocks.forEach((b, i) => {
      const p = places[i]!, wave = clamp((this.since - b.delay * 1.15) * 1.3), stiff = 7 + b.delay * 3;
      if (wave <= 0) { b.speed.set(0, 0, 0); return; }
      aim.set(p[0], p[1], p[2]);
      if (form === 0) {
        const row = [i % 5, Math.floor(i / 5) % 5, Math.floor(i / 25)], across = (s.axis + 1) % 3;
        if (row[s.axis] === s.row) aim.setComponent(across, aim.getComponent(across) + push);
        aim.multiplyScalar(1 + 0.035 * wander(time * 0.6 + i * 0.02, 3));
      }
      if (wave < 1) aim.y += Math.sin(wave * Math.PI) * 0.14;
      const steps = Math.ceil(dt / 0.012), h = dt / steps;
      for (let k = 0; k < steps; k++) {
        b.speed.addScaledVector(pull.subVectors(aim, b.at), stiff * stiff * h).multiplyScalar(Math.exp(-2 * stiff * 0.82 * h));
        b.at.addScaledVector(b.speed, h);
      }
      b.size.lerp(size.set(p[3], p[4], p[5]), follow(5, dt));
    });
    for (const set of this.sets) {
      set.ids.forEach((id, k) => {
        const b = this.blocks[id]!;
        set.mesh.setMatrixAt(k, matrix.compose(b.at, still.setFromEuler(euler.set(b.speed.y * 0.16, b.speed.x * 0.16, 0)), b.size));
      });
      set.mesh.instanceMatrix.needsUpdate = true;
    }
    // A screen faces the visitor. The cube turns slowly.
    const flat = this.level.to(form === 1 ? 1 : 0, dt), px = this.scale, g = this.group;
    this.turn += dt * 0.16 * (1 - flat);
    const spin = mix(Math.atan2(Math.sin(this.turn), Math.cos(this.turn)), 0, flat);
    g.scale.setScalar(px * mix(1, 0.8, flat));
    g.position.set(this.spot.x, this.floor + (0.92 + Math.sin(time * 0.8) * 0.02) * px, 0);
    g.rotation.set(mix(0.42, 0.06, flat) + wander(time * 0.3, 2) * 0.04, spin + this.yaw.to((ask.yaw ?? 0) * (Math.PI / 180), dt), mix(0.12, 0, flat));
    this.spark.scale.setScalar(Math.max(0.001, (1 + Math.sin(time * 1.7) * 0.06) * (1 - flat)));
    this.shadow.position.set(this.spot.x, this.floor, 0);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(px * 0.85, px * 0.6, 1);
    this.shadow.material.uniforms.uPower!.value = 0.5;
  }
  protected override get turned() { return this.group; }
}
const aim = new Vector3(), pull = new Vector3(), size = new Vector3(), matrix = new Matrix4(), still = new Quaternion(), euler = new Euler();
