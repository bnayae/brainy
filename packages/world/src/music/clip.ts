/** Who made it, and what allows us to play it. */
export interface Credit {
  title: string;
  by: string;
  license: "CC0 1.0" | "CC BY 4.0" | "CC BY 3.0" | "Public domain";
  /** The page where it is given. */
  source: string;
}
/** What is known of a clip before it is heard. It is made by tools/music/cut.mjs, and lies beside the sound. */
export interface Clip {
  id: string;
  credit: Credit;
  seconds: number;
  /** Loudness and bass, twenty times a second: one letter each, from 0 to z. */
  loud: string;
  low: string;
  /** When the beats fall, in seconds. */
  beats: number[];
  /** The strongest hits, where they come down from a jump: when, and how strong, from 0 to 1. */
  hits: [at: number, much: number][];
}

const LETTERS = 35;
export const pack = (all: readonly number[]) =>
  all.map((v) => Math.round(Math.min(1, Math.max(0, v)) * LETTERS).toString(36)).join("");
/** The number at a time, between the two next to it. Outside of the clip it is 0. */
export function read(packed: string, at: number) {
  const i = Math.floor(at);
  if (i < 0 || i >= packed.length) return 0;
  const [a, b] = [packed[i], packed[i + 1] ?? "0"].map((c) => Number.parseInt(c as string, 36) / LETTERS);
  return (a as number) + ((b as number) - (a as number)) * (at - i);
}
