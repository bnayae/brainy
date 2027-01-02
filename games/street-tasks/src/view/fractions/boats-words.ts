import { type BoatsTask, boats, type Fraction } from "../../logic";
import { fits, many, one, over, SAYS } from "./say";
import type { Words } from "./station";

export function words(s: boats.State): Words {
  const { task, phase, did, hints, solved, reasons, chosen } = s;
  const [a, b] = task.two;
  const side = boats.further(task);
  const [far, near] = side < 0 ? [b, a] : [a, b];
  const next = (text: string) => (solved < SAYS ? text : "");
  const equal = `${over(a)} = ${over(b)}`;
  const larger = `${over(far)} > ${over(near)}`;
  const name = "מי תפליג רחוק יותר?";
  const how = {
    count: "החלקים באותו גודל. אז סופרים כמה יש",
    size: "מספר החלקים שווה. אז איזה חלק גדול יותר?",
    half: "משווים לחצי: מי לפניו ומי אחריו?",
    rest: "לשתיהן חסר אותו מספר חלקים. איזה חלק קטן יותר?",
    same: "מעבירים את שתיהן לחלקים באותו גודל",
  }[task.by];
  if (phase === "why")
    return {
      name: `✓ ${side ? larger : equal}`,
      text: hints ? "כל הסיבות נכונות. איזו מראה מי רחוקה יותר?" : next("מה מראה את זה? הולכים אל הסיבה"),
    };
  if (phase === "unsure" && reasons) {
    const wrong = reasons.all[chosen ?? -1] ?? "";
    return { name: `נכון ש-${wrong.replaceAll("/", "⁄")}`, text: "אבל זה לא מספיק כדי לדעת" };
  }
  if (phase === "done")
    return {
      name: side ? larger : equal,
      text: {
        count: "יותר חלקים באותו גודל",
        size: "כשהשלם מחולק לפחות חלקים, כל חלק גדול יותר",
        half: "החצי עומד ביניהם",
        rest: "חסר לה פחות עד הסוף",
        same: side ? "באותם חלקים אפשר פשוט לספור" : "שתי דרכים לכתוב אותו מקום",
      }[task.by],
    };
  const help = [
    a.of === b.of
      ? `שתי הדרכים מחולקות ל${many(a.of)}`
      : `דרך אחת מחולקת ל${many(a.of)}, והשנייה ל${many(b.of)}`,
    how,
  ];
  const hint = help[hints - 1];
  if (phase === "off") {
    const again = hint ?? "רואים איפה עצרו? הולכים אל עיגול אחר";
    const pick = boats.SIDES[did.pick ?? 0] ?? 0;
    if (!side) return { name: "שתיהן הגיעו לאותו מקום", text: again };
    return { name: pick ? `${over(near)} עצרה קודם` : `הן לא עצרו יחד`, text: again };
  }
  return { name, text: hint ?? next("הולכים אל השבר הגדול יותר ומשיטים") };
}
/** Where it is next to a half. */
const half = ({ n, of }: Fraction) =>
  `${over({ n, of })}: ${n} זה ${2 * n < of ? "פחות מחצי" : 2 * n > of ? "יותר מחצי" : "בדיוק חצי"} של ${of}`;
/** Two other boats, solved step by step. */
export function shown(task: BoatsTask): readonly Words[] {
  const [a, b] = task.two;
  const side = boats.further(task);
  const [far, near] = side < 0 ? [b, a] : [a, b];
  const name = `${over(a)} או ${over(b)}?`;
  const end = side ? `${over(far)} > ${over(near)}` : `${over(a)} = ${over(b)}`;
  switch (task.by) {
    case "count":
      return [
        { name, text: `שתי הדרכים מחולקות ל${many(a.of)}` },
        { name: "החלקים באותו גודל", text: `אז סופרים: ${far.n} יותר מ-${near.n}` },
        { name: end, text: "יותר חלקים באותו גודל, יותר רחוק" },
      ];
    case "size":
      return [
        { name, text: `בשתיהן יש ${a.n === 1 ? "חלק אחד" : `${a.n} חלקים`}` },
        {
          name: `${one(far.of)} או ${one(near.of)}?`,
          text: "כשמחלקים לפחות חלקים, כל חלק גדול יותר",
        },
        { name: end, text: `כי ${one(far.of)} ${fits(far.of, "גדול", "גדולה")} מ${one(near.of)}` },
      ];
    case "half":
      return [
        { name, text: "מחפשים את החצי של כל דרך" },
        { name: half(a), text: half(b) },
        { name: end, text: "החצי עומד ביניהם" },
      ];
    case "rest": {
      const left = a.of - a.n;
      return [
        { name, text: `לשתיהן ${left === 1 ? "חסר חלק אחד" : `חסרים ${left} חלקים`} עד הסוף` },
        { name: "למי חסר פחות?", text: `${one(far.of)} ${fits(far.of, "קטן", "קטנה")} מ${one(near.of)}` },
        { name: end, text: "מי שחסר לה פחות, רחוקה יותר" },
      ];
    }
    default: {
      const of = a.of % b.of === 0 ? a.of : b.of % a.of === 0 ? b.of : a.of * b.of;
      const to = (f: Fraction) => over({ n: (f.n * of) / f.of, of });
      return [
        { name, text: `${many(a.of)} ו${many(b.of)}: החלקים לא באותו גודל` },
        {
          name: `מעבירים את שתיהן ל${many(of)}`,
          text: [a, b]
            .filter((f) => f.of !== of)
            .map((f) => `${over(f)} = ${to(f)}`)
            .join(", "),
        },
        { name: end, text: side ? `כי ${to(far)} > ${to(near)}` : "שתי דרכים לכתוב אותו מקום" },
      ];
    }
  }
}
