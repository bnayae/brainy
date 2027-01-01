import type { Country, LonLat } from "../earth";
import { EARTH, partsIn } from "../size";

/** A point on a flat sheet, in kilometres: to the right, and up. */
export type Point = [x: number, y: number];
export interface Shape {
  /** Its parts and the holes in them. What lies round something goes one way, and a hole the other. */
  rings: Point[][];
  km: number;
}
const RAD = Math.PI / 180;
/** A part that is smaller than this much of the largest one is left out: nobody would see it. */
const LEAST = 0.004;
/** And so is one that is smaller than this and lies so many times farther away than the largest is wide, on another side of the sea. */
const SMALL = 0.05;
const FAR = 5;
/** A side longer than this, in degrees, is cut, so that it is bent like on the ball. */
const BEND = 1;

export function areaOf(ring: readonly Point[]): number {
  let sum = 0;
  let [a, b] = ring[ring.length - 1] ?? [0, 0];
  for (const [p, q] of ring) {
    sum += a * q - p * b;
    [a, b] = [p, q];
  }
  return sum / 2;
}
export const areaIn = (rings: readonly Point[][]) => rings.reduce((sum, r) => sum + areaOf(r), 0);

/** A country laid flat, so that every part of it keeps its area: two countries can be set against each other. North is up. */
export function flat(country: Country): Shape {
  const all = partsIn(country.rings);
  // Around the middle of all that is seen, each part as heavy as it is large.
  const middle = [0, 0, 0];
  for (const { ring } of all)
    ring.forEach(([lon, lat], i) => {
      const [p, q] = ring[(i + 1) % ring.length] ?? [lon, lat];
      const by = Math.hypot((p - lon) * Math.cos(lat * RAD), q - lat);
      middle[0] = (middle[0] ?? 0) + by * Math.cos(lat * RAD) * Math.cos(lon * RAD);
      middle[1] = (middle[1] ?? 0) + by * Math.cos(lat * RAD) * Math.sin(lon * RAD);
      middle[2] = (middle[2] ?? 0) + by * Math.sin(lat * RAD);
    });
  const [u = 0, v = 0, w = 0] = middle;
  const [east, north] = [Math.atan2(v, u), Math.atan2(w, Math.hypot(u, v))];
  const lay = ([lon, lat]: LonLat): Point => {
    const [l, f] = [lon * RAD - east, lat * RAD];
    const c = Math.sin(north) * Math.sin(f) + Math.cos(north) * Math.cos(f) * Math.cos(l);
    const k = EARTH * Math.sqrt(2 / (1 + c));
    return [
      k * Math.cos(f) * Math.sin(l),
      k * (Math.cos(north) * Math.sin(f) - Math.sin(north) * Math.cos(f) * Math.cos(l)),
    ];
  };
  const bent = (ring: readonly LonLat[], way: 1 | -1) => {
    const points: Point[] = [];
    ring.forEach(([a, b], i) => {
      const [p, q] = ring[(i + 1) % ring.length] ?? [a, b];
      const n = Math.max(1, Math.ceil(Math.abs(p - a) / BEND));
      for (let j = 0; j < n; j++) points.push(lay([a + ((p - a) * j) / n, b + ((q - b) * j) / n]));
    });
    return areaOf(points) * way < 0 ? points.reverse() : points;
  };
  const parts = all.map(({ ring, holes }) => [bent(ring, 1), ...holes.map((h) => bent(h, -1))]);
  const largest = parts.reduce((a, b) => (areaIn(b) > areaIn(a) ? b : a), parts[0] ?? []);
  const most = areaIn(largest);
  const [x, y] = middleOf(largest);
  const seen = (p: Point[][]) => {
    const [a, b] = middleOf(p);
    const far = Math.hypot(a - x, b - y) > FAR * Math.sqrt(most);
    return areaIn(p) >= most * (far ? SMALL : LEAST);
  };
  const rings = parts.filter(seen).flat();
  return { rings, km: areaIn(rings) };
}

