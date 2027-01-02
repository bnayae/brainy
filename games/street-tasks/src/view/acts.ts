import { dir } from "@brainy/language";
import type { Act } from "@brainy/world/town";

/** What the one button does in more than one street. */
export const CHOOSE: Act = { name: "לבחור בדרך הזאת", drawing: "M4.500 12.500l5 5L19.500 7" };
export const NEXT: Act = {
  name: "הבא",
  // On is where one reads to.
  drawing: dir === "ltr" ? "M5 12h14M13 6l6 6-6 6" : "M19 12H5M11 6l-6 6 6 6",
};
/** The ring of a gate, and the way into it, as on the button that leads through one (apps/web/src/Town.tsx). */
export const OPENS: Act = {
  name: "הדלת נפתחת",
  drawing:
    "M15.250 20.750C19 19.250 21 15.750 21 11.750 21 6.500 17.250 2.750 12.750 2.750c-2 0-3.750 .750-5.150 2M2.500 12.500h10.500M9.250 8.500l4 4-4 4",
};
