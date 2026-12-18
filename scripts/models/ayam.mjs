/**
 * Ayam: a lean four-legged engineer in black satin and bare metal. One large lens for a face, two fins that
 * turn like ears, long legs that end on small pads, a fine jointed tail. It walks, crouches, sits and looks closely.
 * Units are metres. y is up, z is forward. Each part is built around its own joint.
 */
import { abs, ball, both, clamp, cos, cut, drum, egg, groove, hypot, join, max, min, mix, PI, ring, sin, smooth, taper } from './sdf.mjs';
import { loft, sculpt, shade } from './mesh.mjs';

/* Body, around its middle. */
const trunk = (x, y, z) => {
  const ax = abs(x);
  let d = egg(x, y - 0.012, z - 0.26, 0.146, 0.158, 0.28);
  d = join(d, taper(x, y, z, [0, 0.045, 0.12], [0, 0.055, -0.36], 0.118, 0.094), 0.12);
  d = join(d, egg(x, y - 0.03, z + 0.4, 0.128, 0.14, 0.2), 0.12);
  d = join(d, taper(ax, y, z, [0.055, 0.12, 0.3], [0.045, 0.115, 0.08], 0.066, 0.03), 0.07); // shoulder blades
  return join(d, taper(x, y, z, [0, 0.08, 0.4], [0, 0.185, 0.53], 0.092, 0.066), 0.1); // root of the neck
};
const hips = (_x, y, z) => min(hypot(y + 0.0, z - 0.27) - 0.088, hypot(y - 0.02, z + 0.4) - 0.08);
const wells = (x, y, z) => max(hips(x, y, z), 0.075 - abs(x));
const seam = (z) => -0.055 + 0.075 * smooth(0.15, -0.3, z) + 0.03 * smooth(0.3, 0.5, z);
const shell = (x, y, z) => {
  const ax = abs(x);
  let d = both(trunk(x, y, z), seam(z) - y, 0.014);
  d = cut(d, wells(x, y, z), 0.01);
  d = groove(d, x, 0.011, 0.012 * smooth(0.06, 0.1, y) * smooth(0.48, 0.42, z) - 0.002);
  d = groove(d, z - 0.085 + (y - 0.05) * 0.55, 0.0042, 0.011);
  d = groove(d, z + 0.2 - (y - 0.05) * 0.4, 0.0042, 0.011);
  for (let i = 0; i < 4; i++) { const c = -0.0 - i * 0.034; d = cut(d, max(taper(ax, y, z, [0.1, 0.05, c], [0.13, 0.105, c - 0.03], 0.0072, 0.0072), -1), 0.006); } // vents
  return cut(d, ball(x, y - 0.215, z - 0.565, 0.066), 0.016);
};
const belly = (x, y, z) => {
  let d = trunk(x, y, z) + 0.013;
  for (let i = 0; i < 12; i++) d = groove(d, z - 0.3 + i * 0.058, 0.0075, y < 0.0 ? 0.013 : -1);
  return cut(d, wells(x, y, z) + 0.01, 0.01);
};
const strip = (x, y, z) => both(trunk(x, y, z) + 0.0075, max(abs(x) - 0.0055, 0.07 - y, abs(z + 0.02) - 0.4), 0.003);

