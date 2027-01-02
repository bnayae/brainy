import { type MosaicTask, mosaic } from "../../logic";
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
          ? "כמה שורות וכמה טורים בירוקים? וכמה בכל הרצפה?"
          : "כמה טורים מאירים, וכמה אריחים בכל טור?"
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
      ]
    : [
        `הרצפה מחולקת ל-${all.columns} טורים שווים`,
        `כל טור הוא ${over({ n: 1, of: across.of })} מהאריחים. כמה טורים צריך?`,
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
/** Another floor, lit step by step. */
export function shown(task: MosaicTask): readonly Words[] {
  const { across, down } = task;
  const all = mosaic.size(task);
  const to = mosaic.goal(task);
  const tiles = all.rows * all.columns;
  const lit = to.rows * to.columns;
  if (down)
    return [
      { name: `${over(down)} × ${over(across)}`, text: `זה ${over(across)} מתוך ${over(down)}` },
      {
        name: `קודם ${over(down)} מהשורות`,
        text: `יש ${rows(all.rows)}, ומאירים ${to.rows === 1 ? "אחת" : to.rows}`,
      },
      {
        name: `מתוכן ${over(across)} מהטורים`,
        text: `יש ${columns(all.columns)}, ומאירים ${to.columns === 1 ? "אחד" : to.columns}`,
      },
      {
        name: `${over(down)} × ${over(across)} = ${over({ n: lit, of: tiles })}`,
        text: `בירוק ${to.rows} × ${to.columns}, ובכל הרצפה ${all.rows} × ${all.columns}`,
      },
    ];
  return [
    { name: `${over(across)} מתוך ${tiles} אריחים`, text: `המספר למטה: מחלקים ל-${across.of} טורים שווים` },
    {
      name: `בכל טור ${all.rows === 1 ? "אריח אחד" : `${all.rows} אריחים`}`,
      text: `${tiles} : ${across.of} = ${all.rows}`,
    },
    { name: `המספר למעלה הוא ${across.n}`, text: `אז מאירים ${columns(across.n)}` },
    { name: `${across.n} × ${all.rows} = ${lit}`, text: `${over(across)} מתוך ${tiles} הם ${lit}` },
  ];
}
