import type { Private } from "../../../../supabase/functions/notes/clean";

/** Every word of the box. Another language is another object like this one. */
export const he = {
  title: "כותבים לנו",
  kinds: { idea: "יש לי רעיון", broken: "משהו לא עובד", unclear: "לא הבנתי", liked: "אהבתי" },
  add: "אפשר להוסיף כמה מילים",
  noNeed: "לא צריך שם, טלפון או כתובת.",
  gone: {
    phone: "הורדנו מכאן מספר טלפון. לא צריך אותו.",
    mail: "הורדנו מכאן מייל. המקום שלו בשורה שמתחת.",
    link: "הורדנו מכאן כתובת של אתר. לא צריך אותה.",
  } satisfies Record<Private, string>,
  mail: "מייל של הורה, לא חובה",
  mailWhy: "רק כדי לשאול מה התכוונתם. נמחק עם הפתק.",
  mailWrong: "משהו חסר במייל. אפשר לתקן אותו, או למחוק.",
  goes: "זה נשלח יחד עם הפתק",
  noPicture: "בלי צילום מסך",
  takeOff: "להוריד את הצילום",
  bigger: "להגדיל את הצילום",
  smaller: "להקטין את הצילום",
  picture: "המסך שהיה לפני",
  done: (done: number, of: number) => `${done} מתוך ${of}`,
  version: "גרסה",
  screen: (w: number, h: number) => `מסך ${w} על ${h}`,
  language: "עברית",
  send: "שליחה",
  sending: "שולחים",
};
