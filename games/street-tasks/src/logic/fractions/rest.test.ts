import { expect, test } from "vitest";
import * as made from "../made";
import { ditch } from "../made/fractions";
import { chance } from "../made/seeds";
import type { RestTask } from "./item";
import { amount } from "./mixed";
import { answer, cluesOf, leftOver, longer, partIn, Rest } from "./rest";

const task: RestTask = {
  id: "a",
  level: 0,
  at: "rest",
  way: { n: 2, of: 1 },
  board: { n: 3, of: 4 },
  offers: ["2 1/2", "2 2/3", "2 1/4"],
};
const begin = (t: RestTask) =>
  new Rest({ tasks: [t], kept: { at: t.level, run: 0, lately: [] }, keep() {}, random: () => 0 });

test("what is left over is measured in a board, and not in a whole", () => {
  expect(answer(task)).toBe("2 2/3");
  expect(leftOver(task)).toEqual({ n: 1, of: 2 });
  expect(partIn("2 1/2")).toEqual({ boards: 2, part: { n: 1, of: 2 } });
  const g = begin(task);
  g.choose(0);
  expect(g.state.phase).toBe("off");
  g.choose(1);
  const { all = [], right = -1 } = g.state.reasons ?? {};
  expect(all[right]).toEqual({ n: 2, of: 3 });
  expect(all).toContainEqual({ n: 1, of: 2 });
});
test("in the end one shows it by turning the board over", () => {
  const g = begin({ ...task, level: 4 });
  g.choose(1);
  const { all = [], right = -1 } = g.state.reasons ?? {};
  expect(all[right]).toBe("2 × 4/3");
});
test("only one of the three covers the way", () => {
  for (let seed = 1; seed <= 20; seed++)
    for (const t of made.fractions(chance(seed), "rest") as RestTask[]) {
      const way = t.way.n / t.way.of;
      const covers = (o: string) => Math.abs((amount(o) * t.board.n) / t.board.of - way) < 0.001;
      expect(t.offers.filter(covers), t.id).toEqual([answer(t)]);
    }
});
test("of a board that is longer than the way one needs only a part", () => {
  const t = ditch({ n: 5, of: 2 }, chance(3)) as RestTask;
  expect([t.at, t.level, longer(t), answer(t)]).toEqual(["rest", 3, true, "2/5"]);
  expect(cluesOf(t)).toEqual(["cut", "same"]);
  const g = begin(t);
  g.choose(t.offers.indexOf("2/5"));
  const { all = [], right = -1 } = g.state.reasons ?? {};
  expect(all[right]).toBe("2 : 5");
  expect(new Set(all).size).toBe(3);
  const some = (made.fractions(chance(1), "rest") as RestTask[]).filter((r) => r.level === 3);
  expect(some.length).toBeGreaterThan(20);
  expect(some.every(longer)).toBe(true);
});
test("what another subject sends somebody with comes first, and isn't counted", () => {
  for (const [n, of, at, right] of [
    [1, 6, "boards", 6],
    [1, 16, "boards", 16],
    [3, 8, "rest", "2 2/3"],
    [9, 10, "rest", "1 1/9"],
    [8, 9, "rest", "1 1/8"],
    [9, 8, "rest", "8/9"],
  ] as const) {
    const t = ditch({ n, of }, chance(2));
    expect([t?.at, t && (t.offers as unknown[]).includes(right)], `${n}/${of}`).toEqual([at, true]);
  }
  const first = ditch({ n: 3, of: 8 }, chance(2)) as RestTask;
  const kept: unknown[] = [];
  const g = new Rest({
    tasks: [task],
    kept: { at: 0, run: 0, lately: [] },
    keep: (k) => kept.push(k),
    random: () => 0,
    first,
  });
  expect(g.state.task).toBe(first);
  g.choose(first.offers.indexOf("2 2/3"));
  g.explain(g.state.reasons?.right ?? -1);
  expect(g.state.phase).toBe("done");
  expect(kept).toEqual([]);
  g.next();
  expect(g.state.task).toBe(task);
});
