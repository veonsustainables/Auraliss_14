/** The gear motor that runs through the site, and its digital twin: the same parts, drawn in light. */
import { AdditiveBlending, Group, Mesh, ShaderMaterial, type Texture } from 'three';
import { Actor, type View } from '../actor';
import { makeSurroundings } from '../robots/materials';
import type { Model } from '../robots/models';
import { clamp, follow, mix, Spring } from '../robots/motion';
import type { Direction } from '../score';
import { addPart, type Finish, type PartLight } from './parts';

/** Finish, how far the part moves when the machine opens, and whether it turns. `focus` counts these from 1. */
export const MOTOR_PARTS: [string, Finish, number, boolean][] = [
  ['shaft', 'steel', -0.95, true], ['flange', 'steel', -0.6, false], ['gears', 'steel', -0.22, false], ['housing', 'white', 0.08, false],
  ['rotor', 'steel', 0.62, true], ['body', 'black', 1.18, false], ['fan', 'dark', 1.72, true], ['cover', 'white', 2.05, false], ['base', 'white', 0.1, false],
];

function lightMaterial(light: PartLight, around: ReturnType<typeof makeSurroundings>, strain: { value: number }) {
  return new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false,
    uniforms: { ...around, ...light, uStrain: strain },
    vertexShader: `
      uniform float uUnit; varying vec3 vN, vV; varying float vAcross, vHeight;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec4 v = viewMatrix * w; vN = normalMatrix * normal; vV = -v.xyz; vAcross = w.x / uUnit; vHeight = w.y; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `
      uniform float uScan, uSpot, uHot, uStrain, uSplit, uTime, uMirror, uFloor, uFade; varying vec3 vN, vV; varying float vAcross, vHeight;
      void main() {
        float ahead = vAcross - uSpot - uScan;
        if (uSplit > 0.5 ? ahead < 0.0 : ahead > 0.0) discard;
        float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7);
        float run = 0.86 + 0.14 * sin(vHeight * 0.9 - uTime * 2.4);
        vec3 tint = mix(vec3(0.0252, 0.7231, 0.5972), vec3(1.0), uStrain * 0.7);
        vec3 c = tint * (edge * (1.15 + uHot * 2.0) + 0.035 + uStrain * 0.12) * run;
        c += vec3(0.3, 1.0, 0.86) * 5.0 * exp(-ahead * ahead * 5200.0);
        if (uMirror > 0.5) c *= exp(-max(uFloor - vHeight, 0.0) / uFade);
        gl_FragColor = vec4(c, min(1.0, edge * 0.7 + 0.04));
      }`,
  });
}

/** A scan position from 0 to 1 as metres across the machine. Undefined means there is no scan. */
const sheet = (scan: number | undefined, twin: boolean) => (scan === undefined ? (twin ? 9 : -9) : mix(-1.45, 1.45, scan));

export class MotorActor extends Actor {
  private machine = new Group();
  private parts: { group: Group; light: PartLight; out: number; turns: boolean; shift: Spring }[] = [];
  private yaw = new Spring(-28, 2.4, 1);
  private apart = new Spring(0, 2.2, 1);
  private heat = { value: 0 };
  private angle = 0;
  private rate = 0;
  private scan = -9;

  constructor(name: 'motor' | 'twin', model: Model, env: Texture) {
    const around = makeSurroundings();
    super(name, [around], 1.22, 2.5);
    for (const [part, kind, out, turns] of MOTOR_PARTS) {
      const made = addPart(model, part, kind, around, env, this.machine);
      if (name === 'twin') (made.mesh as Mesh).material = lightMaterial(made.light, around, this.heat);
      this.parts.push({ group: made.group, light: made.light, out, turns, shift: new Spring(0, 3.2, 0.9) });
    }
    this.root.add(this.machine);
  }
  protected override fit(ask: Direction) { return this.width + (ask.apart ?? 0) * 0.5; }
  enter() {
    const ask = this.ask;
    this.yaw.set(ask.yaw ?? -28);
    this.apart.set(ask.apart ?? 0);
    this.scan = sheet(ask.scan, this.name === 'twin');
  }

  perform(ask: Direction, { dt, time }: View) {
    const s = this.scale, g = this.machine, strain = ask.strain ?? 0, apart = this.apart.to((ask.apart ?? 0) + strain * 0.16, dt), open = clamp(apart);
    this.around[0]!.uTime.value = time;
    this.heat.value += (strain - this.heat.value) * follow(3, dt);
    this.rate += ((ask.speed ?? 0.5) - this.rate) * follow(1.6, dt);
    this.angle += this.rate * dt * 3.4;
    // Opening the machine needs room, so it steps back as it opens.
    const size = s * mix(1, 0.47, open), shake = strain * 0.012 * size;
    g.scale.setScalar(size);
    g.position.set(this.spot.x - open * 0.47 * size + Math.sin(time * 61) * shake, this.floor + (0.53 + open * 0.42) * size + Math.sin(time * 73 + 1) * shake, 0);
    g.rotation.set(0.14, this.yaw.to(ask.yaw ?? -28, dt) * (Math.PI / 180) * mix(1, 0.55, open), Math.sin(time * 67) * strain * 0.006);
    // Shared by the motor and its twin, the sheet drifts slowly back and forth.
    const goal = ask.split ? Math.sin(time * 0.42) * 0.42 : sheet(ask.scan, this.name === 'twin');
    this.scan = Math.abs(goal) > 5 || Math.abs(this.scan) > 5 ? goal : this.scan + (goal - this.scan) * follow(7, dt);
    this.parts.forEach((p, i) => {
      const picked = ask.focus === i + 1, loose = strain > 0.9 ? Math.sin(i * 2.1) * 0.1 * strain : 0;
      p.group.position.set(p.out * apart, (i === this.parts.length - 1 ? -0.34 * open : 0) + p.shift.to(picked ? 0.16 : loose, dt), 0);
      if (p.turns) p.group.rotation.x = this.angle;
      p.light.uHot.value += ((picked ? 1 : 0) - p.light.uHot.value) * follow(5, dt);
      p.light.uScan.value = this.scan;
      p.light.uSpot.value = this.spot.x / s;
      p.light.uSplit.value = ask.split ?? 0;
    });
    this.shadow.position.set(g.position.x + 0.1 * size, this.floor + 1, 0);
    this.shadow.rotation.set(-Math.PI / 2, 0, g.rotation.y);
    this.shadow.scale.set(size * 1.05, size * 0.55, 1);
    this.shadow.material.uniforms.uPower!.value = this.name === 'twin' ? 0 : 0.6 * (1 - open);
  }
  protected override get turned() { return this.machine; }
}
