import { brokenSkills } from "@brainy/game-sdk";
import * as streets from "@brainy/street-tasks";
import { lies, mapOf, places, under } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import { games, inGames, opening } from "./games";
import { playIn } from "./plays";

test("the skills of all the games stand on each other, and nothing is missing", async () => {
  const all = await Promise.all(games.map((g) => g.game()));
  // Some are taught in a street itself, such as the times table.
  expect(
    brokenSkills([...all.map(({ default: g }) => g), ...Object.values(streets)].flatMap((g) => g.skills)),
  ).toEqual([]);
});

test("whatever is learned in a street comes with that street", async () => {
  for (const { place, id } of Object.values(streets)) {
    expect(
      places.some((p) => p.id === place),
      id,
    ).toBe(true);
    expect((await playIn(place))?.make, id).toBeTypeOf("function");
  }
});

test("the map alone leads to every place and to every game, or to the game that one finds it in", () => {
  for (const { id } of places) expect(lies[id], id).toBeTruthy();
  const gates = new Set(places.flatMap((p) => Object.keys(mapOf(p.id)?.gates ?? {})));
  for (const game of games) {
    const gate = Object.keys(inGames).find((to) => inGames[to] === game.id) ?? "";
    // What is found only inside another game isn't told on the map (`under`), and the way to that game is on it.
    expect(gates.has(gate) !== gates.has(under[gate] ?? ""), game.id).toBe(true);
  }
});

test("what a sign says of a game is what the game says of itself, and it brings the right one", async () => {
  for (const sign of games) {
    const { game, Game } = await opening(sign);
    expect([game.id, game.title, game.summary]).toEqual([sign.id, sign.title, sign.summary]);
    expect(Game).toBeTypeOf("function");
  }
});

test("whatever shows a way in a street leads to a place or a game that is there, and not back into the same street", () => {
  const ways = places.flatMap((p) =>
    [p.cloud, p.hint?.to].flatMap((to) => (to ? [[p.id, to] as const] : [])),
  );
  expect(ways.length).toBe(7);
  for (const [from, to] of ways) {
    expect(to).not.toBe(from);
    const there = places.some((p) => p.id === to) || games.some((g) => g.id === inGames[to]);
    expect(there, `${from}, ${to}`).toBe(true);
  }
});
