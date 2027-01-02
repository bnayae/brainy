import { type Clue, type Door, type DoorsTask, doors, outlineOf } from "../logic";
import { SAYS } from "./fractions/say";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { around, angleOf, isPolygon, rightOf, sidesOf, sumOf, trianglesOf } = doors;
/** What a shape of so many sides is called. */
export const NAMES: Readonly<Record<number, string>> = {
  3: "משולש",
  4: "מרובע",
  5: "מחומש",
  6: "משושה",
  7: "משובע",
  8: "מתומן",
};
const name = (n: number) => NAMES[n] ?? "";
export const REASONS: Readonly<Record<string, string>> = {
  sides: "סופרים צלעות",
  equal: "הכול שווה",
  point: "יש לו שפיץ",
  bent: "צלע עקומה",
  open: "לא סגור",
  many: "הרבה צלעות",
};
/** Said after a reason that doesn't show it. */
const NOT: Readonly<Record<string, string>> = {
  equal: "גם צורה עקומה יכולה להתאים",
  point: "שפיץ יש בהרבה צורות",
  many: "גם ל-100 צלעות יש מצולע",
  bent: "כל הצלעות שלו ישרות",
  open: "הוא סגור מכל הצדדים",
};
const one = (t: DoorsTask) => t.doors[rightOf(t)] as Door;

