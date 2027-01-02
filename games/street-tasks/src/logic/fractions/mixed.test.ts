import { expect, test } from "vitest";
import * as made from "../made";
import { chance } from "../made/seeds";
import type { MixedTask } from "./item";
import { amount, answer, carries, Mixed, mixed, whyOf } from "./mixed";

const of4 = (does: "add" | "take", a: number, b: number, offers: string[]): MixedTask => ({
  id: "a",
  level: 0,
  at: "mixed",
  does,
  a: { n: a, of: 4 },
  b: { n: b, of: 4 },
  offers,
});
test("whole ones by themselves and slices by themselves, and what is full is one more", () => {
  expect(mixed(13, 4)).toBe("3 1/4");
  expect(mixed(3, 4)).toBe("3/4");
  expect(mixed(8, 4)).toBe("2");
  expect(amount("2 5/4")).toBe(3.25);
  const sum = of4("add", 6, 7, ["2 1/4", "3 1/4", "2 5/8"]);
  expect(answer(sum)).toBe("3 1/4");
  expect(carries(sum)).toBe(true);
  const less = of4("take", 13, 7, ["2 2/4", "1 2/4", "1 1/4"]);
  expect(answer(less)).toBe("1 2/4");
  expect(whyOf(less)).toBe("cut");
  const g = new Mixed({ tasks: [less], kept: { at: 0, run: 0, lately: [] }, keep() {}, random: () => 0 });
  g.choose(0);
  expect(g.state.phase).toBe("off");
  g.choose(1);
  expect(g.state.phase).toBe("why");
  const { all = [], right = -1 } = g.state.reasons ?? {};
  expect(all[right]).toBe("2 5/4");
  expect(all).toContain("3 5/4");
});
test("one of three is right, and none of the others is as much", () => {
  for (let seed = 1; seed <= 20; seed++)
    for (const task of made.fractions(chance(seed), "mixed") as MixedTask[]) {
      const value = amount(answer(task));
      expect(
        task.offers.filter((o) => Math.abs(amount(o) - value) < 0.001),
        task.id,
      ).toEqual([answer(task)]);
    }
});
