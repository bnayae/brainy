export const metals = ["copper", "tin", "bronze", "gold", "silver", "electrum", "zinc", "brass"] as const;
export type Metal = (typeof metals)[number];
/** How many parts of each: much of the first metal, and a little of the second. */
export interface Mix {
  base: number;
  extra: number;
}
/** What of a material (script.ts) its numbers need. */
export interface Recipe {
  of: Record<keyof Mix, Metal>;
  /** So many parts of the first go with one part of the second. */
  parts: number;
  sizes: Mix;
  wide: number;
}

/** What comes out of the mould when it is tried with a hammer. */
export type Cast = "good" | "soft" | "brittle";
/** What was asked: some of the numbers. The rest is up to whoever casts. */
export interface Ask {
  base?: number;
  extra?: number;
  total?: number;
}
/** The one mix that fits what was asked. */
export function answer({ parts }: Pick<Recipe, "parts">, { base, extra, total }: Ask): Mix {
  if (base !== undefined) return { base, extra: base / parts };
  if (extra !== undefined) return { base: extra * parts, extra };
  const each = (total ?? 0) / (parts + 1);
  return { base: each * parts, extra: each };
}
export interface Verdict {
  cast: Cast;
  /** The ratio is right, but the mould stays half empty or runs over. */
  size?: "less" | "more";
  /** How far from right the ratio is, from 0 to 1. */
  much: number;
  right: boolean;
}
export function judge(recipe: Pick<Recipe, "parts" | "wide">, ask: Ask, mix: Mix): Verdict {
  const { parts, wide } = recipe;
  const all = mix.base + mix.extra;
  const share = all ? mix.extra / all : 0;
  const off = share - 1 / (parts + 1);
  const cast: Cast = mix.extra * parts === mix.base ? "good" : off < 0 ? "soft" : "brittle";
  const want = answer(recipe, ask);
  const size = all < want.base + want.extra ? "less" : all > want.base + want.extra ? "more" : undefined;
  if (cast !== "good") return { cast, much: Math.min(1, Math.max(0.2, Math.abs(off) / wide)), right: false };
  return { cast, size, much: 0, right: !size };
}

/** One bar on the bench: x to the right and z towards us, from -1 to 1 of the room there is, and its size. */
export interface Laid {
  metal: Metal;
  x: number;
  z: number;
  size: number;
}
const ROOM = { wide: 2.45, deep: 1.42 };
/** A bar is 0.46 by 0.2 metres. */
const PITCH = { x: 0.52, z: 0.27 };
/**
 * Where the bars lie. In sets, each set of the first metal has a place for its one part of the second, so that one sees what is missing
 * or left over. In heaps, each metal is on a side of its own, and counting is up to whoever plays.
 */
export function lay({ of, parts, sizes }: Recipe, { base, extra }: Mix, sets: boolean): Laid[] {
  const all: Laid[] = [];
  if (!base && !extra) return all;
  if (sets) {
    const n = Math.max(1, Math.ceil(base / parts), extra);
    const across = n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
    const down = Math.ceil(n / across);
    const cols = Math.ceil(Math.sqrt(parts));
    const rows = Math.ceil(parts / cols);
    const one = { wide: PITCH.x * (cols + 1.15), deep: PITCH.z * (rows + 0.5) };
    const k = Math.min(1, ROOM.wide / (one.wide * across), ROOM.deep / (one.deep * down));
    for (let s = 0; s < n; s++) {
      const x = ((s % across) - (across - 1) / 2) * one.wide * k;
      const z = (Math.floor(s / across) - (down - 1) / 2) * one.deep * k;
      for (let i = 0; i < Math.min(parts, base - s * parts); i++)
        all.push({
          metal: of.base,
          x: x + ((i % cols) - cols / 2) * PITCH.x * k,
          z: z + (Math.floor(i / cols) - (rows - 1) / 2) * PITCH.z * k,
          size: k * sizes.base,
        });
      if (s < extra) all.push({ metal: of.extra, x: x + (cols / 2) * PITCH.x * k, z, size: k * sizes.extra });
    }
    return all;
  }
  const heap = (metal: Metal, count: number, cols: number, x0: number, size: number) => {
    for (let i = 0; i < count; i++)
      all.push({
        metal,
        x: x0 + (i % cols) * PITCH.x * size,
        z: (Math.floor(i / cols) - (Math.ceil(count / cols) - 1) / 2) * PITCH.z * size,
        size,
      });
  };
  const k = base > 25 || extra > 6 ? 0.52 : 0.62;
  heap(of.base, base, 5, -1.1, k * sizes.base);
  heap(of.extra, extra, 2, 0.72, k * sizes.extra);
  return all;
}
