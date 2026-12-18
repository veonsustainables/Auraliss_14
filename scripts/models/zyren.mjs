/**
 * Zyren: a hovering sentinel in white ceramic. No legs. A calm mask with one line of light, a high collar,
 * a slender body that ends in a keel, and a cloak of separate blades that folds around her or fans out.
 * Units are metres. y is up, z is forward. Each part is built around its own joint.
 */
import { abs, both, clamp, cos, cut, egg, groove, hypot, join, max, min, mix, PI, sin, smooth, taper } from './sdf.mjs';
import { loft, sculpt, shade } from './mesh.mjs';

/* Head, around the top of the neck. */
const skull = (x, y, z) => {
  const ax = abs(x);
  let d = egg(x, y - 0.085, z - 0.005, 0.122, 0.165, 0.185);
  d = join(d, taper(ax, y, z, [0, 0.04, 0.085], [0, -0.165, 0.165], 0.078, 0.012), 0.12); // the mask ends in a fine chin
  d = join(d, taper(ax, y, z, [0.012, 0.17, -0.03], [0, 0.25, -0.46], 0.1, 0.006), 0.16); // one long crest, swept back
  return join(d, taper(ax, y, z, [0.07, 0.07, 0.0], [0.128, 0.085, -0.33], 0.055, 0.005), 0.07); // and a finer one on each side
};
/** A band of dark glass: an even arc at the front that thins to a line as it runs back along the head. */
const bandY = (x, z) => 0.082 - 1.5 * x * x + 0.1 * smooth(0.1, -0.2, z);
const band = (x, y, z) => max(abs(y - bandY(x, z)) - mix(0.036, 0.0042, smooth(0.155, -0.02, z)), -(z + 0.13));
const mask = (x, y, z) => {
  let d = cut(skull(x, y, z), band(x, y, z), 0.01);
  d = groove(d, abs(x) - 0.034 * smooth(0.15, -0.2, z) - 0.006, 0.0042, 0.011 * smooth(0.165, 0.21, y) - 0.002); // two lines that part along the crest
  d = groove(d, y + 0.035 - abs(x) * 0.75 + (z - 0.1) * 0.3, 0.0042, 0.011 * smooth(0.125, 0.09, z) * smooth(-0.2, -0.1, z) - 0.002);
  return cut(d, taper(x, y, z, [0, -0.2, -0.06], [0, 0.03, -0.035], 0.078, 0.062), 0.03); // socket for the neck
};
const visor = (x, y, z) => both(skull(x, y, z) + 0.0095, band(x, y, z) - 0.014, 0.008);

/* Body, around the point it hovers from. */
const spineZ = (y) => -0.055 * sin(clamp((1.35 - y) / 1.3) * PI) + 0.075 * smooth(0.55, 0, y);
const chest = (x, y, z) => {
  const ax = abs(x), q = z - spineZ(y);
  let d = egg(x, y - 1.25, q, 0.172, 0.25, 0.135);
  d = join(d, taper(ax, y, q, [0.04, 1.4, -0.01], [0.15, 1.415, -0.05], 0.066, 0.034), 0.12); // collar bones
  return join(d, taper(ax, y, q, [0, 1.12, 0], [0, 0.9, 0.0], 0.11, 0.05), 0.1);
};
/** Lens-shaped in section, so it has a clean front and back edge like a rudder. */
const keel = (x, y, z) => {
  const t = clamp((0.93 - y) / 0.9), a = 0.058 * Math.pow(sin(PI * Math.pow(clamp(t * 0.98 + 0.01), 0.42)), 0.85) + 0.003, b = a * 1.75 + 0.004, q = z - spineZ(y), r = (a * a + b * b) / (2 * a), c = r - a;
  const lens = -min(-(hypot(x + c, q) - r), -(hypot(x - c, q) - r));
  return both(lens * 0.8, max(y - 0.965, 0.035 - y), 0.012);
};
const coreHole = (x, y, z) => max(hypot(x, (y - 1.262) * 0.5) - 0.03, -(z - 0.02));
const front = (x, y, z) => {
  const ax = abs(x), q = z - spineZ(y), hem = 1.0 - 0.0 + ax * 1.35;
  let s = both(chest(x, y, z), max(-q - 0.012 + 0.35 * max(0, ax - 0.1), hem - y), 0.014);
  s = cut(s, coreHole(x, y, z), 0.012);
  s = groove(s, ax - 0.052 - (y - 1.16) * 0.42, 0.0036, y > 1.0 ? 0.009 : -1);
  return groove(s, y - 1.36 + ax * 0.25, 0.0036, ax > 0.085 ? 0.009 : -1);
};
const back = (x, y, z) => {
  const q = z - spineZ(y);
  let s = chest(x, y, z) + 0.014;
  s = join(s, taper(abs(x), y, q, [0, 1.1, 0], [0, 0.82, 0], 0.07, 0.05), 0.05);
  for (let i = 0; i < 8; i++) s = groove(s, y - 0.86 - i * 0.034, 0.0065, y < 1.12 ? 0.014 : -1); // a ribbed waist
  for (let i = 0; i < 4; i++) s = groove(s, y - 1.16 - i * 0.06 + abs(x) * 0.5, 0.005, q < -0.02 ? 0.01 : -1);
  return cut(s, coreHole(x, y, z) - 0.012, 0.004);
};
const core = (x, y, z) => both(chest(x, y, z) + 0.02, coreHole(x, y, z) - 0.01, 0.008);

