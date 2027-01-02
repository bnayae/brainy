import { describe, expect, test } from "vitest";
import { pick } from "../index";
import * as made from "./index";
import { chance } from "./seeds";

type Task = { id: string; level: number; offers?: readonly number[] };
const all: Readonly<
  Record<string, readonly [make: (random: () => number) => readonly Task[], least: number[]]>
> = {
  shares: [() => made.shares(), [7, 7, 26, 30, 60]],
  ferries: [made.ferries, [25, 50, 50, 40, 40]],
  windows: [() => made.windows(), [8, 11, 11, 14, 30]],
  rows: [made.rows, [70, 400, 12, 200, 50]],
  experiments: [made.experiments, [6, 8, 11, 20, 3, 6, 2, 50]],
  ladders: [() => made.ladders(), [60, 180, 180, 200, 200]],
};

describe.each(Object.entries(all))("%s", (_, [make, least]) => {
  test("there are enough of them at each level, and each is there once", () => {
    const tasks = make(chance(1));
    least.forEach((n, level) => {
      const ids = tasks.filter((t) => t.level === level).map((t) => t.id);
      expect(ids.length, `level ${level}`).toBeGreaterThanOrEqual(n);
      expect(new Set(ids).size).toBe(ids.length);
    });
    expect(tasks.every((t) => least[t.level] !== undefined)).toBe(true);
  });

  test("the right answer is one of three, and as often in each place", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const places = [0, 0, 0];
      for (const { id, offers } of make(chance(seed))) {
        if (!offers) return;
        expect(new Set(offers).size, id).toBe(3);
        const answer = id.split("=")[1];
        if (!answer) continue;
        const at = offers.indexOf(Number(answer));
        expect(at, `${id}: ${offers}`).toBeGreaterThanOrEqual(0);
        places[at] = (places[at] ?? 0) + 1;
      }
      const sum = places.reduce((a, b) => a + b, 0);
      for (const n of places) expect(n / sum, `${places}`).toBeGreaterThan(0.25);
    }
  });

  test("whoever goes on and on meets none of the last ones again, and not the same answer at once", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const random = chance(seed);
      for (const level of least.keys()) {
        const tasks = make(random);
        const here = tasks.filter((t) => t.level === level);
        // So many others there are before one may come again.
        const many = Math.min(12, Math.ceil(here.length / 2) - 1);
        const answers = new Set(here.map((t) => t.id.split("=")[1]));
        let lately: string[] = [];
        for (let i = 0; i < 40; i++) {
          const { id } = pick(tasks, level, lately, random);
          if (many) expect(lately.slice(-many), id).not.toContain(id);
          const answer = id.split("=")[1];
          if (answer && answers.size > 5 && here.length > 40)
            expect(lately.slice(-2).map((l) => l.split("=")[1])).not.toContain(answer);
          lately = [...lately, id].slice(-12);
        }
      }
    }
  });
});

test("every kind has its turn, however many there are of another", () => {
  const random = chance(5);
  const tasks = made.experiments(random);
  const seen = new Set<string>();
  let lately: string[] = [];
  for (let i = 0; i < 40; i++) {
    const { id } = pick(tasks, 7, lately, random);
    seen.add(id.split("-")[0] ?? "");
    lately = [...lately, id].slice(-12);
  }
  expect([...seen].sort()).toEqual([
    "before",
    "count",
    "foam",
    "metals_most",
    "metals_none",
    "silver",
    "unknown",
  ]);
});
