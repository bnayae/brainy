import type { Says } from "@brainy/ui";
import { quiet } from "@brainy/world/ahead";
import { useEffect } from "react";

/** What was said and when, in milliseconds since the app opened. `in`: one came into a place, or into a game. */
export type Said = [ms: number, what: Parameters<Says>[0] | "in", at?: string, game?: boolean];

/**
 * The only thing that opens with the app of the count on this device (count.ts). What is said before the rest of it is
 * here waits. Nothing of it goes anywhere.
 */
const waits: Said[] = [];
let hears: ((said: Said) => void) | undefined;
/** Who else in the app listens to how it goes, such as the lanterns (path/hear.ts). They hear it at once. */
export const listeners = new Set<(what: Said[1], at?: string) => void>();
const say = (...said: Said) => {
  for (const to of listeners) to(said[1], said[2]);
  if (hears) hears(said);
  else waits.push(said);
};
export const tell: Says = (what, at) => say(performance.now(), what, at);

let asked = false;
function bring() {
  if (asked) return;
  asked = true;
  // Only after one can play, and when nothing else is on its way. Where there is no 3D nothing is ever built, so there it
  // comes with the first thing that happens.
  quiet(() => waits.length < 2)
    .then(() => import("./count"))
    .then(
      (m) => m.count.hear,
      () => () => {},
    )
    .then((to) => {
      hears = to;
      for (const said of waits.splice(0)) to(said);
    });
}

/** Says where one is now, and whether something lies over it. It draws nothing. */
export function Here({ at, game, covered }: { at: string; game?: boolean; covered: boolean }) {
  useEffect(() => {
    say(performance.now(), "in", at, game);
    bring();
  }, [at, game]);
  useEffect(() => {
    if (!covered) return;
    tell("aside");
    return () => tell("back");
  }, [covered]);
  return null;
}
