/** Chance that can be thrown again: the same seed gives the same exercise, so that one can come back to it and test it. */
export interface Dice {
  /** A whole number from `from` to `to`, both of them included. */
  whole(from: number, to: number): number;
  /** True in so many of a hundred. */
  chance(ofHundred: number): boolean;
  pick<V>(all: readonly V[]): V;
  mix<V>(all: readonly V[]): V[];
}
export function dice(seed: number): Dice {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const whole = (from: number, to: number) => from + Math.floor(next() * (to - from + 1));
  return {
    whole,
    chance: (ofHundred) => next() * 100 < ofHundred,
    pick: (all) => {
      if (!all.length) throw new Error("nothing to pick from");
      return all[whole(0, all.length - 1)] as (typeof all)[number];
    },
    mix: (all) => {
      const out = [...all];
      for (let i = out.length - 1; i > 0; i--) {
        const j = whole(0, i);
        [out[i], out[j]] = [out[j] as (typeof all)[number], out[i] as (typeof all)[number]];
      }
      return out;
    },
  };
}
