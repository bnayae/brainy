import type { Three } from "../data";
import { APART } from "./ice";

/** One molecule in a slice of ice: where it is, in bonds of water, who stands next to it, and where its two hydrogens look. */
export interface Place {
  at: Three;
  near: number[];
  hands: [Three, Three];
}
const S3 = Math.sqrt(3);
/** In the slice two neighbours are so far apart, and every other one stands a little further back. */
const WIDE = APART * Math.sqrt(8 / 9);
const BACK = APART / 6;
const less = (a: Three, b: Three): Three => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const long = (a: Three) => Math.hypot(...a);
const unit = (a: Three): Three => [a[0] / long(a), a[1] / long(a), a[2] / long(a)];

/**
 * Three rings of ice that share their sides. As in true ice there is one hydrogen between every two neighbours, and every
 * molecule gives two and is given two at most.
 */
export const slab: readonly Place[] = (() => {
  const all: { at: Three; near: number[]; gives: number[] }[] = [];
  for (const [cx, cy] of [
    [-S3 / 2, -0.5],
    [S3 / 2, -0.5],
    [0, 1],
  ] as const)
    for (let i = 0; i < 6; i++) {
      const a = ((i * 60 + 30) * Math.PI) / 180;
      const at: Three = [(cx + Math.cos(a)) * WIDE, (cy + Math.sin(a)) * WIDE, i % 2 ? BACK : -BACK];
      if (!all.some((p) => long(less(p.at, at)) < 0.1)) all.push({ at, near: [], gives: [] });
    }
  all.forEach((p, i) => {
    all.forEach((q, j) => {
      if (i !== j && long(less(p.at, q.at)) < APART * 1.05) p.near.push(j);
    });
  });
  const pairs = all.flatMap((p, i) => p.near.filter((j) => j > i).map((j) => [i, j] as const));
  /** Who gives the hydrogen of each pair: one way for all of them that fits. */
  const settle = (n: number, got: number[]): boolean => {
    const pair = pairs[n];
    if (!pair) return true;
    for (const [from, to] of [pair, [pair[1], pair[0]] as const]) {
      const p = all[from];
      if (!p || p.gives.length > 1 || (got[to] ?? 0) > 1) continue;
      p.gives.push(to);
      if (
        settle(
          n + 1,
          got.map((g, i) => (i === to ? g + 1 : g)),
        )
      )
        return true;
      p.gives.pop();
    }
    return false;
  };
  settle(
    0,
    all.map(() => 0),
  );
  return all.map(({ at, near, gives }) => {
    const side = Math.sign(at[2]);
    const to = (j: number) => unit(less(all[j]?.at ?? at, at));
    const first = to(near[0] ?? 0);
    const start = Math.atan2(first[1], first[0]);
    // Whoever has no neighbour on a side reaches out there, and out of the slice.
    const free = [0, 1, 2]
      .map((k): Three => {
        const a = start + (k * 2 * Math.PI) / 3;
        return [Math.cos(a) * Math.sqrt(8 / 9), Math.sin(a) * Math.sqrt(8 / 9), -side / 3];
      })
      .filter((d) => !near.some((j) => long(less(to(j), d)) < 0.1));
    const [one, two] = [...gives.map(to), [0, 0, side] as Three, ...free];
    return { at, near, hands: [one ?? first, two ?? first] };
  });
})();
/** Every two that hold each other, once. */
export const bonds = slab.flatMap((p, i) => p.near.filter((j) => j > i).map((j) => [i, j] as const));
