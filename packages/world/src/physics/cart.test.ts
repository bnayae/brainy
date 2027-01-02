import { describe, expect, it } from "vitest";
import { mirrored, views } from "./physics";
import { arrange, spots } from "./place";

describe("whoever is asked about the cart", () => {
  for (const [way, side, view] of [
    ["tall", "left", views.cart],
    ["wide", "left", views.cart],
    ["tall", "right", mirrored.cart],
    ["wide", "right", mirrored.cart],
  ] as const)
    it(`stands beside all of the answers, and hides none (${way}, it goes to the ${side})`, () => {
      arrange(way === "tall", "cart");
      const [x, z] = view.stand?.[way] ?? [0, 0];
      const answers = spots.filter((s) => s.stage === "cart");
      expect(answers).toHaveLength(3);
      // The camera looks along x: who stands further along z than a circle and half a body isn't in front of it.
      for (const s of answers) {
        expect(Math.hypot(s.x - x, s.z - z)).toBeGreaterThan(s.r + 0.1);
        expect(Math.abs(s.z - z)).toBeGreaterThan(s.r * 0.6);
      }
    });
});
