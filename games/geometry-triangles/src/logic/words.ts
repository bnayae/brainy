import type { Item } from "./item";
import type { Kind } from "./triangle";

export const kindName: Record<Kind, string> = {
  right: "ישר זווית",
  obtuse: "קהה זווית",
  acute: "חד זוויות",
};
/** What the corner of a square shows about the largest angle. */
export const against: Record<Kind, string> = {
  right: "הזווית המסומנת מתאימה בדיוק לפינה.",
  obtuse: "הזווית המסומנת גדולה מהפינה.",
  acute: "אפילו הזווית המסומנת קטנה מהפינה.",
};
export const rule: Record<Kind, string> = {
  right: "הזווית המסומנת ישרה, כמו פינה של ריבוע",
  obtuse: "הזווית המסומנת גדולה מזווית ישרה",
  acute: "אפילו הזווית המסומנת קטנה מזווית ישרה",
};
export const thingName = { roof: "גג", statue: "פסל" } as const;
/** The three of them from left to right, as they stand. */
export const side = ["השמאלי", "האמצעי", "הימני"] as const;
/** The mark is the same on all three, so it says where to look and not which one it is. */
export const marked = (stand: Item["stand"]) => `על כל ${thingName[stand]} מסומנת הזווית הגדולה שלו.`;
/** For whoever wants it on the screen. On a phone it stands between the two thumbs, so it is only a few words. */
export const howTo = {
  do: {
    go: {
      touch: "רצים לעיגול המתאים",
      keys: "עם החצים רצים לעיגול המתאים",
    },
    act: {
      touch: "העיגול נדלק! לוחצים מימין",
      keys: "העיגול נדלק! לוחצים על מקש הרווח",
    },
  },
  watch: {
    go: { touch: "לוחצים על העיגול המתאים", keys: "לוחצים על העיגול המתאים" },
    act: { touch: "לוחצים על העיגול המתאים", keys: "לוחצים על העיגול המתאים" },
  },
};
/** The action was tried from a place where it can't be done. */
export const seek = "קודם נכנסים לאחד העיגולים שעל הרצפה, ואז לוחצים.";
export const question = (t: Pick<Item, "stand" | "ask">) =>
  `איזה ${thingName[t.stand]} הוא משולש ${kindName[t.ask]}?`;
/** The help says where to look, and never which one it is. */
export const hints = [
  "מסתכלים רק על הזווית המסומנת. היא קובעת את הסוג.",
  "הזווית המסומנת קטנה מפינה של ריבוע, שווה לה או גדולה?",
] as const;
