import { MathUtils } from "three";
import { BPM, SECONDS } from "../band/song";
import type { Felt } from "../music";

// When things happen in a show, in seconds and beats. The music, the lamps and the people all go by it.

export const BEAT = 60 / BPM;
export const SHOW = SECONDS;
/** The band counts itself in for so long, and meanwhile the camera comes down. */
export const BEFORE = 0.35;

/** How hard a beat is felt now, from 1 at the beat to 0 before the next one. */
export const pulse = (t: number, every = 1) => {
  if (t < 0) return 0;
  const b = (t / BEAT / every) % 1;
  return (1 - b) ** 2.4;
};
/** The show as a whole: it comes in at once, and goes out after the last hit. */
export const loud = (t: number) =>
  t < 0 || t > SHOW + 1.2
    ? 0
    : MathUtils.smoothstep(t, 0, 0.18) * (1 - MathUtils.smoothstep(t, SHOW - 0.2, SHOW + 1.2));
/** The strong hits of our own song, in beats: the lamps, the sparks and the paper go by them. */
const HITS = [0, 8, 10];
/** Our own song, felt in the same way as a clip of music. */
export const own = (t: number): Felt => {
  const beat = t / BEAT;
  const last = HITS.findLastIndex((b) => b <= beat);
  return {
    beat,
    loud: loud(t),
    hit: pulse(t),
    air: 0,
    end: 0,
    last,
    since: last < 0 ? Number.POSITIVE_INFINITY : t - (HITS[last] as number) * BEAT,
  };
};
