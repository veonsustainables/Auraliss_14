/** Zyren's rig: how the parts of the sentinel hang together and how she moves. */
import { Color, Group, Matrix4, Mesh, Quaternion, TorusGeometry, Vector3, BufferAttribute, type Material, type Texture } from 'three';
import { glowColor, makeSurroundings, palette, surface } from './materials';
import type { Model, Part } from './models';
import { clamp, follow, mix, smooth, Spring, wander } from './motion';

const BLADES = 6, HEAD = new Vector3(0, 1.7, 0.015), CHEST = 1.2;
const LENGTH = [1.26, 1.34, 1.26, 1.12, 0.95, 0.76];

/** What a scene can ask of her. All values ease, so a scene can change them at any time. */
export interface ZyrenMood {
  /** 0: the blades are folded into a cloak. 1: they stand open around her. */
  open: number;
  /** Where she looks, in her own space: -1 to 1, left to right and down to up. */
  gazeX: number; gazeY: number;
  /** Strength of her light. */
  light: number;
  /** Leans her whole body, in radians: forward and sideways. */
  pitch: number; roll: number;
}

export class Zyren {
  readonly root = new Group();
  readonly around = makeSurroundings();
  /** Height in metres, and width when folded and open. Used to fit her into a space on the page. */
  static readonly size = { height: 2.36, folded: 1.15, open: 2.5 };
  readonly mood: ZyrenMood = { open: 0, gazeX: 0, gazeY: 0, light: 1, pitch: 0, roll: 0 };

  private body = new Group();
  private head = new Group();
  private rings: Mesh[] = [];
  private blades: { group: Group; side: number; i: number; spring: Spring; folded: [Vector3, Quaternion]; open: [Vector3, Quaternion] }[] = [];
  private eye = { uGaze: { value: 0 }, uLid: { value: 1 }, uPower: { value: 1 } };
  private turnX = new Spring(0, 3.4, 0.95);
  private turnY = new Spring(0, 3.1, 1);
  private lean = new Spring(0, 2.2, 0.9);
  private tip = new Spring(0, 2.2, 0.9);
  private blink = { next: 3, t: 1 };
  private drift = new Vector3();
  private last = new Vector3();
  private speed = new Vector3();
  private time = 0;

  constructor(model: Model, env: Texture) {
    const m = palette(this.around, env);
    const visor = surface(this.around, env, { color: new Color(0.004, 0.005, 0.005), roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0.2 }, {
      uniforms: this.eye, grain: 0,
      declare: 'uniform float uGaze, uLid, uPower;',
      glow: `
        float a = atan(vLocal.x, vLocal.z + 0.04), h = vLocal.y - 0.082 + 1.5 * vLocal.x * vLocal.x - 0.1 * smoothstep(0.1, -0.2, vLocal.z);
        float slit = smoothstep(0.0062 * uLid + 0.0005, 0.0012, abs(h)) * smoothstep(1.25, 0.3, abs(a));
        float look = exp(-pow((a - uGaze) * 6.5, 2.0));
        glow = ${glowColor(1)} * slit * (0.35 + 8.0 * look) * uPower + vec3(0.9) * slit * look * look * 3.0 * uPower;
        glow += ${glowColor(0.05)} * smoothstep(0.06, 0.0, abs(h)) * look * uPower;`,
    });
    const core = surface(this.around, env, { color: new Color(0.01, 0.01, 0.01), roughness: 0.1, clearcoat: 1 }, {
      uniforms: this.eye, grain: 0, declare: 'uniform float uPower;',
      glow: `
        vec2 q = vec2(vLocal.x, (vLocal.y - 1.262) * 0.5); float r = length(q) / 0.032;
        float beat = 0.8 + 0.2 * sin(uTime * 1.3);
        glow = ${glowColor(1)} * uPower * beat * (1.6 * smoothstep(0.1, 0.02, abs(r - 0.62)) + 4.5 * exp(-r * r * 14.0) + 0.12);`,
    });
    const part = (name: string, material: Material, parent: Group) => {
      const p = model[name] as Part, mesh = new Mesh(p.geometry, material);
      mesh.scale.setScalar(p.size);
      parent.add(mesh);
      return mesh;
    };
    this.root.add(this.body);
    this.body.add(this.head);
    part('front', m.ceramic, this.body);
    part('back', m.graphite, this.body);
    part('keel', m.ceramic, this.body);
    part('core', core, this.body);
    part('collar', m.ceramic, this.body);
    part('mask', m.ceramic, this.head);
    part('visor', visor, this.head);
    this.head.position.copy(HEAD);

    const ring = new TorusGeometry(0.052, 0.0135, 10, 40);
    ring.setAttribute('aOpen', new BufferAttribute(new Float32Array(ring.attributes.position!.count).fill(0.7), 1));
    for (let i = 0; i < 7; i++) { const r = new Mesh(ring, i % 2 ? m.dark : m.metal); this.rings.push(r); this.body.add(r); }

    for (const side of [-1, 1]) for (let i = 0; i < BLADES; i++) {
      const group = new Group();
      part('bladeOut', m.ceramic, group);
      part('bladeIn', m.graphite, group);
      part('bladeEdge', m.light, group);
      this.body.add(group);
      this.blades.push({ group, side, i, spring: new Spring(0, 3.4 - i * 0.22, 0.82), folded: this.foldedPose(side, i), open: this.openPose(side, i) });
    }
    this.root.traverse((o) => { o.frustumCulled = false; });
  }

