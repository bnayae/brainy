import { expect, test } from "vitest";
import { flatFor, Line } from "./line";

const many = [null, null, 10, 10, 12, 40, 41];
test("every lantern is higher than the one before it, and further on", () => {
  const { lanterns, next, who } = new Line(many, 60);
  expect(lanterns).toHaveLength(many.length);
  for (const [i, l] of [...lanterns, next].entries()) {
    const before = lanterns[i - 1];
    if (!before) continue;
    expect(l.z).toBeGreaterThan(before.z);
    expect(l.x).toBeGreaterThan(before.x + 0.1);
  }
  expect(who.z).toBe(lanterns.at(-1)?.z);
});
test("the path never goes down, whatever the time between two of them", () => {
  const line = new Line(many, 400);
  let last = Number.NEGATIVE_INFINITY;
  for (let x = -5; x < line.end + 3; x += 0.01) {
    const z = line.at(x);
    expect(z).toBeGreaterThanOrEqual(last - 1e-9);
    last = z;
  }
  expect(flatFor(0)).toBeLessThan(flatFor(5));
  expect(flatFor(1000)).toBe(0.32);
});
test("the strips lie one beside the other, and each thing of the picture has one place", () => {
  const line = new Line(many, 60);
  let x = 0;
  for (const s of line.strips) {
    expect(s.x).toBeCloseTo(x);
    expect(s.to).toBeGreaterThan(s.from);
    x += s.w;
  }
  let last = Number.NEGATIVE_INFINITY;
  for (let s = -3; s < 20; s += 0.05) {
    const at = line.over(s);
    expect(at).toBeGreaterThanOrEqual(last);
    last = at;
  }
});
test("a day is between the lanterns that have one, and whoever has none still has a place", () => {
  const line = new Line(many, 60);
  expect(line.ofDay(3)).toBeNull();
  expect(line.ofDay(12)).toBeCloseTo(line.lanterns[4]?.x ?? 0);
  expect(line.ofDay(60)).toBeCloseTo(line.who.x);
  expect(new Line([], 5).ofDay(5)).toBeNull();
  expect(new Line([], 5).who.x).toBeLessThan(0);
});
