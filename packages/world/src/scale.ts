/** The fifteen steps of the scale, from the strongest acid to the strongest base. Seven, in the middle, is green. */
export const SCALE = [
  "#e0203c",
  "#e5363a",
  "#ea5233",
  "#ee752e",
  "#f09a2e",
  "#edc03a",
  "#b4cf48",
  "#3fc566",
  "#2eb48c",
  "#2d9dba",
  "#3c80d6",
  "#4c64dd",
  "#654fdb",
  "#7c40d2",
  "#9637c6",
] as const;
/**
 * Where on the scale so many parts too much stand. An acid that is strong stays far from the middle as long as any of it is
 * left: ten times less of it is only one step. So the colour jumps with the last part.
 */
export function stepOf(left: number): number {
  const far = left ? 2 - Math.log10(Math.abs(left)) : 7;
  return left < 0 ? 14 - far : far;
}
