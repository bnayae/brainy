import { expect, it } from "vitest";
import { type Exercise, STAGES, TOP } from "./exercise";
import { kindsOf, picture } from "./make";
import { able, after, draw, ground, next, type Rung } from "./way";

/** A player at one stage. `well` says whether an exercise goes well at the first try. */
function play(stage: (typeof STAGES)[number], seed: number, well: (i: number) => boolean, most = 60) {
  let rung: Rung = ground;
  let lately: Exercise[] = [];
  const seen: Exercise[] = [];
  for (let i = 0; i < most && !able(stage, rung); i++) {
    const now = draw(stage, rung, lately, seed * 100 + i);
    lately = now.lately;
    seen.push(now.exercise);
    rung = after(rung, now.exercise, well(i) ? 0 : 1, false);
  }
  return { rung, seen };
}
it("who knows it already is through soon, and nobody gets through without every kind", () => {
  for (const s of STAGES) {
    const { rung, seen } = play(s, 3, () => true);
    expect(able(s, rung)).toBe(true);
    expect(seen.length).toBeLessThanOrEqual(TOP + kindsOf(s, TOP).length);
  }
});
it("who makes mistakes practises more, and gets there too", () => {
  for (const s of STAGES) {
    const { rung, seen } = play(s, 5, (i) => i % 4 !== 0);
    expect(able(s, rung)).toBe(true);
    expect(seen.length).toBeGreaterThan(TOP + kindsOf(s, TOP).length);
  }
});
it("doesn't bring the same one back soon", () => {
  for (const s of STAGES)
    for (let seed = 0; seed < 10; seed++) {
      const { seen } = play(s, seed, () => false, 12);
      const faces = seen.map(picture);
      for (let i = 1; i < faces.length; i++)
        expect(faces.slice(Math.max(0, i - 3), i)).not.toContain(faces[i]);
    }
});
it("three mistakes lead to something easier, and help keeps the place", () => {
  const e = draw("ways", { ...ground, level: 2 }, [], 1).exercise;
  const at: Rung = { level: 2, run: 1, knows: ["out"], fast: true };
  expect(after(at, e, 3, false)).toEqual({ level: 1, run: 0, knows: ["out"], fast: false });
  expect(after(at, e, 0, true)).toEqual({ level: 2, run: 0, knows: ["out"], fast: false });
});
it("lights the way to the first stage that isn't known yet", () => {
  const known: Rung = { ...ground, level: TOP, knows: kindsOf("loop", TOP) };
  expect(next({})).toBe("loop");
  expect(next({ loop: known })).toBe("source");
});
