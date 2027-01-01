import * as T from "three";
import type { Part } from "../data";
import type { Stage } from "../live";
import type { Hue } from "./paint";

/** Where a thing stands: the point under it, which way it looks, and how large it is. */
export interface Stand {
  x: number;
  y: number;
  z: number;
  turn?: number;
  size?: number;
}
export interface Way {
  /** How long it waits before it goes, and how long it is on its way, in seconds. */
  after?: number;
  long?: number;
  /** How high it jumps on its way. */
  high?: number;
}
interface One {
  from: Required<Stand>;
  now: Required<Stand>;
  to: Required<Stand>;
  time: number;
  long: number;
  high: number;
  lit: [number, number, number, number];
  glow: [number, number, number, number];
}
const nowhere = (): Required<Stand> => ({ x: 0, y: 0, z: 0, turn: 0, size: 0 });
const same = (a: Required<Stand>, b: Required<Stand>) =>
  a.x === b.x && a.y === b.y && a.z === b.z && a.turn === b.turn && a.size === b.size;
const ease = (k: number) => k * k * (3 - 2 * k);

/** Only those pieces of a part that `keep` says yes to, such as a cart without what lies on it. */
function indexOf({ xyz, index }: Part, keep?: (low: T.Vector3, high: T.Vector3) => boolean) {
  if (!keep) return index;
  // Corners in the same place belong together, although the painting is cut there.
  const ids = new Map<string, number>();
  const id = Array.from({ length: xyz.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((a) => Math.round((xyz[i * 3 + a] ?? 0) * 200)).join();
    const at = ids.get(key) ?? ids.size;
    ids.set(key, at);
    return at;
  });
  const up = Array.from({ length: ids.size }, (_, i) => i);
  const top = (a: number): number => {
    let t = a;
    while (up[t] !== t) t = up[t] = up[up[t] ?? t] ?? t;
    return t;
  };
  for (let i = 0; i < index.length; i += 3) {
    const [a = 0, b = 0, c = 0] = [0, 1, 2].map((k) => top(id[index[i + k] ?? 0] ?? 0));
    up[b] = a;
    up[top(c)] = top(a);
  }
  const boxes = new Map<number, T.Box3>();
  const point = new T.Vector3();
  index.forEach((v) => {
    const g = top(id[v] ?? 0);
    const box = boxes.get(g) ?? new T.Box3();
    boxes.set(g, box.expandByPoint(point.fromArray(xyz, v * 3)));
  });
  const stays = new Map([...boxes].map(([g, { min, max }]) => [g, keep(min, max)]));
  return index.filter((_, i) => stays.get(top(id[index[i - (i % 3)] ?? 0] ?? 0)));
}
export function shapeOf(part: Part, keep?: (low: T.Vector3, high: T.Vector3) => boolean): T.BufferGeometry {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(part.xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(part.uv, 2));
  g.setAttribute("shade", new T.BufferAttribute(part.shade, 1, true));
  g.setIndex(new T.BufferAttribute(indexOf(part, keep), 1));
  return g;
}
/** The same, for a flat picture: where nothing keeps the light away. */
export function flat(wide: number, high: number): T.BufferGeometry {
  const g = new T.PlaneGeometry(wide, high);
  g.setAttribute("shade", new T.Float32BufferAttribute([1, 1, 1, 1], 1));
  return g;
}

const m4 = new T.Matrix4();
const turn = new T.Quaternion();
const up = new T.Vector3(0, 1, 0);
const at = new T.Vector3();
const size = new T.Vector3();

/** Many of one thing, drawn in one go. Each goes where it is sent by itself, and can give light. */
export class Many {
  readonly mesh: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #all: One[];
  readonly #lit: T.InstancedBufferAttribute;
  readonly #calm: boolean;
  #moves = true;

