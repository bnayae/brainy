import { type Fraction, fountain } from "../../logic";
import type { Words } from "./station";

/** A fraction in a line of words. The page draws it as in a book, one number over the other. */
export const over = ({ n, of }: Fraction) => `${n}⁄${of}`;
const { PARTS } = fountain;
const parts = (n: number) => (n === 1 ? "חלק אחד" : `${n} חלקים`);
/** For so many tasks it is also said what one does next. After that one knows, and the question mark says it again. */
const SAYS = 3;

/** `on`: the part that one stands on, or null beside the wheel. `out`: one stands in the circle where it is looked at. */
export function words(s: fountain.State, on: number | null, out: boolean): Words {
  const { task, phase, did, miss, hints, touched, solved, reasons, chosen } = s;
  const { ask, dry } = task;
  const to = fountain.goal(task);
  const next = (text: string) => (solved < SAYS ? text : "");
  const name = dry ? `להשאיר ${over(ask)} מהמזרקה יבשים` : `להציף ${over(ask)} מהמזרקה`;
  const each = PARTS / ask.of;
  if (phase === "why")
    return {
      name: dry ? `✓ ${over(ask)} נשארו יבשים` : `✓ ${over(ask)} במים`,
      text: hints
        ? `השלם הוא כל ${PARTS} החלקים, ו-${to} מהם במים`
        : next("איך יודעים? הולכים אל הציור שמראה את המים"),
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return wrong.kind === "against"
      ? { name: "כאן המים מול היבש", text: `שבר סופר מתוך כל ${PARTS} החלקים` }
      : { name: `כאן ${parts(wrong.n)} מתוך ${PARTS}`, text: `ובמזרקה ${to === 1 ? "חלק אחד" : to} עם מים` };
  if (phase === "done")
    return dry
      ? {
          name: `${over({ n: to, of: PARTS })} במים, ${over({ n: PARTS - to, of: PARTS })} יבשים`,
          text: "ביחד הם השלם",
        }
      : each > 1
        ? {
            name: `${over(ask)} הם ${over({ n: to, of: PARTS })}`,
            text: `בכל ${ask.of === 2 ? "חצי" : "רבע"} יש ${each} שמיניות`,
          }
        : { name: `${parts(to)} שווים מתוך ${PARTS}`, text: `וזה ${over(ask)}` };
  const help = dry
    ? [
        `כל המזרקה היא ${over({ n: PARTS, of: PARTS })}`,
        `${over(ask)} נשארים יבשים, וכל השאר במים`,
        `${PARTS} פחות ${PARTS - to} הם ${to}`,
      ]
    : each > 1
      ? [
          `הקווים מחלקים את המזרקה ל-${ask.of} חלקים שווים`,
          `בכל ${ask.of === 2 ? "חצי" : "רבע"} יש ${each} שמיניות`,
          `${ask.n === 1 ? over(ask) : `${ask.n} פעמים ${each}`} הם ${to} שמיניות`,
        ]
      : [
          `המזרקה היא שלם אחד, מחולק ל-${PARTS} חלקים שווים`,
          `המספר למעלה אומר כמה מהם במים: ${ask.n}`,
          did.length < to
            ? `חסרים ${to - did.length}`
            : did.length > to
              ? `${parts(did.length - to)} יותר מדי`
              : "עכשיו לעיגול",
        ];
  const hint = help[hints - 1];
  if (phase === "off" && miss) {
    const many = Math.abs(miss.more);
    const came = dry
      ? `נשארו ${over({ n: PARTS - did.length, of: PARTS })} יבשים`
      : `יצא ${over({ n: did.length, of: PARTS })}`;
    const what =
      miss.more > 0 ? `${parts(many)} יותר מדי` : many === 1 ? "חסר חלק אחד" : `חסרים ${many} חלקים`;
    return {
      name: miss.counted
        ? `${parts(did.length)} הם ${over({ n: did.length, of: PARTS })}`
        : `${came}: ${dry ? (miss.more > 0 ? "מעט מדי" : "יותר מדי") : what}`,
      text:
        hint ??
        (miss.counted
          ? `בכל ${ask.of === 2 ? "חצי" : "רבע"} יש ${each} כאלה`
          : miss.more > 0
            ? "עולים על החלק המסומן ומייבשים"
            : "עולים על החלק המסומן ומציפים"),
    };
  }
  if (hint) return { name, text: hint };
  if (out && touched) return { name, text: "הלחצן בודק" };
  if (on !== null)
    return { name, text: next(did.includes(on) ? "הלחצן מייבש את החלק הזה" : "הלחצן מציף את החלק הזה") };
  return { name, text: touched ? next("כשמוכן, לעיגול שלפני המזרקה") : "עולים על אחד החלקים" };
}
