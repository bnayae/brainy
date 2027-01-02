import type { Shade } from "../logic";

/** What an eye looks like with so much of it. */
const EYES = [
  [28, "עין כחולה"],
  [46, "עין ירוקה"],
  [64, "עין דבש"],
  [101, "עין חומה"],
] as const;
const HINTS = {
  eye: ["אין צבע כחול בעין: האור מתפזר בה", "כמה מלנין יש, זה כתוב ב-DNA", "בין הצבעים אין קו. הכול כמות"],
  sun: [
    "ויטמין D נבנה בעור מאור השמש",
    "קרינה חזקה מפרקת חומצה פולית",
    "היום גם אוכל, בגדים וצל עוזרים לאזן",
  ],
} as const;

/** What is said now, and under it what one does next or what there is to know about it. */
export function sunWords({ state, says }: Shade): { name: string; text: string } {
  const { view, amount, sets, hints } = state;
  const help = HINTS[view === "eye" ? "eye" : "sun"][hints - 1];
  const how = sets ? "מסובבים, והכמות משתנה" : "לוחצים ומשנים את הכמות";
  if (view === "eye") {
    const looks = EYES.find(([most]) => amount < most)?.[1];
    return {
      name: `${amount < 28 ? "מעט" : amount < 64 ? "קצת יותר" : "הרבה"} מלנין: ${looks}`,
      text: help ?? `מלנין הוא חומר הצבע של העין. ${how}`,
    };
  }
  const sun = view === "strong" ? "שמש חזקה" : "שמש חלשה";
  if (says === "both") return { name: `${sun}: יש איזון`, text: help ?? "שני החומרים מקבלים מה שצריך" };
  return says === "much"
    ? { name: `${sun}: עובר הרבה אור`, text: help ?? "חומצה פולית מתפרקת. מוסיפים מלנין?" }
    : { name: `${sun}: עובר מעט אור`, text: help ?? "נבנה פחות ויטמין D. מורידים מלנין?" };
}
