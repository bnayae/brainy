import { Matrix3, Matrix4, Vector3 } from "three";
import { expect, test } from "vitest";
import { gape, lineOf } from "./gape";

// A smile of 4 cm, drawn with a point over and a point under it.
const points = Array.from({ length: 40 }, (_, i) => {
  const x = -0.02 + (0.04 * i) / 39;
  return {
    at: new Vector3(x, 1.4 + 4 * x * x + (i % 2 ? 0.0005 : -0.0005), 0.1 - 9 * x * x),
    smile: new Vector3(),
  };
});

test("a line of the pen becomes one calm curve, from one corner to the other", () => {
  const line = lineOf(points);
  expect(line.length).toBeGreaterThan(8);
  for (let i = 1; i < line.length; i++) expect(line[i]?.at.x).toBeGreaterThan(line[i - 1]?.at.x as number);
  // It only goes down and then up: a zigzag would show as broken teeth.
  const ways = line.slice(1).map((p, i) => Math.sign(p.at.y - (line[i]?.at.y as number)));
  expect(ways.filter((w, i) => i && w !== ways[i - 1]).length).toBeLessThan(2);
});

test("it opens downwards from the line, never wider than it, and not as far as the chin", () => {
  const m = gape(lineOf(points), new Matrix4(), new Matrix3());
  expect(m.visible).toBe(false);
  const [at, moves] = [m.geometry.getAttribute("position"), m.geometry.getAttribute("moves")];
  for (let i = 0; i < at.count; i++) {
    expect(Math.abs(at.getX(i))).toBeLessThan(0.02);
    expect(moves.getY(i)).toBeLessThan(0.002);
    expect(moves.getY(i)).toBeGreaterThan(-0.022);
  }
});
