import { beforeEach, expect, test } from "vitest";
import { newOf, wasSeen } from "./seen";

beforeEach(() => localStorage.clear());
const lit = (skill: string, day: number | null) => ({ skill, day, hinted: false });

test("a lantern lights up once, the first time that one sees it", () => {
  const known = [lit("a", null), lit("b", 5), lit("c", 9)];
  // At the very first time only what was understood today is new.
  expect(newOf(known, 9)).toEqual([2]);
  wasSeen(known);
  expect(newOf(known, 9)).toEqual([]);
  expect(newOf([...known, lit("d", 9)], 9)).toEqual([3]);
});
test("when many came at once, only the last of them light up", () => {
  wasSeen([]);
  expect(newOf(Array.from({ length: 30 }, (_, i) => lit(`${i}`, 1)))).toEqual([
    22, 23, 24, 25, 26, 27, 28, 29,
  ]);
});
