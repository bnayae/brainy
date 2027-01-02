import { expect, test } from "vitest";
import * as made from "../made";
import { chance } from "../made/seeds";
import { same } from "./fraction";
import type { LanternsTask } from "./item";
import { beside, gapOf, gaps, inOrder, Lanterns, partsOf, placeOf } from "./lanterns";

const at = (hung: string[], mine: string, most: 1 | 2 = 1): LanternsTask => ({
  id: "a",
  level: 0,
  at: "lanterns",
  hung,
  mine,
  most,
});
const begin = (task: LanternsTask) =>
  new Lanterns({ tasks: [task], kept: { at: 0, run: 0, lately: [] }, keep() {}, random: () => 0 });

test("every number has its place, however it is written", () => {
  expect(placeOf("3/4")).toBe(0.75);
  expect(placeOf("0.4")).toBe(0.4);
  expect(placeOf("7/5")).toBeCloseTo(1.4);
  expect(gapOf(at(["1/4", "3/4"], "0.4"))).toBe(1);
  expect(gapOf(at(["1/2"], "1/8"))).toBe(0);
  expect(inOrder(at(["1/2", "7/4"], "5/4", 2))).toEqual(["1/2", "5/4", "7/4"]);
  expect(beside(at(["1/4", "3/4"], "0.4"))).toBe("1/4");
  expect(partsOf("0.25")).toEqual({ n: 1, of: 4 });
  expect(partsOf("1.2")).toEqual({ n: 12, of: 10 });
});
test("one hangs it in the wrong gap, then where it belongs, and shows it in a picture", () => {
  const g = begin(at(["1/2"], "1/8"));
  expect(gaps(g.state.task)).toEqual([0, 1]);
  g.choose(1);
  expect(g.state).toMatchObject({ phase: "off", did: { pick: 1, tried: [1] } });
  g.choose(0);
  expect(g.state.phase).toBe("why");
  const { all = [], right = -1 } = g.state.reasons ?? {};
  expect(all[right]).toEqual({ n: 1, of: 8 });
  g.explain(right);
  expect(g.state.phase).toBe("done");
});
test("none hides another, and only one of the three pictures shows it", () => {
  for (let seed = 1; seed <= 30; seed++)
    for (const task of made.fractions(chance(seed), "lanterns") as LanternsTask[]) {
      const places = inOrder(task).map((t) => placeOf(t) / task.most);
      places.forEach((p, i) => void (i && expect(p - (places[i - 1] ?? 0), task.id).toBeGreaterThan(0.12)));
      const g = begin({ ...task, level: 0 });
      g.choose(gapOf(task));
      const { all = [], right = -1 } = g.state.reasons ?? {};
      expect(all, task.id).toHaveLength(3);
      all.forEach((f, i) => void expect(same(f, partsOf(task.mine)), task.id).toBe(i === right));
    }
});
