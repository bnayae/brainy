import { expect, test } from "vitest";
import yards from "../../packs/yards.json";
import { isOn } from "../floor";
import { type Item, isShape, item, nameOf, type ShapeItem } from "../item";
import { made } from "../made";
import { tell } from "../together";
import { demo, kinds, missOf, pour, together, why, words } from ".";
import { area, both, type Dot, kindOf, laid, leaning, moved, reach, touched, twice, written } from "./shape";

const listed = (yards.items as Item[]).filter(isShape) as ShapeItem[];
/** Those in the pack, and everything that is made while one plays. */
const items = [...listed, ...(made().filter(isShape) as ShapeItem[])];
const slant = { w: 6, h: 4, top: 6, lean: 3 };
const triangle = { w: 7, h: 6, top: 0, lean: 3 };
const trapezoid = { w: 8, h: 3, top: 4, lean: 0 };
/** The area between corners, whatever the shape is. */
const measured = (dots: readonly Dot[]) =>
  Math.abs(
    dots.reduce((n, [ax, ay], i) => {
      const [bx, by] = dots[(i + 1) % dots.length] as Dot;
      return n + (ax * by - bx * ay) / 2;
    }, 0),
  );

test("every shape of the pack fits its stage, and none of them is asked twice or told in a demonstration", () => {
  const names = listed.map((i) => nameOf(i));
  for (const i of listed) expect(item.safeParse(i).error?.issues).toBeUndefined();
  for (const kind of kinds) {
    expect(listed.filter((i) => i.use === kind)).toHaveLength(4);
    expect(names).not.toContain(nameOf(demo(kind).item));
  }
  const tested = listed.filter((i) => i.use === "test-shapes");
  expect(new Set(tested.map(kindOf)).size).toBe(4);
  expect(new Set(names).size).toBe(listed.length);
});

test("the corners hold as much as is calculated, and what moves makes a shape that one knows", () => {
  for (const s of [...items, ...kinds.map((k) => demo(k).item as ShapeItem)]) {
    const { floor, dots, moves } = laid(s);
    expect(measured(dots)).toBeCloseTo(area(s));
    const piece = moves[0];
    const after = moved(piece);
    for (const [x, y] of [...dots, ...after]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(floor.w);
      expect(y === 0 || y === s.h).toBe(true);
    }
    // Together they have a near side and a far one of the same length: a rectangle or a parallelogram.
    const stays = piece.rest ?? dots;
    const all = [...stays, ...after];
    const side = (y: number) => {
      const xs = all.filter((d) => d[1] === y).map((d) => d[0]);
      return Math.max(...xs) - Math.min(...xs);
    };
    const long = kindOf(s) === "slant" ? s.w : both(s);
    expect([side(0), side(s.h)]).toEqual([long, long]);
    expect(measured(stays) + measured(after)).toBeCloseTo(long * s.h);
    // In the end there is always a rectangle, on the same floor: both sides begin and end at the same places.
    const [last, twin] = [moves.at(-1), moves.find((m) => m.turn)];
    const own = last?.slide ? [...(last.rest ?? []), ...moved(last)] : dots;
    const rows = [0, s.h].map((y) => {
      const xs = [...own, ...(twin ? moved(twin) : [])].filter((d) => d[1] === y).map((d) => d[0]);
      return [Math.min(...xs), Math.max(...xs)];
    });
    expect(rows[0]).toEqual(rows[1]);
    expect((rows[0]?.[1] ?? 0) - (rows[0]?.[0] ?? 0)).toBe(long);
    expect(rows[0]?.[0]).toBeGreaterThanOrEqual(0);
    expect(rows[0]?.[1]).toBeLessThanOrEqual(floor.w);
    if (last?.slide) {
      expect(measured(last.rest ?? []) + measured(moved(last))).toBeCloseTo(area(s));
      expect(written(s, true, moves.length).map((l) => l.long)).toEqual([long, s.h]);
    }
  }
});

