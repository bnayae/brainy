/** Bronze in the forge: nine parts of copper for every part of tin. Whole parts only, so that a child can count them. */
export const COPPER = 9;
export const metals = ["copper", "tin", "bronze", "gold"] as const;
export type Metal = (typeof metals)[number];
export interface Mix {
  copper: number;
  tin: number;
}
export const most: Mix = { copper: 45, tin: 12 };

/** What comes out of the mould when it is tried with a hammer. */
export type Cast = "good" | "soft" | "brittle";
/** What was asked: some of the numbers. The rest is up to whoever casts. */
export interface Ask {
  copper?: number;
  tin?: number;
  total?: number;
}
/** The one mix that fits what was asked. */
export function answer({ copper, tin, total }: Ask): Mix {
  if (copper !== undefined) return { copper, tin: copper / COPPER };
  if (tin !== undefined) return { copper: tin * COPPER, tin };
  const each = (total ?? 0) / (COPPER + 1);
  return { copper: each * COPPER, tin: each };
}
export interface Verdict {
  cast: Cast;
  /** The ratio is right, but the mould stays half empty or runs over. */
  size?: "less" | "more";
  /** How far from right the ratio is, from 0 to 1. */
  much: number;
  right: boolean;
}
/** Half of this much more or less tin, as a part of all, and the plate is as bad as it gets. */
const WIDE = 0.06;
export function judge(ask: Ask, mix: Mix): Verdict {
  const all = mix.copper + mix.tin;
  const share = all ? mix.tin / all : 0;
  const off = share - 1 / (COPPER + 1);
  const cast: Cast = mix.tin * COPPER === mix.copper ? "good" : off < 0 ? "soft" : "brittle";
  const want = answer(ask);
  const size = all < want.copper + want.tin ? "less" : all > want.copper + want.tin ? "more" : undefined;
  if (cast !== "good") return { cast, much: Math.min(1, Math.max(0.2, Math.abs(off) / WIDE)), right: false };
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
/** A bar is 0.46 by 0.2 metres. A part of tin weighs as much as one of copper, so it is a little bigger. */
const TIN = 1.07;
const PITCH = { x: 0.52, z: 0.27 };
/**
 * Where the bars lie. In sets, each one of nine parts of copper has a place for its tin, so that one sees what is missing
 * or left over. In heaps, copper is on one side and tin on the other, and counting is up to whoever plays.
 */
export function lay({ copper, tin }: Mix, sets: boolean): Laid[] {
  const all: Laid[] = [];
  if (!copper && !tin) return all;
  if (sets) {
    const n = Math.max(1, Math.ceil(copper / COPPER), tin);
    const across = n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
    const down = Math.ceil(n / across);
    const one = { wide: PITCH.x * 4.15, deep: PITCH.z * 3.5 };
    const k = Math.min(1, ROOM.wide / (one.wide * across), ROOM.deep / (one.deep * down));
    for (let s = 0; s < n; s++) {
      const x = ((s % across) - (across - 1) / 2) * one.wide * k;
      const z = (Math.floor(s / across) - (down - 1) / 2) * one.deep * k;
      for (let i = 0; i < Math.min(COPPER, copper - s * COPPER); i++)
        all.push({
          metal: "copper",
          x: x + ((i % 3) - 1.5) * PITCH.x * k,
          z: z + (Math.floor(i / 3) - 1) * PITCH.z * k,
          size: k,
        });
      if (s < tin) all.push({ metal: "tin", x: x + 1.5 * PITCH.x * k, z, size: k * TIN });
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
  const k = copper > 25 || tin > 6 ? 0.52 : 0.62;
  heap("copper", copper, 5, -1.1, k);
  heap("tin", tin, 2, 0.72, k * TIN);
  return all;
}
