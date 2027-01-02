import * as T from "three";
import { expect, test } from "vitest";
import { FISH, type Large, type Round, School } from "./school";

const round: Round = { x: 0, y: 2.5, z: -6, wide: 1.75, deep: 1.1, apart: 1, long: 0.24 };
const eye = new T.Vector3(0, 2.9, 7.6);
const swims = (large: readonly Large[], seconds: number, each?: (s: School) => void) => {
  const school = new School(new T.Vector3(0, 1, 0), 0);
  for (let i = 0; i < seconds * 30; i++) {
    school.step(1 / 30, i / 30, round, eye, large, false);
    each?.(school);
  }
  return school;
};

test("the small fish differ from each other, and go the same way", () => {
  let least = 1;
  const school = swims([], 21, (s) => {
    const all = new T.Vector3();
    for (const f of s.fish) all.add(f.way);
    least = Math.min(least, all.length() / FISH);
  });
  expect(school.fish).toHaveLength(FISH);
  // Also in the middle of a turn, when those behind turn a moment later.
  expect(least).toBeGreaterThan(0.45);
  expect(new Set(school.fish.map((f) => f.size.toFixed(3))).size).toBeGreaterThan(FISH / 2);
  expect(new Set(school.fish.map((f) => (f.beat % 6.28).toFixed(1))).size).toBeGreaterThan(FISH / 3);
  school.dispose();
});

test("no fish jumps, and each of them looks to where it swims", () => {
  let was: T.Vector3[] = [];
  swims([], 21, (s) => {
    s.fish.forEach((f, i) => {
      expect(f.way.length()).toBeCloseTo(1, 4);
      const before = was[i];
      if (before) expect(f.at.distanceTo(before)).toBeLessThan(0.09);
    });
    was = s.fish.map((f) => f.at.clone());
  }).dispose();
});

test("they open up around whoever is large", () => {
  const away = 0.6;
  const dolphin = { nose: new T.Vector3(-1, 2.5, -4), tail: new T.Vector3(1, 2.5, -4), away };
  const inside = (large: readonly Large[]) => {
    let n = 0;
    swims(large, 21, (s) => {
      for (const { at } of s.fish) {
        // Where one sees it, beside the dolphin.
        const k = (eye.z + 4) / (eye.z - at.z);
        if (Math.abs(at.x * k) < 1 && Math.abs((at.y - eye.y) * k + eye.y - 2.5) < away * 0.4) n++;
      }
    }).dispose();
    return n;
  };
  expect(inside([dolphin])).toBeLessThan(inside([]) * 0.25);
});

test("who asked for calm sees them stand still", () => {
  const school = new School(new T.Vector3(0, 1, 0), 0);
  school.step(1 / 30, 1, round, eye, [], true);
  const was = school.fish.map((f) => f.at.toArray());
  school.step(1 / 30, 9, round, eye, [], true);
  expect(school.fish.map((f) => f.at.toArray())).toEqual(was);
  school.dispose();
});