test("the light reaches exactly as far as it was sent, and what is too much lies outside, tile after tile", () => {
  for (const s of items) {
    expect(reach(s, area(s))).toBe(s.h);
    for (let n = 1; n < area(s); n++) {
      const y = reach(s, n);
      expect(s.w * y + ((s.top - s.w) * y * y) / (2 * s.h)).toBeCloseTo(n);
    }
    const { spilled, twin, full } = pour(s, area(s) + 1);
    expect([full, twin ?? false]).toEqual([s.h, false]);
    expect(spilled).toHaveLength(1);
    for (const [x, y] of spilled) expect(isOn(laid(s).floor, x, y)).toBe(false);
  }
  expect(pour(triangle, twice(triangle))).toMatchObject({ twin: true, miss: { kind: "twin" } });
  expect(
    touched([
      [0, 0],
      [4, 0],
      [0, 2],
    ]),
  ).toEqual([
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [0, 1],
    [1, 1],
  ]);
});

test("a wrong number tells how it was found", () => {
  expect(missOf(slant, 24)).toBeNull();
  expect(missOf(slant, 30)).toEqual({ kind: "leaned", long: 5 });
  expect(missOf(slant, 12)).toEqual({ kind: "halved" });
  expect(missOf(slant, 10)).toEqual({ kind: "added" });
  expect(missOf(triangle, 42)).toEqual({ kind: "twin" });
  expect(missOf(triangle, 13)).toEqual({ kind: "added" });
  expect(missOf(triangle, 20)).toEqual({ kind: "light", by: -1 });
  expect(missOf(trapezoid, 36)).toEqual({ kind: "twin" });
  expect(missOf(trapezoid, 24)).toEqual({ kind: "one", long: 8 });
  expect(missOf(trapezoid, 12)).toEqual({ kind: "one", long: 4 });
  for (const s of items)
    for (let n = 1; n < 100; n++) {
      const miss = missOf(s, n);
      if (miss) expect(words.told(s, miss)).toMatch(/\.$/);
      else expect(n).toBe(area(s));
    }
});

test("the lengths that are needed are always written, and a side that leans only when it is asked for", () => {
  expect(written(slant, false).map((l) => l.long)).toEqual([6, 4]);
  expect(written(slant, true).map((l) => l.long)).toEqual([6, 4, 5, 5]);
  expect(written(trapezoid, false).map((l) => l.long)).toEqual([8, 4, 3]);
  expect(leaning(triangle)).toEqual([]);
});

test("a hint, a rule and what is seen never say the number", () => {
  for (const s of items) {
    const said = [...words.hints[kindOf(s)](s), words.rule[kindOf(s)], words.done(s, 1), words.done(s, 2)];
    const given = [s.w, s.h, s.top, both(s)];
    for (const text of said)
      for (const n of (text.match(/\d+/g) ?? []).map(Number))
        if (!given.includes(n)) throw new Error(`${text} says ${n}`);
  }
});

test("there is one right way to calculate among three, and each of the others is explained", () => {
  for (const s of items) {
    const ways = why(s);
    expect(new Set(ways.map((r) => r.math)).size).toBe(3);
    expect(ways.filter((r) => r.tell === null)).toHaveLength(1);
    for (const { math, tell } of ways) {
      const n = Function(`return ${math.replaceAll("×", "*").replaceAll(":", "/")}`)() as number;
      expect(n === area(s), math).toBe(tell === null);
    }
  }
  // The right one isn't always at the same place.
  expect(new Set(items.map((s) => why(s).findIndex((r) => r.tell === null))).size).toBe(3);
});

test("solving one together ends with its area, and every question has its answer among three", () => {
  for (const s of items) {
    let t = together(s);
    for (const step of t.steps) {
      expect(step.options).toContain(step.answer);
      expect(new Set(step.options).size).toBe(3);
      t = tell(t, step.answer);
    }
    expect(t.index).toBe(t.steps.length);
    expect(t.steps.at(-1)?.answer).toBe(area(s));
  }
});
