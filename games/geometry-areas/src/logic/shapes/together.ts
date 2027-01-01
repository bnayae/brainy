import { among, type Step, type Together } from "../together";
import { area, both, kindOf, laid, type Shape, touched, twice } from "./shape";

/** A shape like the one in the task, solved from start to end. */
export function together(s: Shape): Together {
  const { w, h, top } = s;
  const { floor, dots } = laid(s);
  const kind = kindOf(s);
  const shows = touched(dots);
  const long = kind === "slant" ? w : both(s);
  const whole = long * h;
  const turn = (w + h) % 2 === 0;
  const { moves } = laid(s);
  const slid = !!moves.at(-1)?.slide;
  const named = kind === "slant" ? "המלבן שיוצא" : slid ? "הקצה עבר לצד השני, ויצא מלבן" : "המלבן עם התאום";
  const steps: Step[] = [
    {
      title: `${named}: ${long}\u00a0כפול\u00a0${h}. כמה זה?`,
      help: `${h} שורות של ${long}. אפשר לחבר ${long} ועוד ${long}, עד שיש ${h} שורות.`,
      options: among(whole, whole - long, turn ? whole + long : long + h),
      answer: whole,
      shows: slid && kind !== "slant" ? [] : shows,
      joined: moves.length,
    },
  ];
  if (kind === "trapezoid")
    steps.unshift({
      title: `התאום הפוך, אז הצדדים מתחברים: ${w} ועוד ${top}`,
      help: "מתחילים מהמספר הגדול, ומוסיפים את הקטן.",
      options: among(long, long - 1, long + 1),
      answer: long,
      shows: shows.filter(([, y]) => !y),
      joined: 1,
    });
  if (kind !== "slant")
    steps.push({
      title: `הצורה שלנו היא חצי: ${twice(s)} חלקי 2`,
      help: `מחלקים ${twice(s)} לשני חלקים שווים.`,
      options: among(area(s), twice(s), area(s) + (turn ? 1 : -1)),
      answer: area(s),
      shows,
    });
  return { floor, shape: s, split: null, steps, index: 0, again: false };
}
