import { type ApplesTask, apples } from "../logic";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { leftOf, shows, stepsOf, sumOf, worth } = apples;

const many = (n: number) => (n === 1 ? "תפוח אחד" : `${n} תפוחים`);
const tens = (n: number) => (n === 10 ? "שורה אחת שלמה" : `${n / 10} שורות שלמות`);
const asks = (t: ApplesTask): Words =>
  t.ask === "took"
    ? { name: `היו ${t.from}, ונשארו ${leftOf(t)}`, text: "כמה תפוחים הקוף לקח?" }
    : { name: `היו ${t.from}, והקוף לקח ${t.take}`, text: "כמה נשארו מתחת לבד?" };
/** They teach a way. What one works out on it is left to whoever plays. */
const helps = ({ ask, from, take }: ApplesTask): readonly [string, string] =>
  ({
    take: [`מתחילים מ-${from} ויורדים ${take} צעדים`, `איזה מספר ועוד ${take} מגיע ל-${from}?`],
    ten: ["קודם יורדים עד 10. כמה זה?", "וכמה עוד נשאר להוריד מה-10?"],
    took: ["מתחילים ממה שנשאר, ועולים", "קודם עד העשרת הקרובה. כמה זה?"],
    rows: [`כמה שורות שלמות יש ב-${take}?`, "השורה הקטנה לא השתנתה"],
    near: [`${take} זה כמעט מספר עגול. איזה?`, "מורידים אותו. כמה הורדנו יותר מדי?"],
  })[ask] as [string, string];
const SAYS = 2;
function why(s: apples.State): Words {
  const { task: t, hints, solved } = s;
  const [a] = stepsOf(t);
  const ways = {
    take: [`✓ ${ltr(`${t.from} − ${t.take} = ${leftOf(t)}`)}`, "איזה חיבור בודק את זה?"],
    ten: [`✓ נשארו ${leftOf(t)}. מה עזר?`, `אחרי שמגיעים ל-10, נשאר להוריד עוד`],
    took: [`✓ הוא לקח ${t.take}. איך עולים?`, `קודם עד ${leftOf(t) + a}, ואז עד ${t.from}`],
    rows: [`✓ ${leftOf(t)}. ממה הוא בנוי?`, "עשרות לחוד, והשאר לחוד"],
    near: [`✓ ${leftOf(t)}. מה עושים בסוף?`, `הורדנו ${a} במקום ${t.take}`],
  } as const;
  const [name, text] = ways[t.ask];
  return { name, text: hints || solved < SAYS || t.ask === "take" || t.ask === "near" ? text : "" };
}
function unsure(s: apples.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  const is = worth(reason);
  const text = {
    take: "מה שנשאר, ועוד מה שנלקח",
    ten: "כמה עוד מורידים אחרי ה-10?",
    took: "כמה צעדים בכל חלק של הדרך?",
    rows: "מחברים עשרות ויחידות",
    near: "מה שהורדנו יותר מדי צריך לחזור",
  }[t.ask];
  return { name: `${ltr(reason)} זה ${is}, ולא ${shows(t)}`, text };
}
function done(t: ApplesTask): Words {
  const [a, b] = stepsOf(t);
  const left = leftOf(t);
  const sum = `✓ ${ltr(`${t.from} − ${t.take} = ${left}`)}`;
  switch (t.ask) {
    case "take":
      return { name: sum, text: `כי ${ltr(`${left} + ${t.take} = ${t.from}`)}` };
    case "ten":
      return { name: sum, text: `קודם ${a} עד 10, ואז עוד ${b}` };
    case "took":
      return {
        name: `✓ ${ltr(`${t.from} − ${left} = ${t.take}`)}`,
        text: `${a} עד ${left + a}, ואז עוד ${b}`,
      };
    case "rows":
      return { name: sum, text: "מורידים עשרות, והיחידות נשארות" };
    case "near":
      return { name: sum, text: `מורידים ${a}, ומחזירים ${b}` };
  }
}
/** One checks what was said by adding, as one can also do without the box. */
function off(t: ApplesTask, said: number): Words {
  const sum = sumOf(t, said);
  const [x, y] = t.ask === "took" ? [leftOf(t), said] : [said, t.take];
  return {
    name: `${x} ועוד ${y} הם ${sum}, ולא ${t.from}`,
    text:
      sum < t.from
        ? t.from - sum === 1
          ? "בודקים בארגז: חסר תפוח אחד"
          : `בודקים בארגז: חסרים ${t.from - sum} תפוחים`
        : `בודקים בארגז: ${many(sum - t.from)} יותר מדי`,
  };
}
/** `said`: what was chosen last. */
export function words(s: apples.State, said: number | null): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const now = phase === "off" && said !== null ? off(task, said) : asks(task);
  return { name: now.name, text: hint ?? now.text };
}
const backs = (n: number) => (n === 1 ? "אחד יותר מדי, אז הוא חוזר" : `${n} יותר מדי, אז הם חוזרים`);
/** Another one of the same kind, solved step by step. */
export function shown(t: ApplesTask): readonly Words[] {
  const [a, b] = stepsOf(t);
  const { from, take } = t;
  const left = leftOf(t);
  const way: Record<ApplesTask["ask"], Words> = {
    take: {
      name: `מ-${from} יורדים ${take} צעדים`,
      text: Array.from({ length: take }, (_, i) => from - 1 - i).join(", "),
    },
    ten: { name: `${from} פחות ${a} הם 10`, text: `ומה-10 מורידים עוד ${b}` },
    took: {
      name: `מ-${left} עולים ${a === 1 ? "אחד" : a} ומגיעים ל-${left + a}`,
      text: `ומשם עוד ${b} עד ${from}`,
    },
    rows: { name: `מורידים ${tens(take)}`, text: `השורה הקטנה נשארת: ${many(b)}` },
    near: { name: `${from} פחות ${a} הם ${from - a}`, text: `הורדנו ${backs(b)}` },
  };
  return [asks(t), way[t.ask], done(t)];
}
