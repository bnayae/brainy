import { expect, test } from "vitest";
import { bendAt, DIVE, highAt } from "./dive";

test("the whale shows its back, then its tail, and then nothing", () => {
  const [back, tail] = [1.8, 5].map((t) => highAt(bendAt(t)));
  // At first its tail is under the water. This is the middle of it, and its back is higher by a tenth of its length.
  expect(back?.tail).toBeLessThan(0);
  expect(back?.top).toBeGreaterThan(-0.05);
  // Then its tail is the highest of all, and stands.
  expect(tail?.tail).toBeCloseTo(tail?.top ?? 0, 5);
  expect(tail?.tail).toBeGreaterThan(0.2);
  expect(highAt(bendAt(9)).top).toBeLessThan(-0.1);
});

test("it never jumps, and what one sees of it always begins under the water", () => {
  let was = highAt(bendAt(0));
  for (let t = 0; t <= DIVE; t += 1 / 30) {
    const now = highAt(bendAt(t));
    expect(Math.abs(now.tail - was.tail)).toBeLessThan(0.05);
    expect(now.first).toBeLessThan(-0.12);
    was = now;
  }
});
