import { BODY, stand, type Walk } from "./walk";

/**
 * The way on foot from one point to another, round everything that stands between them. Only numbers, like walk.ts. The
 * ground is asked in squares, and only those that are on the way, so that also a phone has the answer at once.
 */
type Spot = [x: number, z: number];

const SQUARE = 0.5;
/** And where that finds nothing. */
const FINE = 0.2;
/** Room beside the body: what one needs to get through, and what one likes to have. */
const TIGHT = 0.08;
const EASY = 0.7;
/** How much longer a way may be if it keeps clear of what stands beside it. */
const NARROW = 1.6;
const EIGHT: [number, number, number][] = [-1, 0, 1].flatMap((x) =>
  [-1, 0, 1].filter((z) => x || z).map((z): [number, number, number] => [x, z, Math.hypot(x, z)]),
);

const fits = (walk: Walk, x: number, z: number, room: number) => {
  const [a, b] = stand(walk, x, z, BODY + room);
  return Math.hypot(a - x, b - z) < 1e-6;
};
/** One can walk straight from a to b. */
export function straight(walk: Walk, a: Spot, b: Spot, room = TIGHT): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
  for (let i = 1; i < n; i++)
    if (!fits(walk, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, room)) return false;
  return true;
}

/** The corners of the way, without the first point and with the last one. Null when there is none. */
export function wayTo(walk: Walk, from: Spot, to: Spot): Spot[] | null {
  // Whoever walked into a nook between two things gets out of it the same way, where only the body itself goes through.
  return found(walk, from, to, SQUARE, TIGHT) ?? found(walk, from, to, FINE, 0);
}
function found(walk: Walk, from: Spot, to: Spot, square: number, tight: number): Spot[] | null {
  const [x0, x1, z0, z1] = walk.room;
  const wide = Math.ceil((x1 - x0) / square) + 1;
  const deep = Math.ceil((z1 - z0) / square) + 1;
  const at = (i: number): Spot => [x0 + (i % wide) * square, z0 + Math.floor(i / wide) * square];
  // What a square is like: 0 nobody asked yet, 1 blocked, 2 narrow, 3 easy.
  const known = new Uint8Array(wide * deep);
  const like = (i: number) => {
    if (!known[i]) {
      const [x, z] = at(i);
      known[i] = !fits(walk, x, z, tight) ? 1 : fits(walk, x, z, EASY) ? 3 : 2;
    }
    return known[i] as number;
  };
  /** The free squares around a point that one gets to from it. */
  const doors = (p: Spot) => {
    const cx = Math.round((p[0] - x0) / square);
    const cz = Math.round((p[1] - z0) / square);
    const near: number[] = [];
    for (let r = 0; r < 4 && !near.length; r++)
      for (let z = cz - r; z <= cz + r; z++)
        for (let x = cx - r; x <= cx + r; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) !== r) continue;
          if (x < 0 || z < 0 || x >= wide || z >= deep) continue;
          const i = z * wide + x;
          if (like(i) > 1 && straight(walk, p, at(i), 0)) near.push(i);
        }
    return near;
  };
  const ends = new Set(doors(to));
  if (!ends.size) return null;
  const cost = new Float32Array(wide * deep).fill(Number.POSITIVE_INFINITY);
  const before = new Int32Array(wide * deep).fill(-1);
  const left = ([x, z]: Spot) => Math.hypot(x - to[0], z - to[1]);
  const heap = new Heap();
  for (const i of doors(from)) {
    const [x, z] = at(i);
    cost[i] = Math.hypot(x - from[0], z - from[1]);
    heap.put(i, (cost[i] as number) + left([x, z]));
  }
  let end = -1;
  while (heap.size) {
    const [i, much] = heap.take();
    const mine = cost[i] as number;
    if (much > mine + left(at(i)) + 1e-3) continue;
    if (ends.has(i)) {
      end = i;
      break;
    }
    const [cx, cz] = [i % wide, Math.floor(i / wide)];
    for (const [dx, dz, long] of EIGHT) {
      const [x, z] = [cx + dx, cz + dz];
      if (x < 0 || z < 0 || x >= wide || z >= deep) continue;
      const j = z * wide + x;
      const kind = like(j);
      if (kind < 2) continue;
      // Not over the corner of something.
      if (dx && dz && (like(cz * wide + x) < 2 || like(z * wide + cx) < 2)) continue;
      const now = mine + long * square * (kind === 3 ? 1 : NARROW);
      if (now >= (cost[j] as number) - 1e-5) continue;
      cost[j] = now;
      before[j] = i;
      heap.put(j, now + left(at(j)));
    }
  }
  if (end < 0) return null;
  const all: Spot[] = [to];
  for (let i = end; i >= 0; i = before[i] as number) all.push(at(i));
  all.push(from);
  all.reverse();
  // Only the corners that are needed. Where there is room, one keeps a little away from things.
  const way: Spot[] = [];
  let k = 0;
  while (k < all.length - 1) {
    const here = all[k] as Spot;
    let next = k + 1;
    for (let j = Math.min(all.length - 1, k + 60); j > next; j--)
      if (
        straight(walk, here, all[j] as Spot, 0.3) ||
        (j === all.length - 1 && straight(walk, here, to, 0))
      ) {
        next = j;
        break;
      }
    way.push(all[next] as Spot);
    k = next;
  }
  return way;
}

