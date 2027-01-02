import { language, languages } from "@brainy/language";
import type { Part } from "./data";

/**
 * A sign that was cut out along its Hebrew letters can't say anything else. In every other language it is a plank of the
 * same width, and the picture of that language has it in this corner: from the left and from below, and so wide and high
 * (model/signs-in.py). `shape` is how high that picture is next to its width, where it isn't a square.
 */
const PLANKS: Readonly<
  Record<string, readonly [u: number, v: number, wide: number, high: number, shape?: number]>
> = {
  "sign-to-biology": [8 / 1024, 1 - 126 / 1024, 624 / 1024, 118 / 1024],
  "sign-grown-words": [1106 / 1600, 1 - 164 / 1200, 360 / 1600, 92 / 1200, 1200 / 1600],
};
export function whole(part: Part, now = language): Part {
  const on = PLANKS[part.name];
  if (!on || now === languages[0].id) return part;
  const [u, v, wide, high, shape = 1] = on;
  const of = (k: number) => part.xyz.filter((_, i) => i % 3 === k);
  const [x0, x1, y] = [Math.min(...of(0)), Math.max(...of(0)), Math.min(...of(1))];
  const top = y + ((x1 - x0) * high * shape) / wide;
  const deep = (Math.max(...of(2)) - Math.min(...of(2))) / 2 + 0.05;
  const middle = (Math.max(...of(2)) + Math.min(...of(2))) / 2;
  const face = (left: number, right: number, off: number, z = middle + off) => [
    left,
    y,
    z,
    right,
    y,
    z,
    right,
    top,
    z,
    left,
    top,
    z,
  ];
  const words = [u, v, u + wide, v, u + wide, v + high, u, v + high];
  return {
    ...part,
    // Before and behind, each read from its own side.
    xyz: Float32Array.from([...face(x0, x1, deep), ...face(x1, x0, -deep)]),
    uv: Float32Array.from([...words, ...words]),
    shade: new Uint8Array(8).fill(255),
    index: Uint16Array.from([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]),
    thin: undefined,
  };
}
