import { CITIES, type HoursTask, hours, SKY } from "../../logic";
import { SAYS } from "../fractions/say";
import type { Words } from "../fractions/station";
import { ltr } from "../sums";

const { sunAt, linesOf, rightOf } = hours;
/** An hour is one thing, also inside Hebrew. */
const say = (hour: number) => ltr(hours.say(hour));
/** A longitude as it is written on a map. 180 is both. */
export const lineOf = (lon: number) => {
  const at = ((((lon + 180) % 360) + 360) % 360) - 180;
  const deg = Math.round(Math.abs(at));
  return deg === 0 || deg === 180 ? `${deg}°` : `${deg}° ${at > 0 ? "מזרח" : "מערב"}`;
};
/** The same for what is written in a circle: under it stands to which side it is. */
export const degOf = (lon: number) => lineOf(lon).split(" ") as [deg: string, side?: string];
const ASKS = {
  rise: "איפה השמש זורחת עכשיו?",
  noon: "איפה עכשיו צהריים?",
  set: "איפה השמש שוקעת עכשיו?",
  midnight: "איפה עכשיו חצות?",
} as const;
const SEEN = { rise: "השמש זורחת", noon: "צהריים", set: "השמש שוקעת", midnight: "חצות" } as const;
/** What one sees in the sky at an hour. */
const skyAt = (hour: number) => {
  const at = (Object.keys(SKY) as (keyof typeof SKY)[]).find((k) => SKY[k] === hour);
  return at ? SEEN[at] : hour > 6 && hour < 18 ? "יום" : "לילה";
};
const hoursOf = (n: number) => (n === 1 ? "שעה אחת" : n === 2 ? "שעתיים" : `${n} שעות`);
export const REASONS: Readonly<Record<string, string>> = {
  later: "מאוחרת יותר",
  same: "אותה שעה",
  earlier: "מוקדמת יותר",
  chosen: "כל ארץ בוחרת",
  broken: "השעון טועה",
  fast: "השמש ממהרת",
};

const asks = (t: HoursTask) =>
  t.ask === "sky"
    ? ASKS[t.sky]
    : t.ask === "hour"
      ? `ב-${lineOf(t.from)} ${say(t.now)}. איפה ${say(t.want)}?`
      : "איפה השעון הכי רחוק מהשמש?";

