import { expect, test } from "vitest";
import pack from "../packs/geo-sizes.json";
import { range } from "./made/kit";
import { chance } from "./made/seeds";
import { sizes } from "./made/sizes";
import { keptOf, LEVELS, largerOf, looks, movesOf, ratioOf, rightOf, Sizes, timesAt } from "./sizes";
import { sizesTask } from "./sizes-item";

/** What stands in the pack, and what somebody meets who comes again and again. */
const all = [
  ...new Map(
    [...pack.items, ...range(1, 12).flatMap((seed) => sizes(chance(seed)))].map((t) => [
      t.id,
      sizesTask.parse(t),
    ]),
  ).values(),
];

test("every task has one answer, and each level has enough of them", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++)
    expect(all.filter((t) => t.level === level).length, `level ${level}`).toBeGreaterThan(5);
  for (const t of all) expect(rightOf(t), t.id).toBeGreaterThanOrEqual(0);
  // Not always in the same circle.
  for (let level = 0; level < LEVELS - 1; level++)
    expect(new Set(all.filter((t) => t.level === level).map(rightOf)).size, `level ${level}`).toBeGreaterThan(
      1,
    );
});
test("the larger of two is found on the globe and not on the map", () => {
  expect(largerOf(["greenland", "africa"])).toBe("africa");
  expect(Math.round(ratioOf(["greenland", "africa"]))).toBe(14);
  expect(largerOf(["congo", "greenland"])).toBe("congo");
  expect(largerOf(["finland", "vietnam"])).toBeNull();
  // Who is far from the equator may be the larger one too.
  expect(largerOf(["canada", "brazil"])).toBe("canada");
  expect(movesOf(["congo", "greenland"])).toBe("greenland");
  // Whoever looks sees which one it is, or sees that they are the same.
  for (const t of all)
    if (t.ask === "larger") {
      const k = ratioOf(t.two);
      expect(k < 1.03 || k > 1.07, t.id).toBe(true);
    }
});
test("the furthest from the equator is stretched most, to the south too", () => {
  for (const t of all)
    if (t.ask === "where") {
      const far = t.offers.map(Math.abs).sort((a, b) => b - a);
      expect((far[0] ?? 0) - (far[1] ?? 0), t.id).toBeGreaterThan(9);
    }
  const south = sizesTask.parse({ id: "x", level: 1, ask: "where", land: "congo", offers: [0, -35, 15] });
  expect(rightOf(south)).toBe(1);
});
test("what is reckoned comes out, and only in one way", () => {
  const value = (r: string) => {
    const [, a = "0", sign, b = "1"] = /^=(\d+)([+×:])(\d+)$/.exec(r) ?? [];
    return sign === "+" ? +a + +b : sign === "×" ? +a * +b : +a / +b;
  };
  for (const t of all) {
    if (t.ask !== "times" && t.ask !== "real") continue;
    const game = new Sizes({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    game.choose(rightOf(t));
    const { reasons, phase } = game.state;
    expect(phase, t.id).toBe("why");
    const want = t.ask === "times" ? timesAt(t.lat) ** 2 : t.wide * t.high;
    expect(t.offers[rightOf(t)], t.id).toBe(want);
    expect(
      reasons?.all.filter((r) => value(r) === want),
      t.id,
    ).toEqual([reasons?.all[reasons.right]]);
  }
  expect(looks({ id: "x", level: 3, ask: "real", lat: 70, wide: 3, high: 1, offers: [1, 2, 3] })).toBe(27);
});
test("the way that looks straight is the longer one, but not along a line of longitude", () => {
  const way = (from: string, to: string) =>
    rightOf(sizesTask.parse({ id: "x", level: 4, ask: "way", from, to }));
  expect(way("london", "tokyo")).toBe(0);
  expect(way("moscow", "nairobi")).toBe(1);
});
