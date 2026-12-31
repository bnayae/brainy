import { among, type Step, type Steps } from "../together";
import { areaOf, type Figure, like } from "./figure";
import { type Form, high, kindOf, top, wide } from "./form";
import type { Stage } from "./item";

/** A shape like the one that is asked, with other numbers, solved from start to end. */
export interface Together extends Steps {
  figure: Figure;
}
export function together(stage: Stage): Together {
  const f = like.together[stage];
  const [a, b] = f.forms as [Form, Form?];
  const [w, h, t] = [wide(a), high(a), top(a)];
  const sum = areaOf(f);
  const kind = kindOf(a);
  const long = kind === "trapezoid" ? w + t : w;
  const turn = (w + h) % 2 === 0;
  const rows = (title: string, w: number, h: number, joined: number): Step => ({
    title: `${title}: ${w}\u00a0כפול\u00a0${h}. כמה זה?`,
    help: `${h} שורות של ${w}. אפשר לחבר ${w} ועוד ${w}, עד שיש ${h} שורות.`,
    options: among(w * h, w * h - w, turn ? w * h + w : w + h),
    answer: w * h,
    shows: [],
    joined,
  });
  const half = (title: string, n: number, joined: number): Step => ({
    title: `${title}: חצי של ${n}. כמה זה?`,
    help: `מחלקים ${n} לשני חלקים שווים.`,
    options: among(n / 2, n, n / 2 + (turn ? 1 : -1)),
    answer: n / 2,
    shows: [],
    joined,
  });
  const steps: Step[] = [];
  if (b) {
    const [w2, h2] = [wide(b), high(b)];
    steps.push(rows("קודם הרגל", w, h, 0), half(`הכף היא משולש, ${w2}\u00a0כפול\u00a0${h2}`, w2 * h2, 0), {
      title: `ועכשיו מחברים: ${w * h} ועוד ${(w2 * h2) / 2}`,
      help: "מתחילים מהמספר הגדול, ומוסיפים את הקטן.",
      options: among(sum, w * h + w2 * h2, sum + (turn ? 1 : -1)),
      answer: sum,
      shows: [],
      joined: 0,
    });
  } else if (kind === "slant") steps.push(rows("השורות החליקו, ויצא מלבן", w, h, 1));
  else {
    if (kind === "trapezoid")
      steps.push({
        title: `התאום הפוך, אז הצדדים מתחברים: ${w} ועוד ${t}`,
        help: "מתחילים מהמספר הגדול, ומוסיפים את הקטן.",
        options: among(long, long - 1, long + 1),
        answer: long,
        shows: [],
        joined: 1,
      });
    steps.push(
      rows("ביחד עם התאום, אחרי שהשורות החליקו", long, h, 2),
      half("הצורה שלנו היא חצי", long * h, 0),
    );
  }
  return { figure: f, steps, index: 0, again: false };
}