  constructor({ calm }: Stage, shape: T.BufferGeometry, paint: T.ShaderMaterial, most: number) {
    this.#calm = calm;
    paint.vertexShader = paint.vertexShader
      .replace("void main(){", "attribute vec4 lit;varying vec4 vL;void main(){vL=lit;")
      .replace("modelMatrix*vec4(position,1.)", "modelMatrix*instanceMatrix*vec4(position,1.)");
    paint.fragmentShader = paint.fragmentShader
      .replace("void main(){", "varying vec4 vL;void main(){")
      .replace(
        "vec3 n=normalize(cross",
        "t.rgb=mix(t.rgb,t.rgb*.45+vL.rgb*(.3+.6*dot(t.rgb,vec3(.33))),vL.a);vec3 n=normalize(cross",
      );
    this.#lit = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.setAttribute("lit", this.#lit);
    this.mesh = new T.InstancedMesh(shape, paint, most);
    this.mesh.frustumCulled = false;
    this.#all = Array.from({ length: most }, () => ({
      from: nowhere(),
      now: nowhere(),
      to: nowhere(),
      time: 1,
      long: 1,
      high: 0,
      lit: [0, 0, 0, 0],
      glow: [0, 0, 0, 0],
    }));
    this.step(0);
  }
  /** Out of the street itself. `keep`: only some of its pieces. */
  static of(stage: Stage, name: string, most: number, keep?: (low: T.Vector3, high: T.Vector3) => boolean) {
    const part = stage.parts.find((p) => p.name === name);
    if (!part) throw new Error(`There is no ${name} in this street`);
    return new Many(stage, shapeOf(part, keep), stage.scene.painted(stage.tex[part.sheet]), most);
  }
  /** It stands there at once. */
  put(i: number, to: Stand | null) {
    const one = this.#all[i];
    if (!one) return;
    one.to = to ? { turn: 0, size: 1, ...to } : { ...one.now, size: 0 };
    one.now = { ...one.to };
    one.from = { ...one.to };
    one.time = one.long = 1;
    this.#moves = true;
  }
  /** It goes there. Null: it goes away. It is fine to say the same again. */
  send(i: number, to: Stand | null, { after = 0, long = 0.5, high = 0 }: Way = {}) {
    const one = this.#all[i];
    if (!one) return;
    const goal = to ? { turn: 0, size: 1, ...to } : { ...one.to, size: 0 };
    if (same(goal, one.to)) return;
    one.from = { ...one.now };
    // What wasn't there comes up where it is meant to be.
    if (!one.now.size) one.from = { ...goal, size: 0 };
    one.to = goal;
    one.time = -after;
    one.long = long;
    one.high = high;
    this.#moves = true;
  }
  /** Where it is going, or stands. */
  goal(i: number): Readonly<Required<Stand>> {
    return this.#all[i]?.to ?? nowhere();
  }
  glow(i: number, hue: Hue | null, much = 0.8) {
    const one = this.#all[i];
    if (!one) return;
    const [r, g, b] = hue ?? one.glow;
    one.glow = [r, g, b, hue ? much : 0];
    this.#moves = true;
  }
  step(dt: number) {
    if (!this.#moves) return;
    let moves = false;
    const fade = this.#calm ? 1 : 1 - Math.exp(-dt * 9);
    this.#all.forEach((one, i) => {
      if (one.time < one.long) {
        one.time = this.#calm ? one.long : one.time + dt;
        const k = Math.min(1, Math.max(0, one.time / one.long));
        const e = ease(k);
        const mix = (a: number, b: number) => a + (b - a) * e;
        const { from, to } = one;
        one.now = {
          x: mix(from.x, to.x),
          y: mix(from.y, to.y) + one.high * 4 * k * (1 - k),
          z: mix(from.z, to.z),
          turn: mix(from.turn, to.turn),
          size: mix(from.size, to.size),
        };
        if (k < 1) moves = true;
        else one.now = { ...to };
      }
      const { lit, glow, now } = one;
      if (lit[3] < 0.01) [lit[0], lit[1], lit[2]] = glow;
      for (let c = 0; c < 4; c++) {
        lit[c] = (lit[c] ?? 0) + ((glow[c] ?? 0) - (lit[c] ?? 0)) * fade;
        if (Math.abs((glow[c] ?? 0) - (lit[c] ?? 0)) > 0.004) moves = true;
      }
      this.#lit.setXYZW(i, ...lit);
      m4.compose(
        at.set(now.x, now.y, now.z),
        turn.setFromAxisAngle(up, now.turn),
        size.setScalar(now.size || 1e-5),
      );
      this.mesh.setMatrixAt(i, m4);
    });
    this.#lit.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.#moves = moves;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

/** A small picture that is drawn once, for what stands in the street. */
export function drawn(
  wide: number,
  high: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const c = canvas.getContext("2d");
  if (c) draw(c, wide, high);
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = T.NoColorSpace;
  return map;
}
