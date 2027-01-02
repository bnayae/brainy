import { today } from "../count/count";
import { keeper } from "../keep";
import type { Lit } from "./path";

/** Which lanterns one has seen lit on the mountain. Each of them lights up before one's eyes, once. */
const seen = keeper("seen");
/** So many at once are enough to look at. */
const MOST = 8;

/** The lanterns that came since the last time one was here, by their order. At the very first time: those of today. */
export function newOf(known: readonly Lit[], day = today()): number[] {
  const before = seen.read();
  const old = (l: Lit) => (Array.isArray(before) ? before.includes(l.skill) : l.day !== day);
  return known.flatMap((l, i) => (old(l) ? [] : [i])).slice(-MOST);
}
export const wasSeen = (known: readonly Lit[]) => seen.write(known.map((l) => l.skill));
