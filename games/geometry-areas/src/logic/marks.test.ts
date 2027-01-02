import { expect, test } from "vitest";
import trees from "../packs/fields.json";
import yards from "../packs/yards.json";
import * as fields from "./fields";
import type { FieldItem } from "./fields/item";
import { why as fieldWhy } from "./fields/teach";
import { type Item, isShape } from "./item";
import { made } from "./made";
import { comesTo, drawnOf, tokensOf } from "./marks";
import * as shapes from "./shapes";

test("a calculation comes to what it says", () => {
  for (const [math, n] of [
    ["4 + 3", 7],
    ["4 × 3 : 2", 6],
    ["(7 + 3) × 4 : 2", 20],
    ["(5 − 1) × (4 − 1)", 12],
    ["20 − 2 × 3", 14],
  ] as const)
    expect(comesTo(math), math).toBe(n);
});

test("only a number with a line has a place in the order", () => {
  const line = { lines: [] };
  expect(tokensOf("4 × 3 : 2", [line, line, null]).map((t) => t.order)).toEqual([0, null, 1, null, null]);
});

const all = [
  ...[...(trees.items as FieldItem[]), ...fields.made()].map((i) => ({
    id: JSON.stringify(i),
    area: fields.area(i),
    ways: fieldWhy(i),
  })),
  ...[...(yards.items as Item[]), ...made()]
    .filter(isShape)
    .map((i) => ({ id: JSON.stringify(i), area: shapes.area(i), ways: shapes.why(i) })),
];
test("only the right way comes to the area, and every length that is written has its line on the ground", () => {
  expect(all.length).toBeGreaterThan(20);
  for (const { id, area, ways } of all)
    for (const { math, tell, marks } of ways) {
      const what = `${id}: ${math}`;
      if (tell === null) expect(comesTo(math), what).toBe(area);
      else expect(comesTo(math), what).not.toBe(area);
      expect(marks.length, what).toBeLessThanOrEqual(math.match(/\d+/g)?.length ?? 0);
      expect(drawnOf(marks).length, what).toBeGreaterThan(1);
    }
});
