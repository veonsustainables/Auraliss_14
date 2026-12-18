/** A robot cell: an arm builds the gear motor on a conveyor, one step at a time. The page only says which step it is. */
import { Group, InstancedMesh, Matrix4, Mesh, Vector3, type Texture } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Actor, type View } from '../actor';
import { makeSurroundings, palette, type Palette } from '../robots/materials';
import type { Model } from '../robots/models';
import { clamp, follow, mix, smooth, Spring } from '../robots/motion';
import type { Direction } from '../score';
import { addPart, openTo, type Finish, type MachinePart } from './parts';

const SHOULDER = 0.5, BOOM = 0.86, FORE = 0.74, HAND = 0.31, BELT = 0.6, SIZE = 0.4, BACK = -0.66, CLEATS = 18;
const HOME = new Vector3(0, BELT + 0.53 * SIZE, 0.02);

/** Which step brings each part, and the side it comes from. */
const PIECES: [string, Finish, number, number][] = [
  ['base', 'white', 0, -1], ['housing', 'white', 0, -1], ['shaft', 'steel', 1, -1], ['gears', 'steel', 1, -1], ['flange', 'steel', 1, -1],
  ['rotor', 'steel', 2, 1], ['body', 'black', 2, 1], ['fan', 'dark', 4, 1], ['cover', 'white', 4, 1],
];
/** The part the arm carries in a step, where it holds it, and where it comes from. */
const CARRY: Record<number, { part: string; grip: Vector3; from: Vector3 }> = {
  0: { part: 'housing', grip: new Vector3(-0.14, 0.42, 0), from: new Vector3(-0.95, 0.62, 0) },
  2: { part: 'body', grip: new Vector3(0.46, 0.5, 0), from: new Vector3(0.95, 0.66, 0) },
  4: { part: 'cover', grip: new Vector3(1.0, 0.36, 0), from: new Vector3(0.95, 0.5, 0) },
};

export class CellActor extends Actor {
  private cell = new Group();
  private piece = new Group();
  private turret = new Group();
  private boom = new Group();
  private fore = new Group();
  private wrist = new Group();
  private fingers: Group[] = [];
  private parts: (MachinePart & { name: string; step: number; side: number; show: Spring; x: Spring; y: Spring })[] = [];
  private hand = { x: new Spring(0.3, 4.2, 0.95), y: new Spring(1.5, 4.2, 0.95), z: new Spring(0.1, 4.2, 0.95) };
  private grip = new Spring(1, 9, 0.9);
  private yaw = new Spring(-20, 2, 1);
  private ride = new Spring(0, 1.4, 1);
  private cleats: InstancedMesh;
  private lamp: Mesh;
  private belt = 0;
  private step = -1;
  private since = 0;
  private alone = 0;

  constructor(arm: Model, motor: Model, env: Texture) {
    const around = makeSurroundings(), m = palette(around, env);
    super('cell', [around], 2.25, 3.5);
    const part = (name: string, kind: keyof Palette, to: Group) => {
      const p = arm[name]!, mesh = new Mesh(p.geometry, m[kind]);
      mesh.scale.setScalar(p.size);
      to.add(mesh);
      return mesh;
    };
    const stand = new Group();
    stand.position.z = BACK;
    part('foot', 'ceramic', stand);
    stand.add(this.turret);
    part('turret', 'ceramic', this.turret);
    this.boom.position.y = SHOULDER;
    this.turret.add(this.boom);
    part('shoulder', 'dark', this.boom);
    part('boom', 'ceramic', this.boom);
    this.fore.position.y = BOOM;
    this.boom.add(this.fore);
    part('elbow', 'dark', this.fore);
    part('fore', 'ceramic', this.fore);
    this.wrist.position.y = FORE;
    this.fore.add(this.wrist);
    part('wrist', 'metal', this.wrist);
    this.lamp = part('lamp', 'light', this.wrist);
    for (const side of [-1, 1]) {
      const finger = new Group();
      finger.position.y = 0.178;
      finger.scale.x = side;
      part('finger', 'dark', finger);
      this.wrist.add(finger);
      this.fingers.push(finger);
    }

    const slab = (w: number, h: number, d: number, kind: keyof Palette, x: number, y: number, z: number) => {
      const mesh = new Mesh(openTo(new RoundedBoxGeometry(w, h, d, 3, Math.min(h, d) * 0.32), 0.95), m[kind]);
      mesh.position.set(x, y, z);
      this.cell.add(mesh);
    };
    slab(3.4, 0.11, 0.6, 'dark', 0, BELT - 0.062, 0);
    for (const z of [-0.335, 0.335]) slab(3.5, 0.13, 0.045, 'ceramic', 0, BELT - 0.05, z);
    slab(3.4, 0.008, 0.006, 'light', 0, BELT - 0.05, 0.36);
    for (const x of [-1.35, 1.35]) for (const z of [-0.24, 0.24]) slab(0.07, BELT - 0.1, 0.07, 'graphite', x, (BELT - 0.1) / 2, z);
    this.cleats = new InstancedMesh(openTo(new RoundedBoxGeometry(0.02, 0.012, 0.56, 2, 0.005)), m.graphite, CLEATS);
    this.cell.add(this.cleats, stand, this.piece);

    for (const [name, kind, step, side] of PIECES) {
      const made = addPart(motor, name, kind, around, env, this.piece);
      this.parts.push({ ...made, name, step, side, show: new Spring(0, 5, 1), x: new Spring(0, 4.5, 0.95), y: new Spring(0, 4.5, 0.95) });
    }
    this.piece.scale.setScalar(SIZE);
    this.root.add(this.cell);
    this.root.traverse((o) => { o.frustumCulled = false; });
  }
  enter() { this.yaw.set(this.ask.yaw ?? -20); }

