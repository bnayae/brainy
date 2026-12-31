// Where a long piece is cut. It brings in only types, so the tool can use it as it is.
import type { Heard } from "./listen";

export interface Cut {
  /** Seconds in the piece. */
  from: number;
  to: number;
  /** How long it goes down at its end. Short where the music itself goes quiet there. */
  fade: number;
}
export interface CutOptions {
  /** The longest and the shortest clip, in seconds. */
  most?: number;
  least?: number;
  /** How many clips at most. */
  count?: number;
}
/** A fade out where the music goes on, and where it breathes by itself. */
export const FADE = { long: 3, short: 0.6 };
/** The music has fallen to less than this much of what it was: that is an end of its own. */
const FALLS = 0.6;

/** The mean of the loudness between two times. */
export function mean({ loud, seconds }: Heard, from: number, to: number) {
  const rate = loud.length / seconds;
  const part = loud.slice(Math.max(0, Math.round(from * rate)), Math.max(1, Math.round(to * rate)));
  return part.length ? part.reduce((a, b) => a + b, 0) / part.length : 0;
}

/** The liveliest parts of a piece, none over another, each from a beat where something begins to a pleasant end. */
export function cuts(heard: Heard, { most = 30, least = 18, count = 4 }: CutOptions = {}): Cut[] {
  const { beats, seconds } = heard;
  // A short piece is one clip, as it is.
  if (seconds <= most) return [{ from: 0, to: seconds, fade: FADE.short }];
  const all = beats
    .filter((from) => from + least <= seconds)
    .map((from) => {
      const end = endOf(heard, from, least, most);
      const rise = mean(heard, from, from + 1.5) - mean(heard, from - 1.5, from);
      // Loud, and it begins with something: a silence at the beginning is no beginning.
      const good =
        mean(heard, from, end.to) + 0.45 * rise + 0.5 * mean(heard, from, from + 0.5) + 0.25 * end.falls;
      return { from, to: end.to, fade: end.falls > 0 ? FADE.short : FADE.long, good };
    })
    .sort((a, b) => b.good - a.good);
  const chosen: typeof all = [];
  for (const c of all) {
    if (chosen.length === count) break;
    // Parts that are too quiet for a show stay out, also when there is room for them.
    if (chosen[0] && c.good < chosen[0].good * 0.7) break;
    if (chosen.every((o) => c.to <= o.from || c.from >= o.to)) chosen.push(c);
  }
  return chosen.sort((a, b) => a.from - b.from).map(({ from, to, fade }) => ({ from, to, fade }));
}

/** The beat where the music falls the most, or as long as can be when it doesn't. `falls` is from 0 to 1. */
function endOf(heard: Heard, from: number, least: number, most: number) {
  const { seconds } = heard;
  const last = Math.min(from + most, seconds);
  let best = { to: last, falls: 0 };
  for (const beat of [...heard.beats, seconds]) {
    if (beat < from + least || beat > last) continue;
    const before = mean(heard, beat - 2, beat);
    // At the very end of the piece it is what still sounds there: a piece that only stops has no end of its own.
    const after = mean(heard, Math.min(beat + 0.15, seconds - 0.4), Math.min(beat + 1.2, seconds));
    const falls = before > 0.15 && after < before * FALLS ? 1 - after / before : 0;
    // The last hit is heard, and rings for a moment.
    if (falls > best.falls) best = { to: Math.min(last, beat + 1.1), falls };
  }
  return best;
}
