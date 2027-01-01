import { mosaic } from "../../logic";
import { columns, over, rows, SAYS } from "./say";
import type { Words } from "./station";

export function words(s: mosaic.State): Words {
  const { task, phase, miss, hints, solved, reasons, chosen } = s;
  const { across, down } = task;
  const all = mosaic.size(task);
  const to = mosaic.goal(task);
  const tiles = all.rows * all.columns;
  const sum = mosaic.answer(task);
  const less = mosaic.shorter(task);
  const next = (text: string) => (solved < SAYS ? text : "");
  const name = down
    ? `להאיר ${over(down)} × ${over(across)} מהרצפה`
    : `להאיר ${over(across)} מתוך ${tiles} אריחים`;
  const full = down
    ? `${over(down)} × ${over(across)} = ${over(sum)}`
    : `${over(across)} מתוך ${tiles} הם ${sum.n}`;
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints
        ? down
          ? `הירוקים: ${rows(to.rows)} כפול ${columns(to.columns)}. כל הרצפה: ${all.rows} כפול ${all.columns}`
          : `${to.columns === 1 ? "מאיר" : "מאירים"} ${columns(to.columns)}, ובכל טור ${to.rows}`
        : next("איך סופרים את הירוקים בלי לספור אחד אחד?"),
    };
  const wrong = reasons?.all[chosen ?? -1];
  if (phase === "unsure" && wrong)
    return down
      ? { name: "כאן מחברים במקום לכפול", text: "שורות כפול טורים: גם לירוקים וגם לכל הרצפה" }
      : wrong.includes("+")
        ? { name: "כאן מחברים במקום לכפול", text: `${columns(to.columns)}, ובכל טור ${to.rows}` }
        : {
            name: "כאן סופרים את כל הרצפה",
            text: `ו${to.columns === 1 ? "מואר" : "מוארים"} רק ${columns(to.columns)}`,
          };
  if (phase === "done")
    return {
      name: full,
      text: down
        ? less
          ? `ואפשר לכתוב גם ${over(less)}`
          : "כופלים למעלה ולמטה, והתוצאה קטנה מכל אחד מהם"
        : `מחלקים ל-${across.of}, ולוקחים ${across.n}`,
    };
  const help = down
    ? [
        `הרצפה היא שלם אחד: ${rows(all.rows)} ו-${columns(all.columns)}`,
        `${over(down)} מהשורות, ומתוכן ${over(across)} מהטורים`,
        `עומדים בשורה ${to.rows} מלמעלה, בטור ${to.columns} משמאל`,
      ]
    : [
        `הרצפה מחולקת ל-${all.columns} טורים שווים`,
        `כל טור הוא ${over({ n: 1, of: across.of })} מהאריחים`,
        `עומדים על טור ${to.columns} משמאל`,
      ];
  const hint = help[hints - 1];
  if (phase === "off" && miss) {
    const lit = down
      ? `${over({ n: miss.rows, of: all.rows })} × ${over({ n: miss.columns, of: all.columns })}`
      : over({ n: miss.columns, of: all.columns });
    return { name: `כאן הואר ${lit}`, text: hint ?? "עומדים על אריח אחר ומאירים שוב" };
  }
  return {
    name,
    text:
      hint ??
      next(down ? "עומדים על אריח: מה שלמעלה ומשמאל נדלק" : "עומדים על טור: הוא וכל מה שמשמאלו נדלקים"),
  };
}