/** What lies on one side of a line: x · a + y · b is at most c. */
function cut(ring: readonly Point[], a: number, b: number, c: number): Point[] {
  const kept: Point[] = [];
  let last = ring[ring.length - 1];
  if (!last) return kept;
  let was = last[0] * a + last[1] * b - c;
  for (const p of ring) {
    const is = p[0] * a + p[1] * b - c;
    if (is <= 0 !== was <= 0) {
      const t = was / (was - is);
      kept.push([last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t]);
    }
    if (is <= 0) kept.push(p);
    [last, was] = [p, is];
  }
  return kept;
}
/** What of a shape lies inside a cell. All the corners of a cell stick out. */
export function within(rings: readonly Point[][], cell: readonly Point[]): Point[][] {
  if (cell.length < 3) return [];
  let left = rings as Point[][];
  cell.forEach(([a, b], i) => {
    const [p, q] = cell[(i + 1) % cell.length] ?? [a, b];
    const [x, y] = [q - b, a - p];
    left = left.map((r) => cut(r, x, y, x * a + y * b)).filter((r) => r.length > 2);
  });
  return left;
}
export const middleOf = (rings: readonly Point[][]): Point => {
  let [x, y, all] = [0, 0, 0];
  for (const ring of rings) {
    let [a, b] = ring[ring.length - 1] ?? [0, 0];
    for (const [p, q] of ring) {
      const by = a * q - p * b;
      x += (a + p) * by;
      y += (b + q) * by;
      all += by;
      [a, b] = [p, q];
    }
  }
  return all ? [x / (3 * all), y / (3 * all)] : [0, 0];
};
/** Fewer points, for reckoning with: what is closer to a line than `by` is left out. */
function simple(ring: readonly Point[], by: number): Point[] {
  const keep = new Set([0, ring.length - 1]);
  const look = (i: number, j: number) => {
    const [[a, b], [p, q]] = [ring[i], ring[j]] as [Point, Point];
    const long = Math.hypot(p - a, q - b) || 1;
    let [far, at] = [by, -1];
    for (let k = i + 1; k < j; k++) {
      const [x, y] = ring[k] as Point;
      const d =
        long === 1 ? Math.hypot(x - a, y - b) : Math.abs((p - a) * (y - b) - (q - b) * (x - a)) / long;
      if (d > far) [far, at] = [d, k];
    }
    if (at < 0) return;
    keep.add(at);
    look(i, at);
    look(at, j);
  };
  look(0, ring.length - 1);
  return ring.filter((_, i) => keep.has(i));
}

/**
 * Cuts a shape into cells of these areas, each of them in one piece as far as the shape allows. Every cell has a point of its
 * own and a weight, and takes what is nearest to it. The weights move until all the areas are right. It stops after every
 * round, so that a phone can draw pictures in between.
 */
