import type { Cell } from "../floor";
import type { Beat, Demo, Reason } from "../teach";
import { areaOf, type Figure, figureOf, like, mathOf, mathOfAll } from "./figure";
import { dotsOf, type Form, high, inside, kindOf, marksOf, top, wide } from "./form";
import type { FoxItem, Stage } from "./item";
import type { Fox } from "./session";

/** For the steps the light draws a shape like the one that is asked, with other numbers. */
export function demo(stage: Stage): Demo<Fox> {
  const f = like.steps[stage];
  const [a, b] = f.forms as [Form, Form?];
  const [w, h, t] = [wide(a), high(a), top(a)];
  const n = areaOf(f);
  const m = marksOf(a);
  const item = { use: stage, about: "", w, h, ghost: "steps" } as Fox["item"];
  const move = (say: string): Beat<Fox> => ({ say, act: "move" });
  const light = (say: string): Beat<Fox> => ({ say, math: `${mathOfAll(f)} = ${n}`, send: n });
  switch (stage) {
    case "body":
      return {
        item,
        beats: [
          { say: "הנה מקבילית אחרת. שני הצדדים שלה נוטים, אז היא לא מלבן." },
          move("מיישרים אותה: כל שורה מחליקה קצת, ויוצא מלבן."),
          {
            say: "שום שורה לא התארכה, אז השטח אותו שטח.",
            math: `${w} × ${h} = ${n}`,
            marks: [m.base, m.height],
          },
          light(`מכוונים ${n} ויורים. צד כפול גובה.`),
        ],
      };
    case "tail":
      return {
        item,
        beats: [
          { say: "הנה מקבילית שנוטה מאוד. הגובה שלה נמדד ישר, ולא לאורך הצלע." },
          move("גם כאן השורות מחליקות, עד שהיא מלבן."),
          {
            say: "כמה שהיא נוטה זה לא משנה. רק הצד והגובה.",
            math: `${w} × ${h} = ${n}`,
            marks: [m.base, m.height],
          },
          light(`מכוונים ${n} ויורים.`),
        ],
      };
    case "hip":
    case "tip":
      return {
        item,
        beats: [
          {
            say:
              stage === "hip"
                ? "הנה משולש אחר, עם הצד למעלה. הגובה הוא מהצד ועד הקודקוד."
                : "הקודקוד של המשולש הזה לא מעל הצד שלו, אז הגובה נמדד מבחוץ.",
          },
          move("מביאים תאום הפוך, וביחד הם מקבילית."),
          move("השורות מחליקות, והמקבילית היא מלבן."),
          { say: "את המלבן יודעים לחשב.", math: `${w} × ${h} = ${2 * n}`, marks: [m.base, m.height] },
          { say: "המשולש הוא חצי ממנו.", math: `${2 * n} : 2 = ${n}` },
          light(`מכוונים ${n} ויורים. צד כפול גובה, חלקי 2.`),
        ],
      };
    case "head":
      return {
        item,
        beats: [
          { say: `הנה טרפז אחר. הצדדים המקבילים שלו הם ${w} ו־${t}.` },
          move("מביאים תאום הפוך, וביחד הם מקבילית."),
          { say: "הצד שלה הוא שני הצדדים ביחד.", math: `${w} + ${t} = ${w + t}`, marks: [m.base, m.far] },
          move("השורות מחליקות, והמקבילית היא מלבן."),
          { say: "את המלבן יודעים לחשב.", math: `${w + t} × ${h} = ${2 * n}` },
          { say: "הטרפז הוא חצי ממנו.", math: `${2 * n} : 2 = ${n}` },
          light(`מכוונים ${n} ויורים.`),
        ],
      };
    case "leg": {
      const paw = b as Form;
      const k = marksOf(paw);
      const [one, two] = [areaOf({ forms: [a], moves: null }), areaOf({ forms: [paw], moves: null })];
      return {
        item,
        beats: [
          { say: "הנה רגל אחרת. היא בנויה ממקבילית וממשולש, ומחשבים כל אחד לבד." },
          { say: "הרגל היא מקבילית.", math: `${mathOf(a)} = ${one}`, marks: [m.base, m.height] },
          {
            say: "הכף היא משולש, אז לוקחים חצי.",
            math: `${mathOf(paw)} = ${two}`,
            marks: [k.base, k.height, null],
          },
          { say: "ומחברים.", math: `${one} + ${two} = ${n}` },
          light(`מכוונים ${n} ויורים.`),
        ],
      };
    }
  }
}

/** Where one is asked how one knows it. In the others it would be the same question again. */
const told: readonly Stage[] = ["body", "hip", "head", "tip"];
/** Three ways to calculate: the right one, and two that one may think of. */
export function why(t: FoxItem): Reason[] | undefined {
  if (!told.includes(t.use)) return;
  const f: Figure = figureOf(t);
  const a = f.forms[0] as Form;
  const [w, h, far] = [wide(a), high(a), top(a)];
  const kind = kindOf(a);
  const m = marksOf(a);
  const cells: Cell[] = inside(dotsOf(a), 1);
  const steps = f.moves?.steps ?? 0;
  const sides = [m.base, ...(kind === "trapezoid" ? [m.far] : []), m.height];
  const good: Reason = {
    math: mathOf(a),
    marks: kind === "slant" ? sides : [...sides, null],
    point: { cells, joined: steps },
    tell: null,
  };
  const added: Reason = {
    math: `${w} + ${h}`,
    marks: [m.base, m.height],
    point: {},
    tell: "ככה מחברים רק אורכים, ולא סופרים את מה שבפנים.",
  };
  const list: Reason[] =
    kind === "slant"
      ? [
          good,
          added,
          {
            math: `${w} × ${h} : 2`,
            marks: [m.base, m.height, null],
            point: { cells },
            tell: "כאן אין תאום. השורות רק החליקו, אז לא מחלקים.",
          },
        ]
      : [
          good,
          {
            math: kind === "trapezoid" ? `(${w} + ${far}) × ${h}` : `${w} × ${h}`,
            marks: sides,
            point: { cells, whole: true, joined: 1 },
            tell: "ככה סופרים גם את התאום.",
          },
          kind === "trapezoid"
            ? {
                math: `${w} × ${h}`,
                marks: [m.base, m.height],
                point: { cells },
                tell: `ככה סופרים כאילו כל השורות ארוכות כמו ${w}. הן נהיות קצרות יותר.`,
              }
            : added,
        ];
  // The right one isn't always at the same place.
  const from = (w * 2 + h + t.about.length) % 3;
  return [...list.slice(from), ...list.slice(0, from)];
}
