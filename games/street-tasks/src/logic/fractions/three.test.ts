import { expect, test } from "vitest";
import { fractions } from "../..";
import { inParts, type TowersTask, towers } from "..";

const task: TowersTask = {
  id: "t",
  level: 0,
  at: "towers",
  does: "add",
  a: { n: 1, of: 3 },
  b: { n: 1, of: 4 },
  c: { n: 1, of: 6 },
  offers: [6, 12, 8],
};
const begin = (t = task) =>
  new towers.Towers({ tasks: [t], kept: { at: 0, run: 0, lately: [] }, keep() {}, random: () => 0 });

test("three at once: one size into which all of them break", () => {
  const g = begin();
  g.choose(1);
  expect(g.state.phase).toBe("why");
  expect(g.state.missed).toBe(0);
  expect(towers.cut(task, 12)).toEqual([4, 3, 2]);
});
test("two first and then the third: it is a way, and not a mistake", () => {
  const g = begin();
  g.choose(0);
  expect(g.state).toMatchObject({ phase: "do", missed: 0 });
  expect(towers.standing(g.state)).toEqual([
    { n: 3, of: 6 },
    { n: 1, of: 4 },
  ]);
  expect(g.can(0)).toBe(false);
  g.choose(2);
  expect(g.state).toMatchObject({ phase: "off", missed: 1 });
  expect(towers.standing(g.state)).toHaveLength(2);
  g.choose(1);
  expect(g.state.phase).toBe("why");
});
test("both ways come to the same height", () => {
  expect(towers.around(task)).toMatchObject({ two: [0, 2], last: 1, of: 6, sum: { n: 1, of: 2 } });
  expect(towers.answer(task)).toEqual({ n: 9, of: 12 });
  const half: TowersTask = { ...task, a: { n: 1, of: 2 }, b: { n: 1, of: 3 }, offers: [4, 6, 9] };
  expect(towers.answer(half)).toEqual({ n: 6, of: 6 });
  expect(towers.around(half)).toMatchObject({ two: [1, 2], last: 0, sum: { n: 1, of: 2 } });
});
test("whichever two come first, only the size that fits all three also fits what stands there then", () => {
  const all = fractions.packs
    .flatMap((p) => p.items)
    .filter((t): t is TowersTask => t.at === "towers" && !!t.c);
  expect(all.length).toBeGreaterThan(10);
  for (const t of all)
    for (const first of t.offers.keys()) {
      const tried = [first];
      if (!towers.joined({ task: t, did: { pick: first, tried } })) continue;
      const now = towers.standing({ task: t, did: { pick: first, tried } });
      const fit = t.offers.filter((of) => now.every((f) => inParts(f, of) !== null));
      expect(fit, t.id).toEqual([towers.common(t)]);
    }
});
