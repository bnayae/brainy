import type { GameDefinition } from "@brainy/game-sdk";
import areas, { fields } from "@brainy/geometry-areas";
import triangles from "@brainy/geometry-triangles";
import quickQuiz from "@brainy/quick-quiz";

/** Every game that a player can get to. A game comes in only after an owner approved how it looks and plays (AGENTS.md). */
export const games = [triangles, areas, fields] as unknown as [GameDefinition, ...GameDefinition[]];
/**
 * Not at that standard yet. They exist only in the build that checks playing together, by their address, so the code
 * they share doesn't break meanwhile. A build for players doesn't carry them at all.
 */
const waiting = (import.meta.env.VITE_WAITING_GAMES ? [quickQuiz] : []) as unknown as GameDefinition[];

export const gameById = (id: string) => [...games, ...waiting].find((g) => g.id === id);

/** The gates of the world that lead into a game, and which game it is. */
export const inGames: Record<string, string> = { roofs: triangles.id, stage: areas.id, fields: fields.id };

/** Those whose game waits for an owner: no gate leads there, and they aren't on the map. */
export const shut = Object.keys(inGames).filter((to) => !gameById(inGames[to] as string));

/** Where the app opens. When one can walk between the places, the world takes this part and a game is entered from it. */
export const start = games[0];
