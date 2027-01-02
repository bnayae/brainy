import { expect, test } from "vitest";
import { draws, type Plan, type PlanPart } from "./plan";
import type { Tube } from "./tubes";
import { ARM, FITS, LAMPS, ORDER } from "./way";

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
      const { free, tubes } = draws(plan(turn), lamp);
      expect(free).toHaveLength(2);
      const [there, back] = free.map((t) => t.points) as [Tube["points"], Tube["points"]];
      const home = [...back].reverse();
      for (const one of [there, home]) {
        // Under the glass, at the socket, on both sides of it.
        expect(far(one.at(-1) as never, [x, FITS, z])).toBeLessThan(0.2);
        // All of it is as high as the brackets until it goes up into the lamp.
        for (const p of one.slice(0, -2)) expect(p[1]).toBe(ARM);
      }
      expect(far(there.at(-1) as never, home.at(-1) as never)).toBeGreaterThan(0.3);
      // They never meet on their way.
      there.slice(0, -2).forEach((p, i) => {
        expect(far(p, home[i] as never)).toBeGreaterThan(0.3);
      });
      // What goes through the air begins where the wire on the wall ends.
      const ends = tubes.flatMap((t) => [t.points[0], t.points.at(-1)] as [number, number, number][]);
      for (const one of [there, home])
        expect(Math.min(...ends.map((p) => far(p, one[0] as never)))).toBeLessThan(1e-9);
    }
});
test("behind the sign of a battery, a lamp and a switch is the real thing", () => {
  expect(draws(plan(0), 0).things.map((t) => t.kind)).toEqual(["battery", "lamp", "switch"]);
});
