import * as T from "three";
import type { Part } from "../town/data";
import type { Point } from "./site";

/** One of the things in a heap: which part, where, and how it is turned and stretched around `pivot`. */
export interface Thing {
  part: string;
  at: Point;
  /** Around the upright axis, and after it a lean to its side. */
  turn?: number;
  tilt?: number;
  size?: number;
  /** Turned any way at all, instead of `turn` and `tilt`. */
  free?: T.Quaternion;
  /** How high it is next to what it was made as. */
  tall?: number;
  /** A point of the part itself that stays where it is. */
  pivot?: Point;
}

/** Everything that moves and shares a painting, in one mesh, so that it costs one draw however much there is of it. */
export class Heap {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #parts: Map<string, Part>;
  #room = 0;
  /** How many of the triangles are for whoever is near. After them come the fewer ones, for afar (model/forge-far.mjs). */
  #near = 0;
  #all = 0;

  constructor(parts: readonly Part[], material: T.ShaderMaterial) {
    this.#parts = new Map(parts.map((p) => [p.name, p]));
    this.mesh = new T.Mesh(new T.BufferGeometry(), material);
  }
  /** Lays these things out, instead of what lay there. */
  lay(things: readonly Thing[]) {
    const all = things.flatMap((t) => {
      const part = this.#parts.get(t.part);
      return part ? [{ t, part }] : [];
    });
    const n = all.reduce((s, { part }) => s + part.shade.length, 0);
    const k = all.reduce((s, { part }) => s + part.index.length + (part.thin ?? part.index).length, 0);
    const g = this.mesh.geometry;
    if (n > this.#room || (g.index?.count ?? 0) < k) {
      this.#room = Math.max(64, Math.ceil(n * 1.25));
      g.dispose();
      for (const [name, wide, kind] of [
        ["position", 3, Float32Array],
        ["uv", 2, Float32Array],
        ["shade", 1, Uint8Array],
      ] as const)
        g.setAttribute(name, new T.BufferAttribute(new kind(this.#room * wide), wide, name === "shade"));
      g.setIndex(new T.BufferAttribute(new Uint32Array(Math.max(192, Math.ceil(k * 1.25))), 1));
    }
    const at = g.getAttribute("position") as T.BufferAttribute;
    const uv = g.getAttribute("uv") as T.BufferAttribute;
    const shade = g.getAttribute("shade") as T.BufferAttribute;
    const index = g.index as T.BufferAttribute;
    const spot = new T.Vector3();
    let v = 0;
    let i = 0;
    for (const { t, part } of all) {
      const { turn = 0, tilt = 0, size = 1, tall = 1, pivot = [0, 0, 0] } = t;
      const [c, s, d, e] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
      const count = part.shade.length;
      for (let q = 0; q < count; q++) {
        const a = ((part.xyz[q * 3] ?? 0) - pivot[0]) * size;
        const h = ((part.xyz[q * 3 + 1] ?? 0) - pivot[1]) * size * tall;
        const b = ((part.xyz[q * 3 + 2] ?? 0) - pivot[2]) * size;
        if (t.free) {
          spot.set(a, h, b).applyQuaternion(t.free);
          at.setXYZ(
            v + q,
            t.at[0] + pivot[0] + spot.x,
            t.at[1] + pivot[1] + spot.y,
            t.at[2] + pivot[2] + spot.z,
          );
          continue;
        }
        const [x, y] = [a * d - h * e, a * e + h * d];
        at.setXYZ(
          v + q,
          t.at[0] + pivot[0] + x * c + b * s,
          t.at[1] + pivot[1] + y,
          t.at[2] + pivot[2] + b * c - x * s,
        );
      }
      (uv.array as Float32Array).set(part.uv, v * 2);
      (shade.array as Uint8Array).set(part.shade, v);
      for (const q of part.index) index.array[i++] = q + v;
      v += count;
    }
    this.#near = i;
    v = 0;
    for (const { part } of all) {
      for (const q of part.thin ?? part.index) index.array[i++] = q + v;
      v += part.shade.length;
    }
    this.#all = i;
    g.setDrawRange(0, this.#near);
    for (const a of [at, uv, shade, index]) a.needsUpdate = true;
    // Around what lies there now, and not what has only room in it: where one doesn't look nothing of it is drawn.
    const box = new T.Box3();
    for (let q = 0; q < v; q++) box.expandByPoint(spot.fromBufferAttribute(at, q));
    g.boundingSphere = box.getBoundingSphere(new T.Sphere());
    this.mesh.visible = i > 0;
  }
  /** From this far, in metres, the fewer triangles are enough. */
  seen(eye: T.Vector3, far: number) {
    const ball = this.mesh.geometry.boundingSphere;
    if (!ball) return;
    if (eye.distanceTo(ball.center) - ball.radius > far)
      this.mesh.geometry.setDrawRange(this.#near, this.#all - this.#near);
    else this.mesh.geometry.setDrawRange(0, this.#near);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
