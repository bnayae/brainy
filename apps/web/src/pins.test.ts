import { mapOf } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import { type Area, layPins, type Spot } from "./pins";

const size: Spot = [92, 88];
const screens: Record<string, Area> = {
  "a phone": { left: 6, top: 76, right: 354, bottom: 772 },
  "a phone held sideways": { left: 6, top: 62, right: 774, bottom: 354 },
  "a computer": { left: 6, top: 76, right: 1434, bottom: 892 },
};
const near = (a: Spot, b: Spot) => Math.abs(a[0] - b[0]) < size[0] - 1 && Math.abs(a[1] - b[1]) < size[1] - 1;

test.each(Object.entries(screens))(
  "on %s every pin of every place is on the screen, and none covers another",
  (_, area) => {
    const [W, H] = [area.right + 6, area.bottom + 8];
    for (const id of [
      "square",
      "geometry",
      "fractions",
      "harbour",
      "biology",
      "languages",
      "countries",
      "times",
      "chemistry",
      "body",
    ]) {
      const map = mapOf(id);
      if (!map) throw new Error(id);
      const ratio = map.size[0] / map.size[1];
      const [w, h] = [Math.max(W, H * ratio), Math.max(H, W / ratio)];
      for (const roll of [0, 0.3, 0.5, 1]) {
        const on = ([a, b]: Spot): Spot => [a * w - (w - W) * roll, b * h - (h - H) * roll];
        const pins = layPins(Object.values(map.gates).map(on), area, size);
        for (const [i, p] of pins.entries()) {
          expect(p[0] - size[0] / 2, id).toBeGreaterThanOrEqual(area.left - 0.1);
          expect(p[0] + size[0] / 2, id).toBeLessThanOrEqual(area.right + 0.1);
          expect(p[1] - size[1] / 2, id).toBeGreaterThanOrEqual(area.top - 0.1);
          expect(p[1] + size[1] / 2, id).toBeLessThanOrEqual(area.bottom + 0.1);
          for (const q of pins.slice(i + 1)) expect(near(p, q), `${id}: ${p} ${q}`).toBe(false);
        }
      }
    }
  },
);

test("a pin that has room stays on its spot, and two on one spot part", () => {
  const area = screens["a phone"] as Area;
  expect(layPins([[180, 300]], area, size)).toEqual([[180, 300]]);
  const [a, b] = layPins(
    [
      [180, 300],
      [180, 300],
    ],
    area,
    size,
  ) as [Spot, Spot];
  expect(near(a, b)).toBe(false);
  // Whoever plays isn't covered.
  expect(near((layPins([[180, 300]], area, size, [[185, 310]]) as [Spot])[0], [185, 310])).toBe(false);
  // At the edge neither: the pin goes to the side.
  expect(near((layPins([[180, 760]], area, size, [[190, 700]]) as [Spot])[0], [190, 700])).toBe(false);
});

test("from inside a game, with what waits there below, every pin has a place of its own", () => {
  const map = mapOf("geometry");
  if (!map) throw new Error("no map");
  const big: Spot = [96, 98];
  // The whole screen, how much of its bottom is taken, and where the pins begin.
  for (const [W, H, foot, top] of [
    [360, 780, 190, 72],
    [360, 553, 190, 72],
    [780, 360, 76, 58],
    [700, 266, 76, 58],
    [1280, 800, 110, 72],
  ] as const) {
    const size = W === 1280 ? ([116, 118] as Spot) : big;
    const ratio = map.size[0] / map.size[1];
    const [w, h] = [Math.max(W, H * ratio), Math.max(H, W / ratio)];
    for (const at of ["roofs", "stage", "fields", "mosaic"]) {
      const me = map.gates[at] ?? map.start;
      const off = [w, h].map((all, k) => {
        const screen = [W, H][k] as number;
        return Math.min(Math.max(0, (me[k] as number) * all - screen / 2), all - screen);
      }) as Spot;
      const on = ([a, b]: readonly [number, number]): Spot => [a * w - off[0], b * h - off[1]];
      const gates = [
        ...Object.entries(map.gates).filter(([g]) => g !== at),
        ["geometry", map.start] as const,
      ];
      const area = { left: 6, top, right: W - 6, bottom: H - 8 - foot - 12 };
      const pins = layPins(
        gates.map(([, p]) => on(p)),
        area,
        size,
        [on(me)],
      );
      for (const [i, p] of pins.entries())
        for (const q of pins.slice(i + 1)) {
          const over = Math.abs(p[0] - q[0]) < size[0] - 1 && Math.abs(p[1] - q[1]) < size[1] - 1;
          expect(over, `${W} x ${H}, ${at}: ${p} ${q}`).toBe(false);
        }
    }
  }
});
