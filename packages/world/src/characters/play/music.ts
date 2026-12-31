import type { Step } from "../../band/dance";
import { clamp, ease } from "../motion";

/** The music as whoever plays feels it. */
export interface Music {
  /** Beats since the song began. Below 0 they wait for it. */
  beat: number;
  /** How strong they play, from 0 to 1. At 0 they only stand with the instrument. */
  much: number;
  /** The last chord: from 0 to 1 while it rings, and they hold it. */
  end: number;
  /** How high they jump now, for those who jump, in metres. */
  air: number;
  /** Less motion was asked for: the hands play, and the body stays. */
  calm: boolean;
  /** What the one who feels it does besides playing. */
  step?: Step;
}
export const quiet = (): Music => ({ beat: -1, much: 0, end: 0, air: 0, calm: false });

/** From 0 to 1 and back, fast down on the beat and slow up after it. */
export const pulse = (beat: number, down = 0.3) => {
  const x = beat - Math.floor(beat);
  return x < down ? ease(0, down, x) : 1 - ease(down, 1, x);
};
/** What is played at a beat, out of a list that repeats. */
export const now = <T>(list: readonly T[], beat: number, long = 1): T =>
  list[((Math.floor(beat / long) % list.length) + list.length) % list.length] as T;
/** Slides from one item of a list to the next, in the last `slide` beats before the change. */
export const glide = (list: readonly number[], beat: number, long: number, slide = 0.22) => {
  const x = beat / long - Math.floor(beat / long);
  const k = ease(1 - slide / long, 1, x);
  return now(list, beat, long) * (1 - k) + now(list, beat + long, long) * k;
};
export { clamp, ease };
