import { expect, test } from "vitest";
import { Form } from "./form";
import { type BirdKind, birds } from "./kinds";
import { flightAt } from "./soar";

const CONDOR = birds.condor.ride;
const kinds = Object.keys(birds) as BirdKind[];

const times = Array.from({ length: 400 }, (_, i) => i * 0.1);

test.each(kinds)("a %s flies on without a jump, and everything stays where it belongs", (kind) => {
  const { build, ride } = birds[kind];
  const form = new Form(build);
  form.bends(flightAt(ride, 0).bent);
  let was = form.position.slice();
  for (let t = 1 / 30; t < 15; t += 1 / 30) {
    form.bends(flightAt(ride, t).bent);
    let [most, far] = [0, 0];
    form.position.forEach((v, i) => {
      most = Math.max(most, Math.abs(v - (was[i] as number)));
      far = Math.max(far, Math.abs(v));
    });
    expect(far).toBeLessThan(1.2);
    // The tip of a wing goes the furthest: also in a beat never far from one picture to the next.
    expect(most).toBeLessThan(0.3);
    was = form.position.slice();
  }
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
