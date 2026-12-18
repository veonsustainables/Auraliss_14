/** Ayam's rig: a four-legged walker. The feet are planted on the floor and the legs are worked out from them, so it never slides. */
import { BufferAttribute, Color, Group, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, type Material, type Texture } from 'three';
import { glowColor, makeSurroundings, palette, surface } from './materials';
import type { Model, Part } from './models';
import { clamp, follow, mix, smooth, Spring, wander } from './motion';

const THIGH = 0.4, SHANK = 0.4, FOOT = 0.17, TAIL = 9;

/** What a scene can ask of it. All values ease, so a scene can change them at any time. */
export interface AyamMood {
  /** Where it looks, in its own space: -1 to 1, left to right and down to up. */
  gazeX: number; gazeY: number;
  /** 0 stands, 1 sits back on its hind legs. */
  sit: number;
  /** 0 stands tall, 1 is low to the ground. */
  crouch: number;
  /** Tilts the head sideways, in radians. Interest. */
  tilt: number;
  /** Ears: 1 is forward and alert, -1 is laid back. */
  ears: number;
  light: number;
}

interface Leg {
  front: boolean; side: number;
  hip: Vector3; home: Vector3;
  planted: Vector3; from: Vector3; to: Vector3;
  /** Progress of a step, or -1 while the foot is down. */
  step: number; time: number; height: number;
  hub: Group; thigh: Group; shank: Group; foot: Group; pad: Group;
}

export class Ayam {
  readonly root = new Group();
  readonly around = makeSurroundings();
  static readonly size = { height: 1.42, folded: 1.35, open: 1.35 };
  readonly mood: AyamMood = { gazeX: 0, gazeY: 0, sit: 0, crouch: 0, tilt: 0, ears: 0.4, light: 1 };
  /** Where it stands and where it is going, in metres from its place on the page. */
  readonly at = { x: 0, z: 0, yaw: 0 };
  readonly goal = { x: 0, z: 0, yaw: 0, pace: 0.9 };

  private body = new Group();
  private head = new Group();
  private neck: Mesh[] = [];
  private ears: Group[] = [];
  private tail: Group[] = [];
  private legs: Leg[] = [];
  private eye = { uPower: { value: 1 }, uOpen: { value: 1 }, uLook: { value: new Vector3() }, uLid: { value: 1 } };
  private velocity = new Vector3();
  private turning = 0;
  private gait = 0;
  private height = new Spring(0.75, 6, 0.8);
  private pitch = new Spring(0, 5, 0.85);
  private roll = new Spring(0, 5, 0.8);
  private shift = new Spring(0, 4, 0.85);
  private headYaw = new Spring(0, 7.5, 0.72);
  private headPitch = new Spring(0, 7, 0.75);
  private headRoll = new Spring(0, 5.5, 0.7);
  private earTurn = [new Spring(0, 14, 0.55), new Spring(0, 14, 0.55)];
  private flick = [{ next: 2, until: 0 }, { next: 4.3, until: 0 }];
  private sitting = new Spring(0, 3.2, 1);
  private crouching = new Spring(0, 4, 0.9);
  private blink = { next: 4, t: 1 };
  private time = 0;

