import { Vector3 } from "three";
import { expect, test } from "vitest";
import { Air } from "./air";
import { LIP, swing } from "./lips";
import { type PoseName, poses } from "./poses";
import { Shape } from "./shape";

// What a reviewer who knows how the sounds are made asked for, so that a later correction doesn't lose it. The edge of the
// upper front teeth is at 0,0,0, and lengths are in centimetres.
const shape = new Shape();
const at = (name: PoseName) => {
  shape.set(poses[name]);
  return shape;
};
/** The highest place of the lower lip, in its middle, from the inside to its edge. */
const lower = (name: PoseName) => {
  const { lips } = at(name);
  const col = (lips.cols * 3) / 4;
  return Array.from({ length: LIP }, (_, row) => [...lips.get(row, col)] as const).reduce((a, b) =>
    b[1] > a[1] ? b : a,
  );
};

/** How far the tongue is from the lower front teeth, where they are nearest. */
const behind = (name: PoseName) => {
  const { tongue, teeth } = at(name);
  const points = (all: ArrayLike<number>, from: number) =>
    Array.from({ length: all.length / 3 }, (_, n) => [all[n * 3], all[n * 3 + 1], all[n * 3 + 2]] as number[])
      .map(([x = 0, y = 0, z = 0]) => [x, ...swing(y, z, from)] as const)
      .filter(([x, , z]) => Math.abs(x) < 0.5 && z > -2.6);
  const front = points(teeth[1].shape.attributes.position?.array ?? [], poses[name].jaw);
  const own = points(tongue.at, 0);
  return Math.min(
    ...own.map(([x, y, z]) => Math.min(...front.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c)))),
  );
};

test("in v and f the lower lip touches the upper teeth, and in w it doesn't", () => {
  const [, y, z] = lower("v");
  expect(Math.abs(y)).toBeLessThan(0.08);
  expect(z).toBeLessThan(0.1);
  expect(lower("w")[1]).toBeLessThan(-0.3);
});

test("in th the tip lies between the teeth and touches the edge of the upper ones", () => {
  const [z, y] = poses.th.tongue[0] ?? [];
  expect(Math.abs(y ?? 9)).toBeLessThan(0.06);
  expect(z).toBeGreaterThan(0);
});

test("in i, e, a and y the tip rests behind the lower front teeth, and in the u of bug it doesn't", () => {
  for (const name of ["i", "e", "a", "y"] as const) expect(behind(name), name).toBeLessThan(0.12);
  expect(behind("uh")).toBeGreaterThan(0.3);
});

test("the air of th, v and f leaves under the edge of the upper teeth, and never through them", () => {
  for (const name of ["th", "v"] as const) {
    const air = new Air();
    air.set(poses[name], { sharp: 0, open: 0, round: 0 });
    const through: number[] = [];
    const lips: number[] = [];
    for (let i = 0; i < 90; i++) {
      air.step(0.03, 1, true, new Vector3(9, 0, 0));
      const at = air.behind.geometry.attributes.position?.array ?? [];
      // Only what one sees: the teeth stand from here to the front, and reach up from 0.
      for (let n = 0; n < at.length; n += 3) {
        const [y, z] = [at[n + 1] as number, at[n + 2] as number];
        if (Math.abs(z) < 0.3) through.push(y);
        if (z > 0.3 && z < 0.8) lips.push(y);
      }
    }
    air.dispose();
    expect(through.length, name).toBeGreaterThan(100);
    expect(Math.max(...through), name).toBeLessThan(0.35);
    // And it stays one thin stream between the lips.
    expect(lips.length, name).toBeGreaterThan(100);
    expect(Math.max(...lips) - Math.min(...lips), name).toBeLessThan(0.36);
  }
});
