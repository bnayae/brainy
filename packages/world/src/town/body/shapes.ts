import * as T from "three";
import type { Blob3D } from "../../street/load";
import type { DaySun } from "../data";

type Three = [number, number, number];
/** What the file of the hall says beside its shapes: written by packages/world/model/body/hall.mjs. */
export interface BodyData {
  /** `ink`: how much of the index has ink around it. That comes first in it. */
  groups: { name: string; ink: number; points: number; index: number; low: Three; size: Three }[];
  /** How many points of light lie on the floor, and on which part of it: from x, to x, from z, to z. */
  floor: { wide: number; deep: number; area: [number, number, number, number] };
  /** The plate of bronze in the floor: its middle, and from there to its edge. */
  square: { at: [x: number, z: number]; r: number };
  /** The middle of the heart, and the foot of the strand of DNA. */
  heart: Three;
  helix: Three;
  /** The round window over the heart: x, height, z, and how far it reaches. */
  window: [x: number, y: number, z: number, r: number];
  /** Where the small flames burn, and the niche with the white cell. */
  fires: Three[];
  cell: Three;
  /** How many dots each side of the map of the bones in the plate has, and their names from 1 on. */
  plate: { side: number; names: string[] };
  /** The sun of the place. */
  sun: DaySun;
}

/** Puts numbers back as they were before model/body/pack.mjs made them small. */
export function loose<V extends Uint8Array | Uint16Array | Uint32Array>(
  small: Uint8Array,
  out: V,
  each: number,
): V {
  const bytes = out.BYTES_PER_ELEMENT;
  const many = out.length / each;
  for (let k = 0; k < each; k++)
    for (let i = 0, last = 0; i < many; i++) {
      for (let b = 0; b < bytes; b++) last += (small[(k * bytes + b) * many + i] as number) * 2 ** (8 * b);
      out[i * each + k] = last;
      last = out[i * each + k] as number;
    }
  return out;
}

/** Every group of the file as a shape for the graphics card. Twenty bytes for each point. */
export function shapesOf(blob: Blob3D): Map<string, T.BufferGeometry> {
  const { groups } = blob as unknown as BodyData;
  return new Map(
    groups.map(({ name, points, index, ink: inked, low, size }, i) => {
      const from = (k: string) => blob[`${k}${i}`] as Uint8Array;
      const look = loose(from("N"), new Uint8Array(points * 4), 4);
      const ink = loose(from("K"), new Uint8Array(points * 4), 4);
      for (let k = 0; k < ink.length; k++)
        ink[k] = (ink[k] as number) + (k % 4 === 3 ? 0 : (look[k] as number));
      const g = new T.BufferGeometry();
      const give = (k: string, v: T.TypedArray) => g.setAttribute(k, new T.BufferAttribute(v, 4, true));
      give("spot", loose(from("P"), new Uint16Array(points * 4), 4));
      give("look", new Int8Array(look.buffer));
      give("ink", new Int8Array(ink.buffer));
      give("tint", loose(from("C"), new Uint8Array(points * 4), 4));
      const list = points > 65535 ? new Uint32Array(index) : new Uint16Array(index);
      g.setIndex(new T.BufferAttribute(loose(from("I"), list, 3), 1));
      const half = new T.Vector3(...size).multiplyScalar(0.5);
      g.boundingSphere = new T.Sphere(half.clone().add(new T.Vector3(...low)), half.length() + 0.1);
      g.userData = { low: new T.Vector3(...low), size: new T.Vector3(...size), inked };
      return [name, g];
    }),
  );
}

/** What of a shape has ink around it: the same points, and only those triangles. */
export function inkedOf(shape: T.BufferGeometry): T.BufferGeometry {
  const g = new T.BufferGeometry();
  for (const [name, points] of Object.entries(shape.attributes)) g.setAttribute(name, points);
  g.setIndex(shape.index);
  g.setDrawRange(0, shape.userData.inked);
  g.boundingSphere = shape.boundingSphere;
  g.userData = shape.userData;
  return g;
}
