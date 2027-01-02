import type { Credit, Kind } from "./credits";

/** Every word of the About page. Another language is another object like this one, with nothing to change in the page. */
export const he = {
  title: "אודות",
  back: "חזרה",
  version: "גרסה",
  update: "יש גרסה חדשה. לעדכון",
  write: "כותבים לנו",
  wishes: "מה רוצים עוד",
  /** After a note was written. */
  sent: "הפתק נשלח, תודה!",
  sentMore: "ממשיכים בדיוק מאותו מקום",
  kept: "הפתק נשמר כאן",
  keptMore: "הוא יישלח לבד כשיהיה אפשר",
  headline: "התחיל בבית, פתוח לכולם",
  story: [
    "Byebored התחיל מצורך אישי שלי: שהילדים שלי ילמדו בכיף.",
    "עכשיו אנחנו פותחים אותו לכולם, כמיזם לטובת הקהילה.",
  ],
  /** The page about how one played on this device, behind a quiet line (count/Played.tsx). */
  played: "איך שיחקו כאן",
  wait: "רגע, זה נטען",
  fail: "זה לא נטען. אפשר לחזור ולנסות שוב.",
  thanks: "תודה ליוצרים",
  why: "חלק ממה שיש במשחק יצרו אנשים אחרים, ונתנו לכולם להשתמש בו.",
  kinds: {
    music: "מוזיקה",
    voices: "קולות",
    world: "עולם",
    things: "חפצים",
    science: "מדע",
    fonts: "גופנים",
    code: "קוד",
  } satisfies Record<Kind, string>,
  /** A line over the rows of a kind. */
  notes: {
    voices: "הקולות בהסברים נוצרו במחשב, כל קול מערבוב של שני קוראים.",
    things: "המודלים של המילים ברחוב השפות. מה שלא כאן עיצבנו בעצמנו.",
  } as Partial<Record<Kind, string>>,
  changed: { cut: "קוצר", voices: "עובד", models: "צורה וצבע עובדו" } satisfies Record<
    NonNullable<Credit["changed"]>,
    string
  >,
  texts: "הרישיונות המלאים",
  textsWait: "הטקסט נטען",
  textsFail: "הטקסט לא נטען. אפשר לחזור ולנסות שוב.",
};
export type Words = typeof he;
