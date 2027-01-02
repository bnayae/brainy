import { expect, test } from "vitest";
import { table } from "..";
import {
  answerOf,
  FIZZ,
  GREY,
  TABLE_TOP,
  Table,
  type TableTask,
  tableNothing,
  tableTask,
  whyOf,
} from "./index";
import * as made from "./made";
import { chance } from "./made/seeds";

const tasks = [...(table.packs[0]?.items ?? []), ...made.experiments(chance(2))];
const only = (task: TableTask, luck = 0.4) =>
  new Table({
    tasks: [task],
    kept: { ...tableNothing, at: task.level },
    keep() {},
    random: () => luck,
  });
/** Goes on until it is over, and always with the first thing that is still open. */
const plays = (game: Table) => {
  for (let i = 0; i < 40 && game.state.phase !== "done"; i++) {
    const open = game.state.options.findIndex((_, k) => game.open(k));
    expect(open).toBeGreaterThanOrEqual(0);
    game.choose(open);
  }
};

test("every level has experiments, and there is a way through each", () => {
  for (let level = 0; level <= TABLE_TOP; level++)
    expect(tasks.filter((t) => t.level === level).length, `${level}`).toBeGreaterThan(1);
  for (const task of tasks)
    for (const luck of [0, 0.3, 0.7, 0.99]) {
      // In the bowl one may always add the wrong one, and then the other one is the way on.
      const game = only(task, luck);
      if (task.ask === "drops")
        for (let i = 0; i < 9 && game.state.phase !== "why"; i++) game.choose(task.bowl > 0 ? 1 : 0);
      plays(game);
      expect(game.state.phase, task.id).toBe("done");
    }
});

test("exactly one of what can be chosen is right, except in the bowl", () => {
  for (const task of tasks) {
    if (task.ask === "drops") continue;
    const { options } = only(task).state;
    const right = options.filter((_, i) => {
      const game = only(task);
      game.choose(i);
      return game.state.phase !== "off";
    });
    expect(right, task.id).toHaveLength(1);
  }
});

test("each part of acid meets one part of base, and only then it is neither", () => {
  const game = only({ id: "x", level: 0, ask: "drops", bowl: 2 });
  game.choose(1);
  expect(game.state).toMatchObject({ phase: "ask", left: 1, met: 1 });
  // More of the same: one sees that it went further away, and nothing that met comes apart.
  game.choose(0);
  expect(game.state).toMatchObject({ phase: "off", left: 2, met: 1, missed: 1 });
  game.choose(1);
  game.choose(1);
  expect(game.state).toMatchObject({ phase: "why", left: 0, met: 3 });
});

test("the bowl never runs over, and the other one is always open", () => {
  const game = only({ id: "x", level: 0, ask: "drops", bowl: 4 });
  for (let i = 0; i < 12; i++) game.choose(0);
  expect(game.state.left).toBe(6);
  expect([0, 1].map((i) => game.open(i))).toEqual([false, true]);
});

test("what was said before is tried, and then the bowl is as it was", () => {
  const game = only({ id: "x", level: 1, ask: "count", bowl: -3 });
  const at = (n: number) => game.state.options.findIndex((o) => o.kind === "number" && o.n === n);
  game.choose(at(2));
  expect(game.state).toMatchObject({ phase: "off", left: -1, met: 2 });
  game.back();
  expect(game.state).toMatchObject({ phase: "ask", left: -3, met: 0 });
  game.choose(at(3));
  expect(game.state).toMatchObject({ phase: "done", left: 0, met: 3 });
});

test("how much there was is what the base met, without what was added later", () => {
  for (const t of tasks) {
    if (t.ask !== "before") continue;
    expect(answerOf(t) + t.acid).toBe(t.base);
    const numbers = only(t).state.options.map((o) => (o.kind === "number" ? o.n : 0));
    expect(new Set(numbers).size).toBe(4);
    expect(numbers).toContain(answerOf(t));
    // The number that is read and not thought about is there too.
    expect(numbers).toContain(t.base);
  }
});

test("the order of the metals is the one that is known, and a metal without a name can be told by its bubbles", () => {
  expect(FIZZ.Mg > FIZZ.Zn && FIZZ.Zn > FIZZ.Fe && FIZZ.Fe > FIZZ.Cu).toBe(true);
  expect([FIZZ.Cu, FIZZ.Au]).toEqual([0, 0]);
  expect(new Set(GREY.map((m) => FIZZ[m])).size).toBe(GREY.length);
  // Two that don't react would both be right.
  const bad = { id: "x", level: 3, ask: "metals", metals: ["Cu", "Au", "Fe"], want: "none" };
  expect(tableTask.safeParse(bad).success).toBe(false);
});

test("whoever goes away in the middle finds it again, and what is over makes room", () => {
  const game = only({ id: "x", level: 1, ask: "count", bowl: 2 });
  const wrong = game.state.options.findIndex((o) => o.kind === "number" && o.n !== 2);
  game.choose(wrong);
  game.leave();
  expect(game.state).toMatchObject({ phase: "ask", left: 2, tried: [wrong] });
  game.choose(game.state.options.findIndex((o) => o.kind === "number" && o.n === 2));
  expect(game.state.solved).toBe(1);
  game.leave();
  expect(game.state).toMatchObject({ phase: "ask", tried: [], solved: 1 });
});

test("it is asked why, and a wrong answer stays open to another one", () => {
  for (const task of tasks) {
    const why = whyOf(task);
    if (!why || task.ask === "drops") continue;
    const game = only(task);
    for (let i = 0; i < 5 && game.state.phase !== "why"; i++) game.choose(i);
    const wrong = game.state.options.findIndex((o) => o.kind === "why" && o.answer !== 0);
    game.choose(wrong);
    expect(game.state).toMatchObject({ phase: "why", chosen: wrong, tried: [wrong] });
  }
});
