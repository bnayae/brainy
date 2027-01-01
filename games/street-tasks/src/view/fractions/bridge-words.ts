import { bridge } from "../../logic";
import { many, over, SAYS } from "./say";
import type { Words } from "./station";

export function words(s: bridge.State): Words {
  const { task, phase, miss, hints, solved } = s;
  const { ask, marks } = task;
  const unit = over({ n: 1, of: ask.of });
  const next = (text: string) => (solved < SAYS ? text : "");
  const name = `לעמוד על ${over(ask)} מהגשר`;
  if (phase === "why")
    return {
      name: `✓ כאן נמצא ${over(ask)}`,
      text: hints ? `סופרים קפיצות מה-0. כל אחת היא ${unit}` : next("איך הגענו לכאן מה-0? הולכים אל הדרך"),
    };
  if (phase === "unsure") return { name: `כל קפיצה כאן היא ${unit}`, text: "כמה כאלה יש מה-0 עד המקום?" };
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
