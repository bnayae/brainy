import { expect, test } from "vitest";
import { figuresOf, piecesOf } from "./lines";

const sums = (line: string) =>
  piecesOf(line)
    .filter((p) => p.sum)
    .map((p) => p.text);

test("a sum inside Hebrew is one piece, from its first number to its last", () => {
  expect(sums("✓ 1⁄2 + 1⁄3 = 5⁄6")).toEqual(["1⁄2 + 1⁄3 = 5⁄6"]);
  expect(sums("2 : 1⁄3 = ?")).toEqual(["2 : 1⁄3 = ?"]);
  expect(sums("להאיר 1⁄2 × 3⁄4 מהרצפה")).toEqual(["1⁄2 × 3⁄4"]);
  expect(sums("הגוף למטה: 2 × 3 = 6, וזה המכנה")).toEqual(["2 × 3 = 6"]);
  expect(sums("1 3⁄4 > 1 1⁄2")).toEqual(["1 3⁄4 > 1 1⁄2"]);
});
test("decimal numbers and percents are numbers as well", () => {
  expect(sums("3⁄10 = 0.3 = 30%")).toEqual(["3⁄10 = 0.3 = 30%"]);
  expect(sums("✓ 0.5 > 0.45")).toEqual(["0.5 > 0.45"]);
  expect(sums("דולקים 70 אורות, וזה 0.7")).toEqual([]);
});
test("other words stay as they are, and nothing of a line is lost", () => {
  for (const line of ["כמה קרשים של 1⁄6 צריך?", "עומדים בשורה 2, בטור 3", "הירוקים: 3 שורות", "", "7"]) {
    expect(sums(line)).toEqual([]);
    expect(
      piecesOf(line)
        .map((p) => p.text)
        .join(""),
    ).toBe(line);
  }
});
test("a fraction is taken apart to be drawn, with the whole before it", () => {
  expect(figuresOf("עוד 1 3⁄4 פשטידות")).toEqual(["עוד ", { whole: "1", n: "3", of: "4" }, " פשטידות"]);
  expect(figuresOf("5⁄8")).toEqual([{ n: "5", of: "8" }]);
});
