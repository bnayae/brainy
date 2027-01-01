import { readFileSync } from "node:fs";
import { beforeAll, expect, test, vi } from "vitest";
import { belong, COUNT, CRACK, HALF, LANDS, open, opened, piece, pieces, put, REST, THICK } from "./breaks";
import { type Part, readPlace } from "./data";
import { placeById } from "./places";

let sign: Part;
beforeAll(async () => {
  const file = placeById("fractions")?.file ?? "";
  const path = new URL(file, "file:///").pathname.replace(/^.*?(?=packages\/world\/assets\/)/, "");
  vi.stubGlobal("fetch", async () => new Response(readFileSync(path)));
  const read = await readPlace(file, () => {}, new AbortController().signal);
  vi.unstubAllGlobals();
  sign = read.parts.find((p) => p.name === "sign-broken") as Part;
});
const corners = (i: number, t: number) =>
  (pieces[i]?.corners ?? []).flatMap(([u, v]) =>
    [-THICK / 2, THICK / 2].map((w) => put(piece(i, t), u, v, w)),
  );
const all = pieces.map((_, i) => i);

test("the pieces are equal parts of one square", () => {
  const areas = pieces.map(({ corners: [a = [0, 0], b = [0, 0], c = [0, 0]] }) =>
    Math.abs(((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2),
  );
  for (const a of areas) expect(a).toBeCloseTo((2 * HALF) ** 2 / COUNT, 6);
  const sides = pieces.map(({ corners }) =>
    corners
      .map(([x, y], i) =>
        Math.hypot(x - (corners[(i + 1) % 3]?.[0] ?? 0), y - (corners[(i + 1) % 3]?.[1] ?? 0)),
      )
      .sort((a, b) => a - b)
      .map((v) => v.toFixed(5))
      .join(),
  );
  expect(new Set(sides).size).toBe(1);
});

test("before it breaks every piece is inside the board, behind the letters and in front of the back", () => {
  for (const i of all)
    for (const [x, y, z] of corners(i, 0)) {
      expect(Math.abs(x)).toBeLessThan(1);
      expect(y).toBeGreaterThan(2.9);
      expect(y).toBeLessThan(4.7);
      expect(Math.abs(z)).toBeLessThan(0.08);
    }
});

test("they fall, never sink into the ground, and never jump", () => {
  for (const i of all) {
    let old = corners(i, 0);
    for (let t = 0; t <= REST + 0.5; t += 1 / 60) {
      const now = corners(i, t);
      expect(Math.min(...now.map(([, y]) => y))).toBeGreaterThan(-1e-6);
      now.forEach((p, k) => {
        expect(Math.hypot(...p.map((v, n) => v - (old[k]?.[n] ?? 0)))).toBeLessThan(0.28);
      });
      old = now;
    }
  }
});

test("each of them comes down by its own weight, and bounces lower every time", () => {
  for (const i of all) {
    const low = Array.from({ length: 400 }, (_, k) =>
      Math.min(...corners(i, (k * REST) / 400).map(([, y]) => y)),
    );
    const tops = low.filter((y, k) => k && y > (low[k - 1] ?? 0) && y >= (low[k + 1] ?? 0) && y > 0.005);
    expect(tops.length).toBeGreaterThan(0);
    expect(Math.max(...tops)).toBeLessThan(0.5);
    for (let k = 1; k < tops.length; k++) expect(tops[k]).toBeLessThan(tops[k - 1] as number);
  }
  const first = Math.min(...all.flatMap((i) => corners(i, LANDS).map(([, y]) => y)));
  expect(first).toBeLessThan(0.5);
});

test("at the end all of them lie flat on the ground, apart from each other and between the posts", () => {
  for (const t of [REST, REST + 60])
    for (const i of all) {
      const ys = corners(i, t).map(([, y]) => y);
      expect(Math.min(...ys)).toBeCloseTo(0, 6);
      expect(Math.max(...ys)).toBeCloseTo(THICK, 6);
      const [x, , z] = piece(i, t).at;
      expect(Math.abs(x)).toBeLessThan(2);
      expect(z).toBeGreaterThan(0.4);
      for (const j of all)
        if (j !== i) {
          const [a, , b] = piece(j, t).at;
          expect(Math.hypot(a - x, b - z)).toBeGreaterThan(0.45);
        }
    }
});

test("the board is cracked at first, and in the end hangs as it was painted", () => {
  expect(open(0)).toBe(CRACK);
  expect(open(REST)).toBe(1);
  expect(open(REST - 1e-4)).toBeCloseTo(1, 3);
  for (let t = 0; t < REST; t += 1 / 60) expect(Math.abs(open(t + 1 / 60) - open(t))).toBeLessThan(0.25);
  expect(opened(0, -2, 3, 1)).toEqual([-2, 3]);
});

test("nothing of the sign hangs in the air: the loose boxes are gone, and the rest is one half or the other", () => {
  const of = belong(sign.xyz, sign.index);
  const left = [...sign.index].filter((v) => !of[v]);
  // Sixteen boxes of twelve triangles.
  expect(left.length / 3).toBe(16 * 12);
  for (const v of left) expect(Math.abs(sign.xyz[v * 3] ?? 9)).toBeLessThan(0.6);
  // In one piece both halves are as high as each other, and a stone never moves.
  const board = (half: 0 | 1) =>
    [...sign.index].flatMap((v) => {
      const b = of[v];
      if (b?.half !== half || b.goes !== 1 || (sign.xyz[v * 3 + 1] ?? 0) < 2.3) return [];
      return [opened(half, sign.xyz[v * 3] ?? 0, sign.xyz[v * 3 + 1] ?? 0, 0)[1]];
    });
  const tops = ([0, 1] as const).map((h) => Math.max(...board(h)));
  expect(tops[0]).toBeCloseTo(tops[1] as number, 1);
  for (const v of sign.index)
    if ((sign.xyz[v * 3 + 1] ?? 9) < 0.3) expect(of[v]?.goes ?? 0).toBeLessThan(0.1);
});
