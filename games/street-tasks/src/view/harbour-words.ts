import { dealsOf, type ShareState, type ShareTask, totalOf } from "../logic";
import { ltr } from "./sums";

const spaced = (sum: string) => sum.replace(/[×+]/g, " $& ");
/** For so many tasks it is also said what one does next. */
const SAYS = 3;
const left = (n: number) => (n === 0 ? "לא נשאר כלום" : n === 1 ? "נשאר 1" : `נשארו ${n}`);
/** Other crates, shared round after round. */
export function shown(task: ShareTask): readonly { name: string; text: string }[] {
  const { crates, carts, tens } = task;
  const deals = dealsOf(task);
  const last = deals.at(-1);
  const each = last ? totalOf(last.each) : 0;
  const rest = last ? totalOf(last.left) : 0;
  return [
    {
      name: `לחלק ${crates} ארגזים ל-${carts} עגלות`,
      text: tens ? "בארגז גדול יש 10. קודם את הגדולים" : "בכל סיבוב כל עגלה מקבלת אותו מספר",
    },
    ...deals.map(({ gives, left: now, opened }, i) => ({
      name: `${i ? "עוד " : ""}${gives} לכל עגלה, ו${left(totalOf(now))}`,
      text: `${opened ? "פתחנו את הגדולים. " : ""}הלכו ${gives} × ${carts} = ${gives * carts}`,
    })),
    {
      name: `${each} לכל עגלה${rest ? `, ו${left(rest)}` : ""}`,
      text: `בודקים: ${each} × ${carts}${rest ? ` + ${rest}` : ""} = ${crates}`,
    },
  ];
}

/** What is said now, and under it what one does next. `here`: the player stands on a number. A hint never says how many it takes. */
export function shareWords(s: ShareState, here: boolean): { name: string; text: string } {
  const { task, phase, by, short, hints, counts, chosen, opened, left, each } = s;
  const { crates, carts } = task;
  const known = s.solved >= SAYS;
  const count = hints ? `מחשבים כל דרך. מאיזו יוצא ${crates}?` : "";
  if (phase === "short" && short) {
    const lacks = short.lacks * (by === "tens" ? 10 : 1);
    return {
      name: `לא שווה. ${lacks === 1 ? "חסר ארגז אחד" : `חסרים ${lacks}`}`,
      text: "בוחרים מספר קטן יותר",
    };
  }
  if (phase === "why") {
    const rest = left.ones;
    return {
      name: `✓ ${totalOf(each)} לכל עגלה${rest ? (rest === 1 ? ", ונשאר 1" : `, ונשארו ${rest}`) : ""}`,
      text: count || "איך בודקים שלא אבד ארגז?",
    };
  }
  const wrong = counts[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return {
      name: `יוצא ${wrong.comes}, ולא ${crates}`,
      text: count || (known ? "" : "עומדים על דרך אחרת"),
    };
  if (phase === "done" && wrong)
    return {
      name: `✓ ${ltr(`${spaced(wrong.text)} = ${crates}`)}`,
      text: "בדקנו את החילוק בכפל: לא אבד אף ארגז",
    };
  const name = `לחלק ${crates} ארגזים ל-${carts} עגלות`;
  const rest = totalOf(left);
  if (hints === 1) return { name, text: `אם כל עגלה תקבל 1, צריך ${carts} ארגזים` };
  if (hints > 1) return { name, text: `כופלים מספר שעל הרצפה ב-${carts}. זה יותר מ-${rest}?` };
  if (opened)
    return { name, text: `נשארו ${rest}. פתחנו ${opened === 1 ? "ארגז של 10" : `${opened} ארגזים של 10`}` };
  const ask = here || known ? "כמה לכל עגלה?" : "עומדים על מספר, ונותנים לכל עגלה";
  if (totalOf(each)) return { name, text: `נשארו ${rest}. ${ask}` };
  return { name, text: by === "tens" && !known && !here ? "בארגז גדול יש 10. עומדים על מספר" : ask };
}