/** The smallest first. */
class Heap {
  #at: [number, number][] = [];
  get size() {
    return this.#at.length;
  }
  put(i: number, much: number) {
    const a = this.#at;
    let k = a.length;
    a.push([i, much]);
    while (k) {
      const up = (k - 1) >> 1;
      if ((a[up] as [number, number])[1] <= much) break;
      a[k] = a[up] as [number, number];
      k = up;
    }
    a[k] = [i, much];
  }
  take(): [number, number] {
    const a = this.#at;
    const top = a[0] as [number, number];
    const last = a.pop() as [number, number];
    if (!a.length) return top;
    let k = 0;
    for (;;) {
      let next = k * 2 + 1;
      if (next >= a.length) break;
      if (next + 1 < a.length && (a[next + 1] as [number, number])[1] < (a[next] as [number, number])[1])
        next++;
      if ((a[next] as [number, number])[1] >= last[1]) break;
      a[k] = a[next] as [number, number];
      k = next;
    }
    a[k] = last;
    return top;
  }
}

/**
 * How a player gets somewhere without a hand on the stick. The place asks it at every moment which way to go. Running is
 * the only one for now. Another way to travel, such as gliding, is another class with the same questions.
 */
export interface Trip {
  /** The id of the place it goes to. */
  readonly to: string;
  /** Which way to go from here and how fast, from 0 to 1. Null when it can't go on. */
  next(x: number, z: number, facing: number, dt: number): { way: number; much: number } | null;
}
export class OnFoot implements Trip {
  readonly to: string;
  #way: Spot[];
  #k = 0;
  #best = Number.POSITIVE_INFINITY;
  #waits = 0;

  /** `way` as `wayTo` gives it. After its end one keeps going to the last point, such as into a gate. */
  constructor(to: string, way: Spot[]) {
    this.to = to;
    this.#way = way;
  }
  next(x: number, z: number, facing: number, dt: number) {
    let p = this.#way[this.#k];
    while (p && this.#k < this.#way.length - 1 && Math.hypot(p[0] - x, p[1] - z) < 0.45) {
      p = this.#way[++this.#k];
      this.#best = Number.POSITIVE_INFINITY;
    }
    if (!p) return null;
    const far = Math.hypot(p[0] - x, p[1] - z);
    // Something holds it up: then the player goes on with the stick.
    this.#waits = far < this.#best - 0.02 ? 0 : this.#waits + dt;
    this.#best = Math.min(this.#best, far);
    if (this.#waits > 1.6) return null;
    const way = Math.atan2(p[0] - x, p[1] - z);
    const off = Math.abs(Math.atan2(Math.sin(way - facing), Math.cos(way - facing)));
    // Around a sharp corner it slows down, and doesn't run past it.
    return { way, much: off > 1.2 ? 0.25 : off > 0.5 ? 0.55 : 1 };
  }
}
