import { expect, test } from "vitest";
import { BACK, better, CRACKS, FLOOR, hard, LANDS, type Pose, RESTS, STILLS } from "./hard";

/** The lowest point of her, as a round body that leans on the floor of the cage. */
const low = (p: Pose) => p.at[1] + 0.066 * Math.cos(p.roll) - 0.05;
const all = (from: number, to: number, of: (t: number) => Pose) =>
  Array.from({ length: Math.round((to - from) * 60) }, (_, i) => of(from + i / 60));

test("where the air is bad she tries to sing, comes down from her perch, and looks up for help", () => {
  expect(hard(0).tired).toBe(false);
  expect(hard(CRACKS)).toMatchObject({ tired: true });
  expect(hard(CRACKS).beak).toBeGreaterThan(0.7);
  expect(hard(LANDS + 1).at[1]).toBeLessThan(-0.01);
  expect(hard(LANDS + 1).holds).toBe(0);
  const rests = all(RESTS, RESTS + 12, hard);
  // She never lies still: she breathes, opens her eyes and asks, again and again.
  expect(Math.max(...rests.map((p) => p.asks))).toBeGreaterThan(0.95);
  for (const p of rests) expect(p.shut).toBeLessThan(0.65);
  const beaks = rests.map((p) => p.beak);
  expect(Math.max(...beaks) - Math.min(...beaks)).toBeGreaterThan(0.1);
});
test("she never sinks into the floor, and nothing of it jumps", () => {
  for (const way of [
    all(0, 14, hard),
    all(0, BACK, (t) => better(t, true)),
    all(0, BACK, (t) => better(t, false)),
  ])
    for (const [i, p] of way.entries()) {
      expect(low(p)).toBeGreaterThan(FLOOR - 0.012);
      const was = way[i - 1];
      if (!was) continue;
      for (const c of [0, 1, 2] as const) expect(Math.abs(p.at[c] - was.at[c])).toBeLessThan(0.012);
      expect(Math.abs(p.roll - was.roll)).toBeLessThan(0.12);
    }
});
test("she always comes back to her perch, and is herself again", () => {
  for (const fell of [true, false]) {
    const p = better(BACK, fell);
    expect(p).toMatchObject({ tired: false, holds: 1, shut: 0, asks: 0 });
    for (const v of [...p.at, p.roll, p.pitch, p.flaps, ...p.wings]) expect(v).toBeCloseTo(0, 2);
  }
});
test("without motion every part of it still has a picture of its own", () => {
  const poses = STILLS.map(hard);
  expect(new Set(poses.map((p) => JSON.stringify(p))).size).toBe(STILLS.length);
  expect(poses.at(-1)?.asks).toBeGreaterThan(0.5);
});
