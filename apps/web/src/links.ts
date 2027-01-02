import type { Link } from "@brainy/game-sdk";
import all from "./links.json" with { type: "json" };

/**
 * The web between the subjects. A link is only a quiet sign that comes after something was finished: whoever wants to
 * reads a little, and may go there and come back. A link to a place that isn't in the app yet waits here, and isn't shown.
 */
export interface Way extends Omit<Link, "go"> {
  from: { game: string; after: string };
  /** The place it leads to. */
  to: string;
  /** When that place is a game: the round that the link is about. The game begins there, and what waited in it still waits. */
  round?: string;
}
export const links: readonly Way[] = all;

export const linkAfter = (game: string, moment: string, there: (to: string) => boolean) =>
  links.find((l) => l.from.game === game && l.from.after === moment && there(l.to));