/* Head, around the top of the neck. */
const skull = (x, y, z) => {
  const ax = abs(x);
  let d = egg(x, y - 0.005, z - 0.075, 0.083, 0.076, 0.135);
  d = join(d, max(hypot(x, y - 0.002) - 0.073, abs(z - 0.14) - 0.062), 0.05); // housing of the lens
  d = join(d, taper(x, y, z, [0, 0.035, 0.0], [0, 0.065, -0.14], 0.055, 0.006), 0.07);
  d = join(d, taper(ax, y, z, [0.05, 0.056, 0.08], [0.0, 0.0795, 0.245], 0.026, 0.006), 0.035); // brow over the lens
  return join(d, taper(ax, y, z, [0.03, -0.055, 0.05], [0.0, -0.079, 0.2], 0.03, 0.009), 0.04); // jaw
};
const barrel = (x, y, z) => max(hypot(x, y - 0.002) - 0.061, 0.12 - z);
const headShell = (x, y, z) => {
  const ax = abs(x);
  let d = cut(skull(x, y, z), barrel(x, y, z), 0.005);
  d = groove(d, y - 0.03 + (z - 0.1) * 0.22, 0.0036, ax > 0.04 ? 0.009 : -1);
  d = groove(d, z - 0.03 - y * 0.35, 0.0036, 0.009);
  return cut(d, ball(x, y + 0.02, z + 0.035, 0.05), 0.016);
};
const bezel = (x, y, z) => { const r = hypot(x, y - 0.002); return both(abs(r - 0.0565) - 0.0042, abs(z - 0.183) - 0.016, 0.004); };
const lens = (x, y, z) => both(ball(x, y - 0.002, z - 0.122, 0.076), max(hypot(x, y - 0.002) - 0.0535, 0.14 - z), 0.004);

/* Legs. Each segment hangs down from its joint. */
export const LEG = { thigh: 0.4, shank: 0.4, foot: 0.17 };
const thighForm = (x, y, z) => join(taper(x * 1.25, y, z, [0, -0.02, 0.0], [0, -LEG.thigh, 0], 0.066, 0.034), egg(x * 1.25, y + 0.12, z - 0.012, 0.06, 0.14, 0.066), 0.05) * 0.85;
const thigh = (x, y, z) => {
  let d = cut(thighForm(x, y, z), hypot(y, z) - 0.05, 0.012);
  d = cut(d, hypot(y + LEG.thigh, z) - 0.044, 0.01);
  d = groove(d, z + 0.02 + (y + 0.1) * 0.12, 0.0042, 0.01);
  return groove(d, y + 0.285, 0.004, 0.009);
};
const thighCore = (x, y, z) => taper(x, y, z, [0, 0, 0], [0, -LEG.thigh, 0], 0.03, 0.02);
const shankForm = (x, y, z) => join(taper(x, y, z, [0, 0, 0], [0, -LEG.shank, 0], 0.031, 0.0165), egg(x, y + 0.09, z + 0.016, 0.026, 0.1, 0.03), 0.04);
const shank = (x, y, z) => {
  let d = cut(shankForm(x, y, z), hypot(y, z) - 0.042, 0.01);
  d = cut(d, hypot(y + LEG.shank, z) - 0.027, 0.008);
  return groove(d, abs(x) - 0.0, 0.0036, z > 0 ? 0.007 : -1);
};
const shankCore = (x, y, z) => taper(x, y, z, [0, 0, 0], [0, -LEG.shank, 0], 0.017, 0.011);
const foot = (x, y, z) => groove(taper(x, y, z, [0, 0, 0], [0, -LEG.foot + 0.018, 0], 0.0175, 0.0135), y + 0.05, 0.0036, 0.005);
/** The pad stays flat on the floor, whatever the leg does. */
const pad = (x, y, z) => {
  let d = join(egg(x, y - 0.012, z - 0.012, 0.034, 0.02, 0.052), ball(x, y - 0.02, z, 0.017), 0.02);
  d = both(d, -y, 0.006);
  return groove(d, y - 0.009, 0.003, 0.004);
};
const hub = (r, half, light) => (x, y, z) => {
  let d = drum(x, y, z, r, half, 0.006);
  d = cut(d, ring(abs(x) - half, y, z, r * 0.62, light ? 0.0055 : 0.004), 0.002);
  return cut(d, drum(abs(x) - half, y, z, r * 0.3, 0.005, 0.001), 0.002);
};

const leg = (x, y, z) => min(thighForm(x, y, z), shankForm(x, y + LEG.thigh, z));

