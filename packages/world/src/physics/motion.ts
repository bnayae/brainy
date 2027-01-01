/** What falls and what goes round, worked out as it really is. Nothing here is drawn. */

/** How far something has fallen after `t` of the whole time, as a part of the whole way. In the same time all things do. */
export const fallen = (t: number) => t * t;
/** How far it falls in the n-th of equal moments, when it falls 1 in the first one: 1, 3, 5, 7. */
export const step = (n: number) => 2 * n - 1;

/** The speed, in km a second, that keeps something going round the earth close to its ground, and the one that lets it leave. */
export const ROUND = 7.9;
export const AWAY = ROUND * Math.SQRT2;

export interface Orbit {
  /** Where it is, every `every` of time: to the side and up from the middle of the earth, whose radius is 1. */
  points: [x: number, y: number][];
  every: number;
  ends: "lands" | "round" | "away";
}
/**
 * Something thrown sideways from `high` over the ground. `speed` is in km a second: 1 on the ground of this small earth is
 * what ROUND is on the real one. `far`: from where on nobody looks any more.
 */
export function thrown(speed: number, high = 1.22, far = 4): Orbit {
  const every = 0.004;
  // The speed that goes round is a little less up there. What is chosen is meant as it is near the ground.
  let [vx, vy] = [(speed / ROUND) * Math.sqrt(1 / high), 0];
  let [x, y] = [0, high];
  const points: [number, number][] = [[x, y]];
  let turned = 0;
  for (let i = 0; i < 20000; i++) {
    const r = Math.hypot(x, y);
    const pull = 1 / r ** 3;
    vx -= x * pull * every;
    vy -= y * pull * every;
    const [a, b] = [x + vx * every, y + vy * every];
    turned += Math.atan2(a * y - b * x, a * x + b * y);
    [x, y] = [a, b];
    points.push([x, y]);
    const now = Math.hypot(x, y);
    if (now <= 1) return { points, every, ends: "lands" };
    if (now >= far) return { points, every, ends: "away" };
    if (turned >= 2 * Math.PI) return { points, every, ends: "round" };
  }
  return { points, every, ends: "round" };
}

/** How much of the height of something lies in the water while it floats. `dense`: next to water, which is 1. */
export function depth(dense: number, round: boolean): number {
  if (dense >= 1) return 1;
  if (!round) return dense;
  // Of a ball so much of its volume is under a height of h, when its own is 1: 3h² - 2h³.
  let [low, high] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const h = (low + high) / 2;
    if (3 * h * h - 2 * h * h * h < dense) low = h;
    else high = h;
  }
  return low;
}

/** Something that falls into water, and comes up again or sinks to the floor. Heights in metres, times in seconds. */
export class Plunge {
  /** When it gets to the water, and when nothing more happens to it. */
  readonly enters: number;
  readonly long: number;
  readonly #from: number;
  readonly #water: number;
  readonly #rest: number;
  readonly #floats: boolean;
  readonly #fast: number;

  constructor(from: number, water: number, rest: number, floats: boolean, pull = 6.5) {
    this.#from = from;
    this.#water = water;
    this.#rest = rest;
    this.#floats = floats;
    this.enters = Math.sqrt((2 * (from - water)) / pull);
    this.#fast = pull * this.enters;
    // It sinks at an even pace soon after it came in.
    this.long = this.enters + (floats ? 3.4 : (water - rest - (this.#fast - SINKS) / SLOWS) / SINKS + 0.9);
  }
  /** How high its middle is. Before it falls it hangs there. */
  at(t: number): number {
    if (t <= 0) return this.#from;
    if (t < this.enters) return this.#from - (this.#from - this.#water) * (t / this.enters) ** 2;
    const s = t - this.enters;
    if (!this.#floats) {
      const gone = SINKS * s + ((this.#fast - SINKS) / SLOWS) * (1 - Math.exp(-SLOWS * s));
      return Math.max(this.#rest, this.#water - gone);
    }
    // Up and down around where it stays, less and less.
    const off = this.#water - this.#rest;
    const [fade, sway] = [1.7, 5.2];
    const push = (fade * off - this.#fast * 0.55) / sway;
    return this.#rest + Math.exp(-fade * s) * (off * Math.cos(sway * s) + push * Math.sin(sway * s));
  }
  /** How far it leans while it goes through the water, from -1 to 1. */
  lean(t: number, other = 0): number {
    const s = t - this.enters;
    if (s < 0) return 0;
    const much = this.#floats ? Math.exp(-1.1 * s) : 1 - this.lies(t);
    return 0.45 * much * Math.sin(4.1 * s + other) * Math.min(1, s * 3);
  }
  /** From 0 to 1: it is down on the floor. */
  lies(t: number): number {
    if (this.#floats || t < this.enters) return 0;
    return Math.min(1, Math.max(0, 1 - (this.at(t) - this.#rest) / 0.12));
  }
}
/** Metres a second, and how soon it gets to be that slow. */
const SINKS = 0.5;
const SLOWS = 6;
