import { expect, test } from "vitest";
import { CYAN, draws, type Goal, type Plan, type PlanPart, RED } from "./plan";
import type { Tube } from "./tubes";
import { CLIMB, DUCT, LAMPS, ORDER, RISE, SHOPS } from "./way";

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

const pairs = (p: Plan, goal: Goal) => {
  const { free } = draws(p, goal);
  const [there, back] = free.map((t) => t.points) as [Tube["points"], Tube["points"]];
  return [there, [...back].reverse()] as const;
};
test("the two wires come down the wall, lie in the stone, and go into the foot of the post", () => {
  for (const turn of [0, 1] as const)
    for (const lamp of ORDER) {
      const { x, z } = LAMPS[lamp] as (typeof LAMPS)[number];
      const drawn = draws(plan(turn), { lamp });
      const both = pairs(plan(turn), { lamp });
      for (const one of both) {
        expect(far(one.at(-1) as never, [x, RISE + DUCT.lies, z])).toBeLessThan(0.1);
        // Nothing of them is over the ground, where somebody runs.
        for (const p of one) expect(p[1]).toBeLessThanOrEqual(RISE + DUCT.lies);
      }
      // What lies in the stone begins where the wire on the wall ends.
      const ends = drawn.tubes.flatMap((t) => [t.points[0], t.points.at(-1)] as [number, number, number][]);
      for (const one of both)
        expect(Math.min(...ends.map((p) => far(p, one[0] as never)))).toBeLessThan(1e-9);
      // One goes up in the post, and the other comes back where it went in, without a gap on the way around.
      expect((drawn.post?.down ?? 0) - (drawn.post?.up ?? 0)).toBeCloseTo(CLIMB);
      expect(drawn.free[1]?.flow).toBeCloseTo((drawn.post?.down ?? 0) + CLIMB);
    }
});
test("the two wires never cross, on the wall and in the stone", () => {
  type P = readonly number[];
  const side = (a: P, b: P, c: P) =>
    Math.sign(
      ((b[0] ?? 0) - (a[0] ?? 0)) * ((c[1] ?? 0) - (a[1] ?? 0)) -
        ((b[1] ?? 0) - (a[1] ?? 0)) * ((c[0] ?? 0) - (a[0] ?? 0)),
    );
  const cross = (one: readonly P[], two: readonly P[]) =>
    one.slice(1).some((b, i) =>
      two.slice(1).some((d, k) => {
        const [a, c] = [one[i] as P, two[k] as P];
        return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
      }),
    );
  for (const goal of [...ORDER.map((lamp) => ({ lamp })), ...SHOPS.map((_, shop) => ({ shop }))])
    for (const turn of [0, 1] as const) {
      const [a, b] = pairs(plan(turn), goal).map((l) => l.map(([x, , z]) => [x, z])) as [
        number[][],
        number[][],
      ];
      expect(cross(a, b), JSON.stringify(goal)).toBe(false);
      const { tubes } = draws(plan(turn), goal);
      const walls = tubes.filter((t) => t.points.length === 6).map((t) => t.points.map(([, y, z]) => [y, z]));
      expect(walls).toHaveLength(2);
      expect(cross(walls[0] as number[][], walls[1] as number[][])).toBe(false);
    }
});
test("behind the sign of a battery, a lamp and a switch is the real thing", () => {
  expect(draws(plan(0), { lamp: 0 }).things.map((t) => t.kind)).toEqual(["battery", "lamp", "switch"]);
});
test("with more lamps beside each other the two wires go on from the one that hangs highest", () => {
  const one = plan(0);
  const two = { ...one, parts: [...one.parts, { ...part("lamp", [1.6, -1.2], 0, [0, -1]), from: 9 }] };
  const top = (p: Plan) =>
    Math.max(...draws(p, { lamp: 0 }).tubes.flatMap((t) => t.points.map(([, y]) => y)));
  expect(top(two)).toBeGreaterThan(top(one));
  // And those that are only compared go nowhere.
  expect(draws({ ...two, apart: true }, { lamp: 0 }).free).toHaveLength(0);
});
test("a short circuit glows, and a wire that isn't joined is only dashes", () => {
  const points = [
    [0, 0],
    [3, 0],
  ] as const;
  const of = (line: object) =>
    draws({ ...plan(0), parts: [], lines: [{ points, from: 0, on: true, ...line }] }, null).tubes;
  expect(of({}).map((t) => t.colour)).toEqual([CYAN]);
  expect(of({ hot: true }).map((t) => t.colour)).toEqual([RED]);
  const dashes = of({ on: false, maybe: true });
  expect(dashes.length).toBeGreaterThan(5);
  // Nothing flows there, and nothing lights up.
  expect(dashes.every((t) => t.flow === undefined && t.at > 1e6)).toBe(true);
});
