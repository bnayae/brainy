import { expect, test } from "vitest";
import pack from "../packs/square-jets.json";
import {
  answerOf,
  askedAt,
  highOf,
  isFirst,
  Jets,
  keptOf,
  LEVELS,
  manyOf,
  rightOf,
  stepAt,
  worth,
} from "./jets";
import { JETS, jetsTask, type Way } from "./jets-item";
import { rows } from "./made";
import { chance } from "./made/seeds";

const all = [...pack.items.map((t) => jetsTask.parse(t)), ...rows(chance(3))];

test("each level has enough tasks, and exactly one of the three is right, not always in the same place", () => {
  expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  for (let level = 0; level < LEVELS; level++) {
    const these = all.filter((t) => t.level === level);
    expect(these.length, `level ${level}`).toBeGreaterThan(8);
    expect(new Set(these.map(rightOf)).size, `level ${level}`).toBe(3);
  }
  for (const t of all) {
    expect(rightOf(t), t.id).toBeGreaterThanOrEqual(0);
    expect(new Set(t.offers).size, t.id).toBe(3);
  }
});
test("every jet has a height that one can see, and none goes out of the picture", () => {
  for (const t of all) {
    const row = Array.from({ length: manyOf(t) }, (_, i) => highOf(t, i));
    expect(Math.min(...row), t.id).toBeGreaterThan(0);
    expect(Math.max(...row, ...(t.ask === "far" ? [] : t.offers)), t.id).toBeLessThanOrEqual(JETS.most);
  }
});
test("the numbers go on as they say", () => {
  const row = (id: string) => {
    const t = all.find((one) => one.id === id) as (typeof all)[number];
    return Array.from({ length: 5 }, (_, i) => highOf(t, i));
  };
  expect(row("jets-next-add-4-3")).toEqual([4, 7, 10, 13, 16]);
  expect(row("jets-next-add-20-down3")).toEqual([20, 17, 14, 11, 8]);
  expect(row("jets-next-times-1-2")).toEqual([1, 2, 4, 8, 16]);
  expect(row("jets-next-grow-1-3-2")).toEqual([1, 4, 9, 16, 25]);
  const far = all.find((t) => t.id === "jets-far-4-3") as (typeof all)[number];
  expect([askedAt(far), answerOf(far), worth(far, "times"), worth(far, "none")]).toEqual([9, 31, 40, 27]);
});
test("the right reason is so in every step, and the others fail in one that is seen", () => {
  for (const t of all) {
    const g = new Jets({ tasks: [t], kept: keptOf({ at: t.level }), keep() {}, random: () => 0.4 });
    g.choose(rightOf(t));
    const { reasons, phase } = g.state;
    expect(phase, t.id).toBe("why");
    expect(new Set(reasons?.all).size, t.id).toBe(3);
    if (t.ask === "far") {
      // Each way comes to another number, and only one of them is the height of the tenth jet.
      const all = (reasons?.all ?? []) as Way[];
      expect(new Set(all.map((way) => worth(t, way))).size, t.id).toBe(3);
      expect(all.map((way) => worth(t, way)).indexOf(answerOf(t)), t.id).toBe(reasons?.right);
      continue;
    }
    if (isFirst(t)) {
      expect(reasons?.all[reasons.right], t.id).toBe(`${highOf(t, JETS.row)}`);
      continue;
    }
    if (t.how === "grow") continue;
    const fits = (r: string) =>
      [1, 2, 3, 4].every((i) => {
        const n = Number(r.slice(1));
        const was = highOf(t, i - 1);
        return highOf(t, i) === (r[0] === "×" ? was * n : r[0] === "+" ? was + n : was - n);
      });
    expect(reasons?.all.map((r) => fits(`${r}`)).indexOf(true), t.id).toBe(reasons?.right);
    expect(reasons?.all.filter((r) => fits(`${r}`)).length, t.id).toBe(1);
  }
});
test("what grows is never taken for what is doubled: the jumps of the one aren't those of the other", () => {
  for (const t of all.filter((one) => one.how === "grow")) {
    const steps = [1, 2, 3, 4].map((i) => stepAt(t, i));
    expect(
      steps.every((s, i) => !i || s === (steps[i - 1] as number) * 2),
      t.id,
    ).toBe(false);
  }
});
