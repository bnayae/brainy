import { expect, test } from "vitest";
import pack from "../packs/geo-heights.json";
import { Heights, heightOf, keptOf, LEVELS, leftOf, reaches, rightOf, steeper, threeOf } from "./heights";
import { heightsTask } from "./heights-item";
import { heights } from "./made/heights";
import { range } from "./made/kit";
import { chance } from "./made/seeds";

/** What stands in the pack, and what somebody meets who comes again and again. */
const all = [
  ...new Map(
    [...pack.items, ...range(1, 12).flatMap((seed) => heights(chance(seed)))].map((t) => [
      t.id,
      heightsTask.parse(t),
    ]),
  ).values(),
];

test("each level has enough tasks, and the right one isn't always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(7);
    expect(new Set(these.map(rightOf)), `level ${level}`).toEqual(new Set([0, 1, 2]));
  }
});
test("every island lies whole in its sea", () => {
  for (const t of all)
    for (const tops of t.ask === "shape" || t.ask === "side" ? threeOf(t).map((o) => o.tops) : [t.tops])
      for (let i = 0; i <= 40; i++) {
        const q = i / 20 - 1;
        for (const [x, z] of [
          [q, 0.94],
          [q, -0.94],
          [0.95, q],
          [-0.95, q],
        ] as const)
          expect(heightOf(tops, x, z), t.id).toBeLessThan(0);
      }
});
test("a way reaches the height that it is asked for, and the flag stands on its line", () => {
  for (const t of all) {
    if (t.ask !== "climb") continue;
    expect(heightOf(t.tops, ...reaches(t.tops, t.way, t.line)), t.id).toBeCloseTo(t.line, 2);
    expect(t.offers[rightOf(t)], t.id).toBe(t.line * t.metres);
    expect(new Set(t.offers).size, t.id).toBe(3);
  }
});
test("the sea leaves one island for each top that is higher", () => {
  const top = (x: number, high: number) => ({ x, z: 0, high, left: 0.35, right: 0.35, deep: 0.4 });
  const two = [top(-0.5, 4.5), top(0.5, 2.5)];
  expect([0, 2, 3, 5].map((up) => leftOf(two, up))).toEqual([2, 2, 1, 0]);
  for (const t of all)
    if (t.ask === "sea") expect(rightOf(t) + 1, t.id).toBe(t.tops.filter((p) => p.high > t.up).length);
});
test("the steep side is the short one", () => {
  const way = (left: number, right: number) =>
    steeper({
      id: "x",
      level: 1,
      ask: "steep",
      tops: [{ x: 0, z: 0, high: 4, left, right, deep: 0.6 }],
      ways: [Math.PI, 0],
    });
  expect([way(0.3, 0.7), way(0.5, 0.5), way(0.7, 0.3)]).toEqual([0, 1, 2]);
});
test("what is reckoned comes out, and only in one way", () => {
  const value = (r: string) => {
    const [, a = "0", sign, b = "1"] = /^=(\d+)([+×:-])(\d+)$/.exec(r) ?? [];
    return sign === "+" ? +a + +b : sign === "×" ? +a * +b : sign === ":" ? +a / +b : +a - +b;
  };
  for (const t of all) {
    if (t.ask !== "climb" && t.ask !== "sea") continue;
    const game = new Heights({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    game.choose(rightOf(t));
    const { reasons, phase } = game.state;
    expect(phase, t.id).toBe("why");
    const want = t.ask === "climb" ? t.line * t.metres : t.up;
    expect(
      reasons?.all.filter((r) => value(r) === want),
      t.id,
    ).toEqual([reasons?.all[reasons.right]]);
  }
});
