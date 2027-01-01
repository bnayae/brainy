import { brokenSkills } from "@brainy/game-sdk";
import quickQuiz from "@brainy/quick-quiz";
import { lies, mapOf, places } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import { games, inGames } from "./games";

test("the skills of all the games stand on each other, and nothing is missing", () => {
  // The times table is taught there, although that game still waits.
  expect(brokenSkills([...games, quickQuiz].flatMap((g) => g.skills))).toEqual([]);
});

test("the map alone leads to every place and to every game", () => {
  for (const { id } of places) expect(lies[id], id).toBeTruthy();
  const gates = new Set(places.flatMap((p) => Object.keys(mapOf(p.id)?.gates ?? {})));
  for (const game of games) {
    const gate = Object.keys(inGames).find((to) => inGames[to] === game.id) ?? "";
    expect(gates.has(gate), game.id).toBe(true);
  }
});

test("the cloud in the street of chemistry leads to a game that is there", () => {
  const clouds = places.flatMap((p) => p.cloud ?? []);
  expect(clouds).toEqual(["rain"]);
  for (const to of clouds) expect(games.map((g) => g.id)).toContain(inGames[to]);
});
