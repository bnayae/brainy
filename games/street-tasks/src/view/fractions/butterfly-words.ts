import { butterfly } from "../../logic";
import { over, SAYS } from "./say";
import type { Words } from "./station";

/** `wants`: what is tied next. */
export function words(s: butterfly.State, wants: butterfly.Tie | null): Words {
  const { task, phase, did, miss, hints, solved, reasons, chosen } = s;
  const { a, b, does } = task;
  const sum = butterfly.answer(task);
  const less = butterfly.shorter(task);
  const sign = does === "add" ? "+" : "−";
  const all = butterfly.numbers(task);
  const next = (text: string) => (solved < SAYS ? text : "");
  const [p, q, body] = butterfly.ALL.map((t) => butterfly.product(task, t));
  const name = `${over(a)} ${sign} ${over(b)} = ?`;
  const full = `${over(a)} ${sign} ${over(b)} = ${over(sum)}`;
  if (phase === "why")
    return {
      name: "✓ הפרפר שלם. מה התשובה?",
      text: hints
        ? `הכנפיים למעלה: ${p} ${sign} ${q}. הגוף למטה: ${body}`
        : next("הולכים אל מה שכותבים מהכנפיים ומהגוף"),
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return wrong.kind === "bottoms"
      ? { name: "הגוף הוא כפל ולא חיבור", text: `${a.of} × ${b.of} = ${body}, וזה המכנה המשותף` }
      : {
          name: does === "add" ? "את הכנפיים מחברים" : "את הכנפיים מחסרים",
          text: "הן כבר באותו גודל של חלקים",
        };
  if (phase === "done")
    return {
      name: full,
      text: less
        ? `ואפשר לכתוב גם ${over(less)}`
        : `כי ${over(a)} הם ${over({ n: p ?? 0, of: body ?? 1 })}, ו-${over(b)} הם ${over({ n: q ?? 0, of: body ?? 1 })}`,
    };
  const tie = wants && butterfly.TIES[wants];
  const [x, y] = tie ? [all[tie[0]], all[tie[1]]] : [0, 0];
  const help = [
    wants === "body" ? "הגוף מחבר את שני המספרים שלמטה" : "כנף עוברת באלכסון: מלמעלה אל המספר שלמטה בצד השני",
    `עכשיו ${wants === "body" ? "הגוף" : "הכנף"}: ${x} ו-${y}`,
    `${x} × ${y} = ${(x ?? 0) * (y ?? 0)}`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && miss) {
    const tops = miss.every((c) => c < 2);
    return {
      name: tops ? "הפרפר לא קושר את המספרים שלמעלה" : "מאותו שבר לא עושים כנף",
      text: hint ?? "קושרים באלכסון, אל השבר השני",
    };
  }
  if (did.held !== null) {
    const from = all[did.held];
    return {
      name,
      text: hint ?? `הסרט קשור ל-${from}. ${did.held < 2 ? "עכשיו באלכסון, למטה" : "לאן הוא הולך?"}`,
    };
  }
  return {
    name,
    text:
      hint ??
      next(
        !did.tied.length
          ? "עולים על מספר למעלה ולוקחים סרט"
          : wants === "body"
            ? "נשאר הגוף: שני המספרים שלמטה"
            : "ועכשיו הכנף השנייה",
      ),
  };
}
