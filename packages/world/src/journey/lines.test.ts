import { expect, test } from "vitest";
import { along, lineOf, measured } from "./lines";
import all from "./lines.json" with { type: "json" };

test("every way begins where the other direction of it ends, and no step of it goes under the ground", () => {
  for (const key of Object.keys(all)) {
    const [by, from, to] = key.split(" ") as ["ship", string, string];
    const there = lineOf(by, from, to);
    expect(lineOf(by, to, from), key).toEqual([...there].reverse());
    const way = measured(there);
    // A ribbon lies so high over the ball that the middle of a longer step would be in it.
    for (let i = 1; i < way.far.length; i++)
      expect((way.far[i] ?? 0) - (way.far[i - 1] ?? 0), key).toBeLessThan(0.08);
    expect(along(way, 0).distanceTo(way.at[0] ?? along(way, 1))).toBeLessThan(1e-6);
    expect(along(way, 1).distanceTo(way.at.at(-1) ?? along(way, 0))).toBeLessThan(1e-6);
    expect(along(way, 0.5).length()).toBeCloseTo(1);
  }
});
test("there is no way where nothing goes", () => {
  expect(() => lineOf("train", "halifax", "reykjavik")).toThrow();
});
