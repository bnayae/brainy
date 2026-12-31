type Three = readonly [x: number, y: number, z: number];
/** Its name, the joint it hangs on, where it is, and where its bone ends. x is forward and y is up, in centimetres. */
export type Joint = readonly [name: string, parent: number, at: Three, to: Three];
interface Foot {
  x: number;
  y: number;
  foot: number;
  toe: number;
}
/** How the fox stands at one moment, from the side: angles in radians, as they are in the world, and up is more. */
export interface Pose {
  /** Its middle, moved from where it stands. */
  x: number;
  y: number;
  hips: number;
  spine: number;
  chest: number;
  neck: number;
  head: number;
  /** Turned aside along the back, and only with the head. */
  bend: number;
  look: number;
  tail: number[];
  wag: number[];
  ears: number;
  /** Front right and left, and then back right and left. */
  feet: Foot[];
}
export const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** From 0 to 1 while x goes from a to b, softly. b may be smaller. */
export const soft = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const turned = (x: number, y: number, a: number): [number, number] => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];
const TAIL = [0, 1, 2, 3, 4];
/** Where its feet are when it stands. */
const FORE = [12.4, 3.4] as const;
const HIND = [-17.4, 3.4] as const;

export function standing(t: number): Pose {
  const breath = Math.sin(t * 2.1);
  return {
    x: 0,
    y: -0.35 + breath * 0.18,
    hips: 0,
    spine: breath * 0.4 * DEG,
    chest: breath * 0.7 * DEG,
    neck: 2 * DEG,
    head: 0,
    bend: 0,
    look: 0,
    tail: TAIL.map((i) => (1 - i * 3.2 + 2 * Math.sin(t * 1.7 - i * 0.7)) * DEG),
    wag: TAIL.map((i) => (3 + i * 1.5) * Math.sin(t * 1.25 - i * 0.75) * DEG),
    ears: 0,
    feet: [FORE, FORE, HIND, HIND].map(([x, y]) => ({ x, y, foot: 0, toe: 0 })),
  };
}

/** One foot in a bound: it lands at `land`, goes back as fast as the ground does, and swings to the front again. */
function step(p: number, land: number, hind: boolean, stride: number): Foot {
  const duty = hind ? 0.25 : 0.23;
  const q = (((p - land) % 1) + 1) % 1;
  const half = (stride * duty) / 2;
  const mid = hind ? -13 : 15.5;
  const base = hind ? HIND[1] : FORE[1];
  const [push, fold] = hind ? [-46, -78] : [-52, -112];
  if (q < duty) {
    const s = q / duty;
    const off = soft(0.55, 1, s);
    return {
      x: mix(mid + half, mid - half, s),
      y: base + off * (hind ? 3.2 : 3.6),
      foot: mix((1 - s) * 12, push, off) * DEG,
      toe: mix(0, -14, soft(0.8, 1, s)) * DEG,
    };
  }
  const s = (q - duty) / (1 - duty);
  const reach =
    (hind ? 5 : 6) * Math.sin(Math.PI * soft(0.55, 1, s)) - 5 * Math.sin(Math.PI * soft(0, 0.4, s));
  const up = Math.sin(Math.PI * Math.min(1, s ** 0.72)) * (hind ? 10.5 : 13) + (1 - s) ** 3 * 3.4;
  return {
    x: mid - half + 2 * half * soft(0.04, 0.93, s) + reach,
    y: base + up,
    foot: (s < 0.45 ? mix(push, fold, soft(0, 0.4, s)) : mix(fold, 20, soft(0.45, 0.95, s))) * DEG,
    toe: (s < 0.5 ? mix(-14, -80, soft(0, 0.3, s)) : mix(-80, 6, soft(0.5, 0.92, s))) * DEG,
  };
}
/**
 * One bound of the run, `p` from 0 to 1: the hind feet land, it flies stretched, the front feet land, and it flies
 * gathered. `stride` is how far that is, in its own centimetres.
 */
