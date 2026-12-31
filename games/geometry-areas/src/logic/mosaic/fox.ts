import type { Dot, Form } from "./form";

/** From left to right, on one level line. */
const line = (y: number, from: number, to: number): [Dot, Dot] => [
  [from, y],
  [to, y],
];
const form = (base: [Dot, Dot], far: Form["far"]): Form => ({ base, far });
/**
 * The fox, seen from above: 17 parts on a floor of whole metres. Every part has a level side, and its side and its height
 * are whole numbers. The stones of the mosaic were laid by the same numbers (packages/world/model/fox).
 */
export const fox = {
  tip: form(line(13, 0, 4), [[-3, 16]]),
  tail: form(line(10, 5, 9), line(13, 0, 4)),
  hip: form(line(10, 5, 10), [[9, 6]]),
  body: form(line(6, 9, 17), line(10, 10, 18)),
  chest: form(line(10, 18, 23), [[17, 6]]),
  head: form(line(10, 18, 24), line(13, 19, 23)),
  snout: form(line(10, 24, 28), [[23, 13]]),
  ear1: form(line(13, 19, 21), [[18, 16]]),
  ear2: form(line(13, 21, 23), [[21, 16]]),
  leg1: form(line(6, 15, 17), line(3, 20, 22)),
  paw1: form(line(3, 20, 22), [[26, 1]]),
  leg2: form(line(6, 13, 15), line(3, 16, 18)),
  paw2: form(line(3, 16, 18), [[20, 1]]),
  leg3: form(line(6, 11, 13), line(3, 8, 10)),
  paw3: form(line(3, 8, 10), [[5, 1]]),
  leg4: form(line(6, 9, 11), line(3, 3, 5)),
  paw4: form(line(3, 3, 5), [[0, 1]]),
} as const satisfies Record<string, Form>;
export type Part = keyof typeof fox;
export const parts = Object.keys(fox) as Part[];
/** The whole picture with its frame, around the fox. */
export const frame = { x0: -6, x1: 31, y0: -2, y1: 19 } as const;