/** High collar: an open ring that is tall at the back and fades out toward the front. */
const collar = (x, y, z) => {
  const a = Math.atan2(x, -(z + 0.02)), w = abs(a) / 2.5, up = y - 1.425, h = 0.235 * Math.pow(max(0, 1 - w * w), 0.8) + 0.014, r = hypot(x, (z + 0.02) * 0.95);
  const wall = abs(r - (0.135 + up * 0.36 + up * up * 0.5 + 0.012 * w)) - 0.0105 * (1 - 0.3 * smooth(0, h, up));
  return both(both(wall * 0.9, max(up - h, -0.035 - up) * 0.8, 0.009), (abs(a) - 2.42) * 0.14, 0.008);
};
const all = (x, y, z) => min(chest(x, y, z), keel(x, y, z), collar(x, y, z), skull(x, y - 1.7, z - 0.015));

/** One blade, from its root at 0 to its tip at y = 1. Scaled when it is placed. */
const width = (t) => 0.092 * Math.pow(sin(PI * Math.pow(clamp(t * 0.985 + 0.012), 0.66)), 0.7) + 0.0016;
const bladePoint = (side) => (u, v) => {
  const w = width(u), s = v * 2 - 1, thick = 0.0105 * Math.pow(1 - s * s, 0.6) * (1 - u * 0.6) + 0.0006;
  const camber = 0.042 * (1 - s * s) * (w / 0.092), sweep = 0.1 * sin(u * 2.5) - 0.14 * u * u;
  return [s * w + sweep, u, -0.17 * u * u + camber * 0.6 + side * thick];
};

export default async function zyren() {
  const parts = {};
  const add = async (name, joint, f, bounds, step, opts) => {
    const mesh = await sculpt(f, bounds, step, { error: 0.0007, ...opts });
    parts[name] = shade(mesh, (x, y, z) => all(x + joint[0], y + joint[1], z + joint[2]));
  };
  const head = [0, 1.7, 0.015], zero = [0, 0, 0];
  await add('mask', head, mask, [-0.17, -0.2, -0.5, 0.17, 0.32, 0.22], 0.0034, { target: 21000 });
  await add('visor', head, visor, [-0.16, 0.0, -0.17, 0.16, 0.2, 0.22], 0.0034, { target: 4200 });
  await add('front', zero, front, [-0.26, 0.94, -0.12, 0.26, 1.54, 0.2], 0.0042, { target: 14000 });
  await add('back', zero, back, [-0.26, 0.72, -0.26, 0.26, 1.54, 0.16], 0.005, { target: 11000 });
  await add('keel', zero, keel, [-0.09, 0.0, -0.2, 0.09, 0.97, 0.22], 0.0046, { target: 4200 });
  await add('core', zero, core, [-0.07, 1.16, 0, 0.07, 1.37, 0.2], 0.004, { target: 1500 });
  await add('collar', zero, collar, [-0.32, 1.36, -0.36, 0.32, 1.72, 0.2], 0.0034, { target: 11000 });
  for (const [name, side] of [['bladeOut', 1], ['bladeIn', -1]]) {
    const m = loft(side < 0 ? bladePoint(-1) : (u, v) => bladePoint(1)(u, 1 - v), 46, 14, { closed: false });
    m.ao = Float32Array.from({ length: m.position.length / 3 }, (_, i) => 0.5 + 0.5 * smooth(0, 0.3, m.position[i * 3 + 1]));
    parts[name] = m;
  }
  /* A line of light set just inside the leading edge. */
  const edge = loft((u, v) => { const t = 0.1 + u * 0.86, a = v * PI * 2, p = bladePoint(1)(t, 0.975), r = 0.0022 * (1 - 0.6 * u); return [p[0] + cos(a) * r, p[1], p[2] + 0.0006 + sin(a) * r]; }, 40, 6);
  edge.ao = new Float32Array(edge.position.length / 3).fill(1);
  parts.bladeEdge = edge;
  return parts;
}
