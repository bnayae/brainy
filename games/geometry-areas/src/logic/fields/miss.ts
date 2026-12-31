import { around } from "../floor";
import { area, type Field, halves, type Portion, roads, side, sown, spill } from "./field";

/** What a wrong number tells about how it was found. */
export type Miss =
  /** The whole rectangle was watered, as if there were no trees. */
  | { kind: "whole" }
  /** Only one side of the triangle was counted. */
  | { kind: "part" }
  /** The road wasn't taken off, or neither of them was. */
  | { kind: "road" }
  /** One of two roads was taken off. `left` is the other one. */
  | { kind: "one"; left: "down" | "across" }
  /** The crossing was taken off with both roads. */
  | { kind: "twice" }
  /** The road was taken off as if it went along the other side. */
  | { kind: "turned" }
  /** All the sides were added, or two of them. */
  | { kind: "around" | "added" }
  /** So many beds too few (below 0) or too many. */
  | { kind: "beds"; by: number };

/** Null when the number is right. */
export function missOf(f: Field, n: number): Miss | null {
  const by = n - area(f);
  if (!by) return null;
  const all = f.w * f.h;
  if (f.peak !== undefined) {
    if (n === all) return { kind: "whole" };
    const two = halves(f);
    if (two.length > 1 && two.some((p) => (p.w * p.h) / 2 === n)) return { kind: "part" };
  } else {
    if (n === all) return { kind: "road" };
    if (f.down !== undefined && f.across !== undefined) {
      if (n === all - f.h) return { kind: "one", left: "across" };
      if (n === all - f.w) return { kind: "one", left: "down" };
      if (by === -1) return { kind: "twice" };
    } else if (n === all - (f.down === undefined ? f.h : f.w)) return { kind: "turned" };
  }
  if (n === around(f)) return { kind: "around" };
  if (n === f.w + f.h) return { kind: "added" };
  return { kind: "beds", by };
}

/** What is seen on the field when so many portions are poured. They are always exactly as many as were set. */
export interface Watered {
  grown: Portion[];
  /** Water where nothing is sown: behind the trees, on the road, and then around the field. */
  mud: Portion[];
  /** The water runs around the field before it goes in. */
  around: boolean;
  miss: Miss | null;
}
export function water(f: Field, n: number): Watered {
  const miss = missOf(f, n);
  const all = sown(f);
  let grown = all.slice(0, n);
  let mud = spill(f, Math.max(0, n - all.length));
  // What is told is what is seen: one side of the triangle, the road that was forgotten, the bed beside the crossing.
  if (miss?.kind === "part")
    for (const p of halves(f)) if ((p.w * p.h) / 2 === n) grown = side(f, p, "front");
  if (miss?.kind === "one") {
    const both = roads(f);
    const gone = miss.left === "down" ? f.across : f.down;
    mud = both[miss.left].filter((c) => c[miss.left === "down" ? 1 : 0] !== gone).map((c) => [c]);
  }
  if (miss?.kind === "twice")
    grown = all.filter(([c]) => !(c?.[0] === (f.down ?? 0) - 1 && c?.[1] === (f.across ?? 0) - 1));
  return { grown, mud, around: miss?.kind === "around", miss };
}
