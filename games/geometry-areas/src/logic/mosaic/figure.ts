import type { Side } from "../floor";
import {
  area,
  type Dot,
  dotsOf,
  type Form,
  type Height,
  heightOf,
  high,
  kindOf,
  lengthsOf,
  type Moves,
  movesOf,
  wide,
} from "./form";
import { type FoxItem, formsOf, type Stage } from "./item";

/** What is asked about, or one like it with other numbers: a shape, or two of them that touch. */
export interface Figure {
  forms: readonly Form[];
  /** What moves in the first one, until there is a rectangle. With two shapes nothing moves. */
  moves: Moves | null;
}
export const figure = (forms: readonly Form[]): Figure => ({
  forms,
  moves: forms.length === 1 ? movesOf(forms[0] as Form) : null,
});
const known = new WeakMap<object, Figure>();
export function figureOf(t: FoxItem): Figure {
  const have = known.get(t) ?? figure(formsOf(t));
  known.set(t, have);
  return have;
}
export const areaOf = (f: Figure) => f.forms.reduce((sum, one) => sum + area(one), 0);
export const cornersOf = (f: Figure): Dot[] => f.forms.flatMap(dotsOf);
/** The lengths that are written, each side once. Over the side of a paw is the height of its leg, so it is written under it. */
export const written = (f: Figure): Side[] => {
  const all = f.forms.flatMap((one, i) =>
    lengthsOf(one).map((s): Side => (i && s.face === "far" ? { ...s, face: "near" } : s)),
  );
  return all.filter(
    (s, i) => !all.slice(0, i).some((o) => String([o.from, o.to]) === String([s.from, s.to])),
  );
};
export const heights = (f: Figure): Height[] => f.forms.map(heightOf);

/** A shape with a side of `w` at the level `y`, and the other one `h` away: below 0 it is nearer to the player. */
const make = (w: number, h: number, lean: number, top = 0, y = 0): Form => ({
  base: [
    [0, y],
    [w, y],
  ],
  far: top
    ? [
        [lean, y + h],
        [lean + top, y + h],
      ]
    : [[lean, y + h]],
});
/** A leg and its paw, from above. */
const leg = (w: number, h: number, paw: number): Form[] => [
  make(w, -h, h + 1, w, h + paw),
  {
    base: [
      [h + 1, paw],
      [h + 1 + w, paw],
    ],
    far: [[2 * h + 1 + w, 0]],
  },
];
/** Shapes like those of the fox. The first ones are for the steps, and the others are solved together. No answer of the fox is told. */
export const like: Record<"steps" | "together", Record<Stage, Figure>> = {
  steps: {
    body: figure([make(5, 3, 1, 5)]),
    tail: figure([make(5, 3, -6, 5)]),
    hip: figure([make(6, -4, 5, 0, 4)]),
    head: figure([make(5, 4, 1, 3)]),
    tip: figure([make(6, 4, -2)]),
    leg: figure(leg(3, 4, 2)),
  },
  together: {
    body: figure([make(6, 3, 1, 6)]),
    tail: figure([make(6, 3, -7, 6)]),
    hip: figure([make(8, -5, 7, 0, 5)]),
    head: figure([make(7, 4, 2, 3)]),
    tip: figure([make(5, 4, -2)]),
    leg: figure(leg(4, 3, 2)),
  },
};
/** How it is calculated, from the lengths that are written. */
export const mathOf = (f: Form) => {
  const [w, h] = [wide(f), high(f)];
  const kind = kindOf(f);
  if (kind === "slant") return `${w} × ${h}`;
  const [a, b = a] = f.far;
  return kind === "triangle" ? `${w} × ${h} : 2` : `(${w} + ${b[0] - a[0]}) × ${h} : 2`;
};
export const mathOfAll = (f: Figure) => {
  const [a, b] = f.forms as [Form, Form?];
  return b ? `(${mathOf(a)}) + (${mathOf(b)})` : mathOf(a);
};
