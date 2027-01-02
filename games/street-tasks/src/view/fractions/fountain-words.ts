import { type FountainTask, fountain } from "../../logic";
import { over, parts, SAYS } from "./say";
import type { Words } from "./station";

const { PARTS } = fountain;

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
        ? "סופרים את המים, ואז את כל החלקים של השלם"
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
        : { name: `${to === 1 ? "חלק אחד" : to} מתוך ${PARTS} חלקים שווים`, text: `וזה ${over(ask)}` };
  const help = dry
    ? [`כל המזרקה היא ${over({ n: PARTS, of: PARTS })}`, `${over(ask)} נשארים יבשים. כמה נשאר למים?`]
    : each > 1
      ? [
          `הקווים מחלקים את המזרקה ל-${ask.of} חלקים שווים`,
          `כמה חלקים של המזרקה יש בכל ${ask.of === 2 ? "חצי" : "רבע"}?`,
        ]
      : [`המזרקה היא שלם אחד, מחולק ל-${PARTS} חלקים שווים`, `המספר למעלה אומר כמה מהם במים: ${ask.n}`];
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
/** Another part of the fountain, solved step by step. */
export function shown(task: FountainTask): readonly Words[] {
  const { ask, dry } = task;
  const to = fountain.goal(task);
  const each = PARTS / ask.of;
  const wet = over({ n: to, of: PARTS });
  /** In the parts of the fountain, whatever the fraction is said in. */
  const stay = PARTS - to;
  if (dry)
    return [
      { name: `להשאיר ${over(ask)} יבשים`, text: `כל המזרקה היא ${over({ n: PARTS, of: PARTS })}` },
      {
        name: stay === 1 ? `חלק אחד מתוך ${PARTS} נשאר יבש` : `${stay} מתוך ${PARTS} נשארים יבשים`,
        text: "כל שאר החלקים במים",
      },
      { name: `${PARTS} − ${stay} = ${to}`, text: `אז מציפים ${to}` },
      { name: `${wet} במים, ${over(ask)} יבשים`, text: "ביחד הם השלם" },
    ];
  if (each > 1) {
    const piece = ask.of === 2 ? "חצי" : "רבע";
    return [
      { name: `להציף ${over(ask)}`, text: `הקווים מחלקים את המזרקה ל-${ask.of} חלקים שווים` },
      { name: `זה ${piece} אחד`, text: `סופרים: בכל ${piece} יש ${each} שמיניות` },
      {
        name: `${over(ask)} הם ${wet}`,
        text: ask.n === 1 ? `מספיק ${piece} אחד` : `${ask.n} × ${each} = ${to}`,
      },
      { name: `${over(ask)} = ${wet}`, text: "אותו חלק, בחתיכות קטנות יותר" },
    ];
  }
  return [
    { name: `להציף ${over(ask)}`, text: `המספר למטה: השלם מחולק ל-${PARTS} חלקים שווים` },
    { name: `חלק אחד הוא ${over({ n: 1, of: PARTS })}`, text: "כל החלקים באותו גודל" },
    { name: `המספר למעלה הוא ${ask.n}`, text: `אז ${ask.n === 1 ? "חלק אחד" : `${ask.n} חלקים`} במים` },
    { name: `${to} מתוך ${PARTS}`, text: `וזה ${over(ask)}` },
  ];
}