export default async function ayam() {
  const parts = {};
  const add = async (name, f, scene, bounds, step, opts) => { parts[name] = shade(await sculpt(f, bounds, step, { error: 0.0007, ...opts }), scene, 0.22); };
  await add('shell', shell, trunk, [-0.2, -0.1, -0.64, 0.2, 0.32, 0.66], 0.0042, { target: 22000 });
  await add('belly', belly, trunk, [-0.2, -0.22, -0.64, 0.2, 0.32, 0.66], 0.0058, { target: 9000 });
  await add('strip', strip, () => 1, [-0.02, 0.05, -0.46, 0.02, 0.24, 0.44], 0.0028, { target: 1800 });
  const face = (x, y, z) => min(headShell(x, y, z), bezel(x, y, z));
  await add('head', headShell, face, [-0.11, -0.11, -0.17, 0.11, 0.12, 0.27], 0.003, { target: 18000 });
  await add('bezel', bezel, face, [-0.07, -0.07, 0.15, 0.07, 0.07, 0.21], 0.0018, { target: 5000 });
  await add('lens', lens, () => 1, [-0.064, -0.064, 0.13, 0.064, 0.064, 0.21], 0.0026, { target: 2600 });
  await add('thigh', thigh, leg, [-0.08, -0.42, -0.1, 0.08, 0.08, 0.1], 0.0038, { target: 5600 });
  await add('thighCore', thighCore, thighForm, [-0.04, -0.44, -0.04, 0.04, 0.04, 0.04], 0.0044, { target: 1200 });
  await add('shank', shank, leg, [-0.05, -0.43, -0.07, 0.05, 0.05, 0.06], 0.0032, { target: 4200 });
  await add('shankCore', shankCore, shankForm, [-0.03, -0.43, -0.03, 0.03, 0.03, 0.03], 0.004, { target: 900 });
  await add('foot', foot, foot, [-0.05, -0.19, -0.05, 0.05, 0.03, 0.09], 0.003, { target: 4000 });
  await add('pad', pad, pad, [-0.05, -0.01, -0.06, 0.05, 0.05, 0.08], 0.0028, { target: 3000 });
  await add('hub', hub(0.068, 0.05, true), hub(0.068, 0.05, true), [-0.07, -0.08, -0.08, 0.07, 0.08, 0.08], 0.0028, { target: 3800 });
  await add('knee', hub(0.037, 0.033, true), hub(0.037, 0.033, true), [-0.05, -0.05, -0.05, 0.05, 0.05, 0.05], 0.0022, { target: 2600 });
  await add('ankle', hub(0.0225, 0.023, false), hub(0.0225, 0.023, false), [-0.035, -0.035, -0.035, 0.035, 0.035, 0.035], 0.0018, { target: 2400 });

  /* Ear fins and tail pieces are swept surfaces. */
  const earWidth = (u) => 0.04 * Math.pow(sin(PI * Math.pow(clamp(u * 0.97 + 0.03), 0.55)), 0.7) + 0.0012;
  const ear = (side) => (u, v) => { const s = v * 2 - 1, w = earWidth(u); return [s * w + 0.03 * u * u, u * 0.165, -0.05 * u * u - 0.026 * (1 - s * s) * (w / 0.04) + side * (0.0042 * Math.pow(1 - s * s, 0.6) * (1 - u * 0.5) + 0.0005)]; };
  for (const [name, side] of [['earFront', 1], ['earBack', -1]]) {
    const m = loft(side < 0 ? ear(-1) : (u, v) => ear(1)(u, 1 - v), 26, 12, { closed: false });
    m.ao = Float32Array.from({ length: m.position.length / 3 }, (_, i) => 0.45 + 0.55 * smooth(0, 0.08, m.position[i * 3 + 1]));
    parts[name] = m;
  }
  const tail = loft((u, v) => { const a = v * PI * 2, r = 0.02 * (0.72 + 0.28 * sin(PI * Math.pow(u, 0.7))) * mix(1, 0.86, u) * smooth(-0.04, 0.06, u) * smooth(1.04, 0.95, u) + 0.0004; return [cos(-a) * r, sin(-a) * r, -u * 0.094]; }, 18, 18);
  tail.ao = new Float32Array(tail.position.length / 3).fill(0.9);
  parts.tail = tail;
  return parts;
}
