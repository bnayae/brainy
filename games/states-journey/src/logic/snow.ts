/** Snow on a slope, in blocks of ice. What it holds stays between its grains, and only then something runs out below. */
export interface Snow {
  blocks: number;
  holds: number;
}
export interface Melted {
  /** What turned into water at all. */
  water: number;
  /** What of it stays in the snow, which is wet now: neither dry snow nor a stream. */
  held: number;
  /** What runs down to the wall. */
  runs: number;
}
export function melt({ blocks, holds }: Snow, heat: number): Melted {
  const water = Math.min(blocks, Math.max(0, heat));
  const held = Math.min(holds, water);
  return { water, held, runs: water - held };
}
/** What one sees at the wall. It gives way once the water reaches its top and runs over it. */
export function atWall(runs: number, top: number): "nothing" | "rises" | "breaks" {
  if (runs <= 0) return "nothing";
  return runs < top ? "rises" : "breaks";
}
/** The least heat that brings the wall down, or nothing when there isn't enough snow. */
export function least({ blocks, holds }: Snow, top: number): number | null {
  return holds + top <= blocks ? holds + top : null;
}
