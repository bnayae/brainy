import { describe, expect, it } from "vitest";
import { another, GIANT, giant, joys, LONG, small, stands } from "./joys";

const from = { x: 2.55, y: 3.05, z: -103 };
const who = (t: number) => ({ s: 103 + t * 7, x: 2.55, side: 1 as const });

describe("what a thing does when its way was found", () => {
  it("is never the same twice in a row, and all of them come", () => {
    let last = another(null);
    const seen = new Set([last]);
    for (let n = 0; n < 300; n++) {
      const next = another(last);
      expect(next).not.toBe(last);
      seen.add(next);
      last = next;
    }
    expect(seen.size).toBe(joys.length);
  });
  it("begins where it hung, moves without a jump, and never goes into the ground", () => {
    for (const joy of joys) {
      let old = stands(joy, 0, from, who(0), 1.2);
      expect(Math.hypot(old.x - from.x, old.y - from.y, old.z - from.z), joy).toBeLessThan(0.05);
      expect(old.size, joy).toBeCloseTo(1, 1);
      for (let t = 1 / 60; t < 2.6; t += 1 / 60) {
        const now = stands(joy, t, from, who(t), 1.2);
        if (old.size > 0.05)
          expect(Math.hypot(now.x - old.x, now.y - old.y, now.z - old.z), `${joy} ${t}`).toBeLessThan(0.9);
        expect(now.y, joy).toBeGreaterThan(0);
        old = now;
      }
      expect(stands(joy, LONG[joy] + 0.3, from, who(3), 1.2).size).toBeLessThan(0.02);
    }
  });
  it("lets the small ones fly and be gone in time", () => {
    for (let i = 0; i < 9; i++) {
      expect(small(i, 9, 0).size).toBe(0);
      expect(small(i, 9, 0.7).size).toBeGreaterThan(0.4);
      expect(small(i, 9, 1.75).size).toBeLessThan(0.01);
    }
  });
  it("lets the giant fall, land a little flat, and stand there", () => {
    expect(giant(0.5).here).toBe(false);
    expect(giant(GIANT.lands - 0.5).y).toBeGreaterThan(9);
    expect(giant(GIANT.lands).y).toBe(0);
    expect(giant(GIANT.lands).flat).toBeLessThan(0.8);
    expect(giant(GIANT.lands + 2).flat).toBeCloseTo(1, 2);
  });
});
