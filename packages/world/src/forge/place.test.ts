import { readFileSync } from "node:fs";
import { beforeAll, expect, test, vi } from "vitest";
import { readPlace } from "../town/data";
import { clear, stand, type Walk } from "../town/walk";
import { wayTo } from "../town/way";
import { forge, PICKS, shots } from "./place";
import { WORK } from "./site";

let walk: Walk;
beforeAll(async () => {
  const file = readFileSync(forge.file.replace(/^.*?(?=packages\/world\/assets\/)/, ""));
  vi.stubGlobal("fetch", async () => new Response(file));
  walk = (await readPlace(forge.file, () => {}, new AbortController().signal)).place.walk;
  vi.unstubAllGlobals();
});

const all = Object.entries(PICKS).flatMap(([which, { at, ...how }]) =>
  (["wide", "tall"] as const).map((screen) => ({ which, screen, at: at[screen], ...how })),
);
test.each(all)(
  "one gets to every circle of a question, and stands in its middle: $which, $screen",
  ({ which, at, start }) => {
    const [x, z] = which === "why" || which === "guess" ? (shots.strike.stand?.tall ?? [0, 0]) : WORK;
    for (const [a, b] of [...at, start]) {
      const [u, v] = stand(walk, a, b);
      expect(Math.hypot(u - a, v - b)).toBeLessThan(0.05);
      expect(wayTo(walk, [x, z], [a, b])).not.toBeNull();
    }
  },
);

test.each(all)(
  "the circles of a question don't touch, and one begins outside of them: $which, $screen",
  ({ at, size, reach, start }) => {
    const room = 2 * 1.05 * size;
    const mid = (k: 0 | 1) => at.reduce((sum, p) => sum + p[k], 0) / at.length;
    const far = ([x, z]: readonly [number, number]) => Math.hypot(x - mid(0), z - mid(1));
    at.forEach((p, i) => {
      for (const q of at.slice(i + 1)) expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(room);
      expect(Math.hypot(p[0] - start[0], p[1] - start[1])).toBeGreaterThan(room / 2 + 0.15);
      expect(far(p)).toBeLessThan(reach);
    });
    expect(far(start)).toBeLessThan(reach);
  },
);

test.each(["why", "guess", "bars", "scale", "trial", "coins"] as const)(
  "nothing stands in the way of the camera that shows them: %s",
  (which) => {
    const { wide, tall } = shots[which];
    for (const { from } of [wide, tall]) expect(clear(walk, ...from)).toBe(true);
  },
);
