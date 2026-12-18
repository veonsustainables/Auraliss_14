/** Zyren and Ayam as actors: how they come in, where they stand, and how they answer. */
import type { Texture } from 'three';
import { Vector3 } from 'three';
import { Actor, type View } from '../actor';
import type { Direction } from '../score';
import { Ayam } from './ayam';
import type { Model } from './models';
import { clamp, follow, Spring } from './motion';
import { Zyren } from './zyren';

const DEG = Math.PI / 180;

export class ZyrenActor extends Actor {
  private body: Zyren;
  private x = new Spring(0, 1.5, 1);
  private y = new Spring(0, 1.5, 1);
  private z = new Spring(0, 1.5, 1);
  private yaw = new Spring(0, 1.9, 1);
  private flare = 0;
  private nod = 0;
  protected override travels = true;
  protected override get focus() { return 1.86; }

  constructor(model: Model, env: Texture) {
    const body = new Zyren(model, env);
    super('zyren', [body.around], Zyren.size.height, Zyren.size.folded);
    this.body = body;
    this.root.add(body.root);
  }
  enter(how: string) {
    const ask = this.ask, side = this.spot.x >= 0 ? 1 : -1, flies = how === 'descend';
    // She glides in from outside the picture with her blades half open, and folds them as she arrives.
    const far = flies ? (innerWidth / 2 - Math.abs(this.spot.x)) / this.scale + 0.9 : 0;
    this.x.set((ask.x ?? 0) + side * far);
    this.y.set((ask.y ?? 0) + (flies ? 0.55 : 0));
    this.z.set((ask.z ?? 0) - (flies ? 0.5 : 0));
    this.yaw.set(((ask.yaw ?? 0) - (flies ? side * 45 : 0)) * DEG);
    if (flies) this.flare = 1.15;
  }
  act(cue: string) {
    if (cue === 'flare') this.flare = 1;
    if (cue === 'nod') this.nod = 1;
    if (cue === 'blink') this.body.blinkNow();
  }
  eyes(out: Vector3) { return out.set(this.spot.x + this.x.value * this.scale, this.floor + (this.y.value + 1.95) * this.scale, this.z.value * this.scale + 0.2 * this.scale); }

  perform(ask: Direction, view: View) {
    const { dt } = view, b = this.body, m = b.mood;
    this.x.to(ask.x ?? 0, dt);
    this.y.to(ask.y ?? 0, dt);
    this.z.to(ask.z ?? 0, dt);
    this.yaw.to((ask.yaw ?? 0) * DEG, dt);
    const turn = this.yaw.value, gaze = this.gaze(ask, view, turn);
    this.flare = Math.max(0, this.flare - dt * 0.42);
    this.nod = Math.max(0, this.nod - dt * 1.1);
    m.open = clamp(Math.max(ask.open ?? 0, Math.min(1, this.flare * 1.5) * 0.62));
    m.light = (ask.light ?? 1) * (1 + this.flare * 0.5);
    m.gazeX += (gaze.x - m.gazeX) * follow(3, dt);
    m.gazeY += (gaze.y - Math.sin(this.nod * Math.PI * 2) * 0.5 * this.nod - m.gazeY) * follow(5, dt);
    m.pitch = (ask.pitch ?? 0) * DEG;
    m.roll = (ask.tilt ?? 0) * DEG;
    const s = this.scale;
    b.root.scale.setScalar(s);
    b.root.position.set(this.spot.x + this.x.value * s, this.floor + (0.14 + this.y.value) * s, this.z.value * s);
    b.root.rotation.y = turn;
    b.update(dt);
    const high = clamp(1 - this.y.value * 0.5);
    this.shadow.position.set(b.root.position.x, this.floor, b.root.position.z);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(s * 0.62, s * 0.5, 1);
    this.shadow.material.uniforms.uPower!.value = 0.5 * high;
  }
  protected override get turned() { return this.body.root; }
}

export class AyamActor extends Actor {
  private body: Ayam;
  private hop = 0;
  private perk = 0;
  protected override get focus() { return 1.04; }
  protected override get focusX() { return this.body ? Math.sin(this.body.at.yaw) * 0.72 : 0; }

  constructor(model: Model, env: Texture) {
    const body = new Ayam(model, env);
    super('ayam', [body.around], Ayam.size.height, Ayam.size.folded);
    this.body = body;
    this.root.add(body.root);
  }
  enter(how: string) {
    const ask = this.ask, b = this.body, x = ask.x ?? 0, z = ask.z ?? 0, yaw = (ask.yaw ?? 0) * DEG;
    const side = how === 'walk-left' ? -1 : how === 'walk-right' ? 1 : 0;
    // It starts just outside the picture, facing in, and walks to its mark.
    if (side) b.place(x + side * ((innerWidth / 2 + side * -this.spot.x) / this.scale + 0.8), z - 0.4, -side * 90 * DEG);
    else b.place(x, z, yaw);
  }
  protected override fit(ask: Direction) { return Math.max(this.width, Math.abs(Math.sin((ask.yaw ?? 0) * DEG)) * (1.72 + 0.3 * (ask.crouch ?? 0)) + 0.25); }
  act(cue: string) {
    if (cue === 'hop') this.hop = 1;
    if (cue === 'perk') this.perk = 1;
    if (cue === 'blink') this.body.blinkNow();
  }
  eyes(out: Vector3) { const a = this.body.at, s = this.scale; return out.set(this.spot.x + (a.x + Math.sin(a.yaw) * 0.8) * s, this.floor + 1.1 * s, (a.z + Math.cos(a.yaw) * 0.8) * s); }

  perform(ask: Direction, view: View) {
    const { dt } = view, b = this.body, m = b.mood, s = this.scale;
    const seen = this.mark!.el.getBoundingClientRect().top < view.H * 0.82;
    if (seen) Object.assign(b.goal, { x: ask.x ?? 0, z: ask.z ?? 0, yaw: (ask.yaw ?? 0) * DEG, pace: ask.pace ?? 0.95 });
    const gaze = this.gaze(ask, view, b.at.yaw), calm = b.moving ? 0.35 : 1;
    this.hop = Math.max(0, this.hop - dt * 1.9);
    this.perk = Math.max(0, this.perk - dt * 0.8);
    m.gazeX += (gaze.x * calm - m.gazeX) * follow(5, dt);
    m.gazeY += (gaze.y * calm - m.gazeY) * follow(5, dt);
    m.sit = ask.sit ?? 0;
    m.crouch = Math.max(ask.crouch ?? 0, Math.sin(this.hop * Math.PI) * 0.7);
    m.tilt = (ask.tilt ?? 0) * DEG + this.perk * 0.22;
    m.ears = Math.max(ask.ears ?? 0.4, this.perk);
    m.light = ask.light ?? 1;
    b.update(dt);
    b.root.scale.setScalar(s);
    b.root.position.set(this.spot.x + b.at.x * s, this.floor, b.at.z * s);
    this.shadow.position.set(b.root.position.x, this.floor, b.root.position.z);
    this.shadow.rotation.set(-Math.PI / 2, 0, b.at.yaw);
    this.shadow.scale.set(s * 0.36, s * 0.78, 1);
    this.shadow.material.uniforms.uPower!.value = 0.62;
  }
  protected override get turned() { return this.body.root; }
}
