import { type GameResult, scoreOf } from "@brainy/game-sdk";
import { backend } from "./backend";

const KEY = "brainy.best.v1";
type Best = Record<string, number>;

function read(): Best {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const bestOf = (gameId: string, packId: string): number | undefined => read()[`${gameId}/${packId}`];

/** Keeps the best score on this device, and saves the result for a player who has an account. */
export async function saveResult(gameId: string, packId: string, result: GameResult): Promise<void> {
  const score = scoreOf(result);
  const best = read();
  const id = `${gameId}/${packId}`;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...best, [id]: Math.max(best[id] ?? 0, score) }));
  } catch {
    // Private browsing: the score is simply not kept.
  }
  if (!backend || !(await backend.auth.getSession()).data.session) return;
  const { error } = await backend
    .from("results")
    .insert({ game_id: gameId, pack_id: packId, score, duration_ms: Math.round(result.durationMs) });
  if (error) throw error;
}
