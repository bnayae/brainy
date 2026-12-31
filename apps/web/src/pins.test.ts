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
