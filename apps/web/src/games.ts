import forge from "@brainy/bronze-forge";
import type { GameDefinition } from "@brainy/game-sdk";
import areas, { fields, mosaic } from "@brainy/geometry-areas";
import triangles from "@brainy/geometry-triangles";
import quickQuiz from "@brainy/quick-quiz";
import rainCycle from "@brainy/rain-cycle";
import type { Part } from "@brainy/world/later";

/** Every game that a player can get to. A game comes in only after an owner approved how it looks and plays (AGENTS.md). */
export const games = [triangles, areas, fields, mosaic, forge, rainCycle] as unknown as [
  GameDefinition,
  ...GameDefinition[],
];
/**
 * Not at that standard yet, and nothing leads to them: they are opened by their address. They exist only in the build of
 * the checks, so the code they share doesn't break meanwhile.
 */
const waiting = (import.meta.env.VITE_WAITING_GAMES ? [quickQuiz] : []) as unknown as GameDefinition[];

export const gameById = (id: string) => [...games, ...waiting].find((g) => g.id === id);

/** The gates of the world that lead into a game, and which game it is. */
export const inGames: Record<string, string> = {
  roofs: triangles.id,
  stage: areas.id,
  fields: fields.id,
  mosaic: mosaic.id,
  forge: forge.id,
  rain: rainCycle.id,
};

/** The gate that leads into a game. */
export const gateTo = (game?: string) => Object.keys(inGames).find((to) => inGames[to] === game);
/** What a game needs that isn't in the install of the Android app (later.json). Its gate waits closed until it is here. */
export const partOf: Record<string, Part> = {
  [forge.id]: "places",
  [mosaic.id]: "places",
  [rainCycle.id]: "places",
};

/** Those whose game waits for an owner: no gate leads there, and they aren't on the map. */
export const shut = Object.keys(inGames).filter((to) => !gameById(inGames[to] as string));

/** The place where the app opens, and where one gets to when there is nothing else to go back to. */
export const home = "square";
