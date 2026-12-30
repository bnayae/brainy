import { MathUtils } from "three";
import { BPM, SECONDS } from "../band/song";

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
