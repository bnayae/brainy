import { type Fraction, inParts, type TowersTask, towers } from "../../logic";
import { many, one, over, SAYS } from "./say";
import type { Words } from "./station";

/** The sizes into which such a part breaks, up to this one. */
const into = (of: number, to: number) => Array.from({ length: to / of }, (_, i) => of * (i + 1)).join(", ");
/** Three at once: the largest bottom number is tried first, and then what is twice as much, and so on. */
function three(task: TowersTask) {
  const top = Math.max(...towers.rows(task).map((f) => f.of));
  return [
    "אפשר שלושתם יחד, או קודם שניים ואז השלישי",
    `מתחילים מהמספר הגדול למטה: ${top}. מי עוד נשבר אליו?`,
  ];
}
export function words(s: towers.State): Words {
  const { task, phase, did, hints, solved, reasons, chosen } = s;
  const { does, c } = task;
  const of = towers.common(task);
  const sum = towers.answer(task);
  const less = towers.shorter(task);
  const way = towers.joined(s);
  /** What stands there now: two, or three. */
  const now = towers.standing(s);
  const [a = task.a, b = task.b] = now;
  const sign = does === "add" ? "+" : "−";
  const next = (text: string) => (solved < SAYS ? text : "");
  const line = (all: readonly Fraction[]) => all.map(over).join(` ${sign} `);
  const name = `${line(now)} = ?`;
  const full = `${line(towers.rows(task))} = ${sum.n === sum.of ? "1" : over(sum)}`;
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints
        ? "כמה חלקים יצאו מכל מגדל אחרי ששברנו? סופרים כל אחד"
        : next(`מאיפה הגיע ה-${sum.n}? הולכים אל הדרך`),
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong) {
    if (wrong.kind === "loose")
      return { name: "כאן החלקים עוד לא באותו גודל", text: "לפני שסופרים יחד, שוברים לחלקים שווים" };
    return wrong.of === of
      ? { name: "כאן השתנה רק המספר למטה", text: `כששוברים ל${many(of)}, יש גם יותר חלקים` }
      : { name: `כאן אלה ${many(wrong.of)}`, text: `ואנחנו שברנו ל${many(of)}` };
  }
  const round = towers.around(task);
  if (phase === "done" && round) {
    const [x, y, z] = [...round.two, round.last].map((i) => towers.rows(task)[i] ?? sum);
    return {
      name: full,
      text: `גם כך: ${over(x ?? sum)} + ${over(y ?? sum)} = ${over(round.sum)}, ועוד ${over(z ?? sum)}. אותו גובה`,
    };
  }
  if (phase === "done")
    return { name: full, text: less ? `ואפשר לכתוב גם ${over(less)}` : `שניהם ב${many(of)}, ואז סופרים` };
  const unit = (f: Fraction) => one(f.of);
  const help =
    now.length > 2
      ? three(task)
      : [
          `מחפשים חלק שנכנס גם ב${unit(a)} וגם ב${unit(b)}`,
          `סופרים בקפיצות של ${a.of}, ואז של ${b.of}. איפה הם נפגשים?`,
        ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    const said = task.offers[did.pick] ?? of;
    const not = now.filter((f) => inParts(f, said) === null);
    const whom =
      not.length > 1
        ? now.length > 2
          ? "לא כולם נשברים"
          : "שניהם לא נשברים"
        : `${over(not[0] ?? a)} לא נשבר`;
    return { name: `${whom} ל${many(said)}`, text: hint ?? "נשארה חתיכה אדומה. הולכים אל גודל אחר" };
  }
  if (way) {
    const [x, y] = way.two.map((i) => over(towers.rows(task)[i] ?? a));
    return { name, text: hint ?? `${x} ו-${y} כבר ביחד: ${over(a)}. עכשיו שוברים עם ${over(b)}` };
  }
  if (c) return { name, text: hint ?? "סופרים רק חלקים שווים. שוברים שלושה, או קודם שניים" };
  return { name, text: hint ?? "סופרים רק חלקים שווים. לאיזה גודל לשבור את שניהם?" };
}
/** Other towers, solved step by step. */
export function shown(task: TowersTask): readonly Words[] {
  const of = towers.common(task);
  const sum = towers.answer(task);
  const all = towers.rows(task);
  const cut = towers.cut(task, of).map((n) => n ?? 0);
  const sign = task.does === "add" ? "+" : "−";
  const line = all.map(over).join(` ${sign} `);
  const top = Math.max(...all.map((f) => f.of));
  return [
    { name: `${line} = ?`, text: "החלקים בגדלים שונים, אז עוד אי אפשר לספור" },
    {
      name: "לאילו חלקים אפשר לשבור?",
      text:
        all.length > 2
          ? `מהגדול: ${into(top, of)}. ב-${of} כולם מתחלקים`
          : all.map((f) => `${over({ n: 1, of: f.of })}: ${into(f.of, of)}`).join(". "),
    },
    { name: `כולם מגיעים ל-${of}`, text: `אז שוברים ל${many(of)}` },
    {
      name: `${cut.join(` ${sign} `)} = ${sum.n}`,
      text: `עכשיו אלה ${many(of)}, ואפשר לספור`,
    },
    { name: `${line} = ${sum.n === sum.of ? "1" : over(sum)}`, text: "קודם אותו גודל, ואז סופרים" },
  ];
}
