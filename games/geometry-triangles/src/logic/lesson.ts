import type { Item } from "./item";
import type { Angles } from "./triangle";

export interface LessonStep {
  id: string;
  title: string;
  text: string;
  /** The triangle that the corner of a square is laid on. Without one, the square itself is shown. */
  angles?: Angles;
  /** The triangle turns, and the corner with it. */
  turns?: boolean;
}
export const lesson: readonly LessonStep[] = [
  {
    id: "corner",
    title: "פינה של ריבוע",
    text: "בכל ריבוע יש ארבע פינות כאלה. לזווית שבפינה קוראים זווית ישרה.",
  },
  {
    id: "right",
    title: "מתאימה בדיוק: ישר זווית",
    text: "הזווית הגדולה במשולש מסומנת. מניחים עליה את הפינה, והיא מתאימה בדיוק. זה משולש ישר זווית.",
    angles: [90, 36, 54],
  },
  {
    id: "acute",
    title: "הזווית קטנה מהפינה: חד זוויות",
    text: "אפילו הזווית המסומנת קטנה מהפינה, אז כל הזוויות חדות. זה משולש חד זוויות.",
    angles: [57, 53, 70],
  },
  {
    id: "obtuse",
    title: "הזווית גדולה מהפינה: קהה זווית",
    text: "הזווית המסומנת בולטת מעבר לפינה. זה משולש קהה זווית.",
    angles: [33, 25, 122],
  },
  {
    id: "turned",
    title: "מסובבים, והסוג לא משתנה",
    text: "הפינה מסתובבת יחד עם המשולש, ועדיין מתאימה בדיוק. לכן בודקים את הזווית ולא איך המשולש עומד.",
    angles: [90, 40, 50],
    turns: true,
  },
];

/** What stands in the street while something is explained: three triangles, and which corner of each is marked. */
export interface Stood {
  stand: Item["stand"];
  /** Without a corner the largest one is marked, as in every task. */
  things: { angles: Angles; turn?: number; corner?: number }[];
}
/** One step of how the kinds are told apart, on the roofs themselves: which roof the corner of a square is laid on. */
export interface RoofStep {
  on: number;
  title: string;
  text: string;
  /** Where the right angle stands on the first roof. */
  first: Angles;
}
const below: Angles = [90, 36, 54];
export const roofs: readonly RoofStep[] = [
  {
    on: 0,
    title: "מתאימה בדיוק לפינה של ריבוע",
    text: "לזווית כזאת קוראים זווית ישרה.",
    first: below,
  },
  {
    on: 1,
    title: "קטנה מהפינה",
    text: "אז כל הזוויות בגג הזה חדות.",
    first: below,
  },
  {
    on: 2,
    title: "גדולה מהפינה",
    text: "היא נפתחת מעבר לה.",
    first: below,
  },
  {
    on: 0,
    title: "הפינה עברה למעלה",
    text: "והיא עדיין מתאימה בדיוק.",
    first: [40, 50, 90],
  },
];
export const stoodIn = ({ first }: RoofStep): Stood => ({
  stand: "roof",
  things: [{ angles: first }, { angles: [57, 53, 70] }, { angles: [33, 25, 122] }],
});
