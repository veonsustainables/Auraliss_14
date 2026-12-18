/** Helpers for machines: every part has its own light, so one can be picked out of many. */
import { BufferAttribute, Color, Group, Mesh, type BufferGeometry, type MeshPhysicalMaterialParameters, type Texture } from 'three';
import { glowColor, surface, type Surroundings } from '../robots/materials';
import type { Model } from '../robots/models';

const FINISH: Record<'white' | 'black' | 'steel' | 'dark', MeshPhysicalMaterialParameters> = {
  white: { color: new Color(0.9, 0.92, 0.92), roughness: 0.36, clearcoat: 0.9, clearcoatRoughness: 0.12 },
  black: { color: new Color(0.085, 0.092, 0.092), roughness: 0.46, metalness: 0.9, clearcoat: 0.4, clearcoatRoughness: 0.2 },
  steel: { color: new Color(0.56, 0.58, 0.58), roughness: 0.26, metalness: 1 },
  dark: { color: new Color(0.014, 0.015, 0.015), roughness: 0.6, metalness: 0.3 },
};
export type Finish = keyof typeof FINISH;

/** `uScan` is a sheet of light across the machine, in metres from its middle as seen on screen. */
export const partLight = () => ({ uHot: { value: 0 }, uScan: { value: -9 }, uSpot: { value: 0 }, uSplit: { value: 0 } });
export type PartLight = ReturnType<typeof partLight>;

export function finish(kind: Finish, around: Surroundings, env: Texture, light: PartLight) {
  return surface(around, env, FINISH[kind], {
    uniforms: light,
    declare: 'uniform float uHot, uScan, uSpot, uSplit;',
    glow: `
      if (uSplit > 0.5 && vAcross - uSpot - uScan > 0.0) discard;
      float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.4);
      glow = ${glowColor(2.4)} * edge * uHot;
      float sheet = abs(vAcross - uSpot - uScan);
      glow += ${glowColor(7)} * exp(-sheet * sheet * 5200.0) + ${glowColor(0.5)} * exp(-sheet * 16.0) * step(-8.0, uScan);`,
  });
}

export function addPart(model: Model, name: string, kind: Finish, around: Surroundings, env: Texture, parent: Group) {
  const part = model[name]!, light = partLight(), mesh = new Mesh(part.geometry, finish(kind, around, env, light)), group = new Group();
  mesh.scale.setScalar(part.size);
  mesh.frustumCulled = false;
  group.add(mesh);
  parent.add(group);
  return { group, mesh, light };
}
export type MachinePart = ReturnType<typeof addPart>;

/** Plain shapes need the same shading value the sculpted parts carry. */
export function openTo<T extends BufferGeometry>(geometry: T, value = 1) {
  geometry.setAttribute('aOpen', new BufferAttribute(new Float32Array(geometry.attributes.position!.count).fill(value), 1));
  return geometry;
}
