import type { Shape } from "@brainy/world/town/plays";
import type { Kin, KinPoint } from "../logic";

/** What each is called: alone, and with "the". `she`: the word itself is feminine. */
export const BEINGS: Readonly<Record<Shape, { name: string; she?: true }>> = {
  whale: { name: "לווייתן" },
  cow: { name: "פרה", she: true },
  dog: { name: "כלב" },
  rabbit: { name: "ארנב" },
  kangaroo: { name: "קנגורו" },
  chicken: { name: "תרנגולת", she: true },
  duck: { name: "ברווז" },
  penguin: { name: "פינגווין" },
  turtle: { name: "צב" },
  frog: { name: "צפרדע", she: true },
  tuna: { name: "טונה", she: true },
  fly: { name: "זבוב" },
  moth: { name: "עש" },
  wheat: { name: "חיטה", she: true },
};
const of = (id: string) => BEINGS[id as Shape] ?? { name: id };
export const nameOf = (id: string) => of(id).name;
const close = (id: string) => (of(id).she ? "קרובה" : "קרוב");
type Said = { name: string; text: string };

const HELP = {
  ask: [
    "הצורה יכולה להטעות. גם מי ששוחה יכול להיות רחוק",
    "חושבים מי מהם חי וגדל בדרך דומה",
    "אין צורך לדעת. מנחשים, ואז סופרים",
  ],
  look: [
    "סופרים רק את המקומות שבהם החרוז אחר",
    "משווים את שני המספרים: איפה יש פחות?",
    "זוכרים את המספר הראשון, ומסתכלים על השני",
  ],
  tree: [
    "קוראים מלמטה: כל פיצול הוא פרידה",
    "פיצול נמוך היה מזמן, וגבוה היה אחריו",
    "הצבע הזהוב מוביל אל שני הקרובים",
  ],
} as const;

/** What a point says. What it shows is on the glass. */
function pointWords({ state }: Kin, point: KinPoint): Said {
  if (point === "time") return { name: "למה יש הבדלים?", text: "עם הזמן נכנסות עוד ועוד אותיות חדשות" };
  if (point === "sure") return { name: "חלבון אחד הוא רק רמז", text: "בודקים עוד חלבונים כדי להיות בטוחים" };
  return state.page
    ? { name: "הטבעת מראה כמה, ולא איפה", text: "המקומות שעליה רק מסומנים. המספר אמיתי" }
    : { name: "החלבון: ציטוכרום c", text: "עוזר לתא להפיק אנרגיה. ה-DNA בונה אותו" };
}
/** How much is the same, in words. */
const much = (many: number) =>
  many <= 4 ? "כמעט הכול אותו דבר" : many <= 12 ? "רוב החרוזים אותו דבר" : "הרבה חרוזים אחרים";

/** What is said now, and under it what one does next or why it is so. */
export function kinWords(kin: Kin): Said {
  const { state, done } = kin;
  const { part, three, two, shown, seen, point, hints } = state;
  if (point) return pointWords(kin, point);
  const help = HELP[part][hints - 1];
  const who = nameOf(three.who);
  if (part === "ask")
    return {
      name: `למי ה${who} ${close(three.who)} יותר?`,
      text: help ?? "מנחשים, ואז משווים מה ה-DNA בונה",
    };
  if (part === "tree") {
    const less = "פחות הבדלים: נפרדו אחר כך";
    return {
      name: `ה${who} ${close(three.who)} יותר ל${nameOf(three.near)}`,
      text: help ?? `${kin.thought ? "כמו שניחשת" : "הפוך ממה שניחשת"}. ${less}`,
    };
  }
  const id = shown === null ? null : two[shown];
  if (!id) return { name: "אותו חלבון אצל שניהם", text: help ?? "חרוז מול חרוז. סופרים כמה מהם אחרים" };
  const many = kin.between(three.who, id);
  const [a, b] = [kin.being(three.who)?.looks, kin.being(id)?.looks];
  // Where the eye is wrong it is said, once one sees the number. The fly and the moth both fly, and are close.
  const alike = id === three.far && a && a === b && many > 12 && (a === "swims" ? "שוחים" : "עפים");
  const rest = two.find((_, i) => !seen.includes(i));
  const said = alike ? `שניהם ${alike}, ועדיין רחוקים` : much(many);
  return {
    name: `${who} ו${nameOf(id)}: ${many} מתוך ${kin.places}`,
    text: help ?? (done || !rest ? said : `${said}. ומה עם ה${nameOf(rest)}?`),
  };
}
