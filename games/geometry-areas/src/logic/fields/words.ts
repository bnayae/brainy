import { joined, type Stage, type Subject } from "./course";
import { area, type Field } from "./field";
import type { Miss } from "./miss";

const crossed = (f: Field) => f.down !== undefined && f.across !== undefined;
/** How long the only road is: as long as the side that it goes along. */
const long = (f: Field) => (f.down === undefined ? f.w : f.h);

/** The field in words, for whoever can't see it. */
export function described(f: Field): string {
  const size = `שדה של ${f.w} על ${f.h} מטר`;
  if (f.peak === 0 || f.peak === f.w) return `${size}. שורת עצים עוברת מפינה לפינה, ושואלים על החצי שלפניה.`;
  if (f.peak !== undefined) return `${size}. שתי שורות עצים נפגשות בצד הרחוק, ושואלים על המשולש שלפניהן.`;
  if (crossed(f)) return `${size}. שתי דרכים ברוחב מטר חוצות אותו ונפגשות בצומת.`;
  return `${size}. דרך ברוחב מטר עוברת בו, ואורכה ${long(f)} מטר.`;
}
export const question = (f: Field): string =>
  f.peak === 0 || f.peak === f.w
    ? "כמה מנות מים צריך החצי המסומן?"
    : f.peak !== undefined
      ? "כמה מנות מים צריך המשולש המסומן?"
      : crossed(f)
        ? "כמה מנות מים צריך בלי הדרכים?"
        : "כמה מנות מים צריך בלי הדרך?";
export const rule: Record<Stage, string> = {
  half: "קודם מהעיגול של החצי, ורואים כמה הוא מכל השדה.",
  road: "קודם מהעיגול של החלקים, ורואים מה הדרך השאירה.",
  cross: "עכשיו יש שתי דרכים. מה כל אחת מהן לקחה?",
  peak: "קודם מהעיגול של החצי, ורואים מה קורה בכל צד.",
};
const folded = "שני החצאים שווים בדיוק. כמה מנות בכל השדה, וכמה בחצי?";
const pushed = (w: number, h: number) => `החלקים נצמדו למלבן אחד של ${w} על ${h}`;

/** A hint says how to look, and never the number. */
export const hints: Record<Stage, (f: Field) => [string, string]> = {
  half: (f) => [
    "העצים מחלקים את המלבן לשני חלקים שווים בדיוק.",
    `כל המלבן הוא ${f.w} כפול ${f.h}. ואנחנו צריכים רק חצי ממנו.`,
  ],
  road: (f) => [
    `הדרך לקחה ערוגה אחת מכל ${f.down === undefined ? "טור" : "שורה"}. לכן ליד ${f.w + f.h - long(f)} כתוב פחות 1.`,
    "קודם מורידים 1, ורק אחר כך כופלים.",
  ],
  cross: () => [
    "כל דרך לקחה אחת. לכן כתוב פחות 1 על שני המספרים.",
    "קודם מורידים 1 מכל מספר, ורק אחר כך כופלים.",
  ],
  peak: (f) => [
    "קו ישר מהקודקוד אל הבסיס מחלק את השדה לשני מלבנים. בכל אחד מהם צריך חצי.",
    `הבסיס הוא ${f.w} והגובה הוא ${f.h}. כופלים, ולוקחים חצי.`,
  ],
};

export function right(f: Field): string {
  const all = f.w * f.h;
  if (f.peak !== undefined) return `בול! חצי של ${all} הוא ${area(f)}`;
  const { w, h } = joined(f);
  return `בול! ${w} כפול ${h} הם ${area(f)}`;
}
export const exact = (f: Field) => `בול! ${area(f)} מנות`;
export const why = (f: Field, test: boolean, flat: boolean) => {
  // In the place itself one walks there, and on paper one presses.
  const go = flat ? "בוחרים את" : "הולכים אל";
  return test ? `${go} הדרך שבה חישבת` : `${go} הדרך שמביאה ל־${area(f)}`;
};
export function told(f: Field, miss: Miss): string {
  switch (miss.kind) {
    case "whole":
      return "המים עברו גם לחצי השני.";
    case "part":
      return "רק צד אחד של המשולש קיבל מים.";
    case "road":
      return crossed(f) ? "גם הדרכים קיבלו מים." : "גם הדרך קיבלה מים.";
    case "one":
      return "דרך אחת עוד מלאה בוץ.";
    case "twice":
      return "ערוגה אחת יבשה. הצומת ירד פעמיים?";
    case "turned":
      return `הדרך לקחה 1 מה-${f.w + f.h - long(f)}.`;
    case "around":
      return "זה האורך מסביב, ולא מה שבפנים.";
    case "added":
      return "צלע ועוד צלע זה אורך. כאן כופלים.";
    case "beds": {
      const n = Math.abs(miss.by);
      if (miss.by < 0) return n === 1 ? "חסרה מנה אחת." : `חסרות ${n} מנות.`;
      return n === 1 ? "מנה אחת מיותרת." : `${n} מנות מיותרות.`;
    }
  }
}

export const stageName: Record<Stage, string> = {
  half: "חצי שדה",
  road: "דרך אחת",
  cross: "שתי דרכים",
  peak: "משולש עם גובה בפנים",
};
export const subjectName: Record<Subject, string> = { trees: "משולשים", roads: "דרכים בשדה" };

/** Two halves on each other, or parts that were pushed together. */
export function done(f: Field, did: { folded: boolean; joined: boolean }): string | undefined {
  if (did.folded) return folded;
  if (!did.joined) return undefined;
  const { w, h } = joined(f);
  return pushed(w, h);
}
export const seek = "קודם נכנסים לאחד העיגולים שעל הרצפה, ואז לוחצים.";
export const empty = "הכמות על אפס. מכוונים כמה מים לשלוח.";
export const kept = "הכמות נשמרה";
export const showing = "עכשיו משקים את הכול, ורואים";
export const howTo = {
  go: {
    touch: "רצים לעיגול המסומן",
    keys: "עם החצים רצים לעיגול שעל הרצפה",
  },
  act: {
    touch: "נדלק! לוחצים מימין",
    keys: "העיגול נדלק! לוחצים על מקש הרווח",
  },
  set: {
    touch: "מכוונים כמות ומשקים",
    keys: "חץ ימינה עוד אחד, חץ למעלה עוד עשר, ורווח משקה",
  },
};
export const over = {
  title: "כל השדות פורחים",
  text: "עברתם מחצי שדה עד משולש עם גובה בפנים. אפשר לנסות מבחן: חמישה שדות חדשים, בלי עזרה.",
  learned: "הנושא נלמד: אתם יודעים לחשב שטח גם כשהשדה מתחלק.",
  more: "עוד קצת אימון, ואז מבחן חדש.",
};
