import { expect, test } from "vitest";
import { besides, clearOf } from "./under";

const words = 140;
const page = 360;
const who = { x: 180, y: 560, metre: 90 };

test("the words stand right under what they belong to, and inside the page", () => {
  expect(besides({ x: 200, top: 200, end: 248 }, words, page, who)).toBe(130);
  expect(besides({ x: 350, top: 200, end: 248 }, words, page, who)).toBe(216);
  expect(besides({ x: 5, top: 200, end: 248 }, words, page, null)).toBe(4);
});
test("they stand beside whoever plays, on the side of the thing, and never over them", () => {
  expect(besides({ x: 260, top: 420, end: 468 }, words, page, who)).toBe(207);
  expect(besides({ x: 120, top: 420, end: 468 }, words, page, who)).toBe(13);
  // Under the feet there is nobody.
  expect(besides({ x: 200, top: 570, end: 618 }, words, page, who)).toBe(130);
});

test("the words never lie over the small sign at the side of the page", () => {
  const sign = { left: 720, top: 151, wide: 60, high: 52 };
  // Beside it, above it and below it they stay where they are.
  expect(clearOf(150, [500, 143], sign)).toBe(150);
  expect(clearOf(90, [633, 143], sign)).toBe(90);
  expect(clearOf(210, [633, 143], sign)).toBe(210);
  expect(clearOf(160, [633, 143], null)).toBe(160);
  // Over it they come right above it, and below it where the top of the page belongs to others.
  expect(clearOf(160, [633, 143], sign)).toBe(103);
  expect(clearOf(100, [633, 143], { ...sign, top: 110 })).toBe(162);
});
