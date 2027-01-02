import * as T from "three";
import { unpack } from "../street/load";

type Head = { parts: { name: string; at: [number[], number[]]; on: [number[], number[]] }[] };
/** One shape of a file that holds several (model/mine/mouth.py), with its true measures, and which way each of its points looks. */
export function shapeFrom(file: ArrayBuffer, name: string): T.BufferGeometry {
  const blob = unpack(file);
  const { parts } = blob.place as Head;
  const find = (n: string) => {
    const i = parts.findIndex((p) => p.name === n);
    const part = parts[i];
    if (!part) throw new Error(`There is no ${n} in it`);
    return { i, part };
  };
  const real = (key: string, [low, step]: [number[], number[]]) => {
    const n = low.length;
    return Float32Array.from(
      blob[key] as Uint16Array,
      (v, k) => (low[k % n] as number) + v * (step[k % n] as number),
    );
  };
  const [it, way] = [find(name), find(`${name}-way`)];
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(real(`P${it.i}`, it.part.at), 3));
  g.setAttribute("normal", new T.BufferAttribute(real(`P${way.i}`, way.part.at), 3));
  g.setAttribute("uv", new T.BufferAttribute(real(`U${it.i}`, it.part.on), 2));
  g.setAttribute("shade", new T.BufferAttribute(blob[`S${it.i}`] as Uint8Array, 1, true));
  g.setIndex(new T.BufferAttribute(blob[`I${it.i}`] as Uint16Array, 1));
  return g;
}
/** The same shape for whoever is far away, with fewer triangles on the same points (model/mine/far.mjs). */
export function farOf(near: T.BufferGeometry, file: ArrayBuffer, name: string): T.BufferGeometry {
  const blob = unpack(file);
  const i = (blob.place as Head).parts.findIndex((p) => p.name === name);
  const few = blob[`F${i}`] as Uint16Array | undefined;
  if (!few) throw new Error(`Nothing of ${name} is made for afar`);
  const g = new T.BufferGeometry();
  for (const [key, all] of Object.entries(near.attributes)) g.setAttribute(key, all);
  return g.setIndex(new T.BufferAttribute(few, 1));
}
