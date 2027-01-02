import { describe, expect, it } from "vitest";
import { along, nextPart, sideOfTurn } from "./jumps";

describe("jumps that count", () => {
  it("come down on every part, one after the other, and not past the end", () => {
    for (const of of [2, 3, 4, 8, 10]) {
      let at = 0;
      for (let i = 1; i <= of; i++) {
        const to = nextPart(at, of, 1) ?? -1;
        expect(to).toBeCloseTo(i / of);
        // Whoever runs is a little further when they jump again.
        at = to + 0.3 / of;
      }
      expect(nextPart(1, of, 1)).toBe(null);
      expect(nextPart(0, of, -1)).toBe(null);
      expect(nextPart(1, of, -1)).toBeCloseTo((of - 1) / of);
    }
  });
  it("begin on the nearest mark, a little before it too", () => {
    expect(nextPart(0.24, 4, 1)).toBe(0.5);
    expect(nextPart(0.26, 4, -1)).toBe(0);
    expect(nextPart(0.12, 4, 1)).toBe(0.25);
  });
  it("are only jumps where there are no marks", () => {
    expect(nextPart(0.3, 0, 1)).toBe(null);
  });
  it("go to the side that one looks to", () => {
    expect(sideOfTurn(0)).toEqual([0, 1]);
    expect(sideOfTurn(Math.PI)).toEqual([0, -1]);
    expect(sideOfTurn(Math.PI / 2 + 0.5)).toEqual([1, 0]);
    expect(sideOfTurn(-Math.PI / 2)).toEqual([-1, 0]);
    expect(along(1.4)).toBe(1);
    expect(along(-1.4)).toBe(-1);
    expect(along(Math.PI)).toBe(null);
  });
});
