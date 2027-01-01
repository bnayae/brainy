import { describe, expect, it } from "vitest";
import { inside } from "./inside";

describe("the circle that somebody is in", () => {
  it("is the nearest one that reaches them", () => {
    expect(inside([1.4, 0.5, 0.9], 1)).toBe(1);
    expect(inside([1.4, 1.2], 1)).toBe(-1);
    expect(inside([], 1)).toBe(-1);
  });
  it("holds whoever was in it for a small step out, and no further", () => {
    expect(inside([1.2, 3], 1, 0)).toBe(0);
    expect(inside([1.2, 3], 1, 1)).toBe(-1);
    expect(inside([1.4, 3], 1, 0)).toBe(-1);
  });
  it("lets go at once for another one, and when it was closed", () => {
    expect(inside([1.2, 0.9], 1, 0)).toBe(1);
    expect(inside([Number.POSITIVE_INFINITY, 1.2], 1, 0)).toBe(-1);
  });
});
