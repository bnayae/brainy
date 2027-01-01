import { bridge } from "../../logic";
import { many, over, SAYS } from "./say";
import type { Words } from "./station";

/** `jumps`: how many were walked from the 0, or null before one was there. */
export function words(s: bridge.State, jumps: number | null): Words {
  const { task, phase, miss, hints, solved } = s;
  const { ask, marks } = task;
  const unit = over({ n: 1, of: ask.of });
  const next = (text: string) => (solved < SAYS ? text : "");
  const name = `לעמוד על ${over(ask)} מהגשר`;
  if (phase === "why")
    return jumps === null
      ? { name: `✓ כאן נמצא ${over(ask)}`, text: "איך הגענו לכאן? חוזרים אל ה-0 וסופרים קפיצות" }
      : {
          name: jumps ? `${jumps} × ${unit} = ${over({ n: jumps, of: ask.of })}` : `כל קפיצה היא ${unit}`,
          text: hints ? `צריך ${ask.n} קפיצות כאלה` : "הולכים לכיוון ה-1, וכל קפיצה נדלקת",
        };
  if (phase === "done")
    return { name: `${ask.n} × ${unit} = ${over(ask)}`, text: "שבר הוא מספר, ויש לו מקום" };
  const help = [
    "הגשר הוא מספרים: 0 בצד אחד ו-1 בצד השני",
    `מחלקים אותו ל-${ask.of} חלקים שווים, וכל אחד הוא ${unit}`,
    `מה-0 הולכים ${ask.n} כאלה`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && miss) {
    const at = bridge.near(task, miss.at);
    const way = miss.more ? "הולכים עוד קצת לכיוון ה-1" : "חוזרים קצת לכיוון ה-0";
    const same = at.n === ask.n;
    return {
      name: marks
        ? at.n === miss.at * at.of
          ? `כאן זה ${at.n === at.of ? "1" : at.n ? over(at) : "0"}`
          : `כאן זה ${over({ n: Math.round(miss.at * marks), of: marks })}`
        : same
          ? "כמעט. עוד קצת"
          : `כאן זה בערך ${at.n === at.of ? "1" : at.n ? over(at) : "0"}`,
      text: hint ?? way,
    };
  }
  return {
    name,
    text:
      hint ??
      next(marks ? `הגשר מסומן ב${many(marks)}. הולכים ולוחצים` : "אין סימנים. הולכים לפי ההרגשה ולוחצים"),
  };
}
