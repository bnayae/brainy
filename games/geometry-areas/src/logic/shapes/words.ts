import type { ShapeMiss } from "./miss";
import { area, both, kindOf, laid, type Shape, type ShapeKind, twice } from "./shape";

const name: Record<ShapeKind, string> = {
  half: "משולש ישר זווית",
  slant: "מקבילית",
  triangle: "משולש",
  trapezoid: "טרפז",
};
/** The shape in words, for whoever can't see it. */
export const described = (s: Shape) =>
  kindOf(s) === "trapezoid"
    ? `${name.trapezoid}: צד אחד ${s.w}, הצד שמולו ${s.top}, והגובה ${s.h}`
    : `${name[kindOf(s)]}: צד ${s.w}, והגובה ${s.h}`;

/** How the area is calculated, from the lengths that are written. */
export const mathOf = (s: Shape) => {
  const kind = kindOf(s);
  if (kind === "slant") return `${s.w} × ${s.h}`;
  return kind === "trapezoid" ? `(${s.w} + ${s.top}) × ${s.h} : 2` : `${s.w} × ${s.h} : 2`;
};
export const math = (s: Shape) => `${mathOf(s)} = ${area(s)}`;
export const right = (s: Shape) =>
  kindOf(s) === "slant" ? `בול! ${s.w} כפול ${s.h} הם ${area(s)}` : `בול! חצי מ־${twice(s)} זה ${area(s)}`;
export const exact = (s: Shape) => `בול! ${area(s)} אריחים`;
export const why = (s: Shape, test: boolean, flat: boolean) => {
  // In the place itself one walks there, and on paper one presses.
  const go = flat ? "בוחרים את" : "הולכים אל";
  return test ? `${go} הדרך שבה חישבת` : `${go} הדרך שמביאה ל־${area(s)}`;
};

export const rule: Record<ShapeKind, string> = {
  half: "מהעיגול שמימין מגיע תאום של המשולש, וביחד הם מלבן.",
  slant: "מהעיגול שמימין המשולש שבקצה עובר לצד השני, ויוצא מלבן.",
  triangle: "מהעיגול שמימין מגיע תאום, וביחד הם מקבילית. עוד פעם, והיא מלבן.",
  trapezoid: "מהעיגול שמימין מגיע תאום הפוך, וביחד הם מקבילית. עוד פעם, והיא מלבן.",
};
/** What one sees after so much of what moves is where it goes to. */
export const done = (s: Shape, joined: number) => {
  const { w, h } = s;
  if (joined === 2) return `המקבילית נהייתה מלבן של ${both(s)} על ${h}`;
  if (kindOf(s) === "trapezoid" && laid(s).moves.length === 1)
    return `ביחד עם התאום: מלבן עם צד ${w} ועוד ${s.top} וגובה ${h}`;
  switch (kindOf(s)) {
    case "half":
      return `ביחד עם התאום: מלבן של ${w} על ${h}`;
    case "slant":
      return `אותם אריחים, ועכשיו מלבן של ${w} על ${h}`;
    case "triangle":
      return `ביחד עם התאום: מקבילית עם צד ${w} וגובה ${h}`;
    case "trapezoid":
      return `ביחד עם התאום: מקבילית עם צד ${w} ועוד ${s.top} וגובה ${h}`;
  }
};
/** A hint says how to look, and never the number. */
export const hints: Record<ShapeKind, (s: Shape) => [string, string]> = {
  half: ({ w, h }) => [
    "מה יקרה אם יבוא תאום? העיגול שמימין מביא אותו.",
    `המשולש והתאום הם מלבן של ${w} כפול ${h}. צריך רק חצי.`,
  ],
  slant: ({ w, h }) => [
    "מה יקרה אם המשולש שבקצה יעבור לצד השני?",
    `יוצא מלבן: ${w} כפול הגובה ${h}. הצלע האלכסונית לא נחוצה.`,
  ],
  triangle: ({ w, h }) => [
    "מה יקרה אם יבוא תאום? העיגול שמימין מביא אותו.",
    `המקבילית שיוצאת היא ${w} כפול ${h}. צריך רק חצי.`,
  ],
  trapezoid: ({ w, h, top }) => [
    "תאום הפוך משלים למקבילית. מה האורך של הצד שלה?",
    `הצד הוא ${w} ועוד ${top}, והגובה ${h}. כופלים, ולוקחים חצי.`,
  ],
};
export function told(s: Shape, miss: ShapeMiss): string {
  switch (miss.kind) {
    case "twin":
      return "האור מילא גם את התאום. צריך רק חצי.";
    case "halved":
      return "זה רק חצי. במקבילית לא מחלקים ב־2.";
    case "leaned":
      return `ה־${miss.long} הוא צלע אלכסונית. כופלים בגובה.`;
    case "one":
      return `נספר רק הצד של ${miss.long}. מחברים את שני הצדדים, ${s.w} ו־${s.top}.`;
    case "added":
      return "צלע ועוד צלע זה אורך. כאן כופלים.";
    case "light": {
      const n = Math.abs(miss.by);
      const tiles = n === 1 ? "אריח אחד" : `${n} אריחים`;
      if (miss.by > 0) return `${tiles} ${n === 1 ? "גלש" : "גלשו"} החוצה.`;
      return `אור של ${tiles} עוד חסר.`;
    }
  }
}
export const stageName: Record<ShapeKind, string> = {
  half: "משולש ישר זווית",
  slant: "מקבילית",
  triangle: "כל משולש",
  trapezoid: "טרפז",
};
