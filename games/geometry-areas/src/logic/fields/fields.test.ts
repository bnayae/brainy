import { expect, test } from "vitest";
import pack from "../../packs/fields.json";
import { type Cell, cellsOf } from "../floor";
import { enter, helped, missed, needsHelp } from "../ladder";
import { stepOf, tell } from "../together";
import { helpOf, joined, pick, pickTest, solved, stages, testOf } from "./course";
import { area, bare, type Field, lies, type Point, piece, roads, sown, trees } from "./field";
import { type FieldItem, item, nameOf, uses } from "./item";
import { made } from "./made";
import { missOf, water } from "./miss";
import { demo, why } from "./teach";
import { together } from "./together";
import { described, hints, right, told } from "./words";

const written = pack.items as FieldItem[];
/** Those in the pack, and everything that is made while one plays. */
const items = [...written, ...made()];
/** The two fields of the drawing. */
const drawn = { trees: { w: 6, h: 4, peak: 6 }, road: { w: 7, h: 5, down: 3 } } satisfies Record<
  string,
  Field
>;
const cross = { w: 5, h: 4, down: 2, across: 1 };
const peak = { w: 6, h: 4, peak: 2 };

/** How big a shape is, from its corners. */
const size = (p: Point[]) =>
  Math.abs(
    p.reduce((sum, [x, y], i) => {
      const [nx, ny] = p[(i + 1) % p.length] as Point;
      return sum + x * ny - nx * y;
    }, 0),
  ) / 2;
const within = (f: Field, [x, y]: Cell) => x >= 0 && y >= 0 && x < f.w && y < f.h;

test("the fields of the drawing: half of 6 by 4 is 12, and 7 by 5 without a road of 5 is 30", () => {
  expect(area(drawn.trees)).toBe(12);
  expect(trees(drawn.trees)).toEqual([{ from: [0, 0], to: [6, 4] }]);
  expect(area(drawn.road)).toBe(30);
  expect(roads(drawn.road).down).toEqual([0, 1, 2, 3, 4].map((y) => [3, y]));
  expect(area(cross)).toBe(12);
  expect(area(peak)).toBe(12);
  expect(trees(peak)).toEqual([
    { from: [0, 0], to: [2, 4] },
    { from: [6, 0], to: [2, 4] },
  ]);
});

test("every portion is exactly one square metre, also along the trees, and together they are the area", () => {
  for (const f of items) {
    expect(sown(f)).toHaveLength(area(f));
    for (const [where, all] of [["front", sown(f)] as const, ["behind", bare(f)] as const]) {
      // On a road there are only whole beds.
      if (f.peak === undefined) expect(all.every((p) => p.length === 1)).toBe(true);
      else
        for (const p of all)
          expect(p.reduce((sum, c) => sum + size(piece(f, c, where)), 0)).toBeCloseTo(1, 9);
    }
    // Nothing is missing and nothing is counted twice: the two sides fill the rectangle.
    expect(area(f) + bare(f).length).toBe(f.w * f.h);
    const beds = new Set([...sown(f), ...bare(f)].flat().map(String));
    expect(beds.size).toBe(f.w * f.h);
    if (f.peak !== undefined) expect(bare(f)).toHaveLength(area(f));
  }
});

test("a bed lies in front of the trees, behind them, or under them", () => {
  const f = drawn.trees;
  expect([lies(f, [5, 0]), lies(f, [0, 3]), lies(f, [0, 0]), lies(f, [2, 1])]).toEqual([
    "front",
    "behind",
    "both",
    "both",
  ]);
  // The line goes exactly through the corner between these beds, so it doesn't touch them.
  expect([lies(f, [3, 1]), lies(f, [2, 2])]).toEqual(["front", "behind"]);
  // Mirrored, everything is mirrored.
  const other = { ...f, peak: 0 };
  for (const [x, y] of cellsOf({ x: 0, y: 0, w: 6, h: 4 }))
    expect(lies(other, [5 - x, y])).toBe(lies(f, [x, y]));
  expect(piece(f, [5, 0], "front")).toHaveLength(4);
  expect(piece(f, [5, 0], "behind")).toEqual([]);
  expect(piece({ w: 4, h: 4, peak: 4 }, [1, 1], "front")).toEqual([
    [1, 1],
    [2, 1],
    [2, 2],
  ]);
});

test("exactly as many portions are seen as were set, and only the right number is right", () => {
  for (const f of items)
    for (let n = 1; n < 100; n++) {
      const { grown, mud, miss } = water(f, n);
      expect(grown.length + mud.length).toBe(n);
      expect(miss === null).toBe(n === area(f));
      if (!miss) expect(mud).toEqual([]);
      expect(new Set(grown.map(String)).size).toBe(grown.length);
      expect(new Set(mud.map(String)).size).toBe(mud.length);
      expect(told(f, miss ?? { kind: "whole" }).length).toBeGreaterThan(5);
    }
});