  private frame(along: Vector3, face: Vector3) {
    const y = along.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)).normalize(), x = new Vector3().crossVectors(y, z);
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  }
  /** Folded, the blades hang around her like a cloak: the longest behind, the shortest at the side. */
  private foldedPose(side: number, i: number): [Vector3, Quaternion] {
    const around = mix(166, 62, i / (BLADES - 1)) * (Math.PI / 180), out = new Vector3(side * Math.sin(around), 0, Math.cos(around)), flare = 0.15 + i * 0.016;
    const along = out.clone().multiplyScalar(Math.sin(flare)).add(new Vector3(0, -Math.cos(flare), 0));
    return [new Vector3(out.x * 0.165, 1.425 - i * 0.012, out.z * 0.11 - 0.06), this.frame(along, out)];
  }
  /** Open, they stand in a fan behind her shoulders. */
  private openPose(side: number, i: number): [Vector3, Quaternion] {
    const angle = mix(24, 148, i / (BLADES - 1)) * (Math.PI / 180), along = new Vector3(side * Math.sin(angle), Math.cos(angle), -0.22 - 0.03 * i);
    return [new Vector3(side * (0.15 + 0.05 * Math.sin(angle)), 1.38 + 0.05 * Math.cos(angle), -0.13 - i * 0.008), this.frame(along, new Vector3(side * 0.28, 0.1, 1))];
  }

  blinkNow() { this.blink.t = 0; }

  update(dt: number) {
    const t = (this.time += dt), mood = this.mood;
    this.around.uTime.value = t;
    // How she moves through the world bends the body and pulls the blades back.
    const p = this.root.position, scale = this.root.scale.x || 1;
    this.speed.lerp(this.drift.copy(p).sub(this.last).divideScalar(Math.max(dt, 0.004) * scale), follow(5, dt));
    this.last.copy(p);
    if (this.speed.lengthSq() > 60) this.speed.set(0, 0, 0);
    const yaw = this.root.rotation.y, ahead = this.speed.x * Math.sin(yaw) + this.speed.z * Math.cos(yaw), across = this.speed.x * Math.cos(yaw) - this.speed.z * Math.sin(yaw);

    const pitch = this.lean.to(mood.pitch + clamp(ahead * 0.16, -0.35, 0.4), dt), roll = this.tip.to(mood.roll + clamp(across * -0.2, -0.4, 0.4), dt);
    this.body.position.set(wander(t * 0.5, 3) * 0.018, Math.sin(t * 0.95) * 0.022 + wander(t * 0.7, 1) * 0.012, wander(t * 0.43, 5) * 0.014);
    this.body.rotation.set(pitch + wander(t * 0.45, 2) * 0.016, wander(t * 0.3, 7) * 0.03, roll + wander(t * 0.38, 4) * 0.014);
    // The body turns around its chest, not its tail.
    this.body.position.x += Math.sin(this.body.rotation.z) * CHEST;
    this.body.position.y += CHEST * (1 - Math.cos(this.body.rotation.z) * Math.cos(this.body.rotation.x));
    this.body.position.z -= Math.sin(this.body.rotation.x) * CHEST;

    // Eyes lead, the head follows, the body barely answers.
    const gx = clamp(mood.gazeX + wander(t * 0.21, 9) * 0.1, -1, 1), gy = clamp(mood.gazeY + wander(t * 0.17, 11) * 0.07, -1, 1);
    const hy = this.turnX.to(gx * 0.72, dt), hx = this.turnY.to(-gy * 0.38, dt);
    this.head.rotation.set(hx - pitch * 0.6, hy, -hy * 0.14 - roll * 0.5);
    this.eye.uGaze.value += (clamp(gx * 0.72 - hy, -0.5, 0.5) * 1.5 - this.eye.uGaze.value) * follow(16, dt);
    if (t > this.blink.next) { this.blink.t = 0; this.blink.next = t + 3.5 + Math.random() * 5; }
    this.blink.t += dt;
    this.eye.uLid.value = 1 - 0.94 * Math.exp(-(((this.blink.t - 0.09) / 0.05) ** 2));
    this.eye.uPower.value += (mood.light - this.eye.uPower.value) * follow(3, dt);

    // Neck: rings spaced between the collar and the moving head.
    this.rings.forEach((ring, i) => {
      const k = i / (this.rings.length - 1), s = 1 - 0.14 * Math.sin(k * Math.PI);
      ring.position.set(mix(0, HEAD.x + Math.sin(hy) * 0.012, k), mix(1.47, 1.635, k), mix(-0.04, HEAD.z - 0.05, k));
      ring.rotation.set(Math.PI / 2 + hx * k * 0.8, 0, 0);
      ring.scale.setScalar(s * mix(1.16, 1, k));
    });

    for (const b of this.blades) {
      const breath = wander(t * 0.62 + b.i * 0.32, 2 + b.i * 0.15) * 0.035;
      const o = b.spring.to(mood.open, dt), k = smooth(clamp(o)) + (o - clamp(o));
      b.group.position.lerpVectors(b.folded[0], b.open[0], k);
      b.group.quaternion.slerpQuaternions(b.folded[1], b.open[1], clamp(k, -0.1, 1.1));
      // Detached from her body, they trail behind every move.
      b.group.rotateX((breath + b.spring.speed * 0.02) * (1 - k * 0.4) - clamp(ahead * 0.1, -0.3, 0.45) * (1 - k));
      b.group.rotateZ(b.side * (clamp(this.speed.y * 0.06, -0.2, 0.2) + breath * 0.6));
      const length = LENGTH[b.i]! * mix(1, 1.06, k);
      b.group.scale.set(mix(1, 1.04, k), length, 1);
    }
  }
}
