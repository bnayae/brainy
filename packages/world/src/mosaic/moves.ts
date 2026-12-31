import type { Tile } from "../yard/ground";

export interface Turning {
  /** The point that the twin turns around, by half a turn. */
  turn?: Tile;
  /** How far the rows slide for every unit from the level that doesn't. */
  lean: number;
  level: number;
  steps: number;
}
/** Where a shape and its twin are after so many steps, also in the middle of one: first the twin comes, and then the rows slide. */
export function placed(
  dots: readonly Tile[],
  { turn, lean, level, steps }: Turning,
  step: number,
): { own: Tile[]; twin: Tile[] | null } {
  const slid = Math.min(1, Math.max(0, step - (steps - 1)));
  const slide = ([x, y]: Tile): Tile => [x - lean * (y - level) * slid, y];
  if (!turn) return { own: dots.map(slide), twin: null };
  const angle = Math.PI * Math.min(1, step);
  const [s, k] = [Math.sin(angle), Math.cos(angle)];
  const go = ([x, y]: Tile): Tile => {
    const [u, v] = [x - turn[0], y - turn[1]];
    return [turn[0] + u * k - v * s, turn[1] + u * s + v * k];
  };
  return { own: dots.map(slide), twin: step > 0 ? dots.map((p) => slide(go(p))) : null };
}
