/** Sculpting tools. Every shape is a function that returns the distance from a point to its surface, negative inside. */
export const { abs, min, max, sqrt, hypot, sin, cos, PI } = Math;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Union, cut and overlap with a soft edge of size k. */
export const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const both = (a, b, k) => -join(-a, -b, k);
export const cut = (a, b, k) => -join(-a, b, k);

export const ball = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
export const egg = (x, y, z, a, b, c) => {
  const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
/** A capsule whose two ends have different sizes. */
export const taper = (x, y, z, a, b, ra, rb) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t);
};
export const box = (x, y, z, a, b, c, r) => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
/** Cylinder along x, with rounded rims. */
export const drum = (x, y, z, r, half, round) => {
  const qx = hypot(y, z) - r + round, qy = abs(x) - half + round;
  return min(max(qx, qy), 0) + hypot(max(qx, 0), max(qy, 0)) - round;
};
export const ring = (x, y, z, r, t) => hypot(hypot(y, z) - r, x) - t;
/** Carves a rounded groove where |q| is near zero. */
export const groove = (d, q, width, depth) => cut(d, max(abs(q) - width, -(d + depth)), width * 0.9);
/** Turns a point around one axis. */
export const turn = (a, b, angle) => [a * cos(angle) - b * sin(angle), a * sin(angle) + b * cos(angle)];
