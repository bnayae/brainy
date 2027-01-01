import { expect, test } from "vitest";
import { besides } from "./onward";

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
