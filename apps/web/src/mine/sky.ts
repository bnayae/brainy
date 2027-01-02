import type { Card } from "@brainy/game-sdk";
import type { Frame } from "../path/mountain";

/** Those that belong together stand close, so that the line between them crosses nobody. What isn't here comes after them. */
const ORDER = [
  "greece/talos",
  "greece/hephaestus",
  "greece/prometheus",
  "sea/strait",
  "greece/cyclopes",
  "thanks/jump",
];
export const rowsOf = (n: number) =>
  n > 9 ? { across: 4, rows: Math.ceil(n / 4) } : { across: 3, rows: Math.ceil(n / 3) };
/**
 * The stars stand in rows over the mountain, and never meet its path, with one card or with twelve. In a wide picture
 * there are always two rows.
 */
export function inRows(all: Card[], held: readonly string[]): Card[] {
  const place = (id: string) => (ORDER.indexOf(id) + 1 || ORDER.length + 1) - 1;
  const mine = all.filter((c) => held.includes(c.id)).sort((a, b) => place(a.id) - place(b.id));
  const at = (i: number, across: number, rows: number, low: number): [number, number] => {
    const row = Math.floor(i / across);
    const here = Math.min(across, mine.length - row * across);
    const col = i - row * across;
    // The middle one is a little higher, as stars are.
    const y = (row + 0.5 + (here > 2 && col % 2 ? -low : low)) / rows;
    // Four in a row leave room at the sides for a long name.
    const x = here > 3 ? 14 + (col * 72) / (here - 1) : ((col + 0.5) * 100) / here;
    return [100 - x, 100 * y];
  };
  const { across, rows } = rowsOf(mine.length);
  return mine.map((c, i) => ({
    ...c,
    tall: at(i, across, rows, 0.05),
    wide: at(i, Math.max(2, Math.ceil(mine.length / 2)), mine.length > 2 ? 2 : 1, 0.04),
  }));
}
/** How high the words over the stars are, and a row of them. The same as in mine.css. */
export const [OVER, ROW] = [122, 106];
/** How the mountain lies behind the cards: under their last row, and the moon on the other side. */
export const behind =
  (cards: number) =>
  (w: number, h: number): Frame => {
    const wide = w > h;
    const low = OVER + rowsOf(Math.max(1, cards)).rows * ROW + 64;
    return {
      w,
      h,
      // What doesn't fit goes on out of the picture.
      unit: wide ? Math.max(62, h / 7) : 96,
      end: wide ? [0.85, 0.42] : [0.8, Math.min(0.68, low / h)],
      foot: wide ? [0.62, 0.72] : [0.16, 0.78],
      moon: 0.72,
      empty: true,
    };
  };
