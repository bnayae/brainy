import type { Pour } from "../miss";
import { area, both, kindOf, laid, leaning, outside, reach, type Shape, touched, twice } from "./shape";

/** What a wrong number tells about how it was found. */
export type ShapeMiss =
  /** The twin was counted too. */
  | { kind: "twin" }
  /** Only half, where nothing has to be halved. */
  | { kind: "halved" }
  /** Multiplied by the side that leans, and not by the height. */
  | { kind: "leaned"; long: number }
  /** Only one of the two sides that lie along each other was multiplied. */
  | { kind: "one"; long: number }
  /** Sides were added, and nothing was multiplied. */
  | { kind: "added" }
  /** So many tiles too few (below 0) or too many. */
  | { kind: "light"; by: number };

export function missOf(s: Shape, n: number): ShapeMiss | null {
  const by = n - area(s);
  if (!by) return null;
  const { w, h, top } = s;
  const kind = kindOf(s);
  const base = kind === "slant" ? w : both(s);
  if (kind === "slant") {
    if (n * 2 === w * h) return { kind: "halved" };
  } else if (n === twice(s)) return { kind: "twin" };
  for (const { long } of leaning(s))
    if (long !== h && (n === base * long || (kind !== "slant" && n * 2 === base * long)))
      return { kind: "leaned", long };
  if (kind === "trapezoid")
    // Whole rows first: it is the simpler reason.
    for (const half of [1, 2])
      for (const long of [w, top]) if (n * half === long * h) return { kind: "one", long };
  if (n === w + h || n === w + h + top) return { kind: "added" };
  return { kind: "light", by };
}

/** The light fills the shape from the near side, and what has no room goes to the twin, or lies around the floor. */
export function pour(s: Shape, n: number): Pour {
  const miss = missOf(s, n);
  const { dots } = laid(s);
  const full = reach(s, n);
  const twin = miss?.kind === "twin";
  return {
    lit: touched(dots, full),
    spilled: twin ? touched(dots) : outside(s, Math.max(0, n - area(s))),
    around: false,
    miss,
    full,
    twin,
  };
}