function* split(
  rings: readonly Point[][],
  areas: readonly number[],
  around: readonly Point[],
): Generator<void, Point[][]> {
  if (areas.length < 2) return areas.map(() => [...around]);
  const all = areaIn(rings);
  const sum = areas.reduce((s, a) => s + a, 0);
  const want = areas.map((a) => (a * all) / sum);
  const seeds = spread(rings, areas.length);
  const weights = areas.map(() => 0);
  const cellOf = (i: number) => {
    const [x, y] = seeds[i] as Point;
    let cell = around as Point[];
    seeds.forEach(([p, q], j) => {
      if (j === i || !cell.length) return;
      const far = p * p + q * q - x * x - y * y;
      cell = cut(cell, 2 * (p - x), 2 * (q - y), far - (weights[j] ?? 0) + (weights[i] ?? 0));
    });
    return cell;
  };
  let cells: Point[][] = [];
  for (let round = 0; round < ROUNDS; round++) {
    cells = seeds.map((_, i) => cellOf(i));
    const has = cells.map((c) => within(rings, c));
    const off = has.map((r, i) => (want[i] ?? 0) - areaIn(r));
    if (round > SETTLE && off.every((o, i) => Math.abs(o) < (want[i] ?? 1) * 0.004)) break;
    // First the points move to the middle of what they have, and then only the weights do.
    if (round < SETTLE)
      has.forEach((r, i) => {
        if (r.length) seeds[i] = middleOf(r);
      });
    off.forEach((o, i) => {
      weights[i] = (weights[i] ?? 0) + o * (round < SETTLE ? 0.35 : 0.5);
    });
    yield;
  }
  return cells;
}
const ROUNDS = 260;
const SETTLE = 40;
export const boxOf = (rings: readonly Point[][]) => {
  let [west, east, south, north] = [9e9, -9e9, 9e9, -9e9];
  for (const ring of rings)
    for (const [x, y] of ring) {
      [west, east] = [Math.min(west, x), Math.max(east, x)];
      [south, north] = [Math.min(south, y), Math.max(north, y)];
    }
  return [west, east, south, north] as const;
};
/** So many points in it, far from each other, from the left to the right. */
function spread(rings: readonly Point[][], many: number): Point[] {
  const [west, east, south, north] = boxOf(rings);
  const step = Math.sqrt((areaIn(rings) || 1) / (many * 30));
  const inIt: Point[] = [];
  for (let y = south + step / 2; y < north; y += step)
    for (let x = west + step / 2; x < east; x += step) if (holds(rings, [x, y])) inIt.push([x, y]);
  // From the left top corner on, always the one that is farthest from all before.
  const taken = [inIt.reduce((a, b) => (b[0] - b[1] < a[0] - a[1] ? b : a), inIt[0] ?? [west, north])];
  const far = inIt.map(() => 9e9);
  while (taken.length < many) {
    const last = taken[taken.length - 1] as Point;
    inIt.forEach(([x, y], i) => {
      far[i] = Math.min(far[i] ?? 0, Math.hypot(last[0] - x, last[1] - y));
    });
    taken.push(inIt[far.indexOf(Math.max(...far))] ?? [west + step * taken.length, south]);
  }
  return taken.sort((a, b) => a[0] - b[0]);
}
export function holds(rings: readonly Point[][], [x, y]: Point): boolean {
  let is = false;
  for (const ring of rings) {
    let [a, b] = ring[ring.length - 1] ?? [0, 0];
    for (const [p, q] of ring) {
      if (q > y !== b > y && x < ((a - p) * (y - q)) / (b - q) + p) is = !is;
      [a, b] = [p, q];
    }
  }
  return is;
}

/** One of the parts that the large shape is cut into. Its corners may lie outside of it: only what is inside counts. */
export interface Cell {
  corners: Point[];
  /** How many of the small one it is: 1, 10 or 100, and for the last one what is left of them. */
  many: number;
  /** What it is cut into, each of them a tenth of a whole cell. */
  inner: Point[][];
  /** Where its number stands. */
  at: Point;
}
/** How many times a small shape goes into a large one. */
export interface Fit {
  /** Whole times. From ten on it is rounded, and from a hundred on to tens: the map itself isn't more exact than that. */
  times: number;
  /** And so much of one more, from 0 to 1. Rounded there is nothing left. */
  over: number;
  /** What one cell is worth: hundreds are shown as hundreds, and tens as tens. */
  one: 1 | 10 | 100;
  cells: Cell[];
}
/** The same without the cells. */
export function timesIn(small: number, large: number): Omit<Fit, "cells"> {
  const ratio = large / small;
  const step = ratio >= 99.5 ? 10 : 1;
  const times = ratio < 10 ? Math.floor(ratio + 1e-9) : Math.round(ratio / step) * step;
  return { times, over: ratio < 10 ? ratio - times : 0, one: times >= 100 ? 100 : times >= 10 ? 10 : 1 };
}

