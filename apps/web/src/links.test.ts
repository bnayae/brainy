import { places } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import bronze from "../../../games/bronze-forge/src/packs/bronze.json" with { type: "json" };
import strait from "../../../games/monster-sea/src/packs/strait.json" with { type: "json" };
import falls from "../../../games/physics-street/src/packs/rounds.json" with { type: "json" };
import potions from "../../../games/potions/src/packs/potions.json" with { type: "json" };
import rounds from "../../../games/rain-cycle/src/packs/rounds.json" with { type: "json" };
import mountain from "../../../games/states-journey/src/packs/rounds.json" with { type: "json" };
import winds from "../../../games/wind-sailing/src/packs/first-winds.json" with { type: "json" };
import { inGames } from "./games";
import { linkAfter, links } from "./links";

/** What may happen in each of the games that a link comes from. */
const moments: Record<string, string[]> = {
  "bronze-forge": bronze.items.flatMap((s) => s.orders.map((o) => o.id)),
  "monster-sea": strait.items.map((r) => r.id),
  "states-journey": mountain.items.map((r) => `over-${r.at}`),
  "rain-cycle": rounds.items.map((r) => r.kind),
  "wind-sailing": winds.items.flatMap((r) => r.points.map((p) => p.id)),
  potions: potions.items.flatMap((r) => r.asks),
  "physics-street": falls.items.map((r) => r.id),
};
/** Places that a link waits for. They leave this list when they come into the app. */
const COMING: string[] = [];

test("every link comes after something that happens, and leads to a place that is there or on its way", () => {
  expect(new Set(links.map((l) => l.id)).size).toBe(links.length);
  for (const { id, from, to, title, why, taste } of links) {
    expect(moments[from.game], id).toContain(from.after);
    expect([...places.map((p) => p.id), ...Object.keys(inGames), ...COMING], id).toContain(to);
    for (const words of [title, why, ...taste]) expect(words.length, id).toBeGreaterThan(3);
  }
});
test("a link to a place that isn't in the app isn't shown", () => {
  const there = (to: string) => places.some((p) => p.id === to);
  expect(linkAfter("bronze-forge", "shin", there)?.to).toBe("fractions");
  expect(linkAfter("bronze-forge", "face", there)?.to).toBe("chemistry");
  expect(linkAfter("rain-cycle", "bring", there)?.to).toBe("chemistry");
  expect(linkAfter("bronze-forge", "shin", () => false)).toBeUndefined();
  expect(linkAfter("bronze-forge", "thigh", there)).toBeUndefined();
});
