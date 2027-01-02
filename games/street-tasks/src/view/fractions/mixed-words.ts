import { type MixedTask, mixed } from "../../logic";
import type { Says } from "./points";
import { many, over, SAYS, said } from "./say";
import type { Words } from "./station";

const signOf = ({ does }: MixedTask) => (does === "add" ? "+" : "−");
/** Both amounts as they are written, and what is over in slices of one size. */
function read(task: MixedTask) {
  const { a, b } = task;
  const { of, a: p, b: q } = mixed.inSlices(task);
  return {
    of,
    first: mixed.mixed(a.n, a.of),
    second: mixed.mixed(b.n, b.of),
    p: p % of,
    q: q % of,
    x: Math.floor(p / of),
    y: Math.floor(q / of),
  };
}
const sumOf = (task: MixedTask) => {
  const { first, second } = read(task);
  return `${said(first)} ${signOf(task)} ${said(second)}`;
};

export const CLUES: Readonly<Record<mixed.Clue, Says<MixedTask>>> = {
  apart: {
    name: "לחוד",
    drawing: "M7.500 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M15 16V8a8 8 0 0 1 6 8zM12 4v16",
    says: () => ({ name: "שלמים לחוד וחלקים לחוד", text: "ובסוף שמים אותם זה ליד זה" }),
  },
  full: {
    name: "מלא",
    drawing: "M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 0 0 0-17M12 3.500v17M3.500 12h17",
    says: () => ({ name: "חלקים שממלאים פשטידה הם עוד שלם", text: "מה שנשאר אחרי זה נשאר חלקים" }),
  },
  cut: {
    name: "לפרוס",
    drawing: "M4 20L15 9M13 5l6 6c2-2 2.500-5 2-8-3-.500-6 0-8 2zM5 13v3M9 17v3",
    says: () => ({ name: "אין מספיק חלקים? פורסים שלם", text: "הוא כבר לא שלם, והחלקים שלו מצטרפים" }),
  },
  size: {
    name: "גודל",
    drawing: "M3 5h18v5H3zM12 5v5M3 14h18v5H3zM7.500 14v5M12 14v5M16.500 14v5",
    says: () => ({ name: "סופרים רק חלקים באותו גודל", text: "חותכים את הגדולים, עד שכולם שווים" }),
  },
};

export function words(s: mixed.State): Words {
  const { task, phase, did, hints, solved } = s;
  const { does, offers } = task;
  const { of, first, p, q, x } = read(task);
  const sum = sumOf(task);
  const right = said(mixed.answer(task));
  const full = `${sum} = ${right}`;
  const why = mixed.whyOf(task);
  const carries = mixed.carries(task);
  const parts = over({ n: does === "add" ? p + q : p - q, of });
  const c = mixed.coarse(task);
  const large = over({ n: c.n % c.of, of: c.of });
  const next = (text: string) => (solved < SAYS ? text : "");
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints
        ? why === "part"
          ? "גודל החלקים לא משתנה. רק כמה יש מהם"
          : why === "cut"
            ? "שלם אחד פחות, והחלקים שלו מצטרפים"
            : "כל חלק נחתך לכמה חלקים שווים"
        : why === "part"
          ? `מאיפה באו ${parts}?`
          : why === "cut"
            ? `איך כותבים ${said(first)} אחרי שפורסים שלם?`
            : `איך כותבים ${large} ב${many(of)}?`,
    };
  if (phase === "unsure")
    return why === "part"
      ? { name: `לא מזה באו ${parts}`, text: "גודל החלקים לא משתנה. רק כמה יש מהם" }
      : why === "cut"
        ? { name: `זה כבר לא ${said(first)}`, text: "שלם אחד פחות, והחלקים שלו מצטרפים" }
        : { name: `זה לא אותו גודל כמו ${large}`, text: "כל חלק נחתך לכמה חלקים שווים" };
  if (phase === "done")
    return {
      name: full,
      text:
        why === "cut"
          ? `${said(first)} = ${said(`${x - 1 || ""} ${p + of}/${of}`.trim())}`
          : does === "add" && carries
            ? `${over({ n: p + q, of })} = ${said(mixed.mixed(p + q, of))}`
            : why === "size"
              ? `${large} = ${over({ n: (c.n % c.of) * (of / c.of), of })}`
              : "שלמים לחוד וחלקים לחוד",
    };
  const help = [
    "קודם השלמים לבד, ואז החלקים לבד",
    does === "add" ? "החלקים ממלאים עוד פשטידה, או לא?" : "יש מספיק חלקים לקחת? אם לא, פורסים שלם",
  ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null)
    return {
      name: `${does === "add" ? "יצאו" : "נשארו"} ${right}, ולא ${said(offers[did.pick] ?? "")}`,
      text:
        hint ??
        (does === "add"
          ? carries
            ? "החלקים מילאו עוד שלם. הולכים אל מה שיצא"
            : "גודל החלקים לא השתנה. הולכים אל מה שיצא"
          : carries
            ? "פרסו שלם, כי חסרו חלקים. הולכים אל מה שנשאר"
            : "שלמים לחוד, חלקים לחוד. הולכים אל מה שנשאר"),
    };
  return {
    name: `${sum} = ?`,
    text:
      hint ??
      next(does === "add" ? "כמה פשטידות יש ביחד? הולכים אל התשובה" : "כמה פשטידות נשארות? הולכים אל התשובה"),
  };
}
/** Other pies, put together or taken away step by step. */
export function shown(task: MixedTask): readonly Words[] {
  const { does } = task;
  const { of, first, p, q, x, y } = read(task);
  const sign = signOf(task);
  const right = said(mixed.answer(task));
  const part = (n: number) => over({ n, of });
  const c = mixed.coarse(task);
  const begins = { name: `${sumOf(task)} = ?`, text: "שלמים לחוד וחלקים לחוד" };
  const ends = { name: `${sumOf(task)} = ${right}`, text: "שמים את השלמים ליד החלקים" };
  const apart = {
    name: `שלמים: ${x} ${sign} ${y} = ${does === "add" ? x + y : x - y}`,
    text: `חלקים: ${part(p)} ${sign} ${part(q)} = ${part(does === "add" ? p + q : p - q)}`,
  };
  const size = {
    name: `${over({ n: c.n % c.of, of: c.of })} = ${part((c.n % c.of) * (of / c.of))}`,
    text: "חותכים, עד שכל החלקים באותו גודל",
  };
  if (does === "add" && mixed.carries(task))
    return [
      begins,
      mixed.whyOf(task) === "size" ? size : apart,
      {
        name: `${part(p)} + ${part(q)} = ${part(p + q)}`,
        text: `${part(p + q)} = ${said(mixed.mixed(p + q, of))}`,
      },
      ends,
    ];
  if (mixed.carries(task))
    return [
      begins,
      mixed.whyOf(task) === "size"
        ? size
        : { name: `אין מספיק חלקים: ${part(p)} < ${part(q)}`, text: "אז פורסים פשטידה שלמה אחת" },
      {
        name: `${said(first)} = ${said(`${x - 1 || ""} ${p + of}/${of}`.trim())}`,
        text: `${part(p + of)} − ${part(q)} = ${part(p + of - q)}`,
      },
      ends,
    ];
  return [
    begins,
    mixed.whyOf(task) === "size" ? size : apart,
    mixed.whyOf(task) === "size"
      ? apart
      : does === "add"
        ? { name: "החלקים לא ממלאים עוד פשטידה", text: "אז הם נשארים חלקים" }
        : { name: "מה שלקחו כבר לא על השולחן", text: "ומה שנשאר נשאר באותו גודל" },
    ends,
  ];
}