/** It takes a while, so it goes on a little with every picture. */
export function* fitting(large: Shape, { times, over, one }: Omit<Fit, "cells">): Generator<void, Fit> {
  const whole = Math.floor(times / one);
  const far = 4 * Math.max(...large.rings.flat().map(([x, y]) => Math.hypot(x, y)));
  const around: Point[] = [
    [-far, -far],
    [far, -far],
    [far, far],
    [-far, far],
  ];
  const rings = lighter(large);
  const rest = times + over - whole * one;
  const more = rest > one * 0.01;
  const same = Array.from({ length: whole }, () => one);
  const parts = yield* split(rings, more ? [...same, rest] : same, around);
  const order = parts
    .map((corners, i) => ({ corners, last: more && i === whole, own: within(rings, corners) }))
    .sort((a, b) => Number(a.last) - Number(b.last) || middleOf(a.own)[0] - middleOf(b.own)[0]);
  const cells: Cell[] = [];
  for (const { corners, last, own } of order) {
    const many = last ? Math.floor(rest + 1e-9) : one;
    // What is less than one of them stays empty.
    if (!many) continue;
    const n = one > 1 ? many / (one / 10) : 0;
    const inner = n
      ? yield* split(
          own,
          Array.from({ length: n }, () => 1),
          corners,
        )
      : [];
    cells.push({ corners, many, inner, at: deep(own) });
    yield;
  }
  return { times, over, one, cells };
}
/** All of it at once. */
export function finish<A>(work: Generator<void, A>): A {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}
/** Its rings with fewer points, for reckoning with them. */
export const lighter = ({ rings, km }: Shape) =>
  rings.map((r) => simple(r, Math.sqrt(km) * 0.004)).filter((r) => r.length > 2);
/** The point that is farthest from every edge: a number has room there. */
export function deep(rings: readonly Point[][]): Point {
  const largest = rings.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a), rings[0] ?? []);
  const [west, east, south, north] = boxOf([largest]);
  let [best, most]: [Point, number] = [middleOf([largest]), -1];
  for (let i = 1; i < 20; i++)
    for (let j = 1; j < 20; j++) {
      const p: Point = [west + ((east - west) * i) / 20, south + ((north - south) * j) / 20];
      if (!holds([largest], p)) continue;
      let least = 9e9;
      let [a, b] = largest[largest.length - 1] ?? p;
      for (const [c, d] of largest) {
        const [u, v] = [c - a, d - b];
        const t = Math.min(1, Math.max(0, ((p[0] - a) * u + (p[1] - b) * v) / (u * u + v * v || 1)));
        least = Math.min(least, Math.hypot(a + u * t - p[0], b + v * t - p[1]));
        [a, b] = [c, d];
      }
      if (least > most) [best, most] = [p, least];
    }
  return best;
}
/** So many points along a ring, all equally far from each other, beginning at its top. The sun goes the other way. */
export function along(ring: readonly Point[], many: number): Point[] {
  const top = ring.reduce((best, p, i) => (p[1] > (ring[best]?.[1] ?? -9e9) ? i : best), 0);
  const all = [...ring.slice(top), ...ring.slice(0, top + 1)];
  const long = [0];
  all.forEach(([x, y], i) => {
    const [a, b] = all[i - 1] ?? [x, y];
    if (i) long.push((long[i - 1] ?? 0) + Math.hypot(x - a, y - b));
  });
  const whole = long[long.length - 1] ?? 0;
  let i = 1;
  return Array.from({ length: many }, (_, k) => {
    const at = (whole * k) / many;
    while (i < all.length - 1 && (long[i] ?? 0) < at) i++;
    const [[a, b], [p, q]] = [all[i - 1], all[i]] as [Point, Point];
    const t = (at - (long[i - 1] ?? 0)) / ((long[i] ?? 0) - (long[i - 1] ?? 0) || 1);
    return [a + (p - a) * t, b + (q - b) * t];
  });
}
