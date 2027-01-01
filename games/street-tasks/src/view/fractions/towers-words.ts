import { type Fraction, towers } from "../../logic";
import { many, one, over, SAYS } from "./say";
import type { Words } from "./station";

/** The first few sizes into which such a part breaks. */
const into = (of: number) => [1, 2, 3, 4].map((k) => of * k).join(", ");
export function words(s: towers.State): Words {
  const { task, phase, did, hints, solved, reasons, chosen } = s;
  const { a, b, does } = task;
  const of = towers.common(task);
  const sum = towers.answer(task);
  const less = towers.shorter(task);
  const [p, q] = towers.cut(task, of);
  const sign = does === "add" ? "+" : "−";
  const next = (text: string) => (solved < SAYS ? text : "");
  const name = `${over(a)} ${sign} ${over(b)} = ?`;
  const full = `${over(a)} ${sign} ${over(b)} = ${over(sum)}`;
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints
        ? `שברנו את שניהם ל${many(of)}: ${p} ו-${q}`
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
  if (phase === "done")
    return { name: full, text: less ? `ואפשר לכתוב גם ${over(less)}` : `שניהם ב${many(of)}, ואז סופרים` };
  const unit = (f: Fraction) => one(f.of);
  const help = [
    `מחפשים חלק שנכנס גם ב${unit(a)} וגם ב${unit(b)}`,
    `${unit(a)} נשבר ל: ${into(a.of)}. ${unit(b)}: ${into(b.of)}`,
    `המספר שיש בשתי השורות: ${of}`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    const said = task.offers[did.pick] ?? of;
    const [x, y] = towers.cut(task, said);
    const whom =
      x === null && y === null ? "שניהם לא נשברים" : x === null ? `${over(a)} לא נשבר` : `${over(b)} לא נשבר`;
    return { name: `${whom} ל${many(said)}`, text: hint ?? "נשארה חתיכה אדומה. הולכים אל גודל אחר" };
  }
  return { name, text: hint ?? next("לאיזה חלק אפשר לשבור את שניהם?") };
}
