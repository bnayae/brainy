import { aside, PIECE, type Side } from "./track";

/**
 * What the thing does when its way was found. It happens on the way, while one runs on, and never the same twice in a row:
 * it goes round whoever runs, hops along in front, bursts into many small ones, or comes down as a giant beside the way.
 */
export const joys = ["round", "ahead", "many", "giant"] as const;
export type Joy = (typeof joys)[number];
/** What a word can do that is only written. */
export const flat: readonly Joy[] = ["round", "ahead"];
/** Another one than the last. */
export function another(
  last: Joy | null,
  from: readonly Joy[] = joys,
  random: () => number = Math.random,
): Joy {
  const all = from.filter((j) => j !== last);
  return all[Math.floor(random() * all.length)] as Joy;
}
/** How long it takes, in seconds. */
export const LONG: Readonly<Record<Joy, number>> = { round: 1.9, ahead: 2.1, many: 0.3, giant: 0.3 };
/**
 * The giant lands after so long, a little before one comes round the house, and where it stands: on the side
 * one comes from, straight ahead of whoever comes round the house.
 */
export const GIANT = { lands: 1.7, s: PIECE - 1, x: 6.4, size: 2 } as const;

export interface Stand {
  /** The middle of the thing, in metres. */
  x: number;
  y: number;
  z: number;
  /** How big it is next to what it was over its circle, and how far it has turned. */
  size: number;
  turn: number;
}
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const soft = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * Where it is `t` seconds after its circle was reached. `from` is where it floated, `s` and `x` where whoever runs is, and
 * `half` is half of its height over its circle.
 */
export function stands(
  joy: Joy,
  t: number,
  from: { x: number; y: number; z: number },
  who: { s: number; x: number; side: Side },
  half: number,
): Stand {
  const out = 1 - soft((t - LONG[joy] + 0.3) / 0.3);
  if (joy === "round") {
    const a = -0.6 + t * 4.4;
    const k = soft(t / 0.35);
    return {
      x: mix(from.x, who.x + Math.sin(a) * 1.05, k),
      y: mix(from.y, 1.35 + t * 1.15, k),
      z: mix(from.z, -who.s - Math.cos(a) * 1.25, k),
      size: mix(1, 0.36, k) * out,
      turn: t * 3,
    };
  }
  if (joy === "ahead") {
    const k = soft(t / 0.45);
    const s = who.s + 5.2;
    const size = mix(1, 0.58, k);
    // Three hops, and at the bottom of each it is a little flat.
    const hop = Math.abs(Math.sin(t * 5.6));
    return {
      x: mix(from.x, who.side * aside(s), k),
      y: mix(from.y, half * size + 0.05 + hop * 1.05, k) + 3.4 * (1 - out),
      z: mix(from.z, -s, k),
      size: size * out,
      turn: Math.sin(t * 5.6) * 0.5,
    };
  }
  // It swells and is gone, and something else comes of it.
  return { ...from, size: Math.max(0, 1 + 0.4 * clamp(t / 0.16) - 1.4 * clamp((t - 0.16) / 0.12)), turn: t };
}
/** The giant: how high its foot is, how flat it is as it lands, and how far it turned. */
export function giant(t: number) {
  const left = GIANT.lands - t;
  const since = Math.max(0, -left);
  return {
    here: left < 0.55,
    y: left > 0 ? 42 * left * left : 0,
    flat: left > 0 ? 1 : 1 - Math.exp(-since * 5) * Math.cos(since * 17) * 0.28,
    turn: 0.25 * Math.sin(since * 1.6),
  };
}
/** One of the small ones: how it flies from where the thing was, along with whoever runs. */
export function small(i: number, n: number, t: number) {
  const a = (i / n) * 2 * Math.PI + (i % 3) * 0.3;
  const wide = 1.6 + (i % 4) * 0.55;
  const life = t / 1.7;
  return {
    x: Math.cos(a) * wide * Math.min(1, t * 1.9) * (1 + t * 0.35),
    y: Math.max(-2.75, Math.sin(a) * 0.5 + (5.2 + (i % 3) * 0.9) * t - 5.4 * t * t),
    z: Math.sin(a) * 1.1 * t,
    size: clamp(t / 0.16) * (1 - soft((life - 0.78) / 0.22)) * (0.62 + (i % 3) * 0.14),
    turn: t * (3 + (i % 5)) * (i % 2 ? 1 : -1),
  };
}
