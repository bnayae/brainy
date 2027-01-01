import { fractions, times } from "@brainy/street-tasks";
import type { MakePlay, PlayOptions } from "@brainy/world/town";
import { keeper } from "./keep";

/** What is learned in a street of the world itself, by walking in it. No gate leads to it, so it isn't in the list of games. */
export const streets = [times, fractions] as const;

/** What is learned in this place: how it is made, and what it remembers on this device. Null where there is nothing yet. */
export async function playIn(
  place: string,
): Promise<{ make: MakePlay; memory: PlayOptions["memory"] } | null> {
  const street = streets.find((s) => s.place === place);
  if (!street) return null;
  const { default: make } = await street.load();
  return { make: make as MakePlay, memory: keeper(street.id) };
}
