import type { MakePlay, PlayOptions, Takes } from "@brainy/world/town";
import { keeper } from "./keep";

/** What a street brings along: how it is made, its definition, and what it moves of the things that stand there. */
interface StreetPlay {
  default: MakePlay;
  street: { id: string };
  takes?: Takes;
}
/**
 * What is learned in a street of the world itself, by walking in it. No gate leads to it, so it has no sign among the
 * games. Only the name of the street is known here: the rules, the content and the looks come together, with that street
 * and not before (docs/speed.md). The app opens in the square, so there they come after one can walk (`first` in
 * places.ts).
 */
const plays: Readonly<Record<string, () => Promise<StreetPlay>>> = {
  times: () => import("@brainy/street-tasks/times"),
  harbour: () => import("@brainy/street-tasks/harbour"),
  biology: () => import("@brainy/street-tasks/biology"),
  countries: () => import("@brainy/street-tasks/countries"),
  square: () => import("@brainy/street-tasks/square"),
};

/** What is learned in this place, and what it remembers on this device. Null where there is nothing yet. */
export async function playIn(
  place: string,
): Promise<{ make: MakePlay; takes?: Takes; memory: PlayOptions["memory"] } | null> {
  const play = await plays[place]?.();
  return play ? { make: play.default, takes: play.takes, memory: keeper(play.street.id) } : null;
}
