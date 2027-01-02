import { type Beat, wholeOf } from "./round";

/** What she does at a time, in seconds from where a cycle begins, and how much of that is over. */
export function breathAt(
  beats: readonly Beat[],
  t: number,
): { does: Beat["does"]; gone: number; long: number } {
  const whole = wholeOf(beats);
  let at = ((t % whole) + whole) % whole;
  for (const b of beats) {
    if (at < b.long) return { does: b.does, gone: at, long: b.long };
    at -= b.long;
  }
  const last = beats.at(-1) as Beat;
  return { does: last.does, gone: last.long, long: last.long };
}
/** The first moment of a way at which she swallows, counted from its beginning, or null: one gets past. */
export function caughtAt(beats: readonly Beat[], start: number, crossing: number): number | null {
  const whole = wholeOf(beats);
  const s = ((start % whole) + whole) % whole;
  if (breathAt(beats, s).does === "swallows") return 0;
  let at = 0;
  // Two rounds are more than any way takes.
  for (const b of [...beats, ...beats]) {
    if (b.does === "swallows" && at >= s) return at - s < crossing ? at - s : null;
    at += b.long;
  }
  return null;
}
/** Which part of a round a time is at, from 0 to 1. */
export const partOf = (beats: readonly Beat[], t: number) => {
  const whole = wholeOf(beats);
  return (((t % whole) + whole) % whole) / whole;
};
