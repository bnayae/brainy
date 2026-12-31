import type { GameDefinition } from "@brainy/game-sdk";
import areas from "@brainy/geometry-areas";
import fields from "@brainy/geometry-areas/fields";
import triangles from "@brainy/geometry-triangles";
import quickQuiz from "@brainy/quick-quiz";

/** Every game that a player can get to. A game comes in only after an owner approved how it looks and plays (AGENTS.md). */
export const games = [triangles, areas, fields] as unknown as [GameDefinition, ...GameDefinition[]];
/**
 * Not at that standard yet. They exist only in the build that checks playing together, by their address, so the code
 * they share doesn't break meanwhile. A build for players doesn't carry them at all.
 */
const waiting = (import.meta.env.VITE_WAITING_GAMES ? [quickQuiz] : []) as unknown as GameDefinition[];

/** Where the app opens. When one can walk between the places, the world takes this part and a game is entered from it. */
export const start = games[0];

export const gameById = (id: string) => [...games, ...waiting].find((g) => g.id === id);
