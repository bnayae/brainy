import { readFileSync } from "node:fs";
import { beforeAll, expect, test, vi } from "vitest";
import { readPlace } from "../town/data";
import { clear, stand, type Walk } from "../town/walk";
import { wayTo } from "../town/way";
import { forge, PICKS, shots, spots } from "./place";

let walk: Walk;
beforeAll(async () => {
  const file = readFileSync(forge.file.replace(/^.*?(?=packages\/world\/assets\/)/, ""));
  vi.stubGlobal("fetch", async () => new Response(file));
  walk = (await readPlace(forge.file, () => {}, new AbortController().signal)).place.walk;
  vi.unstubAllGlobals();
});

test("one gets from the anvil to every circle of a question, and stands in its middle", () => {
  const [x, z] = shots.strike.stand?.tall ?? [0, 0, 0];
  for (const [a, b] of [...PICKS.at, PICKS.start]) {
    const [u, v] = stand(walk, a, b);
    expect(Math.hypot(u - a, v - b)).toBeLessThan(0.05);
    expect(wayTo(walk, [x, z], [a, b])).not.toBeNull();
  }
});

test("the circles of a question don't touch, and no other circle is that near", () => {
  const room = 2 * 1.05 * PICKS.size;
  const mid = [0, 1].map((k) => PICKS.at.reduce((sum, p) => sum + (p[k] ?? 0), 0) / PICKS.at.length);
  PICKS.at.forEach(([x, z], i) => {
    for (const [a, b] of PICKS.at.slice(i + 1)) expect(Math.hypot(x - a, z - b)).toBeGreaterThan(room);
    expect(Math.hypot(x - (mid[0] ?? 0), z - (mid[1] ?? 0))).toBeLessThan(PICKS.reach);
  });
  // Whoever stands in another circle has gone away from the question.
  for (const s of spots) expect(Math.hypot(s.x - (mid[0] ?? 0), s.z - (mid[1] ?? 0))).toBeGreaterThan(3.8);
});

test("nothing stands in the way of the camera that shows them", () => {
  for (const { from } of [shots.why.wide, shots.why.tall]) expect(clear(walk, ...from)).toBe(true);
});
