import { describe, expect, test } from "vitest";
import { times as street } from "../index";
import { climb, homes, type Kept, keptOf, nothing, offBy, SIDE, Times, TOP, waysTo } from "./index";

const tasks = street.packs[0]?.items ?? [];
const begin = (kept: Kept = nothing) => {
  const saved: Kept[] = [];
  const t = new Times({ tasks, kept, keep: (k) => saved.push(k), random: () => 0.4 });
  return { t, saved };
};
/** Goes to a place of the number, and sends it. */
const solve = (t: Times) => {
  const { task } = t.state;
  const all = homes(task.windows).filter(([r]) => !task.floors || r === task.floors);
  for (const [floors, columns] of task.ask === "everywhere" ? all : all.slice(0, 1)) {
    t.step({ floors, columns });
    t.light();
  }
  if (t.state.phase === "why") t.explain(t.state.ways.findIndex((w) => w.comes === task.windows));
};

test("every level has enough tasks, and each of them can be done", () => {
  for (let level = 0; level <= TOP; level++) {
    const here = tasks.filter((t) => t.level === level);
    expect(here.length, `level ${level}`).toBeGreaterThan(5);
    for (const t of here) {
      const s = new Times({ tasks: [t], kept: nothing, keep: () => {} });
      solve(s);
      expect(s.state.phase, t.id).toBe("done");
    }
  }
  expect(new Set(tasks.map((t) => t.id)).size).toBe(tasks.length);
});

test("any rectangle that comes to the number is right", () => {
  for (const [floors, columns] of [
    [6, 7],
    [7, 6],
  ] as const) {
    const t = new Times({
      tasks: tasks.filter((x) => x.id === "light-42"),
      kept: { ...nothing, at: 3 },
      keep: () => {},
    });
    t.step({ floors, columns });
    t.light();
    expect(t.state.phase).toBe("why");
  }
});

describe("a mistake", () => {
  test("is told in whole floors or columns when it is that, and in windows when it isn't", () => {
    expect(offBy({ floors: 6, columns: 8 }, 42)).toEqual({ by: 6, whole: { of: "columns", many: 1 } });
    expect(offBy({ floors: 5, columns: 7 }, 42)).toEqual({ by: -7, whole: { of: "floors", many: -1 } });
    expect(offBy({ floors: 5, columns: 9 }, 42)).toEqual({ by: 3 });
    // Nobody is sent out of the house.
    for (let floors = 1; floors <= SIDE; floors++)
      for (let columns = 1; columns <= SIDE; columns++) {
        const { whole } = offBy({ floors, columns }, 72);
        if (!whole) continue;
        const to = { floors, columns, [whole.of]: { floors, columns }[whole.of] - whole.many };
        expect(to.floors * to.columns).toBe(72);
        expect(Math.max(to.floors, to.columns)).toBeLessThanOrEqual(SIDE);
      }
  });
  test("stays in the house, and one step puts the column out", () => {
    const { t } = begin({ ...nothing, at: 3 });
    const { windows } = t.state.task;
    const [floors, columns] = homes(windows).find(([, c]) => c < SIDE) ?? [1, 1];
    t.step({ floors, columns: columns + 1 });
    t.light();
    expect(t.state).toMatchObject({ phase: "off", missed: 1, house: { floors, columns: columns + 1 } });
    expect(t.ready).toBe(false);
    t.step({ floors, columns });
    expect(t.state).toMatchObject({ phase: "walk", house: { floors, columns } });
    expect(t.ready).toBe(true);
  });
  test("leads to an easier level only after three of them, and never below the first", () => {
    expect(climb({ at: 2, run: 1 }, 1, 0, TOP)).toEqual({ at: 2, run: 0 });
    expect(climb({ at: 2, run: 1 }, 3, 0, TOP)).toEqual({ at: 1, run: 0 });
    expect(climb({ at: 0, run: 0 }, 9, 0, TOP)).toEqual({ at: 0, run: 0 });
  });
});

