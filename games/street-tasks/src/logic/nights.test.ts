import { expect, test } from "vitest";
import pack from "../packs/garden-nights.json";
import { range } from "./made/kit";
import { nights } from "./made/nights";
import { chance } from "./made/seeds";
import { fateOf, keptOf, LEVELS, Nights, potsOf, rightOf } from "./nights";
import { nightsTask } from "./nights-item";

/** What stands in the pack, and what somebody meets who comes again and again. */
const all = [
  ...new Map(
    [...pack.items, ...range(1, 12).flatMap((seed) => nights(chance(seed)))].map((t) => [
      t.id,
      nightsTask.parse(t),
    ]),
  ).values(),
];

test("each level has enough tasks, and the right one isn't always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
});
test("whoever changes one thing finds out about it, and the other pot always has everything", () => {
  for (const t of all) {
    if (t.ask !== "change" && t.ask !== "fair") continue;
    t.offers.forEach((offer, i) => {
      const [first, second] = potsOf(t, offer).pots;
      if (!first || !second) throw new Error("There are two of them");
      expect(fateOf(first)).toBe("well");
      const other = (["light", "water", "warm"] as const).filter((n) => first.has[n] !== second.has[n]);
      expect(`${other}` === t.about, `${t.id} ${offer}`).toBe(i === rightOf(t));
    });
  }
});
test("plants grow as they do: pale in the dark, withered without water, small in the cold, and ill of too much water", () => {
  const has = { light: true, water: true, warm: true };
  expect(fateOf({ kind: "leafy", has: { ...has, light: false } })).toBe("pale");
  expect(fateOf({ kind: "leafy", has: { ...has, water: false } })).toBe("dry");
  expect(fateOf({ kind: "leafy", has: { ...has, warm: false } })).toBe("small");
  expect([0, 1, 2, 3].map((cups) => fateOf({ kind: "leafy", has, cups }))).toEqual([
    "dry",
    "small",
    "well",
    "drowned",
  ]);
  expect(fateOf({ kind: "papyrus", has, cups: 3 })).toBe("well");
});
test("one pot of each tells something wrong, and three of each don't", () => {
  for (const t of all) {
    if (t.ask !== "design") continue;
    const well = (offer: string, given: boolean) =>
      potsOf(t, offer).pots.filter((p) => p.has[t.about] === given && fateOf(p) === "well").length;
    expect(well("1:1", true)).toBe(0);
    expect(well("3:3", true)).toBe(2);
    expect(potsOf(t, "0:6").pots.some((p) => p.has[t.about])).toBe(false);
  }
});
test("there are always three different reasons", () => {
  for (const t of all)
    for (const random of [() => 0.1, () => 0.5, () => 0.9]) {
      const g = new Nights({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random });
      g.choose(rightOf(t));
      expect(g.state.phase, t.id).toBe("why");
      expect(new Set(g.state.reasons?.all).size, t.id).toBe(3);
    }
});
