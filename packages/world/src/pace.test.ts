import { afterEach, expect, test } from "vitest";
import { steps } from "./pace";

const taken = (gone: number) => {
  const all: [number, boolean][] = [];
  steps(gone, (dt, drawn) => all.push([Number(dt.toFixed(4)), drawn]));
  return all;
};
const many = (n?: number) => Object.assign(globalThis, { brainySteps: n });
afterEach(() => many());

test("for a player a picture is one step, and never a long one", () => {
  expect(taken(0)).toEqual([[0, true]]);
  expect(taken(1 / 60)).toEqual([[0.0167, true]]);
  expect(taken(0.8)).toEqual([[0.05, true]]);
  expect(taken(-1)).toEqual([[0, true]]);
});

test("a computer that draws slowly may take several short ones, and only the last is drawn", () => {
  many(8);
  expect(taken(1 / 60)).toEqual([[0.0167, true]]);
  expect(taken(0.12)).toEqual([
    [0.04, false],
    [0.04, false],
    [0.04, true],
  ]);
  const slow = taken(3);
  expect(slow).toHaveLength(8);
  expect(slow.every(([dt]) => dt === 0.05)).toBe(true);
  expect(slow.filter(([, drawn]) => drawn)).toHaveLength(1);
});
