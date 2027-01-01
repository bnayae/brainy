import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { unpack } from "../../street/load";
import { readEarth } from "./earth";
import { farOf, kmOf, straightOf, stretched, upOf } from "./size";

const file = gunzipSync(readFileSync("packages/world/assets/town/globe/lands.bin"));
const { countries } = readEarth(
  unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer),
);

test("every country is about as large as the books say", () => {
  // In thousands of square kilometres.
  const books: [string, number][] = [
    ["RU", 17098],
    ["CA", 9985],
    ["BR", 8516],
    ["GL", 2166],
    ["CD", 2345],
    ["PE", 1285],
    ["EG", 1002],
    ["MG", 587],
    ["SE", 450],
    ["GB", 244],
    ["IL", 22],
  ];
  for (const [id, km] of books) {
    const one = countries.find((c) => c.id === id);
    if (!one) throw new Error(`There is no ${id}`);
    expect(Math.abs(kmOf(one) / 1000 / km - 1), id).toBeLessThan(0.05);
  }
});
test("a hole isn't a part of the country around it", () => {
  const square = (r: number): [number, number][] => [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
  ];
  const whole = kmOf({ rings: [square(2)] });
  expect(whole / 111.2 ** 2).toBeCloseTo(16, 0);
  expect(kmOf({ rings: [square(2), square(1)] })).toBeCloseTo(whole - kmOf({ rings: [square(1)] }), 3);
});
test("a flat map stretches to the poles, and the straight way on it isn't the shortest", () => {
  expect(stretched(0)).toBe(1);
  expect(stretched(60)).toBeCloseTo(2);
  expect(stretched(-60)).toBeCloseTo(2);
  expect(upOf(0)).toBeCloseTo(0);
  expect(upOf(60)).toBeCloseTo(75.5, 0);
  const [london, tokyo] = [
    [0, 51.5],
    [139.7, 35.7],
  ] as [number, number][] as [[number, number], [number, number]];
  expect(farOf(london, tokyo)).toBeCloseTo(9554, -2);
  expect(straightOf(london, tokyo)).toBeCloseTo(11286, -2);
  // Along a line of longitude both are the same, and along the equator too.
  expect(straightOf([30, 0], [30, 50])).toBeCloseTo(farOf([30, 0], [30, 50]), 3);
  expect(straightOf([10, 0], [50, 0])).toBeCloseTo(farOf([10, 0], [50, 0]), 3);
});