test("a wrong number tells how it was found", () => {
  expect(missOf(drawn.trees, 24)).toEqual({ kind: "whole" });
  expect(missOf(drawn.trees, 20)).toEqual({ kind: "around" });
  expect(missOf(drawn.trees, 10)).toEqual({ kind: "added" });
  expect(missOf(drawn.trees, 11)).toEqual({ kind: "beds", by: -1 });
  expect(missOf(drawn.road, 35)).toEqual({ kind: "road" });
  expect(missOf(drawn.road, 28)).toEqual({ kind: "turned" });
  expect(missOf(drawn.road, 24)).toEqual({ kind: "around" });
  expect(missOf(cross, 20)).toEqual({ kind: "road" });
  expect(missOf(cross, 16)).toEqual({ kind: "one", left: "across" });
  expect(missOf(cross, 15)).toEqual({ kind: "one", left: "down" });
  expect(missOf(cross, 11)).toEqual({ kind: "twice" });
  expect(missOf(peak, 24)).toEqual({ kind: "whole" });
  expect([missOf(peak, 4), missOf(peak, 8)]).toEqual([{ kind: "part" }, { kind: "part" }]);
});

test("what is told is what is seen", () => {
  // The whole other half is wet, and nothing around the field.
  expect(water(drawn.trees, 24).mud).toEqual(bare(drawn.trees));
  // The road is full of mud, and only the road.
  expect(water(drawn.road, 35).mud.flat()).toEqual(roads(drawn.road).down);
  // The road that was forgotten, without the crossing, which was taken off with the other one.
  expect(water(cross, 16).mud.flat()).toEqual([0, 1, 3, 4].map((x) => [x, 1]));
  expect(water(cross, 15).mud.flat()).toEqual([0, 2, 3].map((y) => [2, y]));
  // The dry bed is the one beside the crossing.
  const { grown } = water(cross, 11);
  expect(sown(cross).filter((p) => !grown.map(String).includes(String(p)))).toEqual([[[1, 0]]]);
  // One side of the triangle grows, and the other one doesn't.
  expect(
    water(peak, 4)
      .grown.flat()
      .every(([x]) => x < 2),
  ).toBe(true);
  expect(
    water(peak, 8)
      .grown.flat()
      .every(([x]) => x >= 2),
  ).toBe(true);
  // More than the whole rectangle runs out of the field.
  const { mud } = water(drawn.trees, 26);
  expect(mud.filter(([c]) => !within(drawn.trees, c as Cell))).toHaveLength(2);
});

test("what is told after a miss is one short line, because the field itself shows it", () => {
  for (const f of items)
    for (let n = 1; n < 100; n++) {
      const { miss } = water(f, n);
      if (miss) expect(told(f, miss).length, told(f, miss)).toBeLessThanOrEqual(38);
    }
  expect(told(drawn.trees, { kind: "beds", by: 1 })).toBe("מנה אחת מיותרת.");
  expect(told(drawn.road, { kind: "beds", by: -2 })).toBe("חסרות 2 מנות.");
});

test("every field in the pack is good, and no way that is wrong gives the right number", () => {
  for (const f of items) {
    expect(item.safeParse(f).success).toBe(true);
    const wrong = [f.w * f.h, f.w + f.h, 2 * (f.w + f.h)];
    expect(wrong).not.toContain(area(f));
  }
  expect(new Set(written.map(nameOf)).size).toBe(written.length);
  for (const use of uses) expect(written.filter((f) => f.use === use).length).toBeGreaterThanOrEqual(4);
  for (const use of Object.values(testOf))
    expect(written.filter((f) => f.use === use).length).toBeGreaterThanOrEqual(5);
});

test("a field that would teach something wrong doesn't get in", () => {
  const bad: [FieldItem, string][] = [
    [{ use: "half", w: 5, h: 3, peak: 5 }, "every half is a whole number of beds"],
    [{ use: "half", w: 6, h: 3, peak: 6 }, "the area can't be the same number as both sides together"],
    [{ use: "cross", w: 7, h: 5, down: 3, across: 2 }, "the area can't be the same number as the way around"],
    [{ use: "half", w: 7, h: 4, peak: 7 }, "the field is bigger than its place"],
    [{ use: "half", w: 6, h: 2, peak: 6 }, "the area can't be the same number as a side"],
    [{ use: "road", w: 4, h: 4, down: 1 }, "on a square the wrong side can't be seen"],
    [{ use: "road", w: 7, h: 5, down: 0 }, "a road goes through the field, and not beside it"],
    [{ use: "peak", w: 6, h: 4, peak: 1 }, "both sides of the point are at least two beds wide"],
    [{ use: "half", w: 6, h: 4, peak: 2 }, "the field belongs to another stage or test"],
    [{ use: "road", w: 6, h: 4 }, "a field is divided by trees or by roads"],
    [{ use: "road", w: 6, h: 4, down: 2, peak: 6 }, "a field is divided by trees or by roads"],
  ];
  for (const [f, why] of bad) expect(item.safeParse(f).error?.issues.map((i) => i.message)).toContain(why);
});

