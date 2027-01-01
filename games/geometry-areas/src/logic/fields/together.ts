import { type Cell, cellsOf, type Part } from "../floor";
import { among, type Step, type Steps } from "../together";
import { joined } from "./course";
import { area, type Field, halves, type Portion, roads, side, sown } from "./field";

/** A field like the one in the task, solved from start to end. */
export interface Together extends Steps {
  field: Field;
}
const flat = (all: readonly Portion[]): Cell[] => all.flat();
/** All of the rectangle, before the trees or the road. */
const all = ({ w, h }: Field, turn: boolean): Step => ({
  title: `קודם כל המלבן: ${w}\u00a0כפול\u00a0${h}. כמה זה?`,
  help: `${h} שורות של ${w}. אפשר לחבר ${w} ועוד ${w}, עד שיש ${h} שורות.`,
  options: among(w * h, w * h - w, turn ? w * h + w : w + h),
  answer: w * h,
  shows: cellsOf({ x: 0, y: 0, w, h }),
  whole: true,
});
const half = (p: Part, turn: boolean, title: string, shows: Cell[]): Step => {
  const n = p.w * p.h;
  return {
    title: `${title}: חצי של ${n}. כמה זה?`,
    help: `מחלקים ${n} לשני חלקים שווים.`,
    options: among(n / 2, n, n / 2 + (turn ? 1 : -1)),
    answer: n / 2,
    shows,
  };
};

export function together(field: Field): Together {
  const start = { field, index: 0, again: false };
  const { w, h } = field;
  const whole = { x: 0, y: 0, w, h };
  const sum = area(field);
  // So that the right one isn't always the biggest or the smallest.
  const turn = (w + h + (field.peak ?? field.down ?? field.across ?? 0)) % 2 === 0;
  if (field.peak !== undefined) {
    const two = halves(field);
    const [a, b] = two;
    if (!a || !b)
      return { ...start, steps: [all(field, turn), half(whole, turn, "והשדה שלנו", flat(sown(field)))] };
    return {
      ...start,
      steps: [
        half(a, turn, `משמאל, ${a.w}\u00a0כפול\u00a0${a.h}`, flat(side(field, a, "front"))),
        half(b, !turn, `מימין, ${b.w}\u00a0כפול\u00a0${b.h}`, flat(side(field, b, "front"))),
        {
          title: `ועכשיו מחברים: ${(a.w * a.h) / 2} ועוד ${(b.w * b.h) / 2}`,
          help: "מתחילים מהמספר הגדול, ומוסיפים את הקטן.",
          options: among(sum, w * h, sum + (turn ? 1 : -1)),
          answer: sum,
          shows: flat(sown(field)),
        },
      ],
    };
  }
  const { down, across } = roads(field);
  const left = joined(field);
  /** One less, because a road took one bed of each row, or of each column. */
  const less = (n: number, shows: Cell[], what: string): Step => ({
    title: `${what} לקחה 1. כמה נשאר מ-${n}?`,
    help: "סופרים אחד אחורה.",
    options: among(n - 1, n, turn ? n - 2 : n + 1),
    answer: n - 1,
    shows,
  });
  const both = down.length > 0 && across.length > 0;
  return {
    ...start,
    steps: [
      ...(down.length ? [less(w, down, both ? "דרך אחת" : "הדרך")] : []),
      ...(across.length ? [less(h, across, both ? "הדרך השנייה" : "הדרך")] : []),
      {
        title: `ועכשיו כופלים: ${left.w}\u00a0כפול\u00a0${left.h}. כמה זה?`,
        help: `${left.h} שורות של ${left.w}. אפשר לחבר ${left.w} ועוד ${left.w}, עד שיש ${left.h} שורות.`,
        options: among(sum, turn ? w * h : left.w + left.h, turn ? sum - left.w : sum + left.w),
        answer: sum,
        shows: flat(sown(field)),
      },
    ],
  };
}
