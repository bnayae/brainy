import { describe, expect, it } from "vitest";
import { AT, aside, braked, PIECE, pace, ROUND, SIDE, sideOf } from "./track";

describe("the way of the race", () => {
  it("is one way at the beginning of a piece and at its end, and two around the house", () => {
    for (let n = 0; n < 4; n++) {
      expect(aside(n * PIECE)).toBe(0);
      expect(aside(n * PIECE + AT.rings)).toBeCloseTo(SIDE, 1);
      for (let p = AT.house + 3; p < AT.back - 1; p++) expect(aside(n * PIECE + p)).toBeCloseTo(ROUND);
      expect(aside((n + 1) * PIECE - 0.01)).toBeCloseTo(0, 3);
    }
  });
  it("has no corner that one couldn't run around", () => {
    for (let s = 0; s < PIECE; s += 0.1) expect(Math.abs(aside(s + 0.1) - aside(s))).toBeLessThan(0.14);
  });
  it("stands still before the circles for as long as no side was chosen, and never after one was", () => {
    for (let n = 0; n < 4; n++) {
      let s = n * PIECE;
      for (let i = 0; i < 3000; i++) s += braked(pace(20), s, false) / 60;
      expect(s - n * PIECE).toBeGreaterThan(AT.stands - 0.5);
      expect(s - n * PIECE).toBeLessThan(AT.stands + 0.5);
      expect(braked(6, s, true)).toBe(6);
    }
  });
  it("gets faster slowly, and has an end", () => {
    expect(pace(1)).toBeGreaterThan(pace(0));
    expect(pace(1000)).toBe(pace(20));
  });
  it("takes only a real push of the stick for a side", () => {
    expect([sideOf(0.1), sideOf(-0.2), sideOf(0.8), sideOf(-0.8)]).toEqual([0, 0, 1, -1]);
  });
});