test("what the roads leave is one rectangle of the same area", () => {
  for (const f of items) if (f.peak === undefined) expect(joined(f).w * joined(f).h).toBe(area(f));
});

test("the trees come first, and the help is on the field", () => {
  let c = enter<(typeof stages)[number]>("half");
  expect(helpOf(c)).toEqual({ beds: "clear", fold: true, join: false });
  const seen: string[] = [c.stage];
  for (let i = 0; i < 20; i++) {
    const next = solved(c);
    if (next === "over") break;
    c = next;
    if (seen.at(-1) !== c.stage) seen.push(c.stage);
  }
  expect(seen).toEqual([...stages]);
  expect(helpOf(c).beds).toBe("fade");
  // Two wrong in a row, and it is solved together. Then the same field waits with its beds.
  c = missed(missed(c));
  expect(needsHelp(c)).toBe(true);
  expect(helpOf(helped(c)).beds).toBe("clear");
  // The first of a kind has its beds, and the second one has to be calculated. A mistake brings them back.
  const half = enter<(typeof stages)[number]>("half");
  expect(helpOf({ ...half, solved: 1 }).beds).toBe("fade");
  expect(helpOf({ ...half, solved: 1, wrong: 1 }).beds).toBe("clear");
});

test("a field doesn't come back before the others were played, and a test is new ones only", () => {
  const used = new Set<string>();
  const mine = written.filter((f) => f.use === "half");
  const got = mine.map(() => pick(written, "half", used, () => 0.5));
  expect(new Set(got.map(nameOf)).size).toBe(mine.length);
  for (const subject of ["trees", "roads"] as const) {
    let list: FieldItem[] = [];
    // Also when the fields run out in the middle of a test, none of them comes twice in it.
    for (let i = 0; i < 6; i++) {
      list = pickTest(written, subject, used, () => 0.3);
      expect(new Set(list.map(nameOf)).size).toBe(5);
    }
    expect(list.every((f) => f.use === testOf[subject])).toBe(true);
    expect(list.map((f) => f.w * f.h)).toEqual(list.map((f) => f.w * f.h).sort((a, b) => a - b));
  }
});

test("solving together ends at the area, step after step", () => {
  const places = new Set<number>();
  for (const f of items) {
    let t = together(f);
    for (const step of t.steps) {
      expect(step.options).toHaveLength(3);
      expect(step.options).toContain(step.answer);
      if (step === t.steps.at(-1)) places.add(step.options.indexOf(step.answer));
      expect(step.shows.length).toBeGreaterThan(0);
      expect(tell(t, step.answer + 100)).toMatchObject({ index: t.index, again: true });
      t = tell(t, step.answer);
    }
    expect(stepOf(t)).toBeNull();
    expect(t.steps.at(-1)?.answer).toBe(area(f));
  }
  // Where the right one stands says nothing.
  expect(places.size).toBeGreaterThan(1);
});

test("a hint never says the number, and what is right says how", () => {
  const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
  for (const f of items) {
    expect(numbers(described(f))).not.toContain(f.w * f.h);
    expect(numbers(right(f)).at(-1)).toBe(area(f));
    const stage = stages.find((s) => s === f.use);
    if (stage)
      for (const text of hints[stage](f)) expect(Math.max(0, ...numbers(text))).toBeLessThanOrEqual(7);
  }
});

test("the demonstrations are of fields that aren't in the pack, and every number in them is right", () => {
  for (const stage of stages) {
    const { item: f, beats } = demo(stage);
    expect(item.safeParse(f).success).toBe(true);
    expect(items.map(nameOf)).not.toContain(nameOf(f));
    for (const { math } of beats) {
      if (!math) continue;
      const [way, sum] = math.split(" = ") as [string, string];
      expect(calculate(way), math).toBe(Number(sum));
    }
    expect(beats.at(-1)).toMatchObject({ go: "aim", send: area(f) });
  }
});

test("of the ways to calculate only one gives the area, and it isn't always at the same place", () => {
  const places = new Set<number>();
  for (const f of items) {
    const all = why(f);
    expect(all).toHaveLength(3);
    expect(new Set(all.map((r) => r.math)).size).toBe(3);
    for (const r of all)
      expect(calculate(r.math) === area(f), `${r.math} of ${nameOf(f)}`).toBe(r.tell === null);
    places.add(all.findIndex((r) => r.tell === null));
  }
  expect(places.size).toBe(3);
});
/** Only what is written in the fields: one sign after another, and what is in brackets first. */
function calculate(text: string): number {
  const flat = text.replace(/\((\d+) − (\d+)\)/g, (_, a, b) => `${a - b}`);
  const [first, ...rest] = flat.split(" ");
  let sum = Number(first);
  for (let i = 0; i < rest.length; i += 2) {
    const n = Number(rest[i + 1]);
    sum = { "×": sum * n, ":": sum / n, "+": sum + n, "−": sum - n }[rest[i] as string] ?? Number.NaN;
  }
  return sum;
}
