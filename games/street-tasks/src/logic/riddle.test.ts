import { expect, test } from "vitest";
import { riddle } from "..";
import {
  EXAMPLE_STEPS,
  exampleOf,
  numbersOf,
  Riddle,
  type RiddleKept,
  type RiddleTask,
  riddleKeptOf,
  riddleNothing,
  startOf,
  sumOf,
  tryOut,
  type Values,
  valuesOf,
} from "./index";

const task = riddle.packs[0]?.items[0] as RiddleTask;
const dice = (seed: number) => {
  let n = seed * 7919;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
const right = ({ state }: Riddle) => state.of.indexOf(state.values[task.asks]);

test("it is always two cups, and a cup with a cookie, and the cookie is asked for", () => {
  expect(riddle.packs[0]?.items).toHaveLength(1);
  expect(task).toMatchObject({ signs: ["cup", "cookie"], lines: [[2, 0], [1, 1]], asks: 1 }); // biome-ignore format: the two lines
  expect(startOf(task)).toBe(0);
  // The first time it is what is painted on the board.
  const first = valuesOf(task, [], dice(1));
  expect([sumOf(task, first, 0), sumOf(task, first, 1)]).toEqual([24, 19]);
});

test("whoever comes again finds other numbers, and the answers of the last times are of no use", () => {
  const random = dice(3);
  const before: Values[] = [];
  for (let i = 0; i < 400; i++) {
    const v = valuesOf(task, before, random);
    const last = before.slice(-6);
    expect(last.map((o) => o[1])).not.toContain(v[1]);
    expect(v[0]).not.toBe(last.at(-1)?.[0]);
    // About as hard as 24 and 19: whole, more than nothing, and not the same.
    for (const n of v) expect(Number.isInteger(n) && n > 2 && n < 16).toBe(true);
    expect(v[0]).not.toBe(v[1]);
    for (const k of [0, 1]) expect(sumOf(task, v, k)).toBeLessThan(31);
    before.push(v);
  }
  expect(new Set(before.map(String)).size).toBeGreaterThan(60);
});

test("with the right number both lines come out, and with each other one exactly one does", () => {
  const random = dice(5);
  const where = [0, 0, 0];
  const before: Values[] = [];
  for (let i = 0; i < 600; i++) {
    const v = valuesOf(task, before, random);
    before.push(v);
    const all = numbersOf(task, v, random);
    expect(new Set(all).size, `${v}: ${all}`).toBe(3);
    // What the cup is worth is always one of them: it is what comes out on the way.
    expect(all).toContain(v[0]);
    expect(Math.min(...all)).toBeGreaterThan(0);
    const on = all.indexOf(v[1]);
    where[on] = (where[on] ?? 0) + 1;
    for (const n of all) {
      const { values, sums } = tryOut(task, v, n);
      expect(values.every((a) => a > 0 && Number.isInteger(a))).toBe(true);
      const comes = sums.filter((sum, k) => sum === sumOf(task, v, k)).length;
      expect(comes, `${v}: ${n}`).toBe(n === v[1] ? 2 : 1);
    }
  }
  // The right one isn't always on the same side.
  for (const n of where) expect(n).toBeGreaterThan(150);
});

test("whoever works it out is there at once, and whoever guesses shows first where one begins", () => {
  const kept: RiddleKept[] = [];
  const game = () =>
    new Riddle({ task, kept: kept.at(-1) ?? riddleNothing, keep: (k) => kept.push(k), random: dice(7) });
  const quick = game();
  quick.choose(right(quick));
  expect(quick.state).toMatchObject({ phase: "done", solved: 1 });
  expect(kept).toHaveLength(1);

  const slow = game();
  expect(slow.state.values).not.toEqual(quick.state.values);
  const good = right(slow);
  const [a, b] = [0, 1, 2].filter((i) => i !== good) as [number, number];
  slow.choose(a);
  expect(slow.state).toMatchObject({ ask: { is: "start" }, phase: "ask", tried: [] });
  slow.choose(2);
  slow.choose(1);
  expect(slow.state).toMatchObject({ ask: { is: "start" }, phase: "unsure", tried: [1] });
  slow.choose(0);
  expect(slow.state).toMatchObject({ ask: { is: "value" }, known: true, tried: [a] });
  slow.choose(b);
  expect(slow.state).toMatchObject({ ask: { is: "value" }, phase: "unsure", tried: [a, b] });
  slow.choose(good);
  expect(slow.state.phase).toBe("done");
});

test("who leaves in the middle finds it as it was, and the next time the numbers are others", () => {
  const game = new Riddle({ task, kept: riddleNothing, keep() {}, random: dice(9) });
  const was = game.state;
  game.next();
  expect(game.state).toBe(was);
  game.choose(right(game));
  game.next();
  expect(game.state).toMatchObject({ phase: "ask", solved: 1, tried: [] });
  expect(game.state.values).not.toEqual(was.values);
});

test("what an older version kept is read as well, and it begins anew", () => {
  expect(riddleKeptOf({ at: 3, run: 0, lately: ["x-and-y"] })).toEqual(riddleNothing);
  expect(riddleKeptOf({ lately: [[12, 7]] }).lately).toEqual([[12, 7]]);
  expect(riddleKeptOf(null)).toEqual(riddleNothing);
});

test("the help works out another riddle: the same way, other things, and none of the numbers of this one", () => {
  for (const { items } of riddle.packs)
    for (const t of items as RiddleTask[])
      for (let a = t.least[0]; a <= t.most[0]; a++)
        for (let b = t.least[1]; b <= t.most[1]; b++) {
          if (a === b) continue;
          const v: Values = [a, b];
          const of = numbersOf(t, v, dice(a * 31 + b));
          const { task: other, values, step } = exampleOf(t, v, of);
          expect(step).toBe(0);
          expect({ lines: other.lines, asks: other.asks }).toEqual({ lines: t.lines, asks: t.asks });
          for (const sign of other.signs) expect(t.signs).not.toContain(sign);
          const board = [...v, ...of, sumOf(t, v, 0), sumOf(t, v, 1)];
          const shown = [...values, sumOf(other, values, 0), sumOf(other, values, 1)];
          for (const n of shown) expect(board, `${v}: ${values}`).not.toContain(n);
          expect(Math.max(...shown)).toBeLessThan(21);
        }
});

test("the help is turned step by step, and then the riddle is there as it was", () => {
  const game = new Riddle({ task, kept: riddleNothing, keep() {}, random: dice(11) });
  const wrong = [0, 1, 2].filter((i) => i !== right(game)) as [number, number];
  game.choose(wrong[0]);
  game.choose(1);
  expect(game.state.misses).toBe(2);
  const was = game.state;
  game.learn();
  expect(game.state.example?.step).toBe(0);
  // Nothing of the riddle moves meanwhile.
  game.choose(0);
  game.hint();
  game.turn(-1);
  expect(game.state).toMatchObject({
    ask: was.ask,
    tried: was.tried,
    hints: was.hints,
    example: { step: 0 },
  });
  for (let i = 1; i < EXAMPLE_STEPS; i++) {
    game.turn(1);
    expect(game.state.example?.step).toBe(i);
  }
  game.turn(1);
  expect(game.state).toEqual({ ...was, misses: 0 });
  game.learn();
  game.turn(1);
  game.close();
  expect(game.state.example).toBe(null);
  // And it begins anew each time.
  game.learn();
  expect(game.state.example?.step).toBe(0);
});
