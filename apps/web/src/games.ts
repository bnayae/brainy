import type { GameDefinition } from "@brainy/game-sdk";
import quickQuiz from "@brainy/quick-quiz";

/** Every game in brainy. A new game is one line here. */
export const games = [quickQuiz] as unknown as GameDefinition[];

export const gameById = (id: string) => games.find((g) => g.id === id);
