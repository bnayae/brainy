import { expect, test } from "vitest";
import { ARRIVE, type Around, Arrive, type Goal } from "./arrive";

const DT = 0.1;
const goal = (more: Partial<Goal> = {}): Goal => ({
  id: "doors",
  far: 20,
  seen: true,
  side: "left",
  ...more,
});
const walks = (arrive: Arrive, seconds: number, around: Partial<Around> = {}) =>
  Array.from({ length: Math.round(seconds / DT) }, () =>
    arrive.step(DT, { goals: [goal()], at: false, busy: false, ...around }),
  );

test("what one sees needs no sign, and what one doesn't see has one at its side, without a flicker", () => {
  const arrive = new Arrive();
  expect(walks(arrive, 2).every((c) => c?.sign === null)).toBe(true);
  const out = [goal({ seen: false, side: "right" })];
  expect(walks(arrive, 0.2, { goals: out }).at(-1)?.sign).toBe(null);
  expect(walks(arrive, 0.3, { goals: out }).at(-1)?.sign).toBe("right");
  expect(walks(arrive, 0.1).at(-1)?.sign).toBe("right");
  expect(walks(arrive, 0.4).at(-1)?.sign).toBe(null);
});

test("as long as one of them is seen there is no sign, and otherwise it leads to the nearest", () => {
  const arrive = new Arrive();
  const two = (seen: boolean) => [
    goal({ id: "a", far: 9, seen: false, side: "left" }),
    goal({ id: "b", far: 15, seen, side: "right" }),
  ];
  expect(walks(arrive, 1, { goals: two(true) }).at(-1)?.sign).toBe(null);
  expect(walks(arrive, 1, { goals: two(false) }).at(-1)).toMatchObject({ id: "a", sign: "left" });
});

test("between two that are as near it doesn't jump", () => {
  const arrive = new Arrive();
  const at = (a: number, b: number) => [goal({ id: "a", far: a }), goal({ id: "b", far: b })];
  walks(arrive, 0.1, { goals: at(8, 9) });
  expect(walks(arrive, 0.1, { goals: at(9, 8) }).at(-1)?.id).toBe("a");
  expect(walks(arrive, 0.1, { goals: at(11, 8) }).at(-1)?.id).toBe("b");
});

test("whoever doesn't get there is called for a while, and then it rests", () => {
  const arrive = new Arrive();
  const calls = walks(arrive, 60).map((c) => !!c?.calls);
  const first = calls.indexOf(true) * DT;
  expect(first).toBeCloseTo(ARRIVE.walks, 0);
  // Never more than a third of the time.
  expect(calls.filter(Boolean).length / calls.length).toBeLessThan(0.34);
  const runs = calls.filter((c, i) => c && !calls[i - 1]).length;
  expect(runs).toBe(4);
});

test("close to it it calls sooner, and only once", () => {
  const arrive = new Arrive();
  walks(arrive, 1);
  const near = [goal({ far: 5 })];
  const calls = walks(arrive, 20, { goals: near }).map((c) => !!c?.calls);
  expect(calls.indexOf(true) * DT).toBeCloseTo(ARRIVE.lingers, 0);
  expect(calls.filter((c, i) => c && !calls[i - 1]).length).toBe(2);
});

test("whoever is there or was there just now isn't called, and the sign still shows the way back", () => {
  const arrive = new Arrive();
  walks(arrive, 8);
  expect(walks(arrive, ARRIVE.stayed + 1, { at: true }).every((c) => c === null)).toBe(true);
  const after = walks(arrive, ARRIVE.knows - 1, { goals: [goal({ far: 5, seen: false })] });
  expect(after.some((c) => c?.calls)).toBe(false);
  expect(after.at(-1)?.sign).toBe("left");
  expect(walks(arrive, 2).some((c) => c?.calls)).toBe(true);
});

test("whoever only ran through it is called again after a rest, and not at once", () => {
  const arrive = new Arrive();
  walks(arrive, 8.5);
  walks(arrive, 1, { at: true });
  const calls = walks(arrive, 20).map((c) => !!c?.calls);
  expect(calls.indexOf(true) * DT).toBeCloseTo(ARRIVE.rests, 0);
});

test("at a gate, or on the way that one asked for, all of it waits", () => {
  const arrive = new Arrive();
  walks(arrive, ARRIVE.walks + 1);
  expect(walks(arrive, 5, { busy: true }).every((c) => c === null)).toBe(true);
  expect(walks(arrive, 1).some((c) => c?.calls)).toBe(false);
  expect(walks(new Arrive(), 5, { goals: [] }).every((c) => c === null)).toBe(true);
});

test("what one sees is called, and not something nearer behind one's back", () => {
  const arrive = new Arrive();
  const goals = [goal({ id: "behind", far: 5, seen: false }), goal({ id: "before", far: 18 })];
  const calls = walks(arrive, ARRIVE.walks + 2, { goals }).filter((c) => c?.calls);
  expect(calls.length).toBeGreaterThan(0);
  expect(calls.every((c) => c?.id === "before" && c.sign === null)).toBe(true);
});
