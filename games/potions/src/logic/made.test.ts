import { expect, test } from "vitest";
import {
  ASKS,
  type Ask,
  answerOf,
  EVEN,
  far,
  isRight,
  keyOf,
  POTIONS,
  sideOf,
  sum,
  type Task,
  task,
  watered,
} from "./item";
import { LATELY, make, POT } from "./made";

/** Always the same chance, so that what fails once fails again. */
const chance = (seed: number) => {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const asks = POTIONS.flatMap((p) => ASKS[p] as readonly Ask[]);
const many = (ask: Ask, each = (_: Task) => {}) => {
  const all = Array.from({ length: 400 }, (_, i) => make(ask, 0, [], chance(i + 1)));
  for (const t of all) each(t);
  return all;
};

test.each(asks)("%s: four hundred of them, and each can be solved in exactly one way", (ask) => {
  const all = many(ask, (t) => {
    expect(task.safeParse(t).success, keyOf(t)).toBe(true);
    expect(
      [0, 1, 2].filter((i) => isRight(t, i)),
      keyOf(t),
    ).toHaveLength(1);
  });
  // There is always something new, and the right one stands anywhere.
  expect(new Set(all.map(keyOf)).size).toBeGreaterThan(ask === "need" ? 15 : 25);
  expect(new Set(all.map((t) => t.order.indexOf(answerOf(t)))).size).toBe(3);
});

test.each(asks)("%s: none of the last ones comes back", (ask) => {
  const r = chance(77);
  const lately: string[] = [];
  for (let i = 0; i < 120; i++) {
    const key = keyOf(make(ask, 0, lately, r));
    expect(lately).not.toContain(key);
    lately.push(key);
    if (lately.length > LATELY) lately.shift();
  }
});

test("the marks are in the cauldron, and none covers another", () => {
  for (const ask of ["last", "meet"] as const)
    many(ask, (t) => {
      if (!("marks" in t)) return;
      for (const [i, m] of t.marks.entries()) {
        expect(Math.abs(m.x)).toBeLessThanOrEqual(POT.wide);
        expect(m.y).toBeGreaterThanOrEqual(POT.low);
        expect(m.y).toBeLessThanOrEqual(POT.top);
        for (const n of t.marks.slice(i + 1)) expect(far(m, n)).toBeGreaterThanOrEqual(5);
      }
    });
});

test("where two meet is as far from both", () => {
  many("meet", (t) => {
    if (t.ask !== "meet") return;
    const m = t.marks[answerOf(t)];
    if (m) expect(far(m, t.touch)).toBeCloseTo(far(m, t.other));
  });
});

test("acid, neither and base all come, and what came last doesn't give it away", () => {
  const all = many("left").flatMap((t) => (t.ask === "left" ? [t] : []));
  const sides = all.map((t) => sideOf(sum(t.pours)));
  for (const s of ["acid", "even", "base"]) expect(sides.filter((x) => x === s).length).toBeGreaterThan(60);
  const last = all.filter((t) => sideOf(t.pours.at(-1) ?? 0) === sideOf(sum(t.pours)));
  expect(last.length).toBeLessThan(all.length * 0.7);
});

test("water brings it nearer to the middle and never past it", () => {
  expect([watered(2, 1), watered(2, 3), watered(5, 4), watered(12, 2), watered(8, 3)]).toEqual([
    3, 5, 7, 10, 7,
  ]);
  many("water", (t) => {
    if (t.ask === "water") expect(t.of.every((n) => n >= 0 && n <= 14)).toBe(true);
    if (t.ask === "water") expect(Math.sign(t.from - EVEN)).toBe(Math.sign(watered(t.from, t.times) - EVEN));
  });
});
