import { type BarrelsTask, barrels, type Fraction } from "../../logic";
import { fits, many, one, over, parts, SAYS } from "./say";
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
        ? "סופרים חלקים בכל חבית, ובודקים שהגודל שלהם נשאר"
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
    ? [`בכל שלוש החביות אלה ${many(of)}, באותו גודל`, `אפשר קודם שתיים, ${a} ועוד ${b}, ואז השלישית`]
    : does === "add"
      ? [`כל חבית מחולקת ל${many(of)}`, `${parts(a)} ועוד ${parts(b)}, כולם באותו גודל`]
      : does === "take"
        ? [`כל חבית מחולקת ל${many(of)}`, `יש ${a}, ושופכים ${b}. כמה נשאר?`]
        : [`חבית מלאה היא ${over({ n: of, of })}`, `כבר יש ${a} מתוך ${of}. כמה עוד?`];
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
  // The sum alone doesn't say what it is for, so that is said also to whoever knows the way.
  const goal = { add: "כמה נוזל יש ביחד?", take: "כמה נוזל נשאר?", fill: "כל החבית היא שלם אחד." }[does];
  return { name, text: hint ?? `${goal} ${next("הולכים אל התשובה ושופכים")}`.trim() };
}
/** Other barrels, solved step by step. */
export function shown(task: BarrelsTask): readonly Words[] {
  const { does, a, b, c, of } = task;
  const sum = barrels.answer(task);
  const part = (n: number) => over({ n, of });
  const size = { name: `כל החלקים הם ${many(of)}`, text: "הגודל שווה, אז רק סופרים כמה יש" };
  const stays = `המספר למטה נשאר ${of}, כי גודל החלק לא השתנה`;
  if (does === "fill")
    return [
      { name: `כמה חסר ל-${part(a)} עד חבית מלאה?`, text: `חבית מלאה היא ${part(of)}` },
      { name: `כבר יש ${a} מתוך ${of}`, text: "סופרים את המקומות הריקים" },
      {
        name: `${of} − ${a} = ${sum.n}`,
        text:
          sum.n === 1
            ? `${fits(of, "חסר", "חסרה")} ${one(of)}`
            : `${fits(of, "חסרים", "חסרות")} ${sum.n} ${many(of)}`,
      },
      { name: `${part(a)} + ${over(sum)} = 1`, text: "ביחד זו חבית מלאה" },
    ];
  if (does === "take")
    return [
      { name: `${part(a)} − ${part(b)} = ?`, text: "מחסירים חלקים מאותו גודל" },
      size,
      { name: `${a} − ${b} = ${sum.n}`, text: `נשאר ${over(sum)}` },
      { name: `${part(a)} − ${part(b)} = ${over(sum)}`, text: stays },
    ];
  const line = [a, b, ...(c ? [c] : [])];
  const full = line.map(part).join(" + ");
  return [
    { name: `${full} = ?`, text: "שופכים את כולן יחד" },
    size,
    {
      name: `${line.join(" + ")} = ${sum.n}`,
      text: sum.n > of ? `${parts(of)} ממלאים חבית, והשאר עוברים הלאה` : `ביחד ${sum.n} ${many(of)}`,
    },
    { name: `${full} = ${mixed(sum)}`, text: stays },
  ];
}
