import { expect, it } from "vitest";
import { drawnOf } from "./street";

it("draws a house with fewer and fewer of its small parts as it gets further, and never without the large ones", () => {
  const areas = Float32Array.from({ length: 500 }, (_, n) => 20 / (n + 1) ** 1.5);
  const at = [8, 20, 40, 80, 160, 300].map((far) => drawnOf(areas, far));
  expect(at[0]).toBe(500);
  for (let i = 1; i < at.length; i++) expect(at[i]).toBeLessThanOrEqual(at[i - 1] as number);
  // A wall is drawn from anywhere.
  expect(areas[(at.at(-1) as number) - 1]).toBeGreaterThan(2);
  expect(at.at(-1)).toBeGreaterThan(0);
});
