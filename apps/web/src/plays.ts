import { streets } from "@brainy/street-tasks/sign";
import type { MakePlay, PlayOptions, Takes } from "@brainy/world/town";

/** What a street brings along: how it is made, its definition, and what it moves of the things that stand there. */
interface StreetPlay {
  default: MakePlay;
  street: { id: string };
  takes?: Takes;
  /** What stands in it from the first picture on, and has to be brought before it is built. */
  ahead?: () => Promise<unknown>;
}
/**
 * What is learned in a street of the world itself, by walking in it. No gate leads to it, so it has no sign among the
 * games. Only the name of the street is known here: the rules, the content and the looks come together, with that street
 * and not before (docs/speed.md). The app opens in the square, so there they come after one can walk (`first` in
 * places.ts).
 */
const plays: Readonly<Record<string, () => Promise<StreetPlay>>> = streets;

/** What is learned in this place, and what it remembers on this device. Null where there is nothing yet. */
export async function playIn(
  place: string,
): Promise<{ make: MakePlay; takes?: Takes; memory: PlayOptions["memory"] } | null> {
  const bring = plays[place];
  if (!bring) return null;
  const [play, { keeper }] = await Promise.all([bring(), import("./keep")]);
  // Without it the street opens all the same, and that comes when it can.
  await play.ahead?.().catch(() => {});
  return { make: play.default, takes: play.takes, memory: keeper(play.street.id) };
}
