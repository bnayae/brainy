import { expect, test } from "vitest";
import { AWAY, depth, fallen, Plunge, step, thrown } from "./motion";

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

test("an apple shows about a sixth of itself over the water, ice less than a tenth, and metal sinks", () => {
  const apple = depth(0.84, true);
  expect(3 * apple ** 2 - 2 * apple ** 3).toBeCloseTo(0.84, 5);
  // So much of the whole apple is over the water, and so high it stands out of it.
  expect(1 - apple).toBeGreaterThan(0.2);
  expect(1 - apple).toBeLessThan(0.3);
  expect(1 - depth(0.917, false)).toBeLessThan(0.1);
  expect(depth(7.87, true)).toBe(1);
});

test("what floats comes to rest in the face of the water, and what sinks on the floor, both without a jump", () => {
  const apple = new Plunge(2.4, 1.4, 1.3, true);
  const coin = new Plunge(2.4, 1.4, 0.55, false);
  expect(apple.enters).toBe(coin.enters);
  for (const p of [apple, coin])
    for (let t = 0; t < 6; t += 0.01) expect(Math.abs(p.at(t + 0.01) - p.at(t))).toBeLessThan(0.05);
  expect(apple.at(apple.long)).toBeCloseTo(1.3, 1);
  expect(coin.at(coin.long)).toBe(0.55);
  expect(coin.lies(coin.long)).toBe(1);
});
