import { expect, test } from "vitest";
import yards from "../packs/yards.json";
import { area, cells, isOn, parts, ring, sides, spill, turnsFor } from "./floor";
import { type FloorItem, type Item, isShape, item, MOST_TURNS, nameOf, uses } from "./item";
import { made } from "./made";
import { missOf, pour } from "./miss";
import { hints } from "./words";

// The shapes with sides that lean have tests of their own.
const written = (yards.items as Item[]).filter((i) => !isShape(i)) as FloorItem[];
/** Those in the pack, and everything that is made while one plays. */
const items = [...written, ...(made().filter((i) => !isShape(i)) as FloorItem[])];
const ell = { w: 5, h: 7, cut: { w: 3, h: 3, side: "right" as const } };

test("the area is the number of tiles, and so is the sum of the two parts, whichever way it is divided", () => {
  expect(area(ell)).toBe(26);
  for (const f of items) {
    expect(cells(f)).toHaveLength(area(f));
    expect(sides(f).reduce((n, s) => n + s.long, 0)).toBe(2 * (f.w + f.h));
    for (const split of ["down", "across"] as const) {
      const two = parts(f, split);
      // A long rectangle has one way: ten columns, and the rest.
      expect(!!two).toBe(!!f.cut || (f.w > 10 && split === "down"));
      if (two) expect(two.reduce((n, p) => n + p.w * p.h, 0)).toBe(area(f));
    }
  }
});

test("a corner can be missing on both sides", () => {
  expect([isOn(ell, 1, 5), isOn(ell, 4, 5), isOn(ell, 4, 3), isOn(ell, 5, 0), isOn(ell, 0, -1)]).toEqual([
    true,
    false,
    true,
    false,
    false,
  ]);
  const other = { ...ell, cut: { ...ell.cut, side: "left" as const } };
  expect([isOn(other, 1, 5), isOn(other, 4, 5)]).toEqual([false, true]);
  expect(parts(other, "down")).toEqual([
    { x: 3, y: 0, w: 2, h: 7 },
    { x: 0, y: 0, w: 3, h: 4 },
  ]);
});

test("light that has no room fills the missing corner first, and then goes around", () => {
  expect(spill(ell, 9).every(([x, y]) => x >= 2 && y >= 4 && x < 5 && y < 7)).toBe(true);
  expect(ring({ w: 3, h: 2 }, 1)).toHaveLength(14);
  const many = spill({ w: 2, h: 3 }, 60).map(String);
  expect(new Set(many).size).toBe(60);
  expect(many.every((c) => !isOn({ w: 2, h: 3 }, Number(c.split(",")[0]), Number(c.split(",")[1])))).toBe(
    true,
  );
});

test("exactly as many tiles light up as were loaded", () => {
  for (const f of items)
    for (let n = 1; n < 100; n++) {
      const { lit, spilled, miss } = pour(f, n);
      expect(lit.length + spilled.length).toBe(n);
      expect(lit.every(([x, y]) => isOn(f, x, y))).toBe(true);
      expect(miss === null).toBe(n === area(f));
    }
});

test("a wrong number tells how it was found", () => {
  expect(missOf({ w: 7, h: 6 }, 26)).toEqual({ kind: "around" });
  // As many as the way around, and also four whole rows: the row that was forgotten is the reason.
  expect(missOf({ w: 5, h: 5 }, 20)).toEqual({ kind: "rows", by: -1 });
  expect(missOf({ w: 6, h: 6 }, 24)).toEqual({ kind: "rows", by: -2 });
  expect(missOf({ w: 3, h: 3 }, 12)).toEqual({ kind: "rows", by: 1 });
  // Before the lengths are written, nobody can have added them.
  expect(missOf({ w: 5, h: 3 }, 16)).toEqual({ kind: "around" });
  expect(missOf({ w: 5, h: 3 }, 16, false)).toEqual({ kind: "tiles", by: 1 });
  expect(missOf({ w: 5, h: 3 }, 8, false)).toEqual({ kind: "tiles", by: -7 });
  expect(missOf({ w: 7, h: 6 }, 13)).toEqual({ kind: "added" });
  expect(missOf({ w: 5, h: 4 }, 15)).toEqual({ kind: "rows", by: -1 });
  expect(missOf({ w: 5, h: 4 }, 16)).toEqual({ kind: "columns", by: -1 });
  expect(missOf({ w: 5, h: 4 }, 19)).toEqual({ kind: "tiles", by: -1 });
  expect(missOf({ w: 4, h: 2 }, 14, false)).toEqual({ kind: "tiles", by: 6 });
  // A row or a column too many is seen as one.
  expect(pour({ w: 4, h: 2 }, 12).spilled).toEqual([
    [0, -1],
    [1, -1],
    [2, -1],
    [3, -1],
  ]);
  expect(pour({ w: 4, h: 2 }, 10).spilled).toEqual([
    [4, 0],
    [4, 1],
  ]);
  expect(missOf(ell, 35)).toEqual({ kind: "box" });
  expect(missOf(ell, 20)).toEqual({ kind: "part" });
  expect(missOf(ell, 34)).toEqual({ kind: "twice" });
  // The nine that don't belong lie exactly in the missing corner.
  expect(pour(ell, 35).spilled).toHaveLength(9);
});

test("a miss of whole rows is always told as rows, and never as the sides", () => {
  for (const f of items)
    if (!f.cut)
      for (let n = f.w; n < 100; n += f.w) if (n !== area(f)) expect(missOf(f, n)?.kind).toBe("rows");
});

test("a hint never says the number", () => {
  for (const f of items)
    for (const [stage, list] of Object.entries(hints))
      for (const text of f.cut || (stage === "big" && f.w <= 10) ? [] : list(f))
        expect((text.match(/\d+/g) ?? []).map(Number).filter((n) => n > 9)).not.toContain(area(f));
});

test("every floor in the pack is fair, and the tests have floors of their own", () => {
  for (const t of items) {
    expect(item.safeParse(t).success).toBe(true);
    expect(turnsFor(area(t))).toBeLessThanOrEqual(MOST_TURNS);
  }
  expect(new Set(written.map(nameOf)).size).toBe(written.length);
  for (const use of uses) expect(written.filter((t) => t.use === use).length).toBeGreaterThanOrEqual(5);
  // A wrong way never leads to the right number.
  expect(item.safeParse({ use: "count", w: 4, h: 4 }).success).toBe(false);
  expect(item.safeParse({ use: "lengths", w: 3, h: 6 }).success).toBe(false);
  // A long side only where it is taught, and nobody turns the watch for too long.
  expect(item.safeParse({ use: "lengths", w: 11, h: 3 }).success).toBe(false);
  expect(item.safeParse({ use: "big", w: 12, h: 8 }).success).toBe(false);
});
