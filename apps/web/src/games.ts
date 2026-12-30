import type { GameDefinition } from "@brainy/game-sdk";
import triangles from "@brainy/geometry-triangles";
import quickQuiz from "@brainy/quick-quiz";

/** Every game in brainy. A new game is one line here. */
export const games = [triangles, quickQuiz] as unknown as GameDefinition[];

export const gameById = (id: string) => games.find((g) => g.id === id);
