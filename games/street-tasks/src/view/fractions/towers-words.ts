import { type Fraction, inParts, towers } from "../../logic";
import { many, one, over, SAYS } from "./say";
import type { Words } from "./station";

/** The first few sizes into which such a part breaks. */
const into = (of: number) => [1, 2, 3, 4].map((k) => of * k).join(", ");
/** Three at once: the largest bottom number is tried first, and then what is twice as much, and so on. */
function three(task: towers.State["task"], of: number) {
  const top = Math.max(...towers.rows(task).map((f) => f.of));
  const tried = Array.from({ length: of / top }, (_, i) => top * (i + 1));
  return [
    "אפשר שלושתם יחד, או קודם שניים ואז השלישי",
    `מתחילים מהמספר הגדול למטה: ${top}${tried.length > 1 ? `, ואז ${tried.slice(1).join(", ")}` : ""}`,
    `שלושתם נשברים ל${many(of)}`,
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
  const cut = towers.cut(task, of);
  const sign = does === "add" ? "+" : "−";
  const next = (text: string) => (solved < SAYS ? text : "");
  const line = (all: readonly Fraction[]) => all.map(over).join(` ${sign} `);
  const name = `${line(now)} = ?`;
  const full = `${line(towers.rows(task))} = ${sum.n === sum.of ? "1" : over(sum)}`;
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints
        ? `שברנו את ${c ? "שלושתם" : "שניהם"} ל${many(of)}: ${cut.slice(0, -1).join(", ")} ו-${cut.at(-1)}`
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
      ? three(task, of)
      : [
          `מחפשים חלק שנכנס גם ב${unit(a)} וגם ב${unit(b)}`,
          `${unit(a)} נשבר ל: ${into(a.of)}. ${unit(b)}: ${into(b.of)}`,
          `המספר שיש בשתי השורות: ${of}`,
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
  if (c) return { name, text: hint ?? next("שוברים את שלושתם יחד, או קודם רק שניים") };
  return { name, text: hint ?? next("לאיזה חלק אפשר לשבור את שניהם?") };
}
