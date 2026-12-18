/**
 * The machine that runs through the whole site: built on the Factory page, copied on the Digital Twin page, opened on Ayam's page.
 * It lies along x. Every part is drawn where it sits when the machine is closed.
 */
import { abs, both, box, cos, cut, drum, groove, hypot, join, max, min, PI, sin, smooth } from './sdf.mjs';
import { sculpt, shade } from './mesh.mjs';

const TAU = PI * 2;
/** Repeats a shape around the x axis. Returns y and z turned into the nearest copy. */
const around = (y, z, count, offset = 0) => { const s = TAU / count, a = Math.atan2(z, y) + offset, k = a - s * Math.round(a / s), r = hypot(y, z); return [r * cos(k), r * sin(k)]; };
const disc = (x, y, z, c, half, r, round = 0.01) => drum(x - c, y, z, r, half, round);
const bolts = (d, x, y, z, at, r, count, size) => { const [u, v] = around(y, z, count); return min(cut(d, drum(x - at, u - r, v, size * 1.5, 0.014, 0.003), 0.004), drum(x - at - 0.002, u - r, v, size, 0.012, 0.003)); };

const shaft = (x, y, z) => {
  let d = min(disc(x, y, z, -0.96, 0.22, 0.062, 0.008), disc(x, y, z, -0.7, 0.2, 0.078, 0.008), disc(x, y, z, -0.35, 0.3, 0.05, 0.006));
  return cut(d, box(x + 1.04, y - 0.062, z, 0.09, 0.016, 0.014, 0.006), 0.004);
};
const flange = (x, y, z) => {
  let d = join(disc(x, y, z, -0.7, 0.03, 0.36, 0.01), disc(x, y, z, -0.765, 0.06, 0.15, 0.016), 0.03);
  const [u, v] = around(y, z, 6, PI / 6);
  d = cut(d, max(hypot(u - 0.215, v) - 0.052, -1), 0.012);
  d = bolts(d, x, y, z, -0.728, 0.305, 12, 0.016);
  return cut(d, hypot(y, z) - 0.082, 0.004);
};
const gear = (cx, cy, cz, r, teeth, half) => (x, y, z) => {
  const q = y - cy, w = z - cz, rr = hypot(q, w), a = Math.atan2(w, q), tooth = smooth(-0.55, 0.55, cos(a * teeth) + 0.1);
  let d = max(rr - (r - 0.034 + 0.034 * tooth), abs(x - cx) - half) * 0.8;
  const [u, v] = around(q, w, 5);
  if (r > 0.2) d = cut(d, hypot(u - r * 0.54, v) - r * 0.17, 0.01);
  d = cut(d, max(rr - r * 0.8, -(rr - r * 0.34), -(abs(x - cx) - half + 0.014)), 0.008);
  return cut(d, rr - r * 0.16, 0.004);
};
const gears = (x, y, z) => min(gear(-0.5, 0, 0, 0.265, 26, 0.045)(x, y, z), gear(-0.5, 0.235, 0.255, 0.112, 11, 0.05)(x, y, z), gear(-0.385, 0.235, 0.255, 0.16, 16, 0.035)(x, y, z));
const housing = (x, y, z) => {
  const a = Math.atan2(z, y), r = hypot(y, z), oct = r * (1 - 0.03 * cos(a * 8)), wall = (o) => max(oct - 0.375 + o, abs(x + 0.14) - 0.215 + o * 0.5);
  let d = join(wall(0), disc(x, y, z, 0.06, 0.028, 0.395, 0.01), 0.02);
  d = join(d, box(x + 0.14, y - 0.35, z, 0.11, 0.07, 0.1, 0.02), 0.03);
  const [u, v] = around(y, z, 8, PI / 8);
  d = cut(d, box(x + 0.16, u - 0.375, v, 0.11, 0.022, 0.062, 0.016), 0.012);
  d = bolts(d, x, y, z, 0.09, 0.352, 8, 0.014);
  return cut(d, r - 0.3, 0.01);
};
const rotor = (x, y, z) => {
  const [u, v] = around(y, z, 24);
  let d = disc(x, y, z, 0.44, 0.26, 0.225, 0.012);
  d = cut(d, box(x - 0.44, u - 0.225, v, 0.3, 0.03, 0.008, 0.003), 0.003);
  return min(d, disc(x, y, z, 0.44, 0.4, 0.05, 0.006));
};
const body = (x, y, z) => {
  const r = hypot(y, z), [u, v] = around(y, z, 36), mid = smooth(0.39, 0.34, abs(x - 0.47));
  let d = disc(x, y, z, 0.47, 0.4, 0.325, 0.02);
  const fins = box(x - 0.47, u - 0.35, v, 0.345, 0.044, 0.0085, 0.005);
  d = join(d, fins + (1 - mid) * 0.02, 0.012);
  d = join(d, disc(x, y, z, 0.1, 0.03, 0.395, 0.01), 0.01);
  d = join(d, disc(x, y, z, 0.845, 0.028, 0.38, 0.01), 0.01);
  d = join(d, box(x - 0.46, y - 0.41, z, 0.17, 0.085, 0.14, 0.022), 0.012);
  d = groove(d, y - 0.455, 0.0045, abs(z) < 0.16 ? 0.01 : -1);
  return cut(d, r - 0.27, 0.01);
};
const fan = (x, y, z) => {
  const r = hypot(y, z), twist = (x - 0.95) * 4.2, [u, v] = around(y * cos(twist) - z * sin(twist), y * sin(twist) + z * cos(twist), 9);
  const blades = max(abs(v) - 0.008, abs(x - 0.95) - 0.045, r - 0.27, 0.06 - u) * 0.7;
  return join(blades, disc(x, y, z, 0.95, 0.055, 0.085, 0.016), 0.02);
};
const cover = (x, y, z) => {
  const r = hypot(y, z), dome = (o) => max(hypot(max(0, x - 0.93) * 1.9, r) - 0.378 + o, 0.885 - x);
  let d = cut(dome(0), dome(0.016), 0.004);
  const [u, v] = around(y, z, 24);
  d = cut(d, max(abs(v) - 0.0085, abs(u - 0.19) - 0.11, 0.98 - x), 0.005);
  return join(d, max(r - 0.055, abs(x - 1.118) - 0.012), 0.01);
};
const base = (x, y, z) => {
  const az = abs(z);
  let d = box(x - 0.12, y + 0.5, z, 0.62, 0.026, 0.36, 0.02);
  for (const c of [-0.18, 0.5]) d = join(d, both(box(x - c, y + 0.4, az - 0.18, 0.07, 0.12, 0.1, 0.02), 0.37 - hypot(y, z), 0.01), 0.03);
  for (const c of [-0.4, 0.64]) d = cut(d, max(hypot(x - c, az - 0.28) - 0.026, -1), 0.008);
  return d;
};

