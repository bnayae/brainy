export interface Face {
  three: number[];
  at: number[][];
  on: number[][];
  way: [number, number, number];
  area: number;
  /** Its picture lies on it the wrong way round. */
  turned: boolean;
}
type Numbers = ArrayLike<number>;
export const ASIDE: number;
export const writing: Record<string, { at?: number[][]; alone?: number }>;
export function faces(part: { P: Numbers; U: Numbers; I: Numbers }): Face[];
export function written(on: number[][], at: number[][]): boolean;
