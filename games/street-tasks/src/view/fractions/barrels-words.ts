import { barrels, type Fraction } from "../../logic";
import { fits, many, over, parts, SAYS } from "./say";
import type { Words } from "./station";

/** More than one whole is said as whole ones and what is over. */
export function mixed(f: Fraction): string {
  const { whole, rest } = barrels.whole(f);
  return whole ? `${whole}${rest.n ? ` ${over(rest)}` : ""}` : over(f);
}
export function words(s: barrels.State): Words {
  const { task, phase, did, hints, solved, reasons, chosen } = s;
  const { does, a, b, c, of } = task;
  const sum = barrels.answer(task);
  const [first, second] = [over({ n: a, of }), over({ n: b, of })];
  const third = c ? ` + ${over({ n: c, of })}` : "";
  const next = (text: string) => (solved < SAYS ? text : "");
  const name =
    does === "add"
      ? `${first} + ${second}${third} = ?`
      : does === "take"
        ? `${first} − ${second} = ?`
        : `כמה חסר ל-${first} עד חבית מלאה?`;
  const full =
    does === "fill"
      ? `${first} + ${over(sum)} = 1`
      : `${first} ${does === "add" ? "+" : "−"} ${second}${third} = ${mixed(sum)}`;
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints
        ? `גודל החלקים לא השתנה: גם עכשיו אלה ${many(of)}`
        : next("איזו חבית מראה למה? הולכים אליה"),
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return wrong.kind === "before"
      ? { name: "כאן רואים רק מה היה קודם", text: "מחפשים חבית אחת, אחרי ששפכנו" }
      : { name: `כאן החלקים קטנים יותר`, text: `אלה ${many(wrong.of)}, ובחבית שלנו ${many(of)}` };
  if (phase === "done")
    return {
      name: full,
      text:
        sum.n > of
          ? `${of} ${many(of)} ${fits(of, "ממלאים", "ממלאות")} חבית, ו${sum.n - of === 1 ? fits(of, "אחד עבר", "אחת עברה") : `-${sum.n - of} עברו`} הלאה`
          : "סופרים חלקים, והגודל שלהם נשאר אותו גודל",
    };
  const help = c
    ? [
        `אפשר קודם שתיים: ${a} ועוד ${b} הם ${a + b} ${many(of)}`,
        `ואז השלישית: ${a + b} ועוד ${c}`,
        `ביחד ${sum.n} ${many(of)}${sum.n === of ? ", וזו חבית מלאה" : ""}`,
      ]
    : does === "add"
      ? [
          `כל חבית מחולקת ל${many(of)}`,
          `${parts(a)} ועוד ${parts(b)}, כולם באותו גודל`,
          sum.n > of ? `ביחד ${sum.n}, ו-${of} ממלאים חבית` : `ביחד ${sum.n} ${many(of)}`,
        ]
      : does === "take"
        ? [`כל חבית מחולקת ל${many(of)}`, `יש ${a}, ושופכים ${b}`, `נשארים ${sum.n}`]
        : [`חבית מלאה היא ${over({ n: of, of })}`, `כבר יש ${a} מתוך ${of}`, `${of} פחות ${a} הם ${sum.n}`];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    const said = barrels.offers(task)[did.pick] ?? sum;
    const more = sum.n * said.of > said.n * sum.of;
    return {
      name:
        does === "fill" && !more
          ? `${over(said)} זה יותר מדי`
          : more
            ? `הנוזל עבר את ${mixed(said)}`
            : `הנוזל לא הגיע ל-${mixed(said)}`,
      text:
        hint ??
        (said.of === of ? "סופרים את החלקים והולכים אל עיגול אחר" : "הוספנו חלקים, והגודל שלהם לא השתנה"),
    };
  }
  return { name, text: hint ?? next("הולכים אל התשובה ושופכים") };
}
