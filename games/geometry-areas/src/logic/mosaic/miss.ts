import type { Cell } from "../floor";
import { areaOf, type Figure } from "./figure";
import { area, around, dotsOf, type Form, high, inside, kindOf, top, wide } from "./form";

/** What a wrong number tells about how it was found. */
export type FoxMiss =
  /** The twin was counted too. */
  | { kind: "twin" }
  /** Only half, where nothing has to be halved. */
  | { kind: "halved" }
  /** Only one of the two level sides was multiplied. */
  | { kind: "one"; long: number }
  /** Sides were added, and nothing was multiplied. */
  | { kind: "added" }
  /** Of two parts only one was counted. */
  | { kind: "part"; which: 0 | 1 }
  /** The paw is a triangle, and it was counted as if it wasn't. */
  | { kind: "paw" }
  /** So much too little (below 0) or too much. */
  | { kind: "light"; by: number };

export function missOf(f: Figure, n: number): FoxMiss | null {
  const by = n - areaOf(f);
  if (!by) return null;
  const light: FoxMiss = { kind: "light", by };
  const [a, b] = f.forms as [Form, Form?];
  const [w, h, t] = [wide(a), high(a), top(a)];
  if (b) {
    if (n === area(a) + 2 * area(b)) return { kind: "paw" };
    if (n === area(a)) return { kind: "part", which: 0 };
    if (n === area(b)) return { kind: "part", which: 1 };
    return light;
  }
  const kind = kindOf(a);
  if (kind === "slant" ? n * 2 === w * h : n === 2 * area(a))
    return { kind: kind === "slant" ? "halved" : "twin" };
  if (kind === "trapezoid")
    for (const half of [1, 2])
      for (const long of [w, t]) if (n * half === long * h) return { kind: "one", long };
  if (n === w + h || (kind === "trapezoid" && n === w + h + t)) return { kind: "added" };
  return light;
}

/** What was sent, as it falls on the stones. */
export interface Shone {
  /** Points of the shape that get light, one for each, and points around it for what has no room. */
  lit: Cell[];
  spilled: Cell[];
  /** How much of each shape is full, from 0 to 1. */
  full: number[];
  miss: FoxMiss | null;
}
/** More than this isn't seen one by one. */
const MOST = 40;
export function shine(f: Figure, n: number): Shone {
  const lit: Cell[] = [];
  let left = n;
  const full = f.forms.map((one) => {
    const has = area(one);
    const gets = Math.min(has, left);
    left -= gets;
    lit.push(...inside(dotsOf(one), has).slice(0, gets));
    return gets / has;
  });
  const first = f.forms[0] as Form;
  return { lit, spilled: around(dotsOf(first), Math.min(MOST, left)), full, miss: missOf(f, n) };
}
