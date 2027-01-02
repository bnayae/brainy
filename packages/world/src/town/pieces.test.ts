import { expect, test } from "vitest";
import type { Part } from "./data";
import { pieces } from "./scene";

/** A small thing with so many triangles, standing in these places. */
const thing = (name: string, triangles: number, spots: number[][]): Part => ({
  name,
  sheet: "stone",
  spots,
  xyz: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]),
  uv: new Float32Array(6),
  shade: new Uint8Array(3),
  index: new Uint16Array(triangles * 3),
});
const many = (all: readonly Part[]) => all.reduce((n, p) => n + (p.index.length / 3) * p.spots.length, 0);

test("what shares a painting is drawn in pieces that lie close together, and nothing is lost or drawn twice", () => {
  const columns = thing(
    "column",
    700,
    Array.from({ length: 8 }, (_, i) => [i % 2 ? 9 : -9, 0, i * 5, 0]),
  );
  const jar = thing("jar", 300, [[0, 0, 12, 0]]);
  const all = pieces([columns, jar], 2000);
  expect(all.length).toBeGreaterThan(2);
  expect(all.reduce((n, some) => n + many(some), 0)).toBe(many([columns, jar]));
  const spots = all.flat().map((p) => `${p.name} ${p.spots[0]}`);
  expect(new Set(spots).size).toBe(9);
  for (const some of all) {
    expect(many(some)).toBeLessThanOrEqual(2000);
    const z = some.map((p) => p.spots[0]?.[2] ?? 0);
    expect(Math.max(...z) - Math.min(...z)).toBeLessThanOrEqual(15);
  }
});
test("one thing alone stays whole, however heavy it is", () => {
  expect(pieces([thing("giant", 9000, [[0, 0, 0, 0]])], 2000)).toHaveLength(1);
});