  perform(ask: Direction, { dt, time }: View) {
    this.around[0]!.uTime.value = time;
    if (ask.step === undefined) this.alone += dt;
    const step = clamp(Math.round(ask.step ?? Math.floor(this.alone / 5.4) % 5), 0, 4);
    // Scrolling back does not replay the work in reverse: the parts simply return to where they were.
    if (step !== this.step) { this.since = step > this.step ? 0 : 9; this.step = step; }
    this.since += dt;
    const t = this.since, carry = CARRY[step], moving = carry ? clamp((t - 0.5) / 2.4) : 1, eased = smooth(smooth(moving));

    // The belt runs while something is on its way in or out, and rests while the arm works.
    const runs = (step === 0 && t < 1.6) || (step === 4 && t > 3.4 && t < 6) ? 1 : 0.06;
    this.belt = (this.belt + dt * runs * 0.42) % 0.18;
    for (let i = 0; i < CLEATS; i++) this.cleats.setMatrixAt(i, matrix.makeTranslation(-1.68 + i * 0.18 + this.belt, BELT - 0.003, 0));
    this.cleats.instanceMatrix.needsUpdate = true;
    this.piece.position.set(HOME.x + this.ride.to(step === 4 && t > 3.4 ? 0.42 : 0, dt), HOME.y, HOME.z);

    const scan = step === 3 ? mix(-0.62, 0.62, 0.5 - 0.5 * Math.cos(Math.max(0, t - 0.7) * 1.15)) : -9;
    goal.set(0.28 * Math.sin(time * 0.23), 1.42 + 0.03 * Math.sin(time * 0.6), 0.16);
    for (const p of this.parts) {
      const here = p.step <= step, carried = here && carry?.part === p.name;
      // The rotor and the fan arrive inside the part that covers them.
      const inside = here && !carried && !!carry && p.step === step && (p.name === 'rotor' || p.name === 'fan');
      const late = step === 1 && p.step === 1 ? clamp((t - 1.9) / 1.3) : 1;
      if (carry && (carried || inside) && moving < 1) {
        const held = 1 - eased;
        p.x.set((carry.from.x * held) / SIZE);
        p.y.set((carry.from.y * Math.pow(held, 0.7)) / SIZE + Math.sin(Math.PI * moving) * 0.25);
        p.show.set(clamp(t * 3));
      } else {
        p.x.to(here ? (p.side * 0.7 * (1 - smooth(late))) / SIZE : p.side * 1.2, dt);
        p.y.to(0, dt);
        p.show.to(here && late > 0 ? 1 : 0, dt);
      }
      p.group.position.set(p.x.value, p.y.value, 0);
      p.group.scale.setScalar(Math.max(0.0001, p.show.value));
      p.group.visible = p.show.value > 0.01;
      p.light.uScan.value = scan;
      p.light.uSpot.value = this.spot.x / this.scale;
      p.light.uHot.value += ((step === 1 && p.name === 'housing' && t < 2.4 ? 0.7 : 0) - p.light.uHot.value) * follow(4, dt);
      if (carried && moving < 1) goal.set(this.piece.position.x + (p.x.value + carry!.grip.x) * SIZE, this.piece.position.y + (p.y.value + carry!.grip.y) * SIZE, HOME.z);
    }
    if (step === 1 && t < 3) goal.set(HOME.x - 0.06 + Math.sin(t * 1.9) * 0.13, HOME.y + 0.28, HOME.z + Math.cos(t * 1.9) * 0.03);
    this.grip.to(carry && moving < 1 ? 0.16 : 1, dt);
    this.fingers.forEach((finger, i) => { finger.position.x = (i ? 1 : -1) * mix(0.022, 0.062, this.grip.value); });
    this.lamp.visible = step === 1 || step === 3;

    // The hand reaches its point. The joints follow from that.
    const h = this.hand;
    // A loaded hand moves with its load. A free one takes its time.
    for (const axis of [h.x, h.y, h.z]) axis.stiff += ((carry && moving > 0.02 && moving < 1 ? 16 : 4.2) - axis.stiff) * follow(6, dt);
    const x = h.x.to(goal.x, dt), y = h.y.to(goal.y, dt), z = h.z.to(goal.z, dt) - BACK;
    const away = Math.hypot(x, z), rise = y + HAND - SHOULDER, d = clamp(Math.hypot(away, rise), 0.3, BOOM + FORE - 0.01);
    const lean = Math.atan2(away, rise) - Math.acos(clamp((BOOM * BOOM + d * d - FORE * FORE) / (2 * BOOM * d), -1, 1));
    const bend = Math.PI - Math.acos(clamp((BOOM * BOOM + FORE * FORE - d * d) / (2 * BOOM * FORE), -1, 1));
    this.turret.rotation.y = Math.atan2(x, z);
    this.boom.rotation.x = lean;
    this.fore.rotation.x = bend;
    this.wrist.rotation.x = Math.PI - lean - bend;

    const s = this.scale, c = this.cell;
    c.scale.setScalar(s);
    c.position.set(this.spot.x, this.floor, 0);
    c.rotation.set(0.1, this.yaw.to(ask.yaw ?? -20, dt) * (Math.PI / 180), 0);
    this.shadow.position.set(this.spot.x, this.floor + 1, 0);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(s * 1.9, s * 0.7, 1);
  }
  protected override get turned() { return this.cell; }
}
const goal = new Vector3(), matrix = new Matrix4();
