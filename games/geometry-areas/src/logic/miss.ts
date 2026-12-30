import { area, around, type Cell, cells, cellsOf, type Floor, parts, spill } from "./floor";

/** What a wrong number tells about how it was found. */
export type Miss =
  /** All the sides were added: the light runs around the floor. */
  | { kind: "around" }
  /** Two sides were added instead of multiplied. */
  | { kind: "added" }
  /** The two long sides were multiplied, as if no corner was missing. */
  | { kind: "box" }
  /** Only one of the two parts was counted. */
  | { kind: "part" }
  /** Where the two parts meet was counted in both of them. */
  | { kind: "twice" }
  /** Whole rows are missing, or were counted too many. The same for the columns that go away from the player. */
  | { kind: "rows" | "columns"; by: number }
  /** So many tiles too few (below 0) or too many. */
  | { kind: "tiles"; by: number };

/**
 * Null when the number is right. `sides`: the lengths are written, so they can be what was added. While tiles are
 * counted nobody saw them, and a word about the sides would explain something else.
 */
export function missOf(f: Floor, n: number, sides = true): Miss | null {
  const by = n - area(f);
  if (!by) return null;
  const m = f.cut;
  if (m) {
    if (n === f.w * f.h) return { kind: "box" };
    if (n === f.w * (f.h - m.h) + f.h * (f.w - m.w)) return { kind: "twice" };
    for (const s of ["down", "across"] as const)
      if (parts(f, s)?.some((p) => p.w * p.h === n)) return { kind: "part" };
  } else {
    // Whole rows first: a forgotten row is the simpler reason, and it is what is seen on the floor.
    if (by % f.w === 0) return { kind: "rows", by: by / f.w };
    if (by % f.h === 0) return { kind: "columns", by: by / f.h };
  }
  if (sides && n === around(f)) return { kind: "around" };
  if (sides && n === f.w + f.h) return { kind: "added" };
  return { kind: "tiles", by };
}

/** What is seen on the floor when so much light is poured. The tiles are always exactly as many as were loaded. */
export interface Pour {
  lit: Cell[];
  /** The ones outside. */
  spilled: Cell[];
  /** The light runs around the floor before it goes in. */
  around: boolean;
  miss: Miss | null;
}
export function pour(f: Floor, n: number, sides = true): Pour {
  const miss = missOf(f, n, sides);
  const all = cells(f);
  let lit = all.slice(0, n);
  // The light shows what was counted: only one of the parts, or all but the last columns.
  if (miss?.kind === "part")
    lit = cellsOf(
      (["down", "across"] as const).flatMap((s) => parts(f, s) ?? []).find((p) => p.w * p.h === n) as never,
    );
  if (miss?.kind === "columns" && miss.by < 0) lit = all.filter(([x]) => x < f.w + miss.by);
  return { lit, spilled: spill(f, Math.max(0, n - all.length)), around: miss?.kind === "around", miss };
}