  constructor(model: Model, env: Texture) {
    const m = palette(this.around, env);
    const glass = surface(this.around, env, { color: new Color(0.002, 0.003, 0.003), roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.01, metalness: 0.1 }, {
      uniforms: this.eye, grain: 0,
      declare: 'uniform float uPower, uOpen, uLid; uniform vec3 uLook;',
      glow: `
        // The light sits deep behind the glass, so it slides as the view changes.
        vec2 e = (vLocal.xy - vec2(0.0, 0.002) - uLook.xy * 0.018) / 0.0535;
        float r = length(e), ang = atan(e.y, e.x);
        float blades = 0.82 + 0.18 * smoothstep(0.2, 0.9, abs(sin(ang * 4.5 + uTime * 0.12)));
        float wide = mix(0.3, 0.44, uOpen);
        float iris = smoothstep(wide + 0.15, wide + 0.04, r) * smoothstep(wide - 0.09, wide + 0.02, r) * blades;
        float outer = smoothstep(0.025, 0.0, abs(r - 0.74));
        float pupil = exp(-r * r * 60.0);
        float lid = smoothstep(uLid + 0.04, uLid - 0.04, abs(e.y));
        glow = (${glowColor(1)} * (iris * 3.4 + outer * 0.7 + pupil * 7.0 + 0.05 * smoothstep(0.8, 0.0, r)) + vec3(1.0) * pupil * 2.0) * uPower * lid;`,
    });
    const part = (name: string, material: Material, parent: Group) => {
      const p = model[name] as Part, mesh = new Mesh(p.geometry, material);
      mesh.scale.setScalar(p.size);
      parent.add(mesh);
      return mesh;
    };
    this.root.add(this.body);
    part('shell', m.graphite, this.body);
    part('belly', m.dark, this.body);
    part('strip', m.light, this.body);
    this.body.add(this.head);
    this.head.scale.setScalar(1.14);
    part('head', m.graphite, this.head);
    part('bezel', m.metal, this.head);
    part('lens', glass, this.head);
    const shade = (g: TorusGeometry) => { g.setAttribute('aOpen', new BufferAttribute(new Float32Array(g.attributes.position!.count).fill(0.7), 1)); return g; };
    const ring = shade(new TorusGeometry(0.041, 0.0118, 10, 36));
    for (let i = 0; i < 9; i++) { const r = new Mesh(ring, i % 2 ? m.metal : m.dark); this.neck.push(r); this.body.add(r); }
    for (const side of [-1, 1]) {
      const ear = new Group();
      part('earFront', m.dark, ear);
      part('earBack', m.graphite, ear);
      ear.position.set(side * 0.054, 0.05, 0.02);
      ear.scale.x = side;
      this.ears.push(ear);
      this.head.add(ear);
    }
    let parent = this.body;
    for (let i = 0; i < TAIL; i++) {
      const g = new Group();
      const mesh = part('tail', i === TAIL - 1 ? m.light : i % 3 === 2 ? m.metal : m.graphite, g), s = 1 - i * 0.075;
      mesh.scale.set(mesh.scale.x * s, mesh.scale.y * s, mesh.scale.z * (1 - i * 0.02));
      g.position.set(0, i ? 0 : 0.08, i ? -0.086 * (1 - (i - 1) * 0.02) : -0.575);
      parent.add(g);
      this.tail.push(g);
      parent = g;
    }
    const light = shade(new TorusGeometry(0.0235, 0.0016, 6, 40));
    for (const front of [true, false]) for (const side of [-1, 1]) {
      const hub = new Group(), thigh = new Group(), shank = new Group(), foot = new Group(), pad = new Group();
      part('hub', m.metal, hub);
      part('thigh', m.graphite, thigh);
      part('thighCore', m.dark, thigh);
      part('shank', m.graphite, shank);
      part('shankCore', m.metal, shank);
      part('knee', m.metal, shank);
      part('foot', m.dark, foot);
      part('ankle', m.metal, foot);
      part('pad', m.dark, pad);
      const glow = new Mesh(light, m.light);
      glow.position.x = side * 0.0325;
      glow.rotation.y = Math.PI / 2;
      shank.add(glow);
      this.root.add(hub, thigh, shank, foot, pad);
      const hip = new Vector3(side * (front ? 0.142 : 0.128), front ? 0 : 0.02, front ? 0.27 : -0.4);
      const home = new Vector3(side * (front ? 0.152 : 0.148), 0, front ? 0.29 : -0.44);
      this.legs.push({ front, side, hip, home, planted: home.clone(), from: home.clone(), to: home.clone(), step: -1, time: 0.3, height: 0.09, hub, thigh, shank, foot, pad });
    }
    this.root.traverse((o) => { o.frustumCulled = false; });
  }

