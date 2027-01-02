import { expect, test } from "vitest";
import type { Part } from "./data";
import { whole } from "./whole";

const sign = {
  name: "sign-to-biology",
  sheet: "boards",
  spots: [[0, 0, 0, 0]],
  xyz: Float32Array.from([-1.5, 4, 0, 1.5, 4, 0, 0, 5, 0]),
  uv: new Float32Array(6),
  shade: new Uint8Array(3),
  index: Uint16Array.from([0, 1, 2]),
} satisfies Part;

test("a sign that is cut along its Hebrew letters is a whole plank in every other language", () => {
  expect(whole(sign, "he")).toBe(sign);
  const { xyz, index } = whole(sign, "en");
  expect(index.length).toBe(12);
  expect(Math.max(...xyz)).toBeLessThan(5);
  expect(Math.min(...xyz.filter((_, i) => i % 3 === 0))).toBe(-1.5);
  expect(whole({ ...sign, name: "sign-to-times" }, "en").index).toBe(sign.index);
});
