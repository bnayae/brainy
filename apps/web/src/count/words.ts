import type { Shown } from "./week";

/** Every word of the page about how one played here. A child may read it too, so nothing in it judges. */
export const he = {
  most: (place: string) => `השבוע חזרו הכי הרבה אל ${place}.`,
  each: "כל עיגול הוא ביקור אחד בשבוע האחרון.",
  ends: {
    over: "סיימו",
    hard: "אולי היה קשה",
    peek: "הציצו והמשיכו",
    some: "שיחקו",
  } satisfies Record<Shown, string>,
  visits: (n: number) => (n === 1 ? "ביקור אחד" : `${n} ביקורים`),
  minutes: (n: number) => (n < 1 ? "פחות מדקה" : n === 1 ? "דקה" : `${n} דקות`),
  none: "עוד אין מה להראות. אחרי שישחקו קצת, זה יופיע כאן.",
  stays: "נשמר רק במכשיר הזה, ולא נשלח לאף אחד.",
  drop: "למחוק",
  sure: "למחוק את כל הביקורים?",
  yes: "כן, למחוק",
  no: "להשאיר",
};
