import { expect, test } from "vitest";
import pack from "../packs/geo-trove.json";
import { range } from "./made/kit";
import { chance } from "./made/seeds";
import { troves } from "./made/trove";
import { backOf, keptOf, LEVELS, legs, onMap, same, sideOf, Trove, wayOf } from "./trove";
import { type Spot, troveTask } from "./trove-item";

/** What stands in the pack, and what somebody meets who comes again and again. */
const all = [
  ...new Map(
    [...pack.items, ...range(1, 12).flatMap((seed) => troves(chance(seed)))].map((t) => [
      t.id,
      troveTask.parse(t),
    ]),
  ).values(),
];
const SIDES = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as const;

test("each level has enough tasks, and nothing lies on anything else", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++)
    expect(all.filter((t) => t.level === level).length, `level ${level}`).toBeGreaterThan(7);
  for (const t of all) {
    const spots = [...Object.values(t.stands), t.hidden];
    expect(new Set(spots.map(String)).size, t.id).toBe(4);
  }
});
test("whoever goes as it is told comes to what is hidden", () => {
  for (const t of all) {
    let at: Spot = t.stands[t.from];
    for (const { side, many } of wayOf(t))
      at = [at[0] + SIDES[side][0] * many, at[1] + SIDES[side][1] * many];
    expect(at, t.id).toEqual(t.hidden);
    // Where one is told one side only, there is only one.
    expect(wayOf(t).length, t.id).toBe(t.ask === "steps" ? 2 : t.ask === "turned" ? wayOf(t).length : 1);
    if (t.ask === "scale") expect(Number.isInteger(onMap(t)) && onMap(t) > 1, t.id).toBe(true);
    if (t.ask === "turned") {
      // Who doesn't turn it digs somewhere else.
      const [x, y] = [t.hidden[0] - 2, t.hidden[1] - 3];
      expect(x || y, t.id).not.toBe(0);
    }
  }
});
test("two directions lead to one place only", () => {
  for (const t of all) {
    if (t.ask !== "seen") continue;
    const [a, b] = [sideOf(t, t.from), sideOf(t, t.and)];
    const fits = [];
    for (let c = 0; c < 5; c++)
      for (let r = 0; r < 7; r++) {
        const sees = (thing: typeof t.from, side: string) => {
          const way = legs([c, r], t.stands[thing]);
          return way.length === 1 && way[0]?.side === side;
        };
        if (sees(t.from, a) && sees(t.and, b)) fits.push([c, r]);
      }
    expect(fits, t.id).toEqual([[...t.hidden]]);
  }
});
test("there is one way that is right, to go back or to reckon", () => {
  for (const t of all) {
    const game = new Trove({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.3 });
    game.dig(t.hidden);
    const { reasons, phase } = game.state;
    expect(phase, t.id).toBe("why");
    expect(new Set(reasons?.all.map((r) => JSON.stringify(r))).size, t.id).toBe(3);
    const right = reasons?.all[reasons.right];
    if (t.ask === "steps") expect(right, t.id).toEqual(wayOf(t).map((l) => ({ ...l, side: backOf(l.side) })));
    if (t.ask !== "scale") continue;
    const value = (r: string) => {
      const [, a = "0", sign, b = "1"] = /^=(\d+)([+×])(\d+)$/.exec(r) ?? [];
      return sign === "+" ? +a + +b : +a * +b;
    };
    expect(
      reasons?.all.filter((r) => value(`${r}`) === wayOf(t)[0]?.many),
      t.id,
    ).toEqual([right]);
  }
});
test("one digs until it is found, and never twice in one place or under something", () => {
  const t = all.find((x) => x.ask === "map");
  if (!t) throw new Error("gone");
  const game = new Trove({ tasks: [t], kept: keptOf(null), keep() {} });
  game.dig(t.stands.flag);
  game.dig(null);
  expect(game.state.did.dug).toEqual([]);
  const empty = [0, 1, 2, 3, 4, 5, 6]
    .map((r): Spot => [0, r])
    .find((s) => game.can(s) && !same(s, t.hidden)) as Spot;
  game.dig(empty);
  game.dig(empty);
  expect(game.state).toMatchObject({ phase: "off", missed: 1, did: { dug: [empty] } });
  game.dig(t.hidden);
  expect(game.state.phase).toBe("why");
  game.explain(game.state.reasons?.right ?? -1);
  expect(game.state.phase).toBe("done");
});
