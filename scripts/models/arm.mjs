/** An industrial arm in the same family as the robots: white castings, dark joints. Each part is built around the joint it turns on. */
import { abs, box, cut, drum, groove, hypot, join, max, min, ring, taper } from './sdf.mjs';
import { sculpt, shade } from './mesh.mjs';

export const ARM = { shoulder: 0.5, boom: 0.86, fore: 0.74, hand: 0.2 };
const upright = (x, y, z, r, half, round) => drum(y, x, z, r, half, round);

const foot = (x, y, z) => {
  let d = join(upright(x, y - 0.045, z, 0.31, 0.045, 0.014), upright(x, y - 0.13, z, 0.215, 0.06, 0.016), 0.04);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; d = min(cut(d, upright(x - Math.cos(a) * 0.265, y - 0.09, z - Math.sin(a) * 0.265, 0.026, 0.012, 0.003), 0.004), upright(x - Math.cos(a) * 0.265, y - 0.088, z - Math.sin(a) * 0.265, 0.017, 0.014, 0.003)); }
  return groove(d, y - 0.125, 0.005, 0.012);
};
/* Turns around y. The shoulder joint sits at its top. */
const turret = (x, y, z) => {
  let d = upright(x, y - 0.26, z, 0.195, 0.06, 0.03);
  d = join(d, taper(abs(x), y, z, [0.05, 0.28, -0.01], [0.1, 0.5, 0], 0.135, 0.12), 0.08);
  d = cut(d, max(abs(x) - 0.088, 0.36 - y), 0.02);
  d = cut(d, drum(abs(x) - 0.235, y - 0.5, z, 0.09, 0.03, 0.006), 0.008);
  return groove(d, y - 0.335, 0.0045, 0.011);
};
const pivot = (r, half) => (x, y, z) => { let d = drum(x, y, z, r, half, 0.01); d = cut(d, ring(abs(x) - half, y, z, r * 0.66, 0.0075), 0.003); return cut(d, drum(abs(x) - half, y, z, r * 0.34, 0.01, 0.002), 0.004); };
const boomForm = (x, y, z) => join(taper(x * 1.2, y, z, [0, 0, 0], [0, ARM.boom, 0], 0.115, 0.082) * 0.85, taper(x * 1.2, y, z, [0, 0.12, -0.045], [0, 0.6, -0.03], 0.075, 0.05) * 0.85, 0.06);
const boom = (x, y, z) => {
  let d = cut(boomForm(x, y, z), max(abs(x) - 0.06, hypot(y - ARM.boom, z) - 0.115), 0.012);
  d = cut(d, box(abs(x) - 0.098, y - 0.42, z - 0.005, 0.016, 0.2, 0.034, 0.014), 0.012);
  d = groove(d, y - 0.16, 0.0045, 0.01);
  return groove(d, y - 0.68, 0.0045, 0.01);
};
const foreForm = (x, y, z) => join(join(drum(x, y, z, 0.092, 0.055, 0.02), taper(x, y, z, [0, 0.1, -0.02], [0, 0.26, -0.01], 0.085, 0.072), 0.06), taper(x, y, z, [0, 0.24, -0.008], [0, ARM.fore - 0.06, 0], 0.062, 0.045), 0.04);
const fore = (x, y, z) => {
  let d = foreForm(x, y, z);
  d = groove(d, y - 0.27, 0.005, 0.012);
  d = groove(d, y - 0.6, 0.0045, 0.009);
  return cut(d, box(x, y - 0.17, z + 0.1, 0.034, 0.07, 0.016, 0.01), 0.01);
};
const wrist = (x, y, z) => {
  let d = join(drum(x, y, z, 0.052, 0.05, 0.014), upright(x, y - 0.07, z, 0.044, 0.05, 0.01), 0.02);
  d = join(d, upright(x, y - 0.135, z, 0.056, 0.016, 0.005), 0.006);
  d = join(d, box(x, y - 0.168, z, 0.085, 0.02, 0.036, 0.008), 0.004);
  return groove(d, y - 0.1, 0.0035, 0.007);
};
const finger = (x, y, z) => {
  let d = join(box(x, y - 0.03, z, 0.012, 0.04, 0.024, 0.006), taper(x, y, z, [0.004, 0.05, 0], [-0.016, 0.125, 0], 0.014, 0.0085), 0.012);
  return cut(d, box(x + 0.024, y - 0.112, z, 0.006, 0.022, 0.04, 0.003), 0.002);
};
const lamp = (x, y, z) => upright(x, y - 0.194, z, 0.016, 0.006, 0.002);

export default async function arm() {
  const parts = {}, add = async (name, f, bounds, step, target, scene = f) => { parts[name] = shade(await sculpt(f, bounds, step, { target, error: 0.0009 }), scene, 0.24); };
  const tower = (x, y, z) => min(foot(x, y, z), turret(x, y, z));
  await add('foot', foot, [-0.33, -0.01, -0.33, 0.33, 0.22, 0.33], 0.0066, 11000, tower);
  await add('turret', turret, [-0.26, 0.18, -0.22, 0.26, 0.64, 0.22], 0.0064, 12000, tower);
  await add('shoulder', pivot(0.085, 0.246), [-0.27, -0.1, -0.1, 0.27, 0.1, 0.1], 0.0056, 7000);
  await add('boom', boom, [-0.13, -0.14, -0.17, 0.13, 0.98, 0.14], 0.0062, 14000, boomForm);
  await add('elbow', pivot(0.07, 0.094), [-0.12, -0.09, -0.09, 0.12, 0.09, 0.09], 0.0046, 5000);
  await add('fore', fore, [-0.11, -0.11, -0.13, 0.11, 0.75, 0.11], 0.0056, 12000, foreForm);
  await add('wrist', wrist, [-0.1, -0.07, -0.07, 0.1, 0.2, 0.07], 0.004, 8000);
  await add('finger', finger, [-0.04, -0.02, -0.03, 0.03, 0.15, 0.03], 0.0034, 2400);
  await add('lamp', lamp, [-0.025, 0.18, -0.025, 0.025, 0.21, 0.025], 0.002, 900);
  return parts;
}
