import type { GameDefinition } from "@brainy/game-sdk";
import areas, { fields } from "@brainy/geometry-areas";
import triangles from "@brainy/geometry-triangles";
import quickQuiz from "@brainy/quick-quiz";

const checking = !!import.meta.env.VITE_WAITING_GAMES;
/** Every game that a player can get to. A game comes in only after an owner approved how it looks and plays (AGENTS.md). */
export const games = [
  triangles,
  areas,
  // The owners like how it looks, and wait until it teaches clearly. Without the condition it is in the app.
  ...(checking ? [fields] : []),
] as unknown as [GameDefinition, ...GameDefinition[]];
/**
 * Not at that standard yet, and nothing leads to them: they are opened by their address. Like the ones above that wait,
 * they exist only in the build of the checks, so the code they share doesn't break meanwhile.
 */
const waiting = (checking ? [quickQuiz] : []) as unknown as GameDefinition[];

export const gameById = (id: string) => [...games, ...waiting].find((g) => g.id === id);

/** The gates of the world that lead into a game, and which game it is. */
export const inGames: Record<string, string> = { roofs: triangles.id, stage: areas.id, fields: fields.id };

/** Those whose game waits for an owner: no gate leads there, and they aren't on the map. */
export const shut = Object.keys(inGames).filter((to) => !gameById(inGames[to] as string));

/** Where the app opens. When one can walk between the places, the world takes this part and a game is entered from it. */
export const start = games[0];
