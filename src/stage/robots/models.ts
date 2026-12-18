import { link } from '../../lib/link';
/** Loads the models built by scripts/models/build.mjs. Each one is a set of named parts in a single file. */
import { BufferAttribute, BufferGeometry, InterleavedBuffer, InterleavedBufferAttribute, Sphere, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface Part { geometry: BufferGeometry; size: number }
export type Model = Record<string, Part>;
interface Entry { count: number; size: number; indices: number; wide: boolean; at: [number, number][] }

const cache = new Map<string, Promise<Model>>();

export function loadModel(name: string) {
  let model = cache.get(name);
  if (!model) cache.set(name, (model = read(name)));
  return model;
}

async function read(name: string): Promise<Model> {
  const [response] = await Promise.all([fetch(link(`/models/${name}.bin`)), MeshoptDecoder.ready]);
  if (!response.ok) throw new Error(`Missing model: ${name}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // The files are gzipped. A server may already have unpacked one on the way.
  const packed = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const file = packed ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : bytes.buffer;
  const length = new DataView(file).getUint32(0, true), base = 4 + length;
  const head: Record<string, Entry> = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length)));
  const model: Model = {};
  for (const [part, e] of Object.entries(head)) {
    const geometry = new BufferGeometry();
    const piece = (k: number) => new Uint8Array(file, base + e.at[k]![0], e.at[k]![1]);
    const p = new Int16Array(e.count * 4), n = new Int8Array(e.count * 4), index = e.wide ? new Uint32Array(e.indices) : new Uint16Array(e.indices);
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(p.buffer), e.count, 8, piece(0));
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(n.buffer), e.count, 4, piece(1));
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), e.indices, e.wide ? 4 : 2, piece(2));
    // Four numbers per point: x, y, z and how open the point is to light.
    const points = new InterleavedBuffer(p, 4), normals = new InterleavedBuffer(n, 4);
    geometry.setAttribute('position', new InterleavedBufferAttribute(points, 3, 0, true));
    geometry.setAttribute('aOpen', new InterleavedBufferAttribute(points, 1, 3, true));
    geometry.setAttribute('normal', new InterleavedBufferAttribute(normals, 3, 0, true));
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.boundingSphere = new Sphere(new Vector3(), 1.75);
    model[part] = { geometry, size: e.size };
  }
  return model;
}
