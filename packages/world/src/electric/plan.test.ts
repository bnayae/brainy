import { expect, test } from "vitest";
import { draws, type Plan, type PlanPart } from "./plan";
import type { Tube } from "./tubes";
import { ARM, LAMPS, ORDER, SHOPS, signX } from "./way";

const part = (
  sign: PlanPart["sign"],
  at: [number, number],
  turn: number,
  out: [number, number],
): PlanPart => ({
  sign,
  at,
  turn,
  mirror: false,
  out,
  half: 0.45,
  from: 0,
  on: true,
});
/** A battery on the left, a lamp above and a switch on the right, and the same the other way round. */
const plan = (turn: 0 | 1): Plan => ({
  wide: 3.2,
  high: 3,
  size: 0.84,
  around: 11,
  lamp: 4,
  lines: [],
  parts: [
    part("battery", [0.4, 1.5], -Math.PI / 2, [-1, 0]),
    part("lamp", [1.6, 0.4], turn * Math.PI, [0, -1]),
    part("switch", [2.8, 1.5], Math.PI / 2, [1, 0]),
  ],
});
const far = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, i) => v - (b[i] as number)));

test("two straight wires go from the wall to the socket of the lamp, and side by side they come back", () => {
  for (const turn of [0, 1] as const)
    for (const lamp of ORDER) {
      const { x, z } = LAMPS[lamp] as (typeof LAMPS)[number];
      const { free, tubes } = draws(plan(turn), { lamp });
      expect(free).toHaveLength(2);
      const [there, back] = free.map((t) => t.points) as [Tube["points"], Tube["points"]];
      const home = [...back].reverse();
      for (const one of [there, home]) {
        // Under the glass, at the socket, on both sides of it.
        expect(far(one.at(-1) as never, [x, ARM, z])).toBeLessThan(0.2);
        // All of it is as high as the sockets: nothing hangs, and nothing goes up or down.
        for (const p of one) expect(p[1]).toBe(ARM);
      }
      expect(far(there.at(-1) as never, home.at(-1) as never)).toBeGreaterThan(0.3);
      // They never meet on their way.
      there.slice(0, -1).forEach((p, i) => {
        expect(far(p, home[i] as never)).toBeGreaterThan(0.3);
      });
      // What goes through the air begins where the wire on the wall ends.
      const ends = tubes.flatMap((t) => [t.points[0], t.points.at(-1)] as [number, number, number][]);
      for (const one of [there, home])
        expect(Math.min(...ends.map((p) => far(p, one[0] as never)))).toBeLessThan(1e-9);
    }
});
test("behind the sign of a battery, a lamp and a switch is the real thing", () => {
  expect(draws(plan(0), { lamp: 0 }).things.map((t) => t.kind)).toEqual(["battery", "lamp", "switch"]);
});
test("the wires of a shop end at its sign, and on the same side of the street they come from above", () => {
  SHOPS.forEach((s, shop) => {
    for (const { points } of draws(plan(0), { shop }).free) {
      const end = [points[0], points.at(-1)].find(
        (p) => Math.abs((p?.[2] ?? 0) - s.z) < 0.2,
      ) as unknown as number[];
      expect(Math.abs((end[0] as number) - signX(s))).toBeLessThanOrEqual(s.wide / 2 + 1e-9);
      expect(Math.abs((end[1] as number) - s.y)).toBeLessThanOrEqual(s.wide / s.flat / 2 + 1e-9);
    }
  });
});
