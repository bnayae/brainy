import type { FloorStage, Subject } from "./course";
import { area, type Floor, parts, TEN } from "./floor";
import type { Miss } from "./miss";

const tiles = (n: number) => (n === 1 ? "אריח אחד" : `${n} אריחים`);
const rows = (n: number) => (n === 1 ? "שורה אחת" : `${n} שורות`);
const columns = (n: number) => (n === 1 ? "טור אחד" : `${n} טורים`);

/** The floor in words, for whoever can't see it. */
export const described = ({ w, h, cut }: Floor) =>
  `רחבה: ${rows(h)}, ${w} בכל שורה${cut ? `, ובלי פינה של ${cut.h} על ${cut.w}` : ""}`;
export const question = "כמה אריחים של אור צריך?";
export const rule: Record<FloorStage, string> = {
  count: "עולים לבמה במדרגות, וכל אריח שדורכים עליו נספר.",
  rows: "מהעיגול שמשמאל מאירים שורה שלמה, והיא נספרת.",
  edge: "נשארו אריחים רק לאורך שני צדדים. סופרים אותם, ולא את האמצע.",
  lengths: "האריחים נעלמים, ונשארים האורכים.",
  big: "מהעיגול שמימין מחלקים את הרחבה: עשרה טורים, ומה שנשאר.",
  corner: "מהעיגול שמימין מחלקים את הרחבה לשני מלבנים.",
};
/** What was counted so far with the help that is on the floor. */
export const counted = (n: number) => `${tiles(n)} ${n === 1 ? "נספר" : "נספרו"}`;
export const lined = (n: number, w: number) => `${rows(n)} של ${w}: ${n * w}`;
export const divided = (f: Floor, split: "down" | "across") => {
  const [a, b] = parts(f, split) ?? [];
  return a && b ? `מלבן של ${a.w} על ${a.h}, ומלבן של ${b.w} על ${b.h}` : "";
};

/** A hint says how to look, and never the number. */
export const hints: Record<FloorStage, (f: Floor) => [string, string]> = {
  count: () => ["האריחים שעוד לא נספרו מהבהבים.", "סופרים שורה, ואחריה את השורה הבאה. ככה לא מתבלבלים."],
  rows: (f) => [
    `שורה אחת נדלקה, ויש בה ${f.w}. כמה שורות כאלה יש?`,
    // Only as far as before the last row, so that the answer isn't written.
    `סופרים ${f.w} על כל שורה: ${Array.from({ length: Math.min(3, f.h - 1) }, (_, i) => f.w * (i + 1)).join(", ")}…`,
  ],
  edge: () => [
    "סופרים את השורה הקרובה, ואז את הטור שבצד.",
    "כל האריחים חזרו. כמה יש בשורה, וכמה שורות כאלה?",
  ],
  lengths: (f) => [
    "שורה אחת וטור אחד חזרו. מהם אפשר לדעת את כל השאר.",
    `בכל שורה יש ${f.w}, ויש ${f.h} שורות. כופלים.`,
  ],
  big: (f) => [`קודם רק עשרה טורים: 10 כפול ${f.h}.`, `נשארו עוד ${f.w - TEN} כפול ${f.h}. מחברים את שניהם.`],
  corner: () => ["מלבן אחד מואר. מחשבים קודם רק אותו.", "עכשיו את המלבן השני, ומחברים את שניהם."],
};

export const right = (f: Floor, stage: FloorStage | "test"): string => {
  if (stage === "count") return `בול! ${area(f)} אריחים מוארים. זה השטח`;
  const [a, b] = parts(f, f.cut ? "across" : "down") ?? [];
  return a && b
    ? `בול! ${a.w * a.h} ועוד ${b.w * b.h} הם ${area(f)}`
    : `בול! ${f.h} שורות של ${f.w} הן ${area(f)}`;
};
export function told(miss: Miss): string {
  switch (miss.kind) {
    case "around":
      return "זה האורך מסביב, ולא מה שבפנים.";
    case "added":
      return "צלע ועוד צלע זה אורך. כאן כופלים.";
    case "box":
      return "האור מילא גם את הפינה החסרה.";
    case "part":
      return "רק מלבן אחד מואר.";
    case "rest":
      return `גם את ה־${miss.rest} כופלים ב־${miss.rows}.`;
    case "twice":
      return "חלק אחד נספר פעמיים.";
    case "rows":
    case "columns": {
      const n = Math.abs(miss.by);
      const what = (miss.kind === "rows" ? rows : columns)(n);
      const one = n === 1;
      if (miss.by > 0)
        return `${what} ${one ? "גלש" : "גלשו"}${one && miss.kind === "rows" ? "ה" : ""} החוצה.`;
      return `${what} ${one ? (miss.kind === "rows" ? "נשארה חשוכה" : "נשאר חשוך") : miss.kind === "rows" ? "נשארו חשוכות" : "נשארו חשוכים"}.`;
    }
    case "tiles": {
      const n = Math.abs(miss.by);
      if (miss.by > 0) return `${tiles(n)} ${n === 1 ? "גלש" : "גלשו"} החוצה.`;
      return `${tiles(n)} עוד ${n === 1 ? "מחכה" : "מחכים"} לאור.`;
    }
  }
}

export const stageName: Record<FloorStage, string> = {
  count: "סופרים אריחים",
  rows: "שורות שלמות",
  edge: "שורה וטור",
  lengths: "רק האורכים",
  big: "מספרים גדולים",
  corner: "רחבה עם פינה חסרה",
};
export const subjectName: Record<Subject, string> = {
  rect: "מלבנים",
  big: "מספרים גדולים",
  corner: "פינה חסרה",
  shapes: "משולש, מקבילית וטרפז",
};

/** What is told at the end of a practice, and after a test. */
export const over = {
  title: "כל הרחבות מוארות",
  text: "עברתם מספירה של אריחים עד משולש, מקבילית וטרפז. אפשר לנסות מבחן: חמש רחבות חדשות, בלי עזרה.",
  learned: "הנושא נלמד: אתם יודעים לחשב שטח בלי לספור.",
  more: "עוד קצת אימון, ואז מבחן חדש.",
};

/** Something was tried that can't be done now. */
export const seek = "קודם נכנסים לאחד העיגולים שעל הרצפה, ואז לוחצים.";
export const empty = "הכמות על אפס. מכוונים כמה אור לשלוח.";
export const kept = "הכמות נשמרה";
export const showing = "עכשיו יורים את הכול, ורואים";

/** For whoever wants it on the screen. On a phone it stands between the two thumbs, so it is only a few words. */
export const howTo = {
  go: {
    touch: "רצים לעיגול המסומן",
    keys: "עם החצים רצים לעיגול שעל הרצפה",
  },
  act: {
    touch: "נדלק! לוחצים מימין",
    keys: "העיגול נדלק! לוחצים על מקש הרווח",
  },
  set: {
    touch: "מכוונים כמות ויורים",
    keys: "חץ ימינה עוד אחד, חץ למעלה עוד עשר, ורווח יורה",
  },
};
