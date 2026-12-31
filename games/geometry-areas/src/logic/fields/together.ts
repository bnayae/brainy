import { type Cell, cellsOf, type Part } from "../floor";
import { among, type Step, type Steps } from "../together";
import { area, type Field, halves, type Portion, roads, side, sown } from "./field";

/** A field like the one in the task, solved from start to end. */
export interface Together extends Steps {
  field: Field;
}
const flat = (all: readonly Portion[]): Cell[] => all.flat();
/** All of the rectangle, before the trees or the road. */
const all = ({ w, h }: Field, turn: boolean): Step => ({
  title: `קודם כל המלבן: ${w} כפול ${h}. כמה זה?`,
  help: `${h} שורות של ${w}. אפשר לחבר ${w} ועוד ${w}, עד שיש ${h} שורות.`,
  options: among(w * h, w * h - w, turn ? w * h + w : w + h),
  answer: w * h,
  shows: cellsOf({ x: 0, y: 0, w, h }),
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
        half(a, turn, `משמאל, ${a.w} כפול ${a.h}`, flat(side(field, a, "front"))),
        half(b, !turn, `מימין, ${b.w} כפול ${b.h}`, flat(side(field, b, "front"))),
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
  const crossing = down.length > 0 && across.length > 0;
  const road = w * h - sum;
  return {
    ...start,
    steps: [
      all(field, turn),
      {
        title: crossing ? "כמה ערוגות לקחו שתי הדרכים ביחד?" : "כמה ערוגות לקחה הדרך?",
        help: crossing
          ? "סופרים דרך אחת, ואז את השנייה, בלי לספור שוב את הצומת."
          : "סופרים לאורך הדרך, מקצה לקצה.",
        options: among(road, road + 1, crossing ? road - 1 : down.length ? w : h),
        answer: road,
        shows: [...down, ...across.filter(([x]) => x !== field.down)],
      },
      {
        title: `ועכשיו מורידים: ${w * h} פחות ${road}`,
        help: "אפשר להוריד בשני חלקים קטנים, אחד אחרי השני.",
        options: among(sum, w * h, sum + (turn ? 1 : -1)),
        answer: sum,
        shows: flat(sown(field)),
      },
    ],
  };
}
