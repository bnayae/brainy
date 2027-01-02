import { describe, expect, test } from "vitest";
import { type FractionsTask, fractionsTask } from "../fractions/item";
import { pick } from "../index";
import * as made from "./index";
import { chance } from "./seeds";

type Task = { id: string; level: number; offers?: readonly (number | string)[] };
const all: Readonly<
  Record<string, readonly [make: (random: () => number) => readonly Task[], least: number[]]>
> = {
  shares: [() => made.shares(), [7, 7, 26, 30, 60]],
  ferries: [made.ferries, [25, 50, 50, 40, 40]],
  windows: [() => made.windows(), [8, 11, 11, 14, 30]],
  rows: [made.rows, [70, 400, 12, 200, 50]],
  experiments: [made.experiments, [6, 8, 11, 20, 3, 6, 2, 50]],
  ...Object.fromEntries(
    Object.entries({
      fountain: [30, 20, 50],
      wall: [12, 14, 20, 20],
      boats: [100, 100, 200, 70],
      barrels: [50, 100, 40, 50, 400],
      towers: [50, 14, 60, 120, 60, 100],
      butterfly: [24, 100, 140, 90],
      bridge: [16, 14, 10, 28],
      pies: [10, 20, 15, 20],
      mixed: [30, 30, 60, 60, 120],
      mosaic: [20, 35, 60, 30],
      lanterns: [20, 60, 80, 80, 80],
      lights: [18, 150, 150, 150, 60],
      rest: [8, 12, 25, 25],
      boards: [18, 17, 40, 25],
    }).map(([at, least]) => [
      at,
      [(random: () => number) => made.fractions(random, at as FractionsTask["at"]), least] as const,
    ]),
  ),
  gates: [made.gates, [500, 300, 300, 200, 18]],
  ladders: [() => made.ladders(), [60, 180, 180, 200, 200]],
  hours: [made.hours, [50, 14, 200, 500, 12]],
  troves: [made.troves, [24, 24, 24, 24, 24]],
  sizes: [made.sizes, [60, 36, 3, 9, 14]],
  plates: [made.plates, [9, 9, 16, 120, 90]],
  heights: [made.heights, [12, 18, 30, 18, 12]],
  nights: [made.nights, [20, 6, 3, 3, 3]],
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
    const places = [0, 0, 0];
    // Gathered, and looked at once: there are so many that asking about each by itself took most of the time.
    const wrong: string[] = [];
    for (let seed = 1; seed <= 100; seed++) {
      for (const { id, offers } of make(chance(seed))) {
        if (!offers) continue;
        if (new Set(offers).size !== 3) wrong.push(`${id}: ${offers}`);
        const answer = id.split("=")[1];
        // Lines of a map lie as they lie there, and what has only few answers doesn't tell them in its name.
        if (!answer) continue;
        const at = offers.findIndex((o) => `${o}` === answer);
        if (at < 0) wrong.push(`${id}: ${offers}`);
        places[at] = (places[at] ?? 0) + 1;
      }
    }
    expect(wrong).toEqual([]);
    const sum = places.reduce((a, b) => a + b, 0);
    for (const n of sum ? places : []) expect(n / sum, `${places}`).toBeGreaterThan(0.28);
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

test("whatever is made for the street of the fractions fits what is asked there", () => {
  for (let seed = 1; seed <= 5; seed++)
    for (const task of made.fractions(chance(seed)))
      expect(fractionsTask.safeParse(task).error, task.id).toBeUndefined();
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
