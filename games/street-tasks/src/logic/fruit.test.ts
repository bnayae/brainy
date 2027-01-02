import { expect, test } from "vitest";
import pack from "../packs/times-fruit.json";
import {
  eachOf,
  Fruit,
  fruitsOf,
  isRight,
  keptOf,
  LEVELS,
  packed,
  partOf,
  rightOf,
  treatOf,
  worth,
} from "./fruit";
import { BOX, fruitTask } from "./fruit-item";

const all = pack.items.map((t) => fruitTask.parse(t));
const game = (t: (typeof all)[number], random = () => 0.4) =>
  new Fruit({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random });

test("each level has enough tasks, and exactly one of the three is right, not always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
  for (const t of all) {
    const { options } = game(t);
    expect(options.filter((o) => isRight(t, o)).length, t.id).toBe(1);
    expect(new Set(options.map((o) => JSON.stringify(o))).size, t.id).toBe(3);
  }
});
test("no orange is lost or comes from nowhere, and all of it finds room in the box", () => {
  for (const t of all) {
    if (t.ask === "split" || t.ask === "near") {
      const { of, part } = partOf(t);
      expect(t.ask === "split" ? of + part : of - part, t.id).toBe(fruitsOf(t));
      continue;
    }
    for (const o of t.offers) {
      const { rows, cols, empty, out } = packed(t, o);
      expect(rows * cols - empty + out, t.id).toBe(fruitsOf(t));
      expect(empty === 0 || out === 0, t.id).toBe(true);
      // Only the last row isn't full.
      if (t.ask === "pack") expect(empty, t.id).toBeLessThan(cols);
      expect(rows, t.id).toBeLessThanOrEqual(BOX.rows);
      expect(Number.isInteger(rows), t.id).toBe(true);
    }
  }
});
test("only one of the three reasons shows it", () => {
  for (const t of all) {
    const g = game(t);
    g.choose(rightOf(t));
    const { reasons, phase } = g.state;
    expect(phase, t.id).toBe("why");
    expect(new Set(reasons?.all).size, t.id).toBe(3);
    const right = reasons?.all[reasons.right] ?? "";
    if (t.ask === "half") {
      expect(right).toBe("twice");
      // Two more in each row would be as good there, if that were so many.
      expect(t.cols, t.id).toBeGreaterThan(2);
      expect(eachOf(t), t.id).toBe(t.cols * 2);
      continue;
    }
    const meant = t.ask === "pack" ? t.fruits : partOf(t).part;
    expect(
      reasons?.all.filter((r) => worth(r) === meant),
      t.id,
    ).toEqual([right]);
  }
});
test("something by hand comes first and now and then, and always when somebody found it after a mistake", () => {
  const at = (nth: number, tried: number[], hints = 0) =>
    treatOf({ did: { tried }, hints } as unknown as Parameters<typeof treatOf>[0], nth);
  expect(Array.from({ length: 12 }, (_, nth) => at(nth, []))).toEqual(
    Array.from({ length: 12 }, (_, nth) => [0, 1, 6, 11].includes(nth)),
  );
  expect(at(3, [0])).toBe(true);
  // With a hint it isn't their own way out.
  expect(at(3, [0], 1)).toBe(false);
});
