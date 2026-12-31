import { rooftops } from "@brainy/world/street";
import { expect, test } from "vitest";
import pack from "../packs/triangles.json";
import { shapeOf } from "./sizes";

test("in every task all three shapes are whole on the screen, upright too", () => {
  /** How far the camera of the street stands from the houses, upright and sideways. What stands closer looks bigger. */
  const wall = 6.6;
  for (const t of pack.items) {
    const { view, places } = rooftops.parts[t.stand as "roof"] as (typeof rooftops.parts)[string];
    for (const [eye, { x, half }] of [
      [20, { ...view, ...view.upright }],
      [12.6, view],
    ] as const)
      t.things.forEach((thing, i) => {
        const at = places[i] as (typeof places)[number];
        for (const [px] of shapeOf(thing as never, t.stand as "roof", i))
          expect(Math.abs(((at.x + px - x) * (eye + wall)) / (eye - at.z)), t.ask).toBeLessThan(half);
      });
  }
});