export function running(p: number, stride: number): Pose {
  const wave = (at: number) => Math.cos(TAU * (p - at));
  const f = wave(0.88);
  const pitch = 4.5 * DEG * Math.sin(TAU * (p - 0.12));
  return {
    x: f * -1.2,
    y: 1.2 + Math.cos(2 * TAU * (p - 0.86)) * 2.6 + f * 0.8,
    hips: pitch + (7 + 17 * f) * DEG,
    spine: pitch + (1 + 2 * f) * DEG,
    chest: pitch - (3 + 14 * f) * DEG,
    neck: pitch * 0.4 - (10 + 9 * f) * DEG,
    head: (-3 + 3 * wave(0.6)) * DEG,
    bend: 0,
    look: 0,
    tail: [8, 14, 19, 24, 28].map(
      (down, i) => -down * DEG + pitch * 0.5 + (8 + i * 2.4) * DEG * wave(0.02 + i * 0.11),
    ),
    wag: TAIL.map((i) => 4 * DEG * Math.sin(TAU * (p - i * 0.1))),
    ears: -24 * DEG,
    feet: [
      step(p, 0.42, false, stride),
      step(p, 0.54, false, stride),
      step(p, 0, true, stride),
      step(p, 0.11, true, stride),
    ],
  };
}
/** Stretched in the air: `up` is 1 on the way up, and -1 on the way down. */
export const leaping = (from: Pose, up: 1 | -1): Pose => ({
  ...from,
  hips: 14 * DEG * up,
  spine: 12 * DEG * up,
  chest: 9 * DEG * up,
  neck: -6 * DEG,
  head: -2 * DEG,
  ears: -20 * DEG,
  tail: TAIL.map((i) => (-10 - i * 6) * DEG),
  feet: from.feet.map((_, i) =>
    i < 2
      ? { x: 24, y: up < 0 ? 7 : 14, foot: 18 * DEG, toe: -10 * DEG }
      : { x: -30, y: 9, foot: -62 * DEG, toe: -45 * DEG },
  ),
});
const NUMBERS = ["x", "y", "hips", "spine", "chest", "neck", "head", "bend", "look", "ears"] as const;
export function blend(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const all = (u: number[], v: number[]) => u.map((n, i) => mix(n, v[i] as number, t));
  const o = { ...a, tail: all(a.tail, b.tail), wag: all(a.wag, b.wag) };
  for (const k of NUMBERS) o[k] = mix(a[k], b[k], t);
  o.feet = a.feet.map((u, i) => {
    const v = b.feet[i] as Foot;
    return {
      x: mix(u.x, v.x, t),
      y: mix(u.y, v.y, t),
      foot: mix(u.foot, v.foot, t),
      toe: mix(u.toe, v.toe, t),
    };
  });
  return o;
}

const FRONT = ["arm", "fore", "wrist", "paw"] as const;
const BACK = ["thigh", "shin", "hock", "toe"] as const;
/** From a pose to how each joint is turned against the one it hangs on: up, and aside. */
export class Solver {
  readonly #joints: readonly Joint[];
  readonly #at: Record<string, Three>;
  /** For each joint: up, and aside. */
  readonly turns: Float32Array;

  constructor(joints: readonly Joint[]) {
    this.#joints = joints;
    this.#at = Object.fromEntries(joints.map(([name, , at]) => [name, at]));
    this.turns = new Float32Array(joints.length * 2);
  }
  solve(p: Pose) {
    const at = (name: string) => this.#at[name] as Three;
    const world: Record<string, number> = {
      hips: p.hips,
      spine: p.spine,
      chest: p.chest,
      neck: mix(p.chest, p.neck, 0.6),
      neck2: p.neck,
      head: p.head,
      earR: p.head + p.ears,
      earL: p.head + p.ears,
    };
    p.tail.forEach((v, i) => {
      world[`tail${i + 1}`] = v;
    });
    /** Where a joint is when the one it hangs on is at `base` and turned by `a`. */
    const on = (base: readonly [number, number], from: Three, to: Three, a: number): [number, number] => {
      const [x, y] = turned(to[0] - from[0], to[1] - from[1], a);
      return [base[0] + x, base[1] + y];
    };
    const h = at("hips");
    const hip = [h[0] + p.x, h[1] + p.y] as const;
    const chest = on(on(hip, h, at("spine"), p.hips), at("spine"), at("chest"), p.spine);
    p.feet.forEach((f, i) => {
      const hind = i > 1;
      const side = i % 2 ? "L" : "R";
      const names = hind ? BACK : FRONT;
      const [a, b, c, d] = names.map((n) => at(n + side)) as [Three, Three, Three, Three];
      const s = hind ? on(hip, h, a, p.hips) : on(chest, at("chest"), a, p.chest);
      // The blade of the shoulder slides along with the leg.
      if (!hind) s[0] += clamp((f.x - 14) * 0.12, -3, 3);
      const [mx, my] = turned(c[0] - d[0], c[1] - d[1], f.foot);
      const [dx, dy] = [f.x + mx - s[0], f.y + my - s[1]];
      const [l1, l2] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
      const far = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.992);
      const way = Math.atan2(dy, dx);
      const bend = Math.acos(clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1));
      const u = way + bend * (hind ? 1 : -1);
      const v = Math.atan2(Math.sin(way) * far - Math.sin(u) * l1, Math.cos(way) * far - Math.cos(u) * l1);
      world[names[0] + side] = u - Math.atan2(b[1] - a[1], b[0] - a[0]);
      world[names[1] + side] = v - Math.atan2(c[1] - b[1], c[0] - b[0]);
      world[names[2] + side] = f.foot;
      world[names[3] + side] = f.toe;
    });
    this.#joints.forEach(([name, parent], i) => {
      const his = world[this.#joints[parent]?.[0] ?? ""] ?? 0;
      const up = (world[name] ?? 0) - his;
      this.turns[i * 2] = Math.atan2(Math.sin(up), Math.cos(up));
      this.turns[i * 2 + 1] = this.#aside(name, p);
    });
  }
  #aside(name: string, p: Pose) {
    if (name.startsWith("tail")) return (p.wag[Number(name.slice(4)) - 1] ?? 0) - p.bend * 0.28;
    if (name === "spine" || name === "chest") return p.bend * 0.5;
    if (name === "neck" || name === "neck2") return p.bend * 0.3 + p.look * 0.3;
    return name === "head" ? p.look * 0.4 : 0;
  }
}
