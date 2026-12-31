import { areaOf, type Figure, figureOf, mathOfAll } from "./figure";
import { type Form, high, kindOf, top, wide } from "./form";
import type { About, FoxItem, Stage } from "./item";
import type { FoxMiss } from "./miss";

export { empty, howTo, kept, seek, showing } from "../words";

const name: Record<About, string> = {
  body: "הגוף",
  tail: "הזנב",
  hip: "הירך",
  chest: "החזה",
  head: "הראש",
  tip: "קצה הזנב",
  snout: "החוטם",
  leg: "הרגל עם הכף",
};
const nameOf = (t: FoxItem) => name[t.about as About];
const first = (t: FoxItem) => figureOf(t).forms[0] as Form;
export const question = (t: FoxItem) =>
  t.use === "leg" ? "כמה אור צריך כדי למלא רגל אחת עם הכף שלה?" : `כמה אור צריך כדי למלא את ${nameOf(t)}?`;
const shape = (f: Form) => {
  const kind = kindOf(f);
  return kind === "trapezoid"
    ? `טרפז: צד אחד ${wide(f)}, הצד שמולו ${top(f)}, והגובה ${high(f)}`
    : `${kind === "slant" ? "מקבילית" : "משולש"}: צד ${wide(f)}, והגובה ${high(f)}`;
};
/** The part in words, for whoever can't see it. */
export const described = (t: FoxItem) => `${nameOf(t)} של השועל. ${figureOf(t).forms.map(shape).join(". ")}`;
export const math = (t: FoxItem) => `${mathOfAll(figureOf(t))} = ${areaOf(figureOf(t))}`;
export const right = (t: FoxItem) => `בול! ${areaOf(figureOf(t))}`;
export const exact = (t: FoxItem) => `בול! ${areaOf(figureOf(t))}`;
export const why = (t: FoxItem, _test: boolean, flat: boolean) =>
  `${flat ? "בוחרים את" : "הולכים אל"} הדרך שמביאה ל־${areaOf(figureOf(t))}`;
/** Why other parts got their light together with this one. */
export const also = (t: FoxItem): string | undefined => {
  const [w, h] = [t.w, t.h];
  if (t.use === "hip")
    return `גם ל${t.about === "hip" ? "חזה" : "ירך"} צד ${w} וגובה ${h}, אז השטח שווה והם נדלקו יחד.`;
  if (t.use === "tip")
    return `גם ל${t.about === "tip" ? "חוטם" : "קצה הזנב"} צד ${w} וגובה ${h}, וגם לשתי האוזניים ביחד. לכולם אותו שטח.`;
  if (t.use === "leg") return "כל הרגליים שוות, אז כולן נדלקו.";
};
export const rule: Record<Stage, string> = {
  body: "הגוף הוא מקבילית: צד כפול גובה.",
  tail: "הזנב נוטה מאוד, והוא עדיין מקבילית.",
  hip: "הצד של המשולש הזה למעלה, והקודקוד למטה.",
  head: "לראש יש שני צדדים מקבילים, אחד ארוך ואחד קצר.",
  tip: "הגובה נמדד מחוץ למשולש, ישר מהקודקוד אל הקו של הצד.",
  leg: "הרגל היא מקבילית, והכף היא משולש.",
};
/** What one sees after so many steps of a shape that becomes a rectangle. */
export const done = (t: FoxItem, { joined }: { joined: number }) =>
  joined ? seen(figureOf(t), joined) : undefined;
export function seen(f: Figure, joined: number): string | undefined {
  const [a] = f.forms as [Form];
  if (!f.moves) return;
  const kind = kindOf(a);
  const side = kind === "trapezoid" ? `${wide(a)} ועוד ${top(a)}` : `${wide(a)}`;
  if (kind !== "slant" && joined === 1) return `ביחד עם התאום: מקבילית עם צד ${side} וגובה ${high(a)}`;
  return `השורות החליקו, ויצא מלבן של ${side} על ${high(a)}`;
}
/** A hint says how to look, and never the number. */
export const hints: Record<Stage, (t: FoxItem) => [string, string]> = {
  body: (t) => ["איזה מלבן יוצא אם מיישרים את השורות?", `מלבן של ${t.w} כפול הגובה ${t.h}. אותן אבנים.`],
  tail: (t) => [
    "מה קורה לשטח כשהשורות מחליקות הצידה?",
    `שום שורה לא מתארכת. מלבן של ${t.w} כפול הגובה ${t.h}.`,
  ],
  hip: (t) => ["מה יקרה אם יבוא תאום הפוך?", `ביחד הם ${t.w} כפול ${t.h}. צריך רק חצי.`],
  head: (t) => [
    "תאום הפוך משלים למקבילית. מה האורך של הצד שלה?",
    `הצד הוא ${t.w} ועוד ${top(first(t))}, והגובה ${t.h}. כופלים, ולוקחים חצי.`,
  ],
  tip: (t) => [
    "הגובה הוא הקו המקווקו, גם כשהוא מחוץ למשולש.",
    `ביחד עם תאום זה ${t.w} כפול ${t.h}. צריך רק חצי.`,
  ],
  leg: (t) => [
    "מחשבים כל חלק לבד: קודם הרגל, ואחר כך הכף.",
    `הרגל היא ${t.w} כפול ${t.h}. הכף היא משולש, אז שם לוקחים חצי. ומחברים.`,
  ],
};
export function told(t: FoxItem, miss: FoxMiss): string {
  const f = first(t);
  switch (miss.kind) {
    case "twin":
      return "זה מספיק גם לתאום. צריך רק חצי.";
    case "halved":
      return "זה רק חצי. במקבילית לא מחלקים ב־2.";
    case "one":
      return `נספר רק הצד של ${miss.long}. מחברים את שני הצדדים, ${wide(f)} ו־${top(f)}.`;
    case "added":
      return "צלע ועוד צלע זה אורך. כאן כופלים.";
    case "part":
      return miss.which ? "זה רק לכף. חסרה הרגל." : "זה מספיק לרגל, ועוד חסר אור לכף.";
    case "paw":
      return "הכף היא משולש, אז לוקחים רק חצי ממנה.";
    case "light": {
      const n = Math.abs(miss.by);
      return miss.by > 0 ? `יותר מדי ב־${n}. האור גלש מסביב.` : `עוד חסר אור: ${n}.`;
    }
  }
}
export const stageName: Record<Stage, string> = {
  body: "הגוף",
  tail: "הזנב",
  hip: "הירך והחזה",
  head: "הראש",
  tip: "קצה הזנב, החוטם והאוזניים",
  leg: "הרגליים",
};
export const over = {
  title: "השועל שלם",
  text: "חישבתם מקביליות, משולשים וטרפז, ומהם יצא שועל שלם. אפשר להרכיב אותו עוד פעם.",
  learned: "",
  more: "",
};
