import type { CardSet, Living } from "@brainy/game-sdk";
import set from "../packs/cards.json";

const PICTURES: Record<string, string> = {
  "greece/hephaestus": new URL("../assets/hephaestus.webp", import.meta.url).href,
  "greece/talos": new URL("../assets/talos.webp", import.meta.url).href,
  "greece/cyclopes": new URL("../assets/cyclopes.webp", import.meta.url).href,
  "greece/prometheus": new URL("../assets/prometheus.webp", import.meta.url).href,
};
/** The backs that live. The principle that one understood at the bench, and one thing more in each button. */
const BACKS: Record<string, Living> = {
  "greece/talos": {
    title: "למה ברונזה קשה?",
    say: "בנחושת לבד השורות מחליקות, והיא מתכופפת. אטום גדול של בדיל נתקע ביניהן ועוצר אותן.",
    paint: () => import("./talos"),
    more: [
      {
        name: "החומר",
        icon: "M9 3h6M10 3v6L4.800 18.200A1.800 1.800 0 0 0 6.400 21h11.200a1.800 1.800 0 0 0 1.600-2.800L14 9V3M7.500 14.500h9",
        side: "left",
        title: "ממה היא עשויה?",
        say: "ברונזה היא תערובת: הרבה נחושת ומעט בדיל. שתיהן רכות, ויחד הן קשות.",
        paint: () => import("./talos").then((m) => ({ default: m.mixture })),
      },
      {
        name: "צבע",
        icon: "M12 3.500c3.500 4.200 5.500 7 5.500 10a5.500 5.500 0 0 1-11 0c0-3 2-5.800 5.500-10z",
        side: "left",
        title: "גם הצבע משתנה",
        say: "כשמוסיפים הרבה בדיל, הברונזה נעשית בהירה יותר. כך עשו מראות ופעמונים.",
      },
      {
        name: "הסיפור",
        icon: "M12 6.500C10 5 7 4.500 4 5v13c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.500-6 0-8 1.500zM12 6.500v13",
        side: "right",
        title: "השומר של כרתים",
        say: "טאלוס הקיף את כרתים שלוש פעמים בכל יום, כדי לשמור על האי.",
      },
    ],
  },
};
/** The cards of Greek mythology, each with its picture. */
export default {
  ...set,
  cards: set.cards.map((c) => ({ ...c, picture: PICTURES[c.id] ?? "", back: BACKS[c.id] })),
} as CardSet;
