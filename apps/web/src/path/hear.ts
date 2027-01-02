import { listeners } from "../count/tell";
import { holdOld } from "./old";
import type { Moment, Path } from "./path";

// Now, before anything is played.
holdOld();

/**
 * The only thing of the lanterns that opens with the app. What is heard before the rest of it is here waits. It stays on
 * this device.
 */
const waits: [what: string, at?: string][] = [];
let path: Path | undefined;
let asked = false;
/** The last thing that went well here, for whoever wants to show it to somebody. */
let moment: Moment | undefined;
const told = new Set<() => void>();
const say = (to: Moment | undefined) => {
  moment = to;
  for (const one of told) one();
};
/** To be read with `useSyncExternalStore`. It is forgotten when one goes to another place. */
export const glad = {
  now: () => moment,
  on(one: () => void) {
    told.add(one);
    return () => void told.delete(one);
  },
};
const bring = () => {
  if (asked) return;
  asked = true;
  import("./path").then(
    (m) => {
      path = new m.Path();
      path.glad = say;
      for (const w of waits.splice(0)) path.hear(...w);
    },
    () => {
      // Without the net it is brought the next time.
      asked = false;
    },
  );
};
/** Where one is now, by the name that the world gives it. */
let where = "";
export const placeNow = () => where;
const KNOWN = ["in", "hint", "steps", "wrong", "right", "over"];
listeners.add((what, at) => {
  if (!KNOWN.includes(what)) return;
  if (what === "in") {
    where = at ?? "";
    say(undefined);
  }
  if (path) return path.hear(what, at);
  // Only the last place counts, as long as nothing happened in it.
  if (what === "in" && waits.length === 1) waits.length = 0;
  waits.push([what, at]);
  if (what !== "in") bring();
});
