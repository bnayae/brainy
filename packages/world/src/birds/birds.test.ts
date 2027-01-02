import { expect, test } from "vitest";
import { Form, LINES, lines, POINTS } from "./form";
import { type BirdKind, birds } from "./kinds";
import { flightAt } from "./soar";

const CONDOR = birds.condor.ride;
const kinds = Object.keys(birds) as BirdKind[];

const times = Array.from({ length: 400 }, (_, i) => i * 0.1);

test.each(kinds)("a %s flies on without a jump, and its wings stay as long as they are", (kind) => {
  const { build, ride } = birds[kind];
  const at = new Float32Array(LINES * 3);
  const rest = () => new Float32Array(LINES * 3);
  const long = build.arm[0] + build.arm[1] + build.arm[2];
  let was: Float32Array | null = null;
  for (let t = 0; t < 20; t += 1 / 30) {
    lines(build, flightAt(ride, t).bent, at, rest(), rest());
    let gone = 0;
    for (let i = 1; i < POINTS; i++)
      gone += Math.hypot(...[0, 1, 2].map((k) => (at[i * 3 + k] as number) - (at[i * 3 - 3 + k] as number)));
    expect(gone).toBeCloseTo(long, 3);
    // The wrist goes the furthest of the arm: also in a beat never far from one picture to the next.
    if (was) expect(Math.max(...at.map((v, i) => Math.abs(v - (was?.[i] as number))))).toBeLessThan(0.2);
    was = at.slice();
  }
});
test.each(kinds)("every point of a %s has all it needs", (kind) => {
  const f = new Form(birds[kind].build);
  for (const [a, n] of [
    [f.position, 3],
    [f.normal, 3],
    [f.skin, 3],
    [f.rides, 4],
    [f.blade, 4],
    [f.goes, 4],
  ] as const) {
    // biome-ignore format: pairs
    expect(a.length).toBe(f.many * n);
    expect(a.every(Number.isFinite)).toBe(true);
  }
  expect(Math.max(...f.index)).toBe(f.many - 1);
  // The chip counts with no more than this.
  expect(f.many).toBeLessThan(7000);
});
test("it soars most of the time, with its wings nearly flat and still", () => {
  const lifts = times.map((t) => flightAt(CONDOR, t).bent.left.shoulder);
  const still = lifts.filter((s) => s > 0.02 && s < 0.2).length;
  expect(still / lifts.length).toBeGreaterThan(0.65);
  expect(Math.max(...lifts)).toBeGreaterThan(0.5);
  expect(Math.min(...lifts)).toBeLessThan(-0.2);
});
test("it always leans into its turn", () => {
  for (const t of times) {
    const [a, b] = [flightAt(CONDOR, t), flightAt(CONDOR, t + 0.1)];
    // More than nought: it turns to its right. Its right side is down then.
    const turns = a.way[0] * b.way[2] - a.way[2] * b.way[0];
    expect(turns).toBeGreaterThan(0);
    expect(a.roll).toBeGreaterThan(0.1);
  }
});
