/** Turns a sculpted shape into triangles: surface nets, then snapped to the true surface, shaded, and simplified. */
import { MeshoptSimplifier } from 'meshoptimizer';

const normalAt = (f, x, y, z, e) => {
  const nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
};

export async function sculpt(f, [x0, y0, z0, x1, y1, z1], step, { target = 9000, error = 0.0016 } = {}) {
  const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1;
  const grid = new Float32Array(nx * ny * nz);
  for (let k = 0, o = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) grid[o] = f(x0 + i * step, y0 + j * step, z0 + k * step);
  const at = (i, j, k) => grid[i + nx * (j + ny * k)];
  const ids = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    const c = [at(i, j, k), at(i + 1, j, k), at(i, j + 1, k), at(i + 1, j + 1, k), at(i, j, k + 1), at(i + 1, j, k + 1), at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1)];
    for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) {
      const b = a | (1 << axis);
      if (b === a || c[a] < 0 === c[b] < 0) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + (axis === 0 ? t : 0); sy += ((a >> 1) & 1) + (axis === 1 ? t : 0); sz += ((a >> 2) & 1) + (axis === 2 ? t : 0); n++;
    }
    if (!n) continue;
    ids[i + nx * (j + ny * k)] = pos.length / 3;
    pos.push(x0 + (i + sx / n) * step, y0 + (j + sy / n) * step, z0 + (k + sz / n) * step);
  }
  const id = (i, j, k) => ids[i + nx * (j + ny * k)];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = at(i, j, k) < 0;
    if (s !== at(i + 1, j, k) < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j - 1, k), id(i, j, k), !s);
    if (s !== at(i, j + 1, k) < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k - 1), id(i, j, k), !s);
    if (s !== at(i, j, k + 1) < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i - 1, j, k), id(i, j, k), !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(pos.length), e = step * 0.22;
  for (let v = 0; v < P.length; v += 3) {
    for (let it = 0; it < 4; it++) {
      const d = f(P[v], P[v + 1], P[v + 2]);
      if (Math.abs(d) < 1e-5) break;
      const n = normalAt(f, P[v], P[v + 1], P[v + 2], e), m = Math.max(-step * 0.6, Math.min(step * 0.6, d));
      P[v] -= n[0] * m; P[v + 1] -= n[1] * m; P[v + 2] -= n[2] * m;
    }
    N.set(normalAt(f, P[v], P[v + 1], P[v + 2], step * 0.4), v);
  }
  return reduce({ position: P, normal: N, index: new Uint32Array(idx) }, target, error);
}

export async function reduce(mesh, target, error) {
  await MeshoptSimplifier.ready;
  let { index } = mesh;
  if (index.length / 3 > target) {
    const weights = [0.35, 0.35, 0.35];
    [index] = MeshoptSimplifier.simplifyWithAttributes(index, mesh.position, 3, mesh.normal, 3, weights, null, target * 3, error, ['ErrorAbsolute']);
  }
  const map = new Map(), P = [], N = [], I = new Uint32Array(index.length);
  index.forEach((v, i) => {
    if (!map.has(v)) { map.set(v, P.length / 3); P.push(mesh.position[v * 3], mesh.position[v * 3 + 1], mesh.position[v * 3 + 2]); N.push(mesh.normal[v * 3], mesh.normal[v * 3 + 1], mesh.normal[v * 3 + 2]); }
    I[i] = map.get(v);
  });
  return { position: new Float32Array(P), normal: new Float32Array(N), index: I };
}

/** A surface swept through sections. at(u, v) gives a point; u runs along, v around. */
export function loft(at, nu, nv, { closed = true } = {}) {
  const P = [], N = [], I = [], cols = closed ? nv : nv + 1;
  const e = 1e-3, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (let i = 0; i <= nu; i++) for (let j = 0; j < cols; j++) {
    const u = i / nu, v = j / nv, p = at(u, v), uc = Math.min(1 - e * 8, Math.max(e * 8, u)), vc = closed ? v : Math.min(1 - e * 3, Math.max(e * 3, v));
    const du = sub(at(uc + e, vc), at(uc - e, vc)), dv = sub(at(uc, vc + e), at(uc, vc - e));
    const n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]], l = Math.hypot(...n) || 1;
    P.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
    I.push(a, c, b, b, c, d);
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), index: new Uint32Array(I) };
}

/** Soft shadow where parts meet, measured once and stored with each point. */
export function shade(mesh, scene, reach = 0.34) {
  const dirs = [], count = 18;
  for (let i = 0; i < count; i++) { const z = 1 - (i + 0.5) / count, r = Math.sqrt(1 - z * z), a = i * 2.39996; dirs.push([Math.cos(a) * r, Math.sin(a) * r, z]); }
  const ao = new Float32Array(mesh.position.length / 3);
  for (let v = 0; v < ao.length; v++) {
    const [px, py, pz] = mesh.position.subarray(v * 3, v * 3 + 3), [nx, ny, nz] = mesh.normal.subarray(v * 3, v * 3 + 3);
    const s = nz < 0 ? -1 : 1, a = -1 / (s + nz), b = nx * ny * a, t = [1 + s * nx * nx * a, s * b, -s * nx], q = [b, s + ny * ny * a, -ny];
    let open = 0, total = 0;
    for (const d of dirs) {
      const dx = t[0] * d[0] + q[0] * d[1] + nx * d[2], dy = t[1] * d[0] + q[1] * d[1] + ny * d[2], dz = t[2] * d[0] + q[2] * d[1] + nz * d[2];
      let clear = 1;
      for (let m = 0.02; m < reach; m *= 1.9) clear = Math.min(clear, Math.max(0, scene(px + nx * 0.006 + dx * m, py + ny * 0.006 + dy * m, pz + nz * 0.006 + dz * m) / (m * 0.75)));
      open += clear * d[2]; total += d[2];
    }
    ao[v] = Math.min(1, open / total);
  }
  mesh.ao = ao;
  return mesh;
}
