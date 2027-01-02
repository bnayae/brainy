import { type Door, type DoorsTask, doors, outlineOf } from "../logic";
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

const asks = (t: DoorsTask): Words => {
  switch (t.ask) {
    case "name":
      return { name: `לעבור דרך ה${name(t.n)}`, text: "הולכים דרך השער, או עומדים לפניו ולוחצים" };
    case "sides":
      return { name: `לעבור בשער של ${t.n} צלעות`, text: "סופרים את הצלעות מסביב, גם את זו שלמטה" };
    case "not":
      return { name: "לעבור בשער שאינו מצולע", text: "מצולע סגור כולו, וכל צלע בו ישרה" };
    case "angles":
      return { name: `לעבור בשער של ${sumOf(t.n)}°`, text: "זה סכום כל הזוויות. במשולש יש 180°" };
    case "floor":
      return { name: "לעבור בשער שסוגר רצפה", text: "אריחים כאלה נפגשים בלי רווח, ויחד הם 360°" };
  }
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
  // What is asked at the higher levels has to be said each time, and how one goes through a door only at first.
  const always = phase === "off" || task.ask !== "name" || s.solved < SAYS;
  return { name: said.name, text: hint ?? (always ? said.text : "") };
}