  /** Puts it somewhere at once, standing still. */
  place(x: number, z: number, yaw: number) {
    Object.assign(this.at, { x, z, yaw });
    Object.assign(this.goal, { x, z, yaw });
    this.velocity.set(0, 0, 0);
    this.turning = 0;
    for (const leg of this.legs) { this.toFloor(leg.home, leg.planted); leg.step = -1; }
  }
  get moving() { return this.velocity.length() > 0.04 || Math.abs(this.turning) > 0.12; }

  private toFloor(local: Vector3, out: Vector3) {
    const c = Math.cos(this.at.yaw), s = Math.sin(this.at.yaw);
    return out.set(this.at.x + local.x * c + local.z * s, 0, this.at.z - local.x * s + local.z * c);
  }
  private toBody(world: Vector3, out: Vector3) {
    const c = Math.cos(this.at.yaw), s = Math.sin(this.at.yaw), x = world.x - this.at.x, z = world.z - this.at.z;
    return out.set(x * c - z * s, world.y, x * s + z * c);
  }

  private walk(dt: number) {
    const at = this.at, goal = this.goal, dx = goal.x - at.x, dz = goal.z - at.z, far = Math.hypot(dx, dz);
    // It turns to face where it is going, then settles into the direction the scene asks for.
    const heading = far > 0.16 ? Math.atan2(dx, dz) : goal.yaw;
    let off = heading - at.yaw;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    this.turning += (clamp(off * 2.6, -1.9, 1.9) - this.turning) * follow(5, dt);
    at.yaw += this.turning * dt;
    const facing = Math.max(0, Math.cos(off)), pace = far > 0.02 ? Math.min(goal.pace, far * 1.9) * facing * facing : 0;
    const want = wanted.set(Math.sin(at.yaw) * pace, 0, Math.cos(at.yaw) * pace);
    if (far < 0.16) want.set(dx * 1.6, 0, dz * 1.6);
    this.velocity.lerp(want, follow(4, dt));
    at.x += this.velocity.x * dt;
    at.z += this.velocity.z * dt;

    const speed = this.velocity.length(), busy = speed > 0.07 || Math.abs(this.turning) > 0.25;
    const rate = 0.95 + speed * 0.75;
    this.gait = busy ? (this.gait + dt * rate) % 1 : this.gait;
    const ORDER = [0.25, 0.75, 0.5, 0.0]; // left front, right front, left back, right back
    this.legs.forEach((leg, i) => {
      if (leg.step >= 0) {
        leg.step += dt / leg.time;
        if (leg.step >= 1) { leg.planted.copy(leg.to); leg.step = -1; }
        return;
      }
      const home = this.toFloor(leg.home, place), slip = home.distanceTo(leg.planted);
      const phase = (this.gait + ORDER[i]!) % 1, due = busy && phase < 0.3 && slip > 0.035;
      const others = this.legs.filter((l) => l.step >= 0).length;
      if (!due && !(slip > (busy ? 0.34 : 0.045) && others === 0)) return;
      leg.step = 0;
      leg.time = busy ? clamp(0.3 / rate, 0.17, 0.34) : 0.36;
      leg.height = 0.05 + speed * 0.07;
      leg.from.copy(leg.planted);
      // Land ahead of the hip by as much as the body will travel while the foot is down.
      leg.to.copy(home).addScaledVector(this.velocity, leg.time + 0.34 / rate);
      const swing = this.turning * (leg.time + 0.2), rx = leg.to.x - at.x, rz = leg.to.z - at.z;
      leg.to.x += rz * Math.sin(swing) * 0.8;
      leg.to.z -= rx * Math.sin(swing) * 0.8;
    });
    return speed;
  }

  blinkNow() { this.blink.t = 0; }

