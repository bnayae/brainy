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
export const question = "כמה מנות מים צריך?";
export const rule: Record<Stage, string> = {
  half: "מנה אחת לכל מטר מרובע. מהעיגול שמשמאל מקפלים חצי על חצי.",
  road: "הטרקטור פתח דרך ברוחב מטר, ואותה לא משקים.",
  cross: "עכשיו יש שתי דרכים, והן נפגשות בצומת.",
  peak: "שתי שורות עצים ומשולש אחד. כל צד שלו הוא חצי של מלבן.",
};
const folded = "החצי השני נחת בדיוק על הראשון. הם שווים.";
const pushed = (w: number, h: number) => `החלקים נצמדו למלבן אחד של ${w} על ${h}`;

/** A hint says how to look, and never the number. */
export const hints: Record<Stage, (f: Field) => [string, string]> = {
  half: (f) => [
    "העצים מחלקים את המלבן לשני חלקים שווים בדיוק.",
    `כל המלבן הוא ${f.w} כפול ${f.h}. ואנחנו צריכים רק חצי ממנו.`,
  ],
  road: (f) => [
    `הדרך עוברת לאורך הצלע של ${long(f)}. כמה ערוגות היא לקחה?`,
    "מחשבים את כל המלבן, ומורידים את הערוגות של הדרך.",
  ],
  cross: () => [
    "הצומת שייך לשתי הדרכים, אבל יש בו רק ערוגה אחת.",
    "מצמידים את ארבעת החלקים, ומקבלים מלבן אחד. מה האורכים שלו?",
  ],
  peak: (f) => [
    "קו ישר מהקודקוד אל הבסיס מחלק את השדה לשני מלבנים. בכל אחד מהם צריך חצי.",
    `הבסיס הוא ${f.w} והגובה הוא ${f.h}. כופלים, ולוקחים חצי.`,
  ],
};

export function right(f: Field): string {
  const all = f.w * f.h;
  if (f.peak !== undefined) return `בול! חצי של ${all} הוא ${area(f)}`;
  if (crossed(f)) return `בול! ${f.w - 1} כפול ${f.h - 1} הם ${area(f)}`;
  return `בול! ${all} פחות ${long(f)} הם ${area(f)}`;
}
export function told(f: Field, miss: Miss): string {
  switch (miss.kind) {
    case "whole":
      return "המים עברו את העצים והרטיבו גם את החצי השני. אנחנו צריכים רק חצי.";
    case "part":
      return "צד אחד של המשולש גדל. הצד השני עוד מחכה למים.";
    case "road":
      return crossed(f) ? "גם הדרכים קיבלו מים, ועכשיו יש שם בוץ." : "גם הדרך קיבלה מים, ועכשיו יש שם בוץ.";
    case "one":
      return "דרך אחת ירדה מהחשבון, והשנייה מלאה בוץ. גם היא לא שדה.";
    case "twice":
      return "ערוגה אחת ליד הצומת נשארה יבשה. אולי הצומת ירד פעמיים?";
    case "turned":
      return `הדרך עוברת לאורך הצלע של ${long(f)}, ולכן זה מה שמורידים.`;
    case "around":
      return "זה האורך של כל הצלעות ביחד, כמו גדר מסביב. עכשיו משקים את מה שבפנים.";
    case "added":
      return "אולי חיברנו שתי צלעות? כל צעד בצד הוא שורה שלמה של ערוגות.";
    case "beds": {
      const n = Math.abs(miss.by);
      if (miss.by < 0) return `${n === 1 ? "חסרה מנה אחת" : `חסרות ${n} מנות`}, ולא הכול צמח.`;
      // First the water gets to what isn't sown inside the field, and only then out of it.
      const where =
        area(f) + n > f.w * f.h
          ? "נשפכו מסביב לשדה"
          : f.peak !== undefined
            ? "עברו את העצים"
            : crossed(f)
              ? "הגיעו לדרכים"
              : "הגיעו לדרך";
      return `${n === 1 ? "מנה אחת מיותרת" : `${n} מנות מיותרות`}, והמים ${where}.`;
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
export const missTitle = "לא הפעם, אבל רואים למה";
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
