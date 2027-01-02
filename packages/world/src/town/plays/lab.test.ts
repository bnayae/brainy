import { expect, test } from "vitest";
import { enlarge, type Part } from "../data";
import { labAt, labRow, SKINS, skinAt } from "./lab";
import { comesNext, type SitterName } from "./portrait";
import { fromLab, GARDEN_LAB } from "./stands";

test("a place before the laboratory is the same place both ways", () => {
  const [x, z] = labAt(GARDEN_LAB, -1.3, 4.2);
  const [right, near] = fromLab(GARDEN_LAB, x, z);
  expect(right).toBeCloseTo(-1.3);
  expect(near).toBeCloseTo(4.2);
});

test("the circles lie side by side, and nobody stands in two of them", () => {
  for (const many of [2, 3, 4]) {
    const row = labRow(GARDEN_LAB, many).map(([x, z]) => fromLab(GARDEN_LAB, x, z)[0]);
    expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    for (const [i, x] of row.slice(1).entries()) expect(x - (row[i] ?? 0)).toBeGreaterThan(1.35);
  }
});

test("one shade goes over into the next, from one end to the other", () => {
  expect([skinAt(0), skinAt(1), skinAt(-3)]).toEqual([SKINS[0], SKINS.at(-1), SKINS[0]]);
  const light = (hex: string) => [1, 3, 5].reduce((a, i) => a + Number.parseInt(hex.slice(i, i + 2), 16), 0);
  for (let t = 0.05; t <= 1; t += 0.05) expect(light(skinAt(t))).toBeGreaterThan(light(skinAt(t - 0.05)));
});

test("somebody else comes each time, and not whoever plays", () => {
  const all: readonly SitterName[] = ["decoder", "runner", "builder"];
  for (let k = 0; k < 1; k += 0.1) {
    expect(comesNext(all, "runner", "#8b2cff", () => k)).toBe("builder");
    expect(comesNext(all, "runner", "#12c8c0", () => k)).not.toBe("runner");
  }
  // Where only the player is left, it may come itself.
  expect(comesNext(["builder"], "builder", "#ff7a1a", () => 0)).toBe("builder");
});

test("what stops one at a larger thing grows with it, and what stands beside it doesn't", () => {
  const part = { name: "glass", spots: [[10, 0, 5, 0]], xyz: new Float32Array([-1, 0, -1, 3, 4, 1]) } as Part;
  const walk = {
    room: [0, 0, 0, 0] as [number, number, number, number],
    posts: [],
    boxes: [
      [12, 5, 0, 0.5, 0.25],
      [15, 5, 0, 1, 1],
      [12, 5, 0.6, 1, 1],
    ] as [number, number, number, number, number][],
    solids: [],
  };
  enlarge({ walk }, [part], { glass: 2 });
  expect(walk.boxes).toEqual([
    [14, 5, 0, 1, 0.5],
    [15, 5, 0, 1, 1],
    [12, 5, 0.6, 1, 1],
  ]);
  expect([...part.xyz]).toEqual([-2, 0, -2, 6, 8, 2]);
});
