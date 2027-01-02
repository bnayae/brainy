import { describe, expect, it } from "vitest";
import { views } from "./physics";
import { arrange, spots } from "./place";

describe("whoever is asked about the cart", () => {
  for (const way of ["tall", "wide"] as const)
    it(`stands beside all of the answers, and hides none (${way})`, () => {
      arrange(way === "tall", "cart");
      const [x, z] = views.cart.stand[way];
      const answers = spots.filter((s) => s.stage === "cart");
      expect(answers).toHaveLength(3);
      // The camera looks along x: who stands further along z than a circle and half a body isn't in front of it.
      for (const s of answers) {
        expect(Math.hypot(s.x - x, s.z - z)).toBeGreaterThan(s.r + 0.1);
        expect(Math.abs(s.z - z)).toBeGreaterThan(s.r * 0.6);
      }
    });
});
