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
/** Seconds for each step, when the lesson runs by itself. */
export const STEP_SECONDS = 7;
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
