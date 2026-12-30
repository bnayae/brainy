import type { Item } from "./item";
import type { Kind } from "./triangle";

export const kindName: Record<Kind, string> = {
  right: "ישר זווית",
  obtuse: "קהה זווית",
  acute: "חד זוויות",
};
/** What the corner of a square shows about the largest angle. */
export const against: Record<Kind, string> = {
  right: "הזווית הגדולה מתאימה בדיוק לפינה.",
  obtuse: "הזווית הגדולה גדולה מהפינה.",
  acute: "אפילו הזווית הגדולה קטנה מהפינה.",
};
export const rule: Record<Kind, string> = {
  right: "יש בו זווית ישרה, בדיוק כמו פינה של ריבוע",
  obtuse: "יש בו זווית שגדולה מזווית ישרה",
  acute: "כל הזוויות שלו קטנות מזווית ישרה",
};
export const intro = "שלושה משולשים, ורק אחד מתאים. מה מבדיל ביניהם?";
export const thingName = { roof: "גג", statue: "פסל" } as const;
/** The three of them from left to right, as they stand. */
export const side = ["השמאלי", "האמצעי", "הימני"] as const;
/** The action was tried from a place where it can't be done. */
export const seek = "קודם נכנסים לאחד העיגולים שעל הרצפה, ואז לוחצים.";
export const question = (t: Pick<Item, "stand" | "ask">) =>
  `איזה ${thingName[t.stand]} הוא משולש ${kindName[t.ask]}?`;
/** The help says where to look, and never which one it is. */
export const hints = [
  "מסתכלים רק על הזווית הגדולה של כל משולש. היא מסומנת עכשיו.",
  "מדמיינים פינה של ריבוע על הזווית המסומנת. היא מתאימה, קטנה או גדולה?",
] as const;
