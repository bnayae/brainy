import { type WallTask, wall } from "../../logic";
import { fits, many, one, over, SAYS } from "./say";
import type { Words } from "./station";

export function words(s: wall.State): Words {
  const { task, phase, did, hints, solved, reasons, chosen } = s;
  const { from, to, does } = task;
  const by = wall.factor(task);
  const equal = wall.answer(task);
  const next = (text: string) => (solved < SAYS ? text : "");
  const name =
    does === "count"
      ? `כמה ${many(to)} הם ${over(from)}?`
      : does === "break"
        ? `לשבור את ${over(from)} ל${many(to)}`
        : `להדביק את ${over(from)} ל${many(to)}`;
  if (phase === "why")
    return {
      name: `✓ ${over(from)} הם ${over(equal)}`,
      text: hints
        ? does === "glue"
          ? "יש פחות לבנים, וכל אחת גדולה יותר. מה קרה למספרים?"
          : "יש יותר לבנים, וכל אחת קטנה יותר. מה קרה למספרים?"
        : next("מה עשינו למספרים? הולכים אל הדרך"),
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong) {
    const less = wrong.less;
    return wrong.kind === "add"
      ? { name: less ? "כאן מחסירים" : "כאן מוסיפים", text: "האורך היה משתנה. מה קרה לכל חלק?" }
      : { name: "כאן רק מספר אחד משתנה", text: "גם גודל החלק השתנה, וגם כמה יש" };
  }
  if (phase === "done")
    return {
      name: `${over(from)} = ${over(equal)}`,
      text:
        does === "glue"
          ? `מחלקים את שניהם ב-${by}, והאורך אותו אורך`
          : `כופלים את שניהם ב-${by}, והאורך אותו אורך`,
    };
  const help =
    does === "glue"
      ? [
          `${one(to)} ${fits(to, "ארוך", "ארוכה")} כמו כמה ${many(from.of)}?`,
          `בשלם יש ${from.of} ${many(from.of)}, ורק ${to} ${many(to)}`,
        ]
      : does === "break"
        ? [
            `כמה ${many(to)} ${fits(to, "נכנסים", "נכנסות")} ב-${over({ n: 1, of: from.of })}?`,
            `בשלם יש ${to} ${many(to)}, ורק ${from.of} ${many(from.of)}`,
          ]
        : [
            `כמה ${many(to)} ${fits(to, "נכנסים", "נכנסות")} ב-${over({ n: 1, of: from.of })}?`,
            from.n === 1
              ? `בשלם יש ${to} ${many(to)}, ורק ${from.of} ${many(from.of)}`
              : `וכמה יש ב-${from.n} כאלה?`,
          ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    const pick = task.offers[did.pick] ?? 0;
    const { now, left } = wall.pieces(task, pick);
    const again = hint ?? "הולכים אל מספר אחר";
    if (does === "count")
      return {
        name: `${over(now)} ${now.n < equal.n ? "קצר" : "ארוך"} מדי`,
        text: again,
      };
    if (!now.n) return { name: `יש רק ${from.n} חלקים, ולא ${pick}`, text: again };
    if (left.n) return { name: `נשארו ${left.n} שלא נדבקו`, text: again };
    return { name: `יצאו ${many(now.of)}, לא ${many(to)}`, text: again };
  }
  return {
    name,
    text:
      hint ??
      `${{ count: "אותו אורך, בחלקים אחרים.", break: "אותו אורך, בחלקים קטנים.", glue: "אותו אורך, בחלקים גדולים." }[does]} ${next(
        does === "count"
          ? "הולכים אל המספר שמתאים"
          : does === "break"
            ? "לכמה לשבור כל לבנה?"
            : "כמה לבנות להדביק לאחת?",
      )}`.trim(),
  };
}
/** Another brick, solved step by step. */
export function shown(task: WallTask): readonly Words[] {
  const { from, to, does } = task;
  const by = wall.factor(task);
  const equal = wall.answer(task);
  const last = {
    name: `${over(from)} = ${over(equal)}`,
    text: `${does === "glue" ? "מחלקים" : "כופלים"} את שני המספרים ב-${by}`,
  };
  if (does === "glue")
    return [
      {
        name: `להדביק את ${over(from)} ל${many(to)}`,
        text: `כמה ${many(from.of)} ${fits(from.of, "הם", "הן")} כמו ${one(to)}?`,
      },
      { name: `בשלם יש ${from.of} ${many(from.of)}`, text: `ורק ${to} ${many(to)}` },
      { name: `${from.of} : ${to} = ${by}`, text: `כל ${by} לבנים נדבקות לאחת` },
      last,
    ];
  const small = over({ n: 1, of: from.of });
  return [
    {
      name: does === "count" ? `כמה ${many(to)} הם ${over(from)}?` : `לשבור את ${over(from)} ל${many(to)}`,
      text: `כמה ${many(to)} ${fits(to, "נכנסים", "נכנסות")} ב-${small}?`,
    },
    { name: `בשלם יש ${to} ${many(to)}`, text: `ורק ${from.of} ${many(from.of)}` },
    {
      name: `${to} : ${from.of} = ${by}`,
      text:
        from.n === 1 || does === "break"
          ? `מכל ${small} יוצאים ${by}`
          : `בכל ${small} יש ${by}, אז ${from.n} × ${by} = ${equal.n}`,
    },
    last,
  ];
}