export function words(s: hours.State, here: number): Words {
  const { task, phase, did, hints, solved } = s;
  const next = (text: string) => (solved < SAYS ? text : "");
  const lines = linesOf(task);
  const right = lines[rightOf(task)] ?? 0;
  const hour = task.ask === "sky" ? SKY[task.sky] : task.ask === "hour" ? task.want : 0;
  const far = task.ask === "hour" ? right - task.from : 0;
  const long = Math.abs(far) / 15;
  const city = task.ask === "clock" ? CITIES[task.offers[rightOf(task)] ?? "london"].name : "";

  if (phase === "why") {
    if (task.ask === "sky")
      return {
        name: "✓ ומזרחה משם, איזו שעה?",
        text: hints ? "כדור הארץ מסתובב מזרחה, ולכן במזרח השמש זורחת קודם" : next("הולכים אל התשובה"),
      };
    if (task.ask === "clock")
      return {
        name: `✓ ${city}. ולמה זה קורה?`,
        text: hints ? "השמש לא בוחרת שעון. מי כן?" : next("הולכים אל הסיבה"),
      };
    if (task.level === 1)
      return {
        name: "✓ כמה מעלות בכל שעה?",
        text: hints ? "סיבוב שלם הוא 360°, והוא לוקח 24 שעות" : next("הולכים אל התרגיל שמראה את זה"),
      };
    return {
      name: `✓ ${lineOf(right)}. איך מחשבים?`,
      text: hints
        ? `כל 15° הם שעה. ${far > 0 ? "מזרחה מוסיפים" : "מערבה מחסירים"}`
        : next("הולכים אל התרגיל שמראה את זה"),
    };
  }
  if (phase === "unsure") {
    if (task.ask === "sky")
      return { name: "השמש מגיעה קודם אל המזרח", text: "אז במזרח כבר עבר יותר זמן מהזריחה" };
    if (task.ask === "clock") return { name: "השעון בסדר, וגם השמש", text: "מישהו החליט איזו שעה להראות שם" };
    if (task.level === 1) return { name: "זה לא יוצא 15°", text: "סיבוב שלם הוא 360°, ב-24 שעות" };
    return {
      name: `זה לא יוצא ${say(hour)}`,
      text: `15° בכל שעה, ו${far > 0 ? "מזרחה מוסיפים" : "מערבה מחסירים"}`,
    };
  }
  if (phase === "done") {
    if (task.ask === "sky") return { name: "✓ מזרחה השעה מאוחרת יותר", text: "ומערבה היא מוקדמת יותר" };
    if (task.ask === "clock")
      return { name: "✓ כל ארץ בוחרת את השעון שלה", text: "לפי השעון שם, השמש זורחת מאוחר יותר" };
    if (task.level === 1) return { name: `✓ ${ltr("360 : 24 = 15")}`, text: "15° בכל שעה" };
    return {
      name: `✓ ⁦${task.ask === "hour" ? task.now : 0} ${far > 0 ? "+" : "−"} ${Math.abs(far)}:15 = ${hour}⁩`,
      text: `${Math.abs(far)}° הם ${hoursOf(long)}`,
    };
  }

  const help =
    task.ask === "sky"
      ? [
          "החלק הכהה במפה הוא לילה",
          "השמש נעה ממזרח למערב, אז במזרח השעה כבר מאוחרת יותר",
          `עומדים על ${lineOf(right)}`,
        ]
      : task.ask === "clock"
        ? [
            "על המפה כתובה שעת השמש, ועל הלוח מה שהשעון מראה",
            "בכל עיר משווים: כמה רחוקות שתי השעות זו מזו?",
            `ב${city} הן הכי רחוקות`,
          ]
        : [
            far > 0 ? "מזרחה השעה מאוחרת יותר" : "מערבה השעה מוקדמת יותר",
            "כל 45° הם 3 שעות, וכל 15° הם שעה",
            `${hoursOf(long)} הן ${Math.abs(far)}°, אז ${lineOf(right)}`,
          ];
  const hint = help[hints - 1];
  const stands = lines[here];
  if (phase === "off" && did.pick !== null) {
    const lon = lines[did.pick] ?? 0;
    if (task.ask === "clock") {
      const off = Math.round(hours.offBy(task, did.pick) * 4) / 4;
      return {
        name: off < 0.5 ? "שם השעון כמעט כמו השמש" : "שם זה רחוק, אבל יש רחוק יותר",
        text: hint ?? "הולכים אל עיר אחרת ומשווים",
      };
    }
    const there = sunAt(task, lon);
    return {
      name: `שם עכשיו ${say(there)}${task.ask === "sky" ? `, ${skyAt(there)}` : ""}`,
      text:
        hint ??
        (task.ask === "sky"
          ? "הולכים אל קו אחר"
          : task.ask === "hour" && lon > task.from
            ? "הלכנו מזרחה, ושם השעה מאוחרת יותר"
            : "הלכנו מערבה, ושם השעה מוקדמת יותר"),
    };
  }
  if (stands !== undefined && !did.tried.includes(here)) {
    if (task.ask === "sky")
      return {
        name: asks(task),
        text: hint ?? `${lineOf(stands)}: ${say(sunAt(task, stands))}, ${skyAt(sunAt(task, stands))}`,
      };
    if (task.ask === "clock")
      return {
        name: asks(task),
        text: hint ?? `השמש: ${say(sunAt(task, stands))}, השעון: ${say(hours.clockAt(task, here) ?? 0)}`,
      };
  }
  return {
    name: asks(task),
    text:
      hint ??
      next(
        task.ask === "clock"
          ? "עומדים ליד כל עיר ומשווים את השעון לשמש"
          : task.ask === "sky"
            ? "הולכים לאורך המפה ורואים מה השעה בכל קו"
            : "לפי השמש. הולכים אל הקו המתאים",
      ),
  };
}
