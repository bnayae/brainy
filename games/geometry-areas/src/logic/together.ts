import { area, around, type Cell, cells, cellsOf, type Floor, type Part, parts, type Split } from "./floor";
import type { Shape } from "./shapes";

/** One small question on the way to the area. */
export interface Step {
  title: string;
  help: string;
  options: number[];
  answer: number;
  /** The tiles that light up with it. */
  shows: Cell[];
  /** All of each of them, also what is on the other side of what divides it. */
  whole?: boolean;
  /** How much of what moves is where it goes to: a twin that came, and a part that slid. */
  joined?: number;
}
/** Small questions, one after another. */
export interface Steps {
  steps: Step[];
  index: number;
  /** The last answer wasn't right, so there is a word of help. */
  again: boolean;
  /** What was answered to this question and isn't right. */
  wrong?: number[];
}
/** A floor like the one in the task, solved from start to end. */
export interface Together extends Steps {
  floor: Floor;
  shape?: Shape;
  split: Split | null;
}

/** Three different numbers with the answer among them, from small to big. */
export const among = (answer: number, ...others: number[]) => {
  const all = new Set([answer]);
  for (const n of [...others, answer + 1, answer + 2, answer + 3]) if (all.size < 3 && n > 0) all.add(n);
  return [...all].sort((a, b) => a - b);
};
const times = (p: Part, title: string): Step => ({
  title: `${title}: ${p.w}\u00a0כפול\u00a0${p.h}. כמה זה?`,
  help: `${p.h} שורות של ${p.w}. אפשר לחבר ${p.w} ועוד ${p.w}, עד שיש ${p.h} שורות.`,
  options: among(p.w * p.h, p.w + p.h, p.w * p.h - p.w),
  answer: p.w * p.h,
  shows: cellsOf(p),
});

export function together(floor: Floor): Together {
  const split = floor.cut ? "across" : "down";
  const two = parts(floor, split);
  const names = floor.cut ? ["המלבן הקרוב", "המלבן הרחוק"] : ["עשרה טורים", "מה שנשאר"];
  const start = { floor, index: 0, again: false };
  if (two) {
    const [a, b] = two;
    const sum = area(floor);
    return {
      ...start,
      split,
      steps: [
        times(a, names[0] as string),
        times(b, names[1] as string),
        {
          title: `ועכשיו מחברים: ${a.w * a.h} ועוד ${b.w * b.h}`,
          help: "קודם את העשרות, ואחר כך את היחידות.",
          options: among(sum, sum - 1, floor.cut ? floor.w * floor.h : a.w * a.h + b.w),
          answer: sum,
          shows: cells(floor),
        },
      ],
    };
  }
  const { w, h } = floor;
  return {
    ...start,
    split: null,
    steps: [
      {
        title: "כמה אריחים יש בשורה אחת?",
        help: "סופרים רק את השורה המוארת, מקצה לקצה.",
        options: among(w, h, w + 1),
        answer: w,
        shows: cellsOf({ x: 0, y: 0, w, h: 1 }),
      },
      {
        title: "כמה שורות כאלה יש?",
        help: "סופרים לאורך הצד: כל אריח בצד הוא שורה.",
        options: among(h, w, h + 1),
        answer: h,
        shows: cellsOf({ x: 0, y: 0, w: 1, h }),
      },
      {
        title: `${h} שורות של ${w}. כמה זה ביחד?`,
        help: `${w} ועוד ${w}, עד שיש ${h} שורות.`,
        options: among(w * h, around(floor), w * h - w),
        answer: w * h,
        shows: cells(floor),
      },
    ],
  };
}
export const stepOf = (t: Steps): Step | null => t.steps[t.index] ?? null;
/** What is seen on the ground: the question that is asked now, or the last one when all of them are answered. */
export const seenOf = (t: Steps): Step | undefined => t.steps[Math.min(t.index, t.steps.length - 1)];
export function tell<T extends Steps>(t: T, answer: number): T {
  const step = stepOf(t);
  if (!step) return t;
  return answer === step.answer
    ? { ...t, index: t.index + 1, again: false, wrong: [] }
    : { ...t, again: true, wrong: [...(t.wrong ?? []), answer] };
}