  update(dt: number) {
    const t = (this.time += dt), mood = this.mood;
    this.around.uTime.value = t;
    const speed = this.walk(dt), lively = clamp(1 - speed * 1.4);
    const sit = this.sitting.to(this.moving ? 0 : mood.sit, dt), crouch = this.crouching.to(mood.crouch, dt);

    /* Body: weight moves away from the lifted foot, and the back breathes. */
    let lift = 0, lean = 0;
    for (const leg of this.legs) if (leg.step >= 0) { const k = Math.sin(Math.PI * leg.step); lift += k * (leg.front ? -1 : 1); lean += k * -leg.side; }
    const breath = Math.sin(t * 1.55) * 0.0035 * lively;
    const high = this.height.to(0.75 - crouch * 0.2 - sit * 0.17 + breath + speed * 0.012 * Math.sin(this.gait * Math.PI * 4), dt);
    const nose = this.pitch.to(-sit * 0.74 + crouch * 0.1 + lift * 0.012 + speed * 0.02 + wander(t * 0.4, 3) * 0.012 * lively, dt);
    const bank = this.roll.to(lean * 0.018 - clamp(this.turning * 0.05, -0.08, 0.08) + wander(t * 0.33, 6) * 0.014 * lively, dt);
    const sway = this.shift.to(lean * 0.012 + wander(t * 0.27, 1) * 0.016 * lively, dt);
    this.root.rotation.y = this.at.yaw;
    this.body.position.set(sway, high, -sit * 0.06);
    this.body.rotation.set(nose, Math.sin(this.gait * Math.PI * 2) * speed * 0.03, bank);
    this.body.updateMatrix();

    /* Head: the gaze leads with a quick turn, then settles. */
    const gx = clamp(mood.gazeX + wander(t * 0.3, 8) * 0.12 * lively, -1, 1), gy = clamp(mood.gazeY + wander(t * 0.24, 5) * 0.08, -1, 1);
    const yaw = this.headYaw.to(gx * 1.0 + clamp(this.turning * 0.25, -0.3, 0.3), dt), pitch = this.headPitch.to(-gy * 0.5 - nose * 0.85 + crouch * 0.1, dt), roll = this.headRoll.to(mood.tilt - yaw * 0.08, dt);
    this.head.position.set(Math.sin(yaw) * 0.035, 0.345 - crouch * 0.1 + Math.sin(t * 1.55 - 0.6) * 0.003, 0.655 + crouch * 0.03 - Math.abs(yaw) * 0.02);
    this.head.rotation.set(pitch, yaw, roll);
    this.neck.forEach((ring, i) => {
      // A soft S between the shoulders and the head.
      const k = i / (this.neck.length - 1), q = 1 - k, a = q * q, b = 2 * q * k, c = k * k;
      ring.position.set(c * this.head.position.x, a * 0.185 + b * 0.275 + c * (this.head.position.y - 0.012), a * 0.535 + b * 0.605 + c * (this.head.position.z - 0.03));
      ring.rotation.set(mix(0.75, 0.2, k) + pitch * k * 0.5, yaw * k * 0.6, 0);
      ring.scale.setScalar(mix(1.22, 0.95, k));
    });

    /* Eye */
    if (t > this.blink.next) { this.blink.t = 0; this.blink.next = t + 3 + Math.random() * 5; }
    this.blink.t += dt;
    this.eye.uLid.value = 1.05 - 1.05 * Math.exp(-(((this.blink.t - 0.08) / 0.045) ** 2));
    this.eye.uPower.value += (mood.light - this.eye.uPower.value) * follow(4, dt);
    this.eye.uOpen.value += (clamp(0.5 + wander(t * 0.5, 2) * 0.25 + mood.tilt) - this.eye.uOpen.value) * follow(3, dt);

    /* Ears turn on their own: they answer sounds we cannot hear. */
    this.ears.forEach((ear, i) => {
      const f = this.flick[i]!, side = i ? 1 : -1;
      if (t > f.next) { f.until = t + 0.16; f.next = t + 2 + Math.random() * 5; }
      const turn = this.earTurn[i]!.to((t < f.until ? 0.5 : 0) + wander(t * 0.35, i * 5) * 0.12 + gx * side * -0.2, dt);
      ear.rotation.set(-0.62 + mood.ears * 0.4 - pitch * 0.15, side * (0.45 + turn), -side * (0.62 - mood.ears * 0.16));
    });

    /* Tail: a wave that runs from root to tip. */
    this.tail.forEach((seg, i) => {
      const k = i / TAIL, calm = 0.6 + 0.4 * lively;
      seg.rotation.set((i === 0 ? -0.62 - nose * 0.9 : mix(-0.06, 0.34, smooth(k * 1.1)) * (1 - crouch * 0.3)) + Math.sin(t * 0.8 - i * 0.5) * 0.04, (Math.sin(t * 1.05 - i * 0.55) * 0.1 + wander(t * 0.5, 4) * 0.07) * calm - this.turning * 0.05, 0);
    });

    for (const leg of this.legs) this.stand(leg, sit);
  }

