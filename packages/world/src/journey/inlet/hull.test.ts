import { expect, test } from "vitest";
import { cut, hull } from "./hull";

test("opened by the steam it is much wider, and its two ends stand higher than the middle", () => {
  const [was, now] = [cut(0, 0), cut(0, 1)];
  expect(now.half).toBeGreaterThan(was.half * 2);
  expect(now.rim).toBeLessThan(was.rim);
  for (const s of [-1, 1]) {
    expect(cut(s, 1).rim).toBeGreaterThan(now.rim + 0.08);
    // As it was carved its rim is nearly level.
    expect(Math.abs(cut(s, 0).rim - was.rim)).toBeLessThan(0.03);
  }
});

test("it is one skin without a hole, and each point has a place in both forms", () => {
  const g = hull();
  const many = g.getAttribute("position").count;
  for (const name of ["to", "side", "normal", "uv", "inner"]) expect(g.getAttribute(name).count).toBe(many);
  for (const name of ["position", "to", "normal", "side"])
    expect([...g.getAttribute(name).array].every(Number.isFinite)).toBe(true);
  expect(Math.max(...(g.getIndex()?.array ?? []))).toBe(many - 1);
});
