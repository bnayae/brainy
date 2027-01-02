import { expect, test } from "vitest";
import { Clues } from "./clues";
import { cluesOf } from "./doors-clues";
import type { DoorsTask } from "./doors-item";

const task: DoorsTask = { id: "a", level: 0, ask: "name", n: 6, doors: ["tent", "gem", "frame"] };
const floor: DoorsTask = { id: "b", level: 4, ask: "floor", doors: ["even5", "even6", "even8"] };

test("each kind of question has something to find out, on both sides", () => {
  for (const ask of ["name", "sides", "not", "angles", "floor"] as const)
    expect(cluesOf({ ...task, ask } as DoorsTask).length).toBeGreaterThan(1);
});

test("one is open at a time, another press closes it, and what belongs to another question does nothing", () => {
  const clues = new Clues(cluesOf);
  clues.press(task, "name");
  expect(clues.open).toBe("name");
  clues.press(task, "side");
  expect(clues.open).toBe("side");
  clues.press(task, "side");
  expect(clues.open).toBe(null);
  clues.press(floor, "side");
  expect(clues.open).toBe(null);
  expect(clues.all(task, false).filter((c) => c.seen).length).toBe(2);
});

test("only after a door that wasn't it one of them calls, and never while one is read", () => {
  const clues = new Clues(cluesOf);
  const calls = (missed: boolean) =>
    clues
      .all(task, missed)
      .filter((c) => c.next)
      .map((c) => c.id);
  expect(calls(false)).toEqual([]);
  expect(calls(true)).toEqual(["name"]);
  clues.press(task, "name");
  expect(calls(true)).toEqual([]);
  clues.close();
  expect(calls(true)).toEqual(["side"]);
  for (const c of ["side", "looks"]) clues.press(task, c);
  clues.close();
  expect(calls(true)).toEqual([]);
});

test("another exercise begins with all of them closed and new", () => {
  const clues = new Clues(cluesOf);
  clues.begin("a 0");
  clues.press(task, "name");
  clues.begin("a 0");
  expect(clues.open).toBe("name");
  clues.begin("b 1");
  expect(clues.open).toBe(null);
  expect(clues.all(task, false).some((c) => c.seen)).toBe(false);
});