test("the ways to know it: exactly one works, and the others are the usual mistake", () => {
  for (let floors = 1; floors <= SIDE; floors++)
    for (let columns = 1; columns <= SIDE; columns++) {
      if (floors * columns === 1) continue;
      const ways = waysTo({ floors, columns });
      const right = ways.filter((w) => w.comes === floors * columns);
      expect(ways.length).toBe(3);
      expect(right.length, `${floors} x ${columns}`).toBe(1);
      // No two of them look alike.
      const looks = ways.map((w) => `${w.base.floors} x ${w.base.columns} ${w.more}`);
      expect(new Set(looks).size).toBe(3);
    }
  const t = new Times({ tasks: tasks.filter((x) => x.id === "light-42"), kept: nothing, keep: () => {} });
  t.step({ floors: 6, columns: 7 });
  t.light();
  const wrong = t.state.ways.findIndex((w) => w.comes !== 42);
  t.explain(wrong);
  expect(t.state).toMatchObject({ phase: "unsure", chosen: wrong, tried: [wrong] });
  // 6 x 7 is never one window more than what was mixed up.
  expect([41, 43]).toContain(t.state.ways[wrong]?.comes);
  t.explain(t.state.ways.findIndex((w) => w.comes === 42));
  expect(t.state.phase).toBe("done");
});

test("for who made a mistake before, two that went well lead to the next level, and what was there lately doesn't come again", () => {
  const { t, saved } = begin({ at: 0, run: 0, lately: [] });
  const first = t.state.task.id;
  solve(t);
  t.next();
  expect(t.state.task.id).not.toBe(first);
  solve(t);
  expect(saved.at(-1)).toMatchObject({ at: 1, run: 0 });
  t.next();
  expect(t.state.task.level).toBe(1);
  expect(keptOf(JSON.parse(JSON.stringify(saved.at(-1))))).toEqual(saved.at(-1));
});

test("with the floors given only the columns count, wherever one stands", () => {
  const t = new Times({ tasks: tasks.filter((x) => x.id === "floors-56-7"), kept: nothing, keep: () => {} });
  t.step({ floors: 2, columns: 8 });
  expect(t.state.under).toEqual({ floors: 7, columns: 8 });
  t.light();
  expect(t.state.phase).toBe("why");
});

test("all the places of a number are found one by one, and none counts twice", () => {
  const t = new Times({
    tasks: tasks.filter((x) => x.id === "everywhere-12"),
    kept: nothing,
    keep: () => {},
  });
  t.step({ floors: 3, columns: 4 });
  t.light();
  expect(t.state.found).toHaveLength(1);
  expect(t.ready).toBe(false);
  for (const [floors, columns] of homes(12)) {
    t.step({ floors, columns });
    t.light();
  }
  expect(t.state.found).toHaveLength(4);
  expect(t.state.phase).toBe("done");
});

test("whoever leaves finds it as it was, and what is kept may be anything", () => {
  const { t } = begin();
  t.step({ floors: 2, columns: 3 });
  const { task } = t.state;
  t.leave();
  expect(t.state).toMatchObject({ task, phase: "walk", under: null });
  solve(t);
  t.leave();
  expect(t.state.phase).toBe("walk");
  for (const odd of [null, 7, "x", { at: 99, run: -3, lately: [1, "a"] }, { at: 1.5 }])
    expect(keptOf(odd).at).toBeLessThanOrEqual(TOP);
});

test("a hint begins from what is easy to know", () => {
  const t = new Times({ tasks: tasks.filter((x) => x.id === "light-42"), kept: nothing, keep: () => {} });
  expect(t.helps).toEqual({ from: { floors: 6, columns: 5 }, to: { floors: 6, columns: 7 } });
});

test("how one knows: whatever comes to the number is taken, for every rectangle that can be asked about", () => {
  const asked = new Set(tasks.flatMap((t) => homes(t.windows).map(([r, c]) => `${r}-${c}`)));
  for (const at of asked) {
    const [floors = 1, columns = 1] = at.split("-").map(Number);
    const windows = floors * columns;
    const task = { id: "one", level: 0, ask: "light", windows } as const;
    for (let i = 0; i < 3; i++) {
      const game = new Times({ tasks: [task], kept: nothing, keep() {}, random: () => 0.5 });
      game.step({ floors, columns });
      game.light();
      const way = game.state.ways[i];
      expect(way, at).toBeDefined();
      if (!way) continue;
      // Counted again here, window by window.
      const comes = Array.from({ length: way.base.floors }, () => way.base.columns).reduce(
        (a, b) => a + b,
        way.more,
      );
      game.explain(i);
      expect(game.state.phase, `${at}: ${way.base.floors}×${way.base.columns} and ${way.more}`).toBe(
        comes === windows ? "done" : "unsure",
      );
    }
  }
  expect(asked.size).toBeGreaterThan(40);
});

test("who knows it from the first one on goes up with each of them", () => {
  const { t, saved } = begin();
  for (let i = 1; i <= 3; i++) {
    solve(t);
    expect(saved.at(-1)).toMatchObject({ at: i, run: 0 });
    t.next();
  }
});
