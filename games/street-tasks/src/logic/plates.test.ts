import { expect, test } from "vitest";
import pack from "../packs/geo-plates.json";
import { range } from "./made/kit";
import { plates } from "./made/plates";
import { chance } from "./made/seeds";
import { comesTo, keptOf, LEVELS, Plates, rightOf } from "./plates";
import { FIRES, platesTask, SPOTS } from "./plates-item";

/** What stands in the pack, and what somebody meets who comes again and again. */
const all = [
  ...new Map(
    [...pack.items, ...range(1, 12).flatMap((seed) => plates(chance(seed)))].map((t) => [
      t.id,
      platesTask.parse(t),
    ]),
  ).values(),
];

test("each level has enough tasks, and one of the three is right", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(7);
    // Where a sea goes down under the land it is the same everywhere.
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(level === 2 ? 2 : 3);
  }
});
test("where the ground trembles there are mountains of fire, and far from them there aren't", () => {
  for (const [name, { lon, lat, edge }] of Object.entries(SPOTS)) {
    const near = Math.min(
      ...FIRES.map(([a, b]) => Math.hypot(((((a - lon) % 360) + 540) % 360) - 180, b - lat)),
    );
    // Not everywhere at an edge there is a fire, but there is none far inside.
    if (edge) expect(near, name).toBeLessThan(10.5);
    else expect(near, name).toBeGreaterThan(10.5);
  }
  for (const t of all)
    if (t.ask === "quakes") expect(t.spots.filter((s) => SPOTS[s].edge).length, t.id).toBe(1);
});
test("what is reckoned comes out, and only in one way", () => {
  const value = (r: string) => {
    const [, a = "0", sign, b = "1"] = /^=(\d+)([+×:-])(\d+)$/.exec(r) ?? [];
    return sign === "+" ? +a + +b : sign === "×" ? +a * +b : sign === ":" ? +a / +b : +a - +b;
  };
  for (const t of all) {
    if (t.ask !== "years") continue;
    expect(Number.isInteger(comesTo(t)), t.id).toBe(true);
    expect(new Set(t.offers).size, t.id).toBe(3);
    const game = new Plates({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    game.choose(rightOf(t));
    const { reasons, phase } = game.state;
    expect(phase, t.id).toBe("why");
    expect(
      reasons?.all.filter((r) => value(r) === comesTo(t)),
      t.id,
    ).toEqual([reasons?.all[reasons.right]]);
  }
});
