import { places } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import orders from "../../../games/bronze-forge/src/packs/orders.json" with { type: "json" };
import { linkAfter, links } from "./links";

/** Places that a link waits for. They leave this list when they come into the app. */
const COMING = ["chemistry"];

test("every link comes after something that happens, and leads to a place that is there or on its way", () => {
  expect(new Set(links.map((l) => l.id)).size).toBe(links.length);
  for (const { id, from, to, title, why, taste } of links) {
    expect(
      orders.items.map((o) => o.id),
      id,
    ).toContain(from.after);
    expect([...places.map((p) => p.id), ...COMING], id).toContain(to);
    for (const words of [title, why, ...taste]) expect(words.length, id).toBeGreaterThan(3);
  }
});
test("a link to a place that isn't in the app isn't shown", () => {
  const there = (to: string) => places.some((p) => p.id === to);
  expect(linkAfter("bronze-forge", "shin", there)?.to).toBe("fractions");
  expect(linkAfter("bronze-forge", "face", there)?.to).toBe("chemistry");
  expect(linkAfter("bronze-forge", "shin", () => false)).toBeUndefined();
  expect(linkAfter("bronze-forge", "thigh", there)).toBeUndefined();
});
