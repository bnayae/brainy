import { expect, test } from "vitest";
import * as made from "../made";
import { chance } from "../made/seeds";
import type { RestTask } from "./item";
import { amount } from "./mixed";
import { answer, leftOver, partIn, Rest } from "./rest";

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
  const g = begin({ ...task, level: 3 });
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
