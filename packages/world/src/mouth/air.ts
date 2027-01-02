import * as T from "three";
import { clamp, curve, lerp, smooth as sm } from "./math";
import type { Pose } from "./poses";

/** So many threads of air, and so many points in each. */
const [THREADS, POINTS] = [96, 12];
/** What the air is like: how round and sharp, how open the way is, and how round the lips are. */
export interface Flow {
  sharp: number;
  open: number;
  round: number;
}
/** Blue where it is wide and quiet (th), amber where it whistles (s), and violet where it is round (sh). */
const HUES = [
  [0.36, 0.74, 1],
  [0.9, 0.93, 0.95],
  [1, 0.72, 0.26],
  [1, 0.66, 0.66],
  [0.78, 0.52, 1],
] as const;
export function hueOf(sharp: number): [number, number, number] {
  const t = clamp(sharp / 0.17, 0, 4);
  const i = Math.min(3, Math.floor(t));
  const [a, b] = [HUES[i] ?? HUES[0], HUES[i + 1] ?? HUES[0]];
  return [lerp(a[0], b[0], t - i), lerp(a[1], b[1], t - i), lerp(a[2], b[2], t - i)];
}
const vertex = /* glsl */ `
attribute vec4 tone;
varying vec4 k;
void main() { k = tone; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const fragment = /* glsl */ `
precision mediump float;
varying vec4 k;
void main() { float e = 1. - abs(k.w); gl_FragColor = vec4(k.rgb * e * e, 0.); }`;
/** The same number every time for a thread, from 0 to 1. */
const luck = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The air of a sound: up from the throat, over the tongue, through the gap that makes the sound, and out. */
export class Air {
  /** Behind the cheek, and once more over it where it is clear. */
  readonly behind: T.Mesh;
  readonly before: T.Mesh;
  readonly #shape = new T.BufferGeometry();
  readonly #at = new Float32Array(THREADS * POINTS * 6);
  readonly #tone = new Float32Array(THREADS * POINTS * 8);
  readonly #threads = Array.from({ length: THREADS }, (_, i) => ({
    u: luck(i, 1),
    a: luck(i, 2) * 2 - 1,
    b: luck(i, 3) * 2 - 1,
    speed: 0.75 + luck(i, 4) * 0.5,
    phase: luck(i, 5) * 6.28,
    long: 0.7 + luck(i, 6) * 0.6,
  }));
  #way: (readonly [z: number, y: number])[] = [
    [0, 0],
    [1, 0],
  ];
  /** Which point of the way is the gap. */
  #gap = 0;
  #flow: Flow = { sharp: 0.17, open: 0.5, round: 0 };
  /** How much the sound is made at the edge of the upper teeth: th, v and f. */
  #edge = 0;
  #time = 0;

  constructor() {
    const index: number[] = [];
    for (let s = 0; s < THREADS; s++)
      for (let j = 0; j < POINTS - 1; j++) {
        const a = (s * POINTS + j) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    this.#shape.setAttribute("position", new T.BufferAttribute(this.#at, 3));
    this.#shape.setAttribute("tone", new T.BufferAttribute(this.#tone, 4));
    this.#shape.setIndex(index);
    const paint = new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const mesh = (order: number) => {
      const out = new T.Mesh(this.#shape, paint);
      out.frustumCulled = false;
      out.renderOrder = order;
      out.visible = false;
      return out;
    };
    this.behind = mesh(2);
    this.before = mesh(10);
  }
  /** Where it goes in this pose. */
  set({ tongue, bite, touch: [, gy, gz] }: Pose, flow: Flow) {
    const { open } = flow;
    /** How much the gap is at the edge of the upper front teeth (th, v and f). There it leaves between them, straight out. */
    const edge = Math.max(clamp(bite), sm(-0.5, -0.05, gz) * (1 - sm(0.2, 0.5, gz)));
    const way: [number, number][] = [
      [-7.9, -4.6],
      [-7.2, -2.4],
      [-6.2, -0.35],
    ];
    for (const i of [5, 4, 3, 2, 1]) {
      const [z, y] = tongue[i] as readonly [number, number];
      const high = Math.min(1.9, y + lerp(0.32, 0.55, i / 5) + open * 0.5);
      // It comes to the edge from below, and never through the teeth.
      const below = Math.min(high, gy + 0.06 + 0.25 * (gz - z));
      if (z > -6 && z < gz - 0.2) way.push([z, lerp(high, below, edge)]);
    }
    this.#gap = way.length;
    way.push([gz, gy + 0.06 + open * 0.2]);
    if (gz < -0.3) way.push([-0.12, -0.05 - open * 0.3]);
    const out = Math.max(tongue[0]?.[0] ?? 0, gz, 0.2);
    for (const [z, free, held] of [
      [0.7, -0.42, -0.02],
      [1.9, -0.75, -0.1],
      [4.2, -1.1, -0.22],
      [7.5, -1.5, -0.32],
    ] as const)
      way.push([out + z, lerp(free, held, edge)]);
    this.#way = way;
    this.#flow = flow;
    this.#edge = edge;
  }
  /** `much`: how strong it is, from 0 to 1. `clear`: the cheek is seen through. */
  step(dt: number, much: number, clear: boolean, eye: T.Vector3) {
    this.#time += dt;
    this.behind.visible = much > 0.01;
    this.before.visible = this.behind.visible && clear;
    if (!this.behind.visible) return;
    const { sharp, round, open } = this.#flow;
    const n = this.#way.length - 1;
    const gap = this.#gap / n;
    const [th, sh] = [sm(0.3, 0, sharp), sm(0.34, 0.68, sharp)];
    const s = 1 - Math.max(th, sh);
    const colour = hueOf(sharp);
    // A thin sheet for s, flat and wide for th, and a full round stream for sh.
    const narrow = s * 0.16 + th * 0.85 + sh * 0.42;
    const after = s * 0.2 + th * 0.62 + sh * (0.62 - 0.25 * round);
    const tall = s * 0.1 + th * 0.1 + sh * 0.34;
    const rough = (s * 0.1 + th * 0.2 + sh * 0.21) * (1 - open * 0.8);
    const fast = s * 1.25 + th * 0.62 + sh * 0.95;
    this.#threads.forEach((l, i) => {
      l.u += dt * l.speed * fast * 0.5 * (0.35 + 0.65 * much);
      if (l.u > 1.14) l.u -= 1.14 + 0.05 * Math.abs(l.a);
      const long = 0.085 * l.long * (0.7 + 0.5 * fast);
      let [px, py, pz] = [0, 0, 0];
      for (let j = 0; j < POINTS; j++) {
        const q = j / (POINTS - 1);
        const u = clamp(l.u - long * (1 - q));
        const [z, middle] = curve(this.#way, u);
        /** How far past the gap. */
        const d = (u - gap) * n;
        const wide =
          d < 0 ? lerp(narrow, 1.15, sm(0, -2.2, d)) : lerp(narrow, after * 2.4 + 0.25, sm(0, 3.4, d));
        // At the edge of the teeth the whole way narrows into the gap, and stays narrow until it is past the lips.
        const edge = this.#edge;
        const high =
          d < 0
            ? lerp(0.07 - 0.03 * edge, 0.34, sm(-0.5 * edge, -2 - 1.5 * edge, d))
            : lerp(0.07 - 0.03 * edge, tall * 2.2 + 0.12, sm(0.9 * edge, 3, d));
        const wild = rough * sm(lerp(-0.1, 0.9, edge), 2.2, d) * 1.5;
        const x = l.a * wide + wild * 0.55 * Math.sin(l.phase + u * 41 + this.#time * 7 * l.speed);
        const y = middle + l.b * high + wild * 0.5 * Math.sin(l.phase * 2.3 + u * 53 - this.#time * 9);
        // A ribbon that always turns its flat side to the eye.
        const [vx, vy, vz] = j ? [x - px, y - py, z - pz] : [0, 0, 1];
        [px, py, pz] = [x, y, z];
        const [ex, ey, ez] = [eye.x - x, eye.y - y, eye.z - z];
        const [sx, sy, sz] = [vy * ez - vz * ey, vz * ex - vx * ez, vx * ey - vy * ex];
        const thick =
          ((0.045 + 0.07 * sm(0, 4, d) + 0.02 * s) *
            (0.4 + 0.6 * Math.sin(Math.PI * clamp(q * 0.96 + 0.04)))) /
          (Math.hypot(sx, sy, sz) || 1);
        const [ox, oy, oz] = [sx * thick, sy * thick, sz * thick];
        const k = (i * POINTS + j) * 2;
        this.#at.set([x + ox, y + oy, z + oz, x - ox, y - oy, z - oz], k * 3);
        const bright =
          much * (0.16 + 0.84 * sm(-0.9, 0.3, d)) * (1 - sm(0.84, 1, u)) * sm(0, 0.12, u) * q ** 1.4 * 1.25;
        const hot = Math.exp(-((d / 0.55) ** 2)) * 0.9;
        const [r, g, b] = [
          (colour[0] + hot) * bright,
          (colour[1] + hot) * bright,
          (colour[2] + hot) * bright,
        ];
        this.#tone.set([r, g, b, 1, r, g, b, -1], k * 4);
      }
    });
    for (const name of ["position", "tone"])
      (this.#shape.attributes[name] as T.BufferAttribute).needsUpdate = true;
  }
  dispose() {
    this.#shape.dispose();
    (this.behind.material as T.Material).dispose();
  }
}
