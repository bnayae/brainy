import { expect, test } from "vitest";
import { climb, ground, type Rung, rungOf, soFar } from "./ladder";

const TOP = 5;
const walk = (from: Rung, ...all: readonly (readonly [missed: number, hints: number])[]) =>
  all.reduce((rung, [missed, hints]) => climb(rung, missed, hints, TOP), from);
const well = [0, 0] as const;

test("who knows it goes up with every answer, as long as nothing went wrong", () => {
  expect(walk(ground, well)).toEqual({ at: 1, run: 0, fast: true });
  expect(walk(ground, well, well, well, well)).toMatchObject({ at: 4 });
  expect(walk(ground, well, well, well, well, well, well, well)).toMatchObject({ at: TOP });
});
test("the first mistake or hint ends the fast way, and then it takes two in a row", () => {
  for (const off of [
    [1, 0],
    [0, 1],
  ] as const) {
    const after = walk(ground, well, well, off);
    expect(after).toEqual({ at: 2, run: 0 });
    expect(walk(after, well)).toEqual({ at: 2, run: 1 });
    expect(walk(after, well, well)).toEqual({ at: 3, run: 0 });
  }
});
test("who went up too fast is led back, as before", () => {
  expect(walk(ground, well, well, [3, 0])).toEqual({ at: 1, run: 0 });
  expect(walk(ground, [3, 0])).toEqual({ at: 0, run: 0 });
});
test("the fast way is for who begins: it is kept between visits, and nobody gets it later", () => {
  expect(rungOf(null, TOP)).toEqual(ground);
  expect(rungOf("nonsense", TOP)).toEqual(ground);
  expect(rungOf(JSON.parse(JSON.stringify(walk(ground, well, well))), TOP)).toEqual({
    at: 2,
    run: 0,
    fast: true,
  });
  expect(rungOf({ at: 2, run: 1 }, TOP)).toEqual({ at: 2, run: 1 });
  expect(rungOf({ at: 99, run: -1, fast: "yes" }, TOP)).toEqual({ at: TOP, run: 0 });
});

test("whoever listens hears how it goes: in a street each task is a round", () => {
  const s = { missed: 2, solved: 1, task: { id: "a" } };
  expect(soFar({ ...s, phase: "off" })).toEqual({ wrong: 2, right: 1, over: false, at: "a" });
  expect(soFar({ ...s, phase: "done" }).over).toBe(true);
});
