import { type Clip, read } from "./clip";
import { RATE } from "./listen";

/** The music as the band, the lamps and the people feel it at one moment. */
export interface Felt {
  /** Beats since the first one, and between them. It goes on at the same pace after the last. */
  beat: number;
  /** How loud it is, from 0 to 1. 0 before the clip and after it. */
  loud: number;
  /** How hard it hits now: up at once with the drum, and down after it. */
  hit: number;
  /** How far off the ground a jump is, from 0 to 1. One lands on the strong hits. */
  air: number;
  /** From 0 to 1 over the last chord. */
  end: number;
  /** The strong hit that was last, by its place, and seconds since it. -1 before the first. */
  last: number;
  since: number;
}
/** A jump takes so long, and lands on the hit. */
const JUMP = 0.46;
/** The last so many seconds are the end. */
const END = 1.3;

/** What is felt `t` seconds after the beginning. Nothing is fitted to a clip by hand: it is all read from its numbers. */
export function feel(clip: Clip, t: number): Felt {
  const inside = t >= 0 && t < clip.seconds;
  // A loudness that trembles would make the people tremble, so it is taken over a moment.
  const at = (packed: string, wide: number) => {
    let sum = 0;
    for (const k of [-1, 0, 1]) sum += read(packed, (t + k * wide) * RATE);
    return sum / 3;
  };
  const loud = inside ? at(clip.loud, 0.2) : 0;
  const beat = beatAt(clip.beats, t);
  const low = inside ? Math.max(read(clip.low, t * RATE), 0.7 * read(clip.loud, t * RATE)) : 0;
  const x = beat - Math.floor(beat);
  let last = -1;
  while (last + 1 < clip.hits.length && (clip.hits[last + 1] as [number, number])[0] <= t) last++;
  const next = clip.hits[last + 1];
  const up = next ? (t - (next[0] - JUMP)) / JUMP : 0;
  return {
    beat,
    loud,
    hit: low * (0.35 + 0.65 * (1 - x) ** 1.8),
    air: next && inside && up > 0 && up < 1 ? next[1] * 4 * up * (1 - up) : 0,
    end: Math.min(1, Math.max(0, (t - (clip.seconds - END)) / END)),
    last,
    since: last < 0 ? Number.POSITIVE_INFINITY : t - (clip.hits[last] as [number, number])[0],
  };
}

/** Which beat it is at a time, between the beats that were heard. */
export function beatAt(beats: readonly number[], t: number): number {
  const n = beats.length;
  if (n < 2) return t * 2;
  let [low, high] = [0, n - 1];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if ((beats[mid] as number) <= t) low = mid;
    else high = mid;
  }
  const [a, b] = [beats[low] as number, beats[high] as number];
  return low + (t - a) / (b - a);
}
