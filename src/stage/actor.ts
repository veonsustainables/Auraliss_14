/**
 * Puts a robot or a machine on the page.
 * A "mark" is an empty box in the layout (src/components/Mark.astro). The actor stands in that box and belongs to it:
 * it scrolls with the page like everything else and keeps its distance from the text. It only changes mark while neither is in view.
 */
import { Object3D, PlaneGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { directionOf, takeCue, watching, type ActorName, type Direction } from './score';
import { clamp, mix, smooth, Spring } from './robots/motion';
import type { Surroundings } from './robots/materials';

export interface MarkData { el: HTMLElement; section: Element; ask: Direction; enter: string }
export interface View { W: number; H: number; dt: number; time: number; pointer: { x: number; y: number; on: number }; actors: Map<ActorName, Actor>; quick: boolean; /** The phone layout, with words under the picture. */ narrow: boolean }

export abstract class Actor {
  readonly root = new Object3D();
  marks: MarkData[] = [];
  mark: MarkData | null = null;
  /** Where the mark is on the stage, and how many pixels a metre is. */
  readonly spot = new Vector3();
  scale = 1;
  floor = 0;
  visible = false;
  private entered = false;
  /** Things that float may glide from one mark to the next while both are in view. The others wait until nobody sees them, and so does everyone on a phone, where words are in the way. */
  protected travels = false;
  private trip = { x: 0, floor: 0, scale: 1, t: 1 };
  private closer = new Spring(1, 2, 1);
  /** False for things that cast no shadow. */
  protected grounded = true;
  readonly shadow = makeShadow();

  constructor(readonly name: ActorName, readonly around: Surroundings[], /** Height in metres that fills the mark, and the width that must also fit. */ readonly height: number, readonly width = 0) {}

  /** The width in metres that must fit on a narrow screen. Poses that are longer need more. */
  protected fit(_ask: Direction) { return this.width; }
  private room = new Spring(1, 1.6, 1);
  /** On phones the words are under the picture. A close-up fades out above them, at this height from the top. */
  limit = Infinity;
  /** Height of the face, and how far it is to the side, in metres. */
  protected get focus() { return this.height * 0.8; }
  protected get focusX() { return 0; }
  /** What the mark asks for, with the page's directions on top. */
  get ask(): Direction { return { ...this.mark?.ask, ...directionOf(this.name) }; }

  abstract enter(how: string, view: View): void;
  abstract perform(ask: Direction, view: View): void;
  act(_cue: string) {}
  /** A point on the actor that looks at things, in stage coordinates. */
  eyes(out: Vector3) { return out.set(this.spot.x, this.floor + this.height * this.scale * 0.8, this.spot.z); }

  setMarks(marks: MarkData[]) { this.marks = marks; this.mark = null; this.visible = false; this.entered = false; this.trip.t = 1; this.closer.set(1); }

  update(view: View) {
    const { W, H } = view, near = (m: MarkData) => { const r = m.el.getBoundingClientRect(); return r.height > 0 && r.bottom > -H * 0.12 && r.top < H * 1.12 ? r : null; };
    let rect = this.mark && near(this.mark);
    if (rect && this.travels && this.entered && !view.narrow) {
      const off = (r: DOMRect) => Math.abs(r.top + r.height / 2 - H / 2), here = off(rect);
      for (const m of this.marks) {
        const r = m !== this.mark && near(m);
        if (!r || off(r) > here - H * 0.18) continue;
        this.trip = { x: this.spot.x, floor: this.floor, scale: this.scale, t: 0 };
        this.mark = m;
        rect = r;
        break;
      }
    }
    if (!rect) {
      let best: MarkData | null = null, far = Infinity;
      for (const m of this.marks) { const r = near(m); if (!r) continue; const d = Math.abs(r.top + r.height / 2 - H / 2); if (d < far) { far = d; best = m; rect = r; } }
      if (best !== this.mark) { this.mark = best; this.entered = false; this.trip.t = 1; this.closer.set(this.ask.zoom ?? 1); }
    }
    this.visible = !!rect;
    this.limit = Infinity;
    this.root.visible = this.visible;
    this.shadow.visible = this.visible && this.grounded;
    if (!rect || !this.mark) return;
    const size = Number(this.mark.el.dataset.size ?? 1);
    const { narrow } = view, need = narrow ? this.fit(this.ask) : this.width;
    if (!this.entered) this.room.set(need);
    const width = this.room.to(need, view.dt);
    this.scale = Math.min(rect.height / this.height, width ? rect.width / width : Infinity) * size;
    const zoom = this.closer.to(this.ask.zoom ?? 1, view.dt), whole = H / 2 - rect.bottom, middle = H / 2 - (rect.top + rect.height / 2);
    this.scale *= zoom;
    this.limit = narrow && zoom > 1.02 ? rect.bottom + H * 0.5 * (1 - smooth((zoom - 1) / 0.4)) : Infinity;
    // Zoomed in, the face is held in the middle of the mark.
    this.floor = zoom > 1.001 ? mix(whole, middle - this.focus * this.scale, smooth((zoom - 1) / 0.5)) : whole;
    let x = rect.left + rect.width / 2 - W / 2 - this.focusX * this.scale * smooth((zoom - 1) / 0.5);
    const trip = this.trip;
    if (trip.t < 1) {
      trip.t = Math.min(1, trip.t + view.dt / 1.8);
      const k = smooth(smooth(trip.t));
      x = mix(trip.x, x, k);
      this.floor = mix(trip.floor, this.floor, k) + Math.sin(Math.PI * k) * H * 0.03;
      this.scale = mix(trip.scale, this.scale, k);
    }
    this.spot.set(x, this.floor, 0);
    if (!this.entered) {
      // The entrance waits until there is something to see. On a fast jump down the page the actor is simply there.
      const seen = rect.top < H * 0.82 && rect.bottom > H * 0.1;
      this.enter(seen ? (view.quick ? 'here' : this.mark.enter) : 'wait', view);
      if (seen) this.entered = true;
      // Nobody should see it waiting in the wings.
      else if (this.mark.enter !== 'here') { this.visible = this.root.visible = this.shadow.visible = false; return; }
    }
    for (let c = takeCue(this.name); c; c = takeCue(this.name)) this.act(c);
    this.perform(this.ask, view);
    // Higher up the screen the floor is further from the eye and shows less, so no reflection is left hanging between two sections.
    const fade = this.scale * 0.62 * (1 - 0.94 * smooth((this.floor / H + 0.24) / 0.28));
    for (const a of this.around) { a.uFloor.value = this.floor; a.uFade.value = fade; a.uUnit.value = this.scale; }
  }

  /** Where to look, as angles from the actor's own front. */
  gaze(ask: Direction, view: View, yaw: number): { x: number; y: number } {
    const eyes = this.eyes(from), { W, H, pointer } = view;
    let target: Vector3 | null = null;
    const at = (el: Element | null | undefined) => { if (!el) return; const r = el.getBoundingClientRect(); target = to.set(r.left + r.width / 2 - W / 2, H / 2 - (r.top + r.height / 2), H * 0.28); };
    const focus = watching(), look = ask.look ?? 'cursor';
    if (focus) at(focus);
    else if (look === 'other') { const other = view.actors.get(this.name === 'zyren' ? 'ayam' : 'zyren'); if (other?.visible) target = other.eyes(to); }
    else if (look !== 'cursor' && look !== 'ahead') at(document.querySelector(look));
    else if (look === 'cursor' && pointer.on > 0.05) target = to.set(pointer.x - W / 2, H / 2 - pointer.y, H * 0.55);
    if (!target) return { x: 0, y: 0 };
    const dx = target.x - eyes.x, dy = target.y - eyes.y, dz = target.z - eyes.z, side = dx * Math.cos(yaw) - dz * Math.sin(yaw), ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const turn = Math.atan2(side, ahead), lift = Math.atan2(dy, Math.hypot(side, ahead));
    const weight = focus || look !== 'cursor' ? 1 : pointer.on * 0.85;
    return { x: clamp(turn / 1.15, -1, 1) * weight, y: clamp(lift / 0.75, -1, 1) * weight };
  }

  /** The part that moves inside the actor, and so the part that is turned over. */
  protected get turned(): Object3D { return this.root; }

  /** Draws the actor upside down under the floor, for the reflection. */
  reflect(on: boolean) {
    const body = this.turned;
    body.scale.y *= -1;
    body.position.y = 2 * this.floor - body.position.y;
    // Turned over, a lean to one side becomes a lean to the other.
    body.rotation.x *= -1;
    body.rotation.z *= -1;
    this.shadow.visible = this.visible && !on && this.grounded;
    for (const a of this.around) a.uMirror.value = on ? 1 : 0;
  }
}
const from = new Vector3(), to = new Vector3();

/** A soft contact shadow. On dark floors it dims the floor's glow, in daylight it grounds the actor. */
function makeShadow() {
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { uPower: { value: 0.6 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vP; uniform float uPower; void main() { float d = length(vP); gl_FragColor = vec4(0.0, 0.0, 0.0, uPower * exp(-d * d * 3.6) * smoothstep(1.0, 0.6, d)); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
