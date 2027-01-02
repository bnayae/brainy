import { expect, test } from "vitest";
import { type FieldItem, item as fieldItem, nameOf as fieldName } from "./fields/item";
import { made as fields } from "./fields/made";
import { type Item, item, nameOf } from "./item";
import { made } from "./made";

const counts = <T extends { use: string }>(all: readonly T[], name: (t: T) => string) => {
  const uses: Record<string, Set<string>> = {};
  for (const t of all) {
    const names = uses[t.use] ?? new Set();
    uses[t.use] = names.add(name(t));
  }
  return Object.fromEntries(Object.entries(uses).map(([use, names]) => [use, names.size]));
};
const places = [
  ["the stage", made() as { use: string }[], item, nameOf as (t: never) => string],
  ["the fields", fields() as { use: string }[], fieldItem, fieldName as (t: never) => string],
] as const;

test.each(places)("%s: whatever is made fits what is asked there", (_, all, schema) => {
  for (const t of all) expect(schema.safeParse(t).error, JSON.stringify(t)).toBeUndefined();
});
test.each(places)("%s: nothing that a test asks was met in the practice", (_, all, __, name) => {
  const of = (test: boolean) =>
    new Set(all.filter((t) => t.use.startsWith("test") === test).map((t) => name(t as never)));
  const practice = of(false);
  expect([...of(true)].filter((n) => practice.has(n))).toEqual([]);
});
test("there are many of them in every stage, and more than one test can ask", () => {
  const least = {
    ...{ count: 6, rows: 12, edge: 12, lengths: 12, big: 6, corner: 80 },
    ...{ half: 12, slant: 60, triangle: 30, trapezoid: 60 },
    ...{ test: 7, "test-big": 6, "test-corner": 40, "test-shapes": 80 },
  };
  const floors = counts(made(), nameOf as (t: Item) => string);
  for (const [use, n] of Object.entries(least)) expect(floors[use], use).toBeGreaterThanOrEqual(n);
  const ploughed = counts(fields(), fieldName as (t: FieldItem) => string);
  for (const [use, n] of Object.entries({
    half: 6,
    road: 12,
    cross: 9,
    peak: 5,
    "test-trees": 6,
    "test-roads": 10,
  }))
    expect(ploughed[use], use).toBeGreaterThanOrEqual(n);
});
