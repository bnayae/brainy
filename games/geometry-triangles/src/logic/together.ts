import { type Angles, type Kind, kindOf } from "./triangle";
import { kindName } from "./words";

/** A triangle like the one in the task, solved from start to end, one small question after another. */
export interface Together {
  angles: Angles;
  /** where: which angle is the largest. compare: how it is next to the corner. done: so this is its kind. */
  step: "where" | "compare" | "done";
  /** The last answer wasn't right, so there is a word of help. */
  again: boolean;
}
export const together = (angles: Angles): Together => ({ angles, step: "where", again: false });

/** The answer is the number of a corner, and then what was seen there. */
export function tell(t: Together, answer: number | Kind): Together {
  if (t.step === "done") return t;
  const right =
    t.step === "where" ? answer === t.angles.indexOf(Math.max(...t.angles)) : answer === kindOf(t.angles);
  if (!right) return { ...t, again: true };
  return { ...t, again: false, step: t.step === "where" ? "compare" : "done" };
}

export const cornerNames = ["א", "ב", "ג"] as const;
/** What can be seen when the corner of a square is laid on an angle. */
export const compared: readonly [Kind, string][] = [
  ["right", "מתאימה בדיוק"],
  ["acute", "קטנה מהפינה"],
  ["obtuse", "גדולה מהפינה"],
];
const ask = {
  where: "איפה הזווית הגדולה ביותר?",
  compare: "הזווית הגדולה מול הפינה: מה רואים?",
};
const help = {
  where: "יש זווית גדולה יותר. מחפשים איפה המשולש נפתח הכי הרבה.",
  compare: "מסתכלים על הצלע השנייה: היא בתוך הפינה, בדיוק עליה או מעבר לה?",
};
export function wordsOf(t: Together): { title: string; text?: string } {
  if (t.step === "done")
    return {
      title: `לכן זה משולש ${kindName[kindOf(t.angles)]}`,
      text: "ככה בודקים כל משולש: מוצאים את הזווית הגדולה ומשווים לפינה.",
    };
  return { title: ask[t.step], text: t.again ? help[t.step] : undefined };
}