export default async function motor() {
  const all = (x, y, z) => min(flange(x, y, z), housing(x, y, z), body(x, y, z), base(x, y, z)), parts = {};
  const add = async (name, f, bounds, step, target, scene = f) => { parts[name] = shade(await sculpt(f, bounds, step, { target, error: 0.0009 }), scene, 0.2); };
  await add('shaft', shaft, [-1.2, -0.1, -0.1, -0.02, 0.1, 0.1], 0.0062, 3000);
  await add('flange', flange, [-0.84, -0.38, -0.38, -0.65, 0.38, 0.38], 0.0066, 8500);
  await add('gears', gears, [-0.57, -0.28, -0.28, -0.33, 0.42, 0.44], 0.0062, 10000);
  await add('housing', housing, [-0.38, -0.42, -0.42, 0.12, 0.45, 0.42], 0.0078, 10000, all);
  await add('rotor', rotor, [0.02, -0.24, -0.24, 0.86, 0.24, 0.24], 0.0062, 7000);
  await add('body', body, [0.05, -0.42, -0.42, 0.89, 0.52, 0.42], 0.0072, 18000, all);
  await add('fan', fan, [0.88, -0.29, -0.29, 1.03, 0.29, 0.29], 0.0058, 4500);
  await add('cover', cover, [0.87, -0.4, -0.4, 1.15, 0.4, 0.4], 0.0052, 12000);
  await add('base', base, [-0.54, -0.54, -0.4, 0.78, -0.24, 0.4], 0.008, 4000, all);
  return parts;
}
