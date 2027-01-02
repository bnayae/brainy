import { expect, test } from "vitest";
import { LEAVES } from "../town/crossings";
import { BESIDE, BUMPS, MOORED, REACH, WIDE, wayAcross } from "./mooring";
import { berths, HERS, rocks, ways } from "./place";
import { WHIRL } from "./water";

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

test("from every berth there is a way to the other boat, around the whirlpool and the rocks", () => {
  for (const at of berths) {
    const way = wayAcross(at);
    expect(way.at(-1)).toEqual([BESIDE.x, BESIDE.z]);
    way.slice(1).forEach(([x, z], i) => {
      const [a, b] = way[i] as [number, number];
      for (let k = 0; k <= 1; k += 0.05) {
        const p = { x: a + (x - a) * k, z: b + (z - b) * k };
        expect(far(p, WHIRL), `${at.z}: ${p.x}, ${p.z}`).toBeGreaterThan(WHIRL.r);
        expect(far(p, MOORED), `${at.z}: ${p.x}, ${p.z}`).toBeGreaterThan(BUMPS);
        for (const [x, z, r] of rocks) expect(far(p, { x, z }), `${at.z}`).toBeGreaterThan(r + 0.5);
      }
    });
  }
});

test("it lies apart from all that happens here, and one who stops beside it is at it", () => {
  for (const [x, z] of ways.flat()) expect(far({ x, z }, MOORED)).toBeGreaterThan(BUMPS);
  expect(far(MOORED, HERS)).toBeGreaterThan(HERS.r + 2);
  expect(far(MOORED, BESIDE)).toBeGreaterThan(BUMPS);
  expect(far(MOORED, BESIDE)).toBeLessThan(WIDE + REACH);
  // Nobody who only waits at a berth is at it.
  for (const b of berths) expect(far(b, MOORED)).toBeGreaterThan(WIDE + REACH + LEAVES);
});
