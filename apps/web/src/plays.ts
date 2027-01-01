import { harbour, times } from "@brainy/street-tasks";
import type { MakePlay, PlayOptions, Takes } from "@brainy/world/town";
import { keeper } from "./keep";

/** What is learned in a street of the world itself, by walking in it. No gate leads to it, so it isn't in the list of games. */
export const streets = [times, harbour] as const;

/** What is learned in this place: how it is made, and what it remembers on this device. Null where there is nothing yet. */
export async function playIn(
  place: string,
): Promise<{ make: MakePlay; takes?: Takes; memory: PlayOptions["memory"] } | null> {
  const street = streets.find((s) => s.place === place);
  if (!street) return null;
  const { default: make, takes } = (await street.load()) as { default: MakePlay; takes?: Takes };
  return { make, takes, memory: keeper(street.id) };
}
