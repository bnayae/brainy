import { readFileSync } from "node:fs";
import type { Vector3 } from "three";
import { beforeAll, expect, test, vi } from "vitest";
import { type Brick, brickAt, bricksOf, times } from "./bricks";
import { type Part, readPlace } from "./data";
import { placeById } from "./places";

let part: Part;
let all: Brick[];
beforeAll(async () => {
  const file = placeById("fractions")?.file ?? "";
  const path = new URL(file, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
  vi.stubGlobal("fetch", async () => new Response(readFileSync(path)));
  const read = await readPlace(file, () => {}, new AbortController().signal);
  vi.unstubAllGlobals();
  part = read.parts.find((p) => p.name === "loose-bricks") as Part;
  all = bricksOf(part.xyz, part.index);
});
const spots = (b: Brick, t: number, i = 0): Vector3[] => {
  const { at, turn } = brickAt(b, t, i);
  return b.own.map((p) => p.clone().applyQuaternion(turn).add(at));
};

test("every brick is a box of its own, and hangs at first where it was painted", () => {
  expect(all.length).toBe(part.index.length / 36);
  expect(new Set(all.flatMap((b) => b.points)).size).toBe(all.reduce((n, b) => n + b.points.length, 0));
  for (const b of all) {
    spots(b, 0).forEach((p, k) => {
      const v = b.points[k] as number;
      expect(Math.hypot(...p.toArray().map((n, j) => n - (part.xyz[v * 3 + j] ?? 0)))).toBeLessThan(0.002);
    });
    // The corners are as far out as half of all three sides: it is a box, and its sides were found.
    for (const p of b.own)
      for (const k of ["x", "y", "z"] as const) expect(Math.abs(p[k])).toBeGreaterThan(b.half[k] - 0.006);
    expect(b.half.x).toBeLessThanOrEqual(b.half.y);
    expect(b.half.y).toBeLessThanOrEqual(b.half.z + 0.006);
  }
});

test("they fall, never sink into the ground, and never jump", () => {
  all.forEach((b, i) => {
    let old = spots(b, 0, i);
    for (let t = 0; t < times(b).rests + 0.2; t += 1 / 60) {
      const now = spots(b, t, i);
      expect(Math.min(...now.map((p) => p.y))).toBeGreaterThan(-0.01);
      now.forEach((p, k) => {
        expect(p.distanceTo(old[k] as Vector3)).toBeLessThan(0.36);
      });
      old = now;
    }
  });
});

test("at the end all of them lie flat on the ground, apart from each other and between the walls", () => {
  for (const b of all) {
    const now = spots(b, times(b).rests + 9);
    expect(Math.min(...now.map((p) => p.y))).toBeCloseTo(0, 1);
    expect(Math.max(...now.map((p) => p.y))).toBeCloseTo(b.half.x * 2, 1);
    for (const p of now) {
      expect(Math.abs(p.x)).toBeLessThan(1.42);
      expect(Math.abs(p.z)).toBeLessThan(4.8);
      // One walks between them.
      expect(Math.abs(p.x)).toBeGreaterThan(0.4);
    }
    for (const c of all)
      if (c !== b)
        expect(Math.hypot(c.to.at.x - b.to.at.x, c.to.at.z - b.to.at.z)).toBeGreaterThan(b.half.y + c.half.y);
  }
});
