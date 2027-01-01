import { expect, test } from "vitest";
import { riddle } from "..";
import {
  numbersOf,
  RIDDLE_TOP,
  Riddle,
  type RiddleTask,
  riddleNothing,
  startOf,
  sumOf,
  tryOut,
} from "./index";

const tasks = riddle.packs[0]?.items ?? [];
const only = (task: RiddleTask, random = () => 0.4) =>
  new Riddle({ tasks: [task], kept: { ...riddleNothing, at: task.level }, keep() {}, random });

test("with the right number every line comes out, and with each other one exactly one doesn't", () => {
  for (const task of tasks)
    for (const chance of [0, 0.3, 0.6, 0.99]) {
      const all = numbersOf(task, () => chance);
      expect(all, task.id).toHaveLength(3);
      expect(new Set(all).size).toBe(3);
      const comes = (n: number) => tryOut(task, n).sums.filter((sum, i) => sum === sumOf(task, i)).length;
      expect(all.map(comes).sort(), task.id).toEqual([1, 1, 2]);
      expect(comes(task.values[task.asks])).toBe(2);
    }
});

test("one begins with the line that is enough by itself, and at the top none is", () => {
  for (const task of tasks) expect(startOf(task) < 0, task.id).toBe(task.level === RIDDLE_TOP);
  const first = tasks.find((t) => t.id === "cafe-first") as RiddleTask;
  expect([sumOf(first, 0), sumOf(first, 1)]).toEqual([24, 19]);
  expect(tryOut(first, 9)).toEqual({ values: [10, 9], sums: [20, 19] });
});

test("every level has enough tasks, and each comes to its end", () => {
  for (let level = 0; level <= RIDDLE_TOP; level++)
    expect(tasks.filter((t) => t.level === level).length, `${level}`).toBeGreaterThan(3);
  for (const task of tasks) {
    const game = only(task);
    for (const i of [0, 1, 2]) game.choose(i);
    expect(game.state.ask.is, task.id).toBe(task.level === RIDDLE_TOP ? "both" : "start");
    for (const i of [0, 1, 2]) game.choose(i);
    expect(game.state.phase, task.id).toBe("done");
  }
});

test("who leaves in the middle finds it as it was, and what is over begins anew", () => {
  const game = only(tasks[0] as RiddleTask);
  const was = game.state;
  game.leave();
  expect(game.state).toBe(was);
  for (let k = 0; k < 2; k++) for (const i of [0, 1, 2]) game.choose(i);
  game.leave();
  expect(game.state).toMatchObject({ phase: "ask", solved: 1, tried: [] });
});
