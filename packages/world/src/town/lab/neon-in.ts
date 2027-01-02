// The sign of light in a language that doesn't read Hebrew. The tubes of the place say the word in Hebrew letters, so in
// another language they are bent again here: the flask goes to where its word begins, and the new letters come after it.
import type { Neon, Three } from "./data";

type Line = (readonly [x: number, y: number])[];
/** Part of a ring, in degrees: 0 is to the right and 90 is up. */
const bow = (x: number, y: number, wide: number, high: number, from: number, to: number): Line =>
  Array.from({ length: 11 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 10) * Math.PI) / 180;
    return [x + Math.cos(a) * wide, y + Math.sin(a) * high] as const;
  });
const line = (...v: number[]): Line => v.flatMap((x, i) => (i % 2 ? [] : [[x, v[i + 1] as number] as const]));
/** Every letter as the lines of its tubes, 200 units tall. A new language adds here the letters that its word still needs. */
const LETTERS: Readonly<Record<string, readonly [wide: number, lines: readonly Line[]]>> = {
  C: [86, [[...bow(44, 156, 44, 44, 20, 180), ...bow(44, 44, 44, 44, 180, 340)]]],
  E: [70, [line(70, 200, 0, 200, 0, 0, 70, 0), line(0, 102, 58, 102)]],
  H: [82, [line(0, 200, 0, 0), line(82, 200, 82, 0), line(0, 102, 82, 102)]],
  I: [0, [line(0, 200, 0, 0)]],
  M: [112, [line(0, 0, 0, 200, 56, 84, 112, 200, 112, 0)]],
  R: [82, [[...line(0, 0, 0, 200), ...bow(36, 149, 46, 51, 90, -90), ...line(0, 98)], line(40, 98, 82, 0)]],
  S: [
    84,
    [
      [
        ...bow(42, 152, 42, 48, 25, 180),
        ...bow(42, 152, 42, 48, 190, 255),
        ...bow(42, 52, 42, 48, 75, 0),
        ...bow(42, 52, 42, 48, -10, -155),
      ],
    ],
  ],
  T: [88, [line(0, 200, 88, 200), line(44, 200, 44, 0)]],
  Y: [90, [line(0, 200, 45, 96, 90, 200), line(45, 96, 45, 0)]],
};
const TALL = 200;
const GAP = 50;
/** The letters that have no tubes yet. */
export const missing = (word: string) => [...word.toUpperCase()].filter((c) => !LETTERS[c]);

/** Only the flask has blue light. */
const flask = ([red]: Neon["tubes"][number]) => red < 0.5;

export function neonIn(sign: Neon, said: string): Neon {
  if (missing(said).length) return sign;
  const word = [...said.toUpperCase()].map((c) => LETTERS[c] as (typeof LETTERS)[string]);
  const [ox, , oz] = sign.out;
  const ends = sign.tubes.map(([, , , , p]) => p[0] as Three);
  const deep = (p: Three) => p[0] * ox + p[2] * oz;
  const middle = ends.reduce((sum, p) => sum + deep(p), 0) / ends.length;
  const long = word.reduce((sum, [wide]) => sum + wide, 0) + GAP * (word.length - 1);
  const tubes: Neon["tubes"] = [];
  const bubbles: Neon["bubbles"] = [];
  // The front and the back, each read from its own side.
  for (const side of [1, -1]) {
    const here = (p: Three) => (deep(p) - middle) * side > 0;
    const [rx, rz] = [oz * side, -ox * side];
    const at = (p: Three) => p[0] * rx + p[2] * rz;
    const own = sign.tubes.filter(([, , , , p]) => here(p[0] as Three));
    const [glass, letters] = [own.filter(flask), own.filter((t) => !flask(t))];
    const over = (list: Neon["tubes"], of: (p: Three) => number) => {
      const all = list.flatMap(([, , , , p]) => p.map(of));
      return [Math.min(...all), Math.max(...all)] as const;
    };
    const [from, to] = over(own, at);
    const [glass0, glass1] = over(glass, at);
    const [low, high] = over(letters, (p) => p[1]);
    const gap = glass0 - over(letters, at)[1];
    const moved = from - glass0;
    const begin = glass1 + moved + gap;
    const unit = Math.min((high - low) / TALL, (to - begin) / long);
    const foot = (low + high - TALL * unit) / 2;
    const shift = (p: Three): Three => [p[0] + rx * moved, p[1], p[2] + rz * moved];
    tubes.push(...glass.map(([r, g, b, thick, p]): Neon["tubes"][number] => [r, g, b, thick, p.map(shift)]));
    for (const [x, y, z, size] of sign.bubbles)
      if (here([x, y, z])) bubbles.push([...shift([x, y, z]), size]);
    const [r, g, b, thick, [one]] = letters[0] as [number, number, number, number, [Three]];
    const back = deep(one);
    const put = ([x, y]: Line[number], left: number): Three => {
      const along = begin + (left + x) * unit;
      return [rx * along + ox * back, foot + y * unit, rz * along + oz * back];
    };
    let left = 0;
    for (const [wide, lines] of word) {
      for (const l of lines) tubes.push([r, g, b, thick * 0.72, l.map((p) => put(p, left))]);
      left += wide + GAP;
    }
  }
  return { ...sign, tubes, bubbles };
}
