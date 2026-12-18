/**
 * Builds the 3D models into public/models/.   node scripts/models/build.mjs [name]
 * Positions, normals and shading are rounded, packed with meshoptimizer and the file is compressed, so a whole robot is under a megabyte.
 */
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const only = process.argv[2];
mkdirSync('public/models', { recursive: true });
await MeshoptEncoder.ready;

for (const name of ['zyren', 'ayam', 'motor', 'arm']) {
  if ((only && only !== name) || !existsSync(`scripts/models/${name}.mjs`)) continue;
  const t = Date.now(), parts = await (await import(`./${name}.mjs`)).default();
  const head = {}, chunks = [];
  let offset = 0, triangles = 0;
  const push = (array) => { const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (b.length % 4)) % 4, at = offset; chunks.push(b, Buffer.alloc(pad)); offset += b.length + pad; return at; };
  for (const [part, mesh] of Object.entries(parts)) {
    // Points are put in the order the triangles use them, which packs far better.
    const [remap, unique] = MeshoptEncoder.reorderMesh(mesh.index, true, true), source = new Uint32Array(unique);
    remap.forEach((to, from) => { if (to !== 0xffffffff) source[to] = from; });
    const count = unique;
    const size = mesh.position.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    // 14 bits over a part of half a metre is a thirtieth of a millimetre.
    const p = new Int16Array(count * 4), n = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) {
      const v = source[i];
      for (let k = 0; k < 3; k++) { p[i * 4 + k] = Math.round((mesh.position[v * 3 + k] / size) * 8191) * 4; n[i * 4 + k] = Math.round(mesh.normal[v * 3 + k] * 127); }
      p[i * 4 + 3] = Math.round(mesh.ao[v] * 63) * 520;
    }
    const wide = count > 65535, index = mesh.index, bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const packed = [MeshoptEncoder.encodeVertexBuffer(bytes(p), count, 8), MeshoptEncoder.encodeVertexBuffer(bytes(n), count, 4), MeshoptEncoder.encodeIndexBuffer(bytes(wide ? index : new Uint16Array(index)), index.length, wide ? 4 : 2)];
    head[part] = { count, size: size * (32767 / 32764), indices: index.length, wide, at: packed.map((a) => [push(a), a.byteLength]) };
    triangles += index.length / 3;
    if (mesh.position.some(Number.isNaN) || mesh.normal.some(Number.isNaN)) throw new Error(`${name}.${part} has broken points`);
    console.log(`  ${name}.${part}: ${index.length / 3} triangles`);
  }
  let json = Buffer.from(JSON.stringify(head));
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(json.length);
  const file = gzipSync(Buffer.concat([size, json, ...chunks]), { level: 9 });
  writeFileSync(`public/models/${name}.bin`, file);
  console.log(`${name}: ${triangles} triangles, ${(file.length / 1024).toFixed(0)} KB, ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
