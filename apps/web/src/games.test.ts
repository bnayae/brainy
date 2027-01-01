import { brokenSkills } from "@brainy/game-sdk";
import { lies, mapOf, places } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import { games, inGames } from "./games";
import { streets } from "./plays";

test("the skills of all the games stand on each other, and nothing is missing", () => {
  // Some are taught in a street itself, such as the times table.
  expect(brokenSkills([...games, ...streets].flatMap((g) => g.skills))).toEqual([]);
});

test("what is learned in a street stands in a place of the world, and its content is whole", () => {
  for (const street of streets) {
    expect(
      places.some((p) => p.id === street.place),
      street.id,
    ).toBe(true);
    for (const pack of street.packs) for (const item of pack.items) street.item.parse(item);
  }
});

test("the map alone leads to every place and to every game", () => {
  for (const { id } of places) expect(lies[id], id).toBeTruthy();
  const gates = new Set(places.flatMap((p) => Object.keys(mapOf(p.id)?.gates ?? {})));
  for (const game of games) {
    const gate = Object.keys(inGames).find((to) => inGames[to] === game.id) ?? "";
    expect(gates.has(gate), game.id).toBe(true);
  }
});
