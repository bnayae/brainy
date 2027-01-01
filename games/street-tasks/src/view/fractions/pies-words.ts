import { pies } from "../../logic";
import { fits, many, one, over, SAYS } from "./say";
import type { Words } from "./station";

export function words(s: pies.State): Words {
  const { task, phase, did, miss, hints, solved } = s;
  const { does, n, of } = task;
  const { whole, rest } = pies.whole(task);
  const all = over({ n, of });
  const mixed = `${whole} ${over({ n: rest, of })}`;
  const next = (text: string) => (solved < SAYS ? text : "");
  const name = does === "serve" ? `לסדר ${all} על צלחות` : `להגיש ${mixed} פשטידות`;
  const full = whole === 1 ? "צלחת מלאה" : `${whole} צלחות מלאות`;
  if (phase === "why")
    return {
      name: `✓ ${full} ועוד ${over({ n: rest, of })}`,
      text: hints
        ? does === "serve"
          ? "קודם כמה שלמות, ולידן השבר שנשאר"
          : `בכל צלחת מלאה יש ${of}. ועוד ${rest}`
        : next(
            does === "serve"
              ? "איך כותבים את זה? הולכים אל המספר"
              : `כמה ${many(of)} יש כאן? הולכים אל המספר`,
          ),
    };
  if (phase === "unsure")
    return does === "serve"
      ? { name: "לא זה מה שעל הצלחות", text: `כמה מלאות יש, וכמה ${many(of)} לידן?` }
      : { name: "לא כל הפרוסות נספרו", text: `גם צלחת מלאה היא ${of} ${many(of)}` };
  if (phase === "done") return { name: `${all} = ${mixed}`, text: `כל ${of} ${many(of)} הם שלם אחד` };
  const help = [
    "כל צלחת היא שלם אחד",
    `צלחת מלאה היא ${of} ${many(of)}`,
    does === "serve"
      ? `ב-${n} ${many(of)} יש ${full}, ועוד ${rest}`
      : `${whole === 1 ? "צלחת מלאה" : `${whole} צלחות`}: ${whole * of}, ועוד ${rest}: ביחד ${n}`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && miss) {
    const some = Math.abs(miss.more);
    return miss.spread
      ? { name: "יש שתי צלחות לא מלאות", text: hint ?? "ממלאים אחת עד הסוף. הפרוסות עוברות אליה" }
      : {
          name:
            miss.more > 0
              ? `יש ${some === 1 ? one(of) : `${some} ${many(of)}`} יותר מדי`
              : `${some === 1 ? `${fits(of, "חסר", "חסרה")} ${one(of)}` : `${fits(of, "חסרים", "חסרות")} ${some} ${many(of)}`}`,
          text: hint ?? (miss.more > 0 ? "על צלחת מלאה הלחצן מחזיר פרוסה" : "הולכים אל צלחת ומוסיפים"),
        };
  }
  const empty = did.every((d) => !d);
  return {
    name,
    text:
      hint ??
      next(
        empty
          ? "הולכים אל צלחת ומניחים פרוסה"
          : does === "serve"
            ? "ממלאים צלחת אחת עד הסוף"
            : "כשמוכן, הולכים אל העיגול עם הסימן",
      ),
  };
}
