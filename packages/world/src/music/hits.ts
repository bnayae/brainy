import type { Heard } from "./listen";

/** So many beats at least from one jump to the next: a leap on every beat says nothing. */
const APART = 4;

/** The beats that are stronger than those around them. `seconds` is where the sound begins to go away. */
export function hitsOf({ loud, low, beats, seconds }: Heard, until = seconds): [at: number, much: number][] {
  const rate = loud.length / seconds;
  const top = (list: number[], from: number, to: number) =>
    Math.max(0, ...list.slice(Math.max(0, Math.round(from * rate)), Math.max(1, Math.round(to * rate))));
  const all = beats
    .map((at, i) => {
      const here = top(loud, at - 0.03, at + 0.12) + top(low, at - 0.03, at + 0.12);
      const before = top(loud, at - 0.3, at - 0.08) + top(low, at - 0.3, at - 0.08);
      return { i, at, much: here / 2, good: here + (here - before) };
    })
    // Before the first beat there is no time to jump.
    .filter(({ at, i }) => i > 0 && at > 0.6 && at <= until)
    .sort((a, b) => b.good - a.good);
  const chosen: typeof all = [];
  for (const h of all) if (h.much > 0.35 && chosen.every((o) => Math.abs(o.i - h.i) >= APART)) chosen.push(h);
  return chosen.sort((a, b) => a.at - b.at).map(({ at, much }) => [at, Math.min(1, much)]);
}