  /** Places one leg between the hip and the foot. */
  private stand(leg: Leg, sit: number) {
    const hip = hipAt.copy(leg.hip).applyMatrix4(this.body.matrix), k = leg.step;
    if (k >= 0) { const e = smooth(k); toe.lerpVectors(leg.from, leg.to, e); toe.y = Math.sin(Math.PI * Math.pow(k, 0.85)) * leg.height; } else toe.copy(leg.planted);
    this.toBody(toe, toe);
    if (!leg.front) { toe.z += sit * 0.36; toe.x += leg.side * sit * 0.03; }
    // The last segment leans back from the toe. It tips forward as the foot leaves the floor.
    const slope = (leg.front ? 0.2 : 0.5) + (leg.front ? 0 : sit * 0.98) + (k >= 0 ? Math.sin(Math.PI * k) * 0.55 : 0);
    ankle.set(toe.x, toe.y + Math.cos(slope) * FOOT, toe.z - Math.sin(slope) * FOOT);
    const reach = along.subVectors(ankle, hip), length = Math.min(reach.length(), THIGH + SHANK - 0.004);
    reach.normalize();
    const bend = (THIGH * THIGH + length * length - SHANK * SHANK) / (2 * THIGH * length), out = Math.sqrt(Math.max(0, 1 - bend * bend)) * THIGH;
    side3.set(1, 0, 0).addScaledVector(reach, -reach.x).normalize();
    ahead.crossVectors(side3, reach).normalize();
    if (ahead.z > 0 === leg.front) ahead.negate(); // front joints fold back, hind joints fold forward
    knee.copy(hip).addScaledVector(reach, bend * THIGH).addScaledVector(ahead, out);
    this.aim(leg.hub, hip, knee);
    this.aim(leg.thigh, hip, knee);
    this.aim(leg.shank, knee, ankle);
    this.aim(leg.foot, ankle, toe);
    leg.pad.position.copy(toe);
    leg.pad.rotation.x = k >= 0 ? Math.sin(Math.PI * k) * 0.75 : 0;
  }
  private aim(g: Group, from: Vector3, to: Vector3) {
    y3.subVectors(from, to).normalize();
    z3.set(0, 0, 1).addScaledVector(y3, -y3.z).normalize();
    x3.crossVectors(y3, z3);
    g.quaternion.copy(q4.setFromRotationMatrix(m4.makeBasis(x3, y3, z3)));
    g.position.copy(from);
  }
}

const wanted = new Vector3(), place = new Vector3(), hipAt = new Vector3(), toe = new Vector3(), ankle = new Vector3(), along = new Vector3(), knee = new Vector3(), ahead = new Vector3(), side3 = new Vector3();
const x3 = new Vector3(), y3 = new Vector3(), z3 = new Vector3(), q4 = new Quaternion(), m4 = new Matrix4();
