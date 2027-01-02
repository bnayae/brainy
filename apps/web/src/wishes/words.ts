import type { Wish } from "./board";

/** Every word of the board and of the stones. Another language is another object like this one. */
export const he = {
  from: "רעיונות ששחקנים כתבו לנו.",
  heart: "לב אומר: גם אני רוצה.",
  states: {
    noted: undefined,
    building: "בונים עכשיו",
    next: "בגרסה הבאה",
    built: "כבר במשחק",
  } satisfies Record<Wish["state"], string | undefined>,
  steps: ["נרשם", "בונים עכשיו", "במשחק"],
  another: "יש לי רעיון אחר",
  me: "גם אני רוצה",
  undo: "לוחצים שוב כדי להתחרט",
  many: (n: number) => `${n} רוצים את זה`,
  lately: (n: number) => (n === 1 ? "אחד הצטרף השבוע" : `${n} הצטרפו השבוע`),
  before: (n: number) => `לפני ${n} שבועות`,
  now: "השבוע",
  graph: (all: number[]) => `לבבות בכל שבוע, מהישן לחדש: ${all.join(", ")}`,
  heartOf: (title: string) => `גם אני רוצה: ${title}`,
  stones: {
    title: "האבנים שלי",
    pocket: "אבנים",
    why: "מצאת אותן כשעזרת למשחק להשתפר.",
    only: "הן נשמרות רק במכשיר הזה.",
    first: "הרעיון הראשון שלי",
    fixed: "עזרתי לתקן תקלה",
    take: "לקחת את האבן",
    found: {
      first: ["תודה על הרעיון", "מצאת אבן."],
      fixed: ["התקלה שכתבת עליה תוקנה", "מצאת אבן."],
      wish: (title: string) => ["הרעיון שכתבת נבנה", `${title}. מצאת אבן עם הציור שלו.`],
    },
  },
};
/** The drawings, each one line of 24 by 24. */
export const lines = {
  heart: "M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 20 9.300C20 15 12 20 12 20z",
  bulb: "M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.500 21h5",
  hammer: "M14 6l4 4M12.500 7.500l4-4 4 4-4 4zM14 10L5 19",
  flag: "M6 21V4h11l-2.500 4L17 12H6",
  lens: "M10.500 4a6.500 6.500 0 1 0 .01 0M15.300 15.300L20.500 20.500M8 10.500l2 2 3.200-3.600",
};
