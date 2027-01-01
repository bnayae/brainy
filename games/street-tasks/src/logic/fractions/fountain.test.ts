import { expect, test } from "vitest";
import pack from "../../packs/fractions-fountain.json";
import { HINTS, nothing } from "./flow";
import { check, Fountain, goal, LEVELS, PARTS, reasons } from "./fountain";
import { compare, fraction, inParts, same, simplest } from "./fraction";
import { type FountainTask, fountainTask } from "./item";

const tasks = pack.items.map((i) => fountainTask.parse(i));
const seeded = (seed: number) => {
  let n = seed * 7919 + 1;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
const first = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Floods and dries parts until so many are wet. */
function fill(game: Fountain, to: number) {
  for (let i = 0; i < PARTS && game.state.did.length < to; i++) if (!game.state.did.includes(i)) game.turn(i);
  while (game.state.did.length > to) game.turn(game.state.did.at(-1) as number);
}

test("fractions: the same amount under other names", () => {
  expect(simplest(fraction(6, 8))).toEqual({ n: 3, of: 4 });
  expect(same(fraction(1, 2), fraction(3, 6))).toBe(true);
  expect(compare(fraction(2, 3), fraction(3, 4))).toBeLessThan(0);
  expect(inParts(fraction(3, 4), 8)).toBe(6);
  expect(inParts(fraction(1, 3), 8)).toBeNull();
});

test("every level has enough to go on, and every task can be done", () => {
  for (const level of first(LEVELS)) expect(tasks.filter((t) => t.level === level).length).toBeGreaterThan(4);
  for (const t of tasks) {
    expect(goal(t)).toBeGreaterThan(0);
    expect(goal(t)).toBeLessThan(PARTS);
  }
});

test("a miss says how many, and marks exactly as many parts", () => {
  for (const t of tasks)
    for (const n of first(PARTS + 1)) {
      const miss = check(t, first(n));
      if (n === goal(t)) {
        expect(miss).toBeNull();
        continue;
      }
      expect(miss?.more).toBe(n - goal(t));
      expect(miss?.marked.length).toBe(Math.abs(n - goal(t)));
      for (const i of miss?.marked ?? []) expect(i < n).toBe(n > goal(t));
    }
  const three = tasks.find((t) => t.ask.n === 3 && t.ask.of === 4 && !t.dry) as FountainTask;
  expect(check(three, [0, 1, 2])?.counted).toBe(true);
});

test("one drawing shows why, the three are different, and it isn't always in the same place", () => {
  for (const t of tasks) {
    const places = new Set<number>();
    for (let seed = 1; seed < 20; seed++) {
      const { all, right } = reasons(t, seeded(seed));
      places.add(right);
      expect(new Set(all.map((r) => r.kind + r.n)).size).toBe(3);
      expect(all[right]).toEqual({ kind: "of", n: goal(t) });
      for (const r of all) expect(r.n).toBeGreaterThan(0);
    }
    expect(places.size).toBe(3);
  }
});

test("one climbs by doing well, and nothing is taken away for a mistake", () => {
  const kept: (typeof nothing)[] = [];
  const game = new Fountain({ tasks, kept: nothing, keep: (k) => kept.push(k), random: seeded(3) });
  const solve = () => {
    const { task } = game.state;
    fill(game, goal(task));
    game.send();
    expect(game.state.phase).toBe("why");
    game.explain(game.state.reasons?.right ?? -1);
    expect(game.state.phase).toBe("done");
    game.next();
  };
  for (let i = 0; i < 6; i++) solve();
  expect(game.level).toBe(LEVELS - 1);
  // A mistake in the amount, and one in the reason.
  const { task } = game.state;
  fill(game, goal(task) === 1 ? 2 : goal(task) - 1);
  game.send();
  expect(game.state.phase).toBe("off");
  expect(game.ready).toBe(false);
  game.send();
  expect(game.state.missed).toBe(1);
  fill(game, goal(task));
  expect(game.state.miss).toBeNull();
  game.send();
  const wrong = [0, 1, 2].find((i) => i !== game.state.reasons?.right) as number;
  game.explain(wrong);
  expect(game.state.phase).toBe("unsure");
  game.explain(wrong);
  expect(game.state.missed).toBe(2);
  game.explain(game.state.reasons?.right ?? -1);
  expect(game.state.phase).toBe("done");
  expect(game.level).toBe(LEVELS - 1);
  expect(kept.length).toBe(7);
});

test("one may leave at any moment and come back, and hints end", () => {
  const game = new Fountain({ tasks, kept: nothing, keep() {}, random: seeded(5) });
  game.turn(7);
  const { task, did } = game.state;
  game.leave();
  expect(game.state.task).toBe(task);
  expect(game.state.did).toBe(did);
  for (let i = 0; i < 9; i++) game.hint();
  expect(game.state.hints).toBe(HINTS);
});