/** What one finds out here comes first, and then what one does for it. */
const asks = (t: DoorsTask): Words => {
  switch (t.ask) {
    case "name":
      return { name: `מה זה ${name(t.n)}?`, text: `לומדים להכיר צורות. עוברים בשער שהוא ${name(t.n)}` };
    case "sides":
      return { name: `לאיזו צורה יש ${t.n} צלעות?`, text: "מגלים איך קוראים לה. סופרים ועוברים בשער שלה" };
    case "not":
      return { name: "איזו צורה היא לא מצולע?", text: "מגלים מה חייב להיות במצולע. עוברים בשער החריג" };
    case "angles":
      return {
        name: `איפה כל הזוויות יחד הן ${sumOf(t.n)}°?`,
        text: "לומדים לחשב זוויות בעזרת משולשים. עוברים בשער",
      };
    case "floor":
      return { name: "איזו צורה מרצפת בלי רווח?", text: "מגלים ממה אפשר לעשות רצפה. עוברים בשער שלה" };
  }
};
/** One word under each point, and what it tells. It says how one finds out, and never which door it is. */
export const CLUES: Readonly<Record<Clue, { name: string; drawing: string; says(t: DoorsTask): Words }>> = {
  name: {
    name: "השם",
    drawing: "M4 5h16v11H11l-4 3.500V16H4zM8 10.500h8",
    // Another name, so that one still has to hear the number in one's own.
    says: (t) => ({
      name: "בכל שם מתחבא מספר",
      text:
        "n" in t && t.n === 5
          ? "מרובע, מהמילה ארבע. ומה מתחבא בשם שלנו?"
          : "מחומש, מהמילה חמש. ומה מתחבא בשם שלנו?",
    }),
  },
  side: {
    name: "צלע",
    drawing: "M5 19h14M5 15v4M19 15v4M6 11 9 5M18 11l-3-6",
    says: () => ({ name: "צלע היא קו ישר אחד", text: "מתחילים מזו שמוארת, וסופרים מסביב" }),
  },
  looks: {
    name: "מראה",
    drawing: "M4 19 9 6l5 13zM15 5l6 3-5 5z",
    says: () => ({ name: "הצורה לא חייבת להיות יפה", text: "גם נוטה, הפוכה או צרה, השם שלה נשאר" }),
  },
  corner: {
    name: "פינה",
    drawing: "M5 5v14h14M5 12a7 7 0 0 1 7 7",
    says: () => ({ name: "בפינה נפגשות שתי צלעות", text: "כמה פינות יש לצורה, ככה יש לה צלעות" }),
  },
  closed: {
    name: "סגור",
    drawing: "M12 4 20 10l-3 9H7l-3-9z",
    says: () => ({ name: "מצולע סגור מכל הצדדים", text: "הולכים מסביב עם האצבע. חוזרים להתחלה?" }),
  },
  straight: {
    name: "ישר",
    drawing: "M3 16 16 3l5 5L8 21zM9 10l2 2M12 7l3 3",
    says: () => ({ name: "כל צלע של מצולע ישרה", text: "כמו הצלע שמוארת, וכמו קו של סרגל" }),
  },
  many: {
    name: "כמה",
    drawing: "M8.500 3h7L21 8.500v7L15.500 21h-7L3 15.500v-7z",
    says: () => ({ name: "לא משנה כמה צלעות יש", text: "מצולע יכול להיות עם 3 צלעות, ואפילו עם 100" }),
  },
  triangle: {
    name: "משולש",
    drawing: "M4 19 12 5l8 14zM8 19a4.500 4.500 0 0 0-1.800-3.800",
    says: () => ({ name: "בכל משולש יש 180°", text: "בגדול, בקטן ובנוטה. תמיד יחד 180°" }),
  },
  cut: {
    name: "חיתוך",
    drawing: "M4 20V8l8-5 8 5v12zM4 20 12 3M4 20 20 8",
    says: () => ({ name: "חותכים את השער למשולשים", text: "מהפינה למטה אל כל הפינות שמולה. כמה יוצאים?" }),
  },
  turn: {
    name: "סיבוב",
    drawing: "M19.500 9A8 8 0 1 0 20 12M20 4v5h-5M12 12h.01",
    says: () => ({ name: "סיבוב שלם הוא 360°", text: "ככה נסגרת נקודה ברצפה מכל הצדדים" }),
  },
  angle: {
    name: "זווית",
    drawing: "M20 19H4L15 5M10 19a6 6 0 0 0-2.300-4.700",
    says: () => ({ name: "אריחים נפגשים בפינות", text: "כמה פינות כאלה נכנסות סביב נקודה אחת?" }),
  },
};
const helps = (t: DoorsTask): readonly string[] => {
  switch (t.ask) {
    case "name":
      return [`ל${name(t.n)} יש ${t.n} צלעות`, "גם צורה עקומה נחשבת. סופרים"];
    case "sides":
      return ["מתחילים בפינה אחת וסופרים מסביב", "גם הצלע שעל הרצפה נספרת"];
    case "not":
      return ["לאיזה שער יש צלע עקומה או חסרה?", "הולכים מסביב ומחפשים איפה זה נשבר"];
    case "angles":
      return ["חותכים מפינה אחת למשולשים", "כל משולש הוא 180°. כמה כאלה צריך?"];
    case "floor":
      return ["סביב נקודה אחת יש 360°", "איזו זווית נכנסת ב-360 בלי שארית?"];
  }
};
function why(s: doors.State): Words {
  const { task: t, hints, solved } = s;
  const door = one(t);
  const n = sidesOf(door);
  const help = (hint: string) => (hints ? hint : solved < SAYS ? "הולכים אל התשובה" : "");
  switch (t.ask) {
    case "name":
      return { name: `✓ ${name(n)}. איך יודעים?`, text: help("מה נכון גם לצורה עקומה?") };
    case "sides":
      return { name: `✓ ${n} צלעות. איך קוראים לזה?`, text: help("בשם מתחבא המספר") };
    case "not":
      return { name: "✓ זה לא מצולע. למה?", text: help("מסתכלים על הצד האדום") };
    case "angles":
      return { name: `✓ ${sumOf(n)}°. איך מחשבים?`, text: help("סופרים את המשולשים שבשער") };
    case "floor":
      return { name: "✓ הרצפה נסגרה. איך יודעים?", text: help("סופרים את האריחים סביב הנקודה") };
  }
}
function unsure(s: doors.State): Words {
  const { task: t } = s;
  const n = sidesOf(one(t));
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  switch (t.ask) {
    case "name":
      return { name: NOT[reason] ?? "", text: "מה נכון לכל אחד מהם, גם לעקום?" };
    case "sides":
      return {
        name: `ל${name(Number(reason.slice(1)))} יש ${reason.slice(1)} צלעות`,
        text: `וכאן ספרנו ${n}`,
      };
    case "not":
      return { name: NOT[reason] ?? "", text: "מסתכלים על הצד האדום" };
    case "angles":
      return { name: `זה לא יוצא ${sumOf(n)}°`, text: "סופרים משולשים, וכל אחד הוא 180°" };
    case "floor":
      return { name: "זה לא יוצא 360°", text: "סופרים את האריחים סביב הנקודה" };
  }
}
function done(t: DoorsTask): Words {
  const door = one(t);
  const n = sidesOf(door);
  switch (t.ask) {
    case "name":
      return { name: `✓ ${n} צלעות, זה ${name(n)}`, text: "לא משנה אם הוא גדול, הפוך או עקום" };
    case "sides":
      return { name: `✓ ${name(n)}, מהמילה ${WORD[n]}`, text: "ככה השם מספר כמה צלעות יש" };
    case "not":
      return outlineOf(door).open === undefined
        ? { name: "✓ צלע של מצולע תמיד ישרה", text: "לכן גם עיגול הוא לא מצולע" }
        : { name: "✓ מצולע תמיד סגור", text: "כאן אפשר לצאת החוצה דרך החור" };
    case "angles":
      return {
        name: `✓ ${ltr(`${trianglesOf(n)} × 180° = ${sumOf(n)}°`)}`,
        text: "תמיד יש שני משולשים פחות ממספר הצלעות",
      };
    case "floor":
      return {
        name: `✓ ${ltr(`${around(n).many} × ${angleOf(n)}° = 360°`)}`,
        text: n === 6 ? "לכן הרצפה כאן עשויה ממשושים" : "לכן אפשר לרצף בהם בלי רווח",
      };
  }
}
const trianglesSay = (n: number) => (n === 2 ? "שני משולשים" : `${n} משולשים`);
/** Another door, found step by step. */
export function shown(t: DoorsTask): readonly Words[] {
  const door = one(t);
  const n = sidesOf(door);
  const count = Array.from({ length: n }, (_, i) => i + 1).join(", ");
  switch (t.ask) {
    case "name":
      return [
        { name: `איפה כאן ה${name(n)}?`, text: `${name(n)}, מהמילה ${WORD[n]}. לא משנה איך הוא נראה` },
        { name: "סופרים צלעות מסביב", text: `${count}. גם את זו שעל הרצפה` },
        { name: `✓ ${n} צלעות, זה ${name(n)}`, text: "סגור, וכל הצלעות ישרות" },
      ];
    case "sides":
      return [
        { name: `איפה השער של ${n} צלעות?`, text: "מתחילים בפינה אחת והולכים מסביב" },
        { name: `סופרים: ${count}`, text: "עוצרים כשחוזרים לפינה הראשונה" },
        { name: `✓ ${name(n)}, מהמילה ${WORD[n]}`, text: "השם מספר כמה צלעות יש" },
      ];
    case "not":
      return [
        { name: "איזה שער הוא לא מצולע?", text: "מצולע סגור כולו, וכל צלע בו ישרה" },
        {
          name: "הולכים מסביב, צלע אחרי צלע",
          text: outlineOf(door).open === undefined ? "כאן צלע אחת עקומה" : "כאן צלע אחת חסרה",
        },
        done(t),
      ];
    case "angles":
      return [
        { name: `איפה השער של ${sumOf(n)}°?`, text: "בודקים כמה משולשים יש בכל שער" },
        {
          name: "חותכים מפינה אחת",
          text:
            n === 3
              ? "אין מה לחתוך: זה משולש אחד, 180°"
              : `יצאו ${trianglesSay(trianglesOf(n))}, וכל אחד 180°`,
        },
        done(t),
      ];
    case "floor":
      return [
        { name: "איזו צורה סוגרת רצפה?", text: "סביב נקודה אחת יש 360°" },
        { name: `כל זווית כאן היא ${angleOf(n)}°`, text: `${around(n).many} כאלה נפגשות בנקודה אחת` },
        done(t),
      ];
  }
}
const WORD: Readonly<Record<number, string>> = {
  3: "שלוש",
  4: "ארבע",
  5: "חמש",
  6: "שש",
  7: "שבע",
  8: "שמונה",
};
function off(s: doors.State): Words {
  const { task: t, did } = s;
  const door = t.doors[did.pick ?? 0] as Door;
  const n = sidesOf(door);
  if (t.ask !== "not" && !isPolygon(door))
    return outlineOf(door).open === undefined
      ? { name: "יש כאן צלע עקומה", text: "במצולע כל הצלעות ישרות" }
      : { name: "כאן חסרה צלע", text: "מצולע סגור מכל הצדדים" };
  switch (t.ask) {
    case "name":
      return { name: `${n} צלעות. זה ${name(n)}`, text: `ל${name(t.n)} יש ${t.n} צלעות` };
    case "sides":
      return { name: `כאן יש ${n} צלעות`, text: `מחפשים שער של ${t.n}` };
    case "not":
      return { name: "סגור, וכל הצלעות ישרות", text: "זה כן מצולע. איפה משהו נשבר?" };
    case "angles":
      return {
        name: `${trianglesOf(n)} משולשים הם ${sumOf(n)}°`.replace("1 משולשים הם", "משולש אחד הוא"),
        text: `מחפשים שער של ${sumOf(t.n)}°`,
      };
    case "floor":
      return { name: `נשאר רווח של ${around(n).left}°`, text: "איזו צורה סוגרת את הרצפה?" };
  }
}
export function words(s: doors.State): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const said = phase === "off" ? off(s) : asks(task);
  return { name: said.name, text: hint ?? said.text };
}
