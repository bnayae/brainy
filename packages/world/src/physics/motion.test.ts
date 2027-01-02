import { expect, test } from "vitest";
import { AWAY, fallen, step, thrown } from "./motion";

test("in equal moments something falls 1, 3, 5 and 7, and all of it is 16", () => {
  const ways = [1, 2, 3, 4].map((i) => (fallen(i / 4) - fallen((i - 1) / 4)) * 16);
  expect(ways).toEqual([1, 2, 3, 4].map(step));
  expect(ways).toEqual([1, 3, 5, 7]);
});

test("5 km a second comes down, 8 goes round, and 12 never comes back", () => {
  expect(thrown(5).ends).toBe("lands");
  const round = thrown(8);
  expect(round.ends).toBe("round");
  // Nearly a circle: always about as far from the ground as it began.
  const far = round.points.map(([x, y]) => Math.hypot(x, y));
  expect(Math.max(...far) - Math.min(...far)).toBeLessThan(0.08);
  expect(thrown(12).ends).toBe("away");
  expect(AWAY).toBeCloseTo(11.2, 1);
});

test("what comes down has gone to the side first, and not through the ground", () => {
  const { points } = thrown(5);
  expect(points.at(-1)?.[0]).toBeGreaterThan(0.25);
  expect(points.slice(0, -1).every(([x, y]) => Math.hypot(x, y) > 1)).toBe(true);
});
