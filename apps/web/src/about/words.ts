import type { Credit, Kind } from "./credits";

/** Every word of the About page. Another language is another object like this one, with nothing to change in the page. */
export const he = {
  title: "אודות",
  back: "חזרה",
  version: "גרסה",
  update: "יש גרסה חדשה. לעדכון",
  headline: "התחיל בבית, פתוח לכולם",
  story: [
    "Byebored התחיל מצורך אישי שלי: שהילדים שלי ילמדו בכיף.",
    "עכשיו אנחנו פותחים אותו לכולם, כמיזם לטובת הקהילה.",
  ],
  thanks: "תודה ליוצרים",
  why: "חלק ממה שיש במשחק יצרו אנשים אחרים, ונתנו לכולם להשתמש בו.",
  kinds: { music: "מוזיקה", fonts: "גופנים", code: "קוד" } satisfies Record<Kind, string>,
  changed: { cut: "קוצר" } satisfies Record<NonNullable<Credit["changed"]>, string>,
  texts: "הרישיונות המלאים",
  textsWait: "הטקסט נטען",
  textsFail: "הטקסט לא נטען. אפשר לחזור ולנסות שוב.",
};
export type Words = typeof he;
