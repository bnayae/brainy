import { type ShareState, totalOf } from "../logic";

const spaced = (sum: string) => sum.replace(/[×+]/g, " $& ");
/** For so many tasks it is also said what one does next. */
const SAYS = 3;
const all = (carts: number) => (carts === 2 ? "שתי העגלות" : `${carts} העגלות`);

/** What is said now, and under it what one does next. `here`: the player stands on a number. `best`: the most that one can give. */
export function shareWords(s: ShareState, here: boolean, best: number): { name: string; text: string } {
  const { task, phase, by, short, hints, counts, chosen, opened, left, each } = s;
  const { crates, carts } = task;
  const known = s.solved >= SAYS;
  const worked = counts[hints - 1];
  // A line of numbers is read from the left, also among words that are read from the right.
  const count = worked && `\u2066${spaced(worked.text)} = ${worked.comes}\u2069`;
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
  if (phase === "done" && wrong) return { name: `✓ ${spaced(wrong.text)} = ${crates}`, text: "" };
  const name = `לחלק ${crates} ארגזים ל-${carts} עגלות`;
  const rest = totalOf(left);
  const need = best * carts;
  if (hints === 1) return { name, text: `אם כל עגלה תקבל 1, צריך ${carts} ארגזים` };
  if (hints === 2) return { name, text: `לכל עגלה ${best}: צריך ${need}, ויש ${rest}` };
  if (hints > 2) return { name, text: `עומדים על ${best}, ונותנים ל${all(carts)}` };
  if (opened)
    return { name, text: `נשארו ${rest}. פתחנו ${opened === 1 ? "ארגז של 10" : `${opened} ארגזים של 10`}` };
  const ask = here || known ? "כמה לכל עגלה?" : "עומדים על מספר, ונותנים לכל עגלה";
  if (totalOf(each)) return { name, text: `נשארו ${rest}. ${ask}` };
  return { name, text: by === "tens" && !known && !here ? "בארגז גדול יש 10. עומדים על מספר" : ask };
}
