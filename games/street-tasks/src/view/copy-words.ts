import type { Copy } from "../logic";

const HINTS = {
  copies: ["A תמיד מול T, ו-G תמיד מול C", "הצד השני נבנה יחד איתך", "לפני שתא מתחלק, כל ה-DNA מועתק"],
  copied: ["בכל סליל: צד אחד ישן וצד אחד חדש", "כך הגוף גדל, וכך הוא מתקן את עצמו", "גם פצע קטן נסגר כך"],
  fresh: ["רוב האותיות החדשות לא משנות כלום", "יש גם תיקון שתופס כמעט כל טעות", "כך ה-DNA מתפתח לאט"],
  family: ["לכל אדם שני עותקים של האות", "שני עותקים של G: עיניים כחולות", "כנראה כך זה התחיל, אצל אדם אחד"],
} as const;

/** What is said now, and under it what one does next or what there is to know about it. */
export function copyWords({ state, now, task }: Copy): { name: string; text: string } {
  const { part, missed, hints } = state;
  const help = HINTS[part][hints - 1];
  if (part === "copies")
    return {
      name: `מה נכנס מול ${now?.letter}?`,
      text:
        help ??
        (missed
          ? `${missed} לא נכנסת מול ${now?.letter}. מנסים אות אחרת`
          : "מעתיקים את ה-DNA, כדי שהתא יתחלק לשניים"),
    };
  if (part === "copied") return { name: "סליל אחד נהיה שניים", text: help ?? "ועכשיו גם התא מתחלק לשניים" };
  if (part === "fresh")
    return {
      name: "לפעמים נכנסת אות אחרת",
      text: help ?? `בכל אדם יש בערך ${task.fresh} אותיות חדשות`,
    };
  return { name: "אות חדשה עוברת הלאה", text: help ?? "הרבה דורות אחר כך, G פוגשת G" };
}
