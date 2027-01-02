import { titles } from "@brainy/world/town/places";
import type { PlayOptions } from "@brainy/world/town/plays";
import { type BoardsTask, ditch, fraction, type RestTask } from "../../logic";
import type { Button } from "./station";

/** What another subject sends somebody here with: one whole divided by a fraction, such as 1/6 or 5/2. */
export function broughtTo({ visit }: PlayOptions, id: string): BoardsTask | RestTask | null {
  if (visit?.goal !== id) return null;
  const [n = 0, of = 0] = visit.asks.split("/").map(Number);
  return n > 0 && of > 0 && n <= 16 && of <= 16 ? ditch(fraction(n, of), Math.random) : null;
}
/** Once that is solved the button leads back to where it is needed. Whoever wants to stay walks on. */
export function back({ visit, go, leads }: PlayOptions, brought: boolean): Button | null {
  if (!visit || !brought || !leads?.(visit.from)) return null;
  return {
    act: {
      name: `חזרה אל ${titles[visit.from] ?? ""}`,
      drawing: "M20 12H5M11 5.500 4.500 12l6.500 6.500",
    },
    ready: true,
    press() {
      go?.(visit.from);
      return "place";
    },
  };
}
