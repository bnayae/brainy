import { CITIES, type HoursTask, hours, PER_HOUR, SKY } from "../../logic";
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

/** So many hours and so many degrees to a side. */
const SIDE = (far: number) => (far > 0 ? "מזרחה" : "מערבה");
/** Another place, found step by step. */
export function shown(task: HoursTask): readonly Words[] {
  const line = linesOf(task)[rightOf(task)] ?? 0;
  if (task.ask === "clock") {
    const i = rightOf(task);
    const city = CITIES[task.offers[i] ?? "london"].name;
    return [
      { name: asks(task), text: "בכל עיר משווים: שעת השמש מול השעון" },
      {
        name: `${city}: לפי השמש ${say(sunAt(task, line))}`,
        text: `והשעון מראה ${say(hours.clockAt(task, i) ?? 0)}. בודקים גם את האחרות`,
      },
      { name: `✓ ב${city} ההפרש הכי גדול`, text: "השמש לא טועה. ככה בחרו לכוון שם את השעון" },
    ];
  }
  const from = task.ask === "sky" ? hours.noonOf(task) : task.from;
  const far = line - from;
  const long = Math.abs(far) / PER_HOUR;
  const to = task.ask === "sky" ? SKY[task.sky] : task.want;
  const now = task.ask === "sky" ? SKY.noon : task.now;
  return [
    {
      name: asks(task),
      text: task.ask === "sky" ? `מעל ${lineOf(from)} השמש הכי גבוהה. שם צהריים` : "כל שעה היא 15°",
    },
    {
      name: `בין ${say(now)} ל-${say(to)} יש ${hoursOf(long)}`,
      text: far > 0 ? "צריך מאוחר יותר, אז הולכים מזרחה" : "צריך מוקדם יותר, אז הולכים מערבה",
    },
    {
      name: `✓ ${ltr(`${long} × 15° = ${Math.abs(far)}°`)}`,
      text: `${Math.abs(far)}° ${SIDE(far)} מ-${lineOf(from)}. שם עכשיו ${say(to)}`,
    },
  ];
}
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
        text: hints ? "כדור הארץ מסתובב מזרחה. מי רואה את השמש קודם?" : next("הולכים אל התשובה"),
      };
    if (task.ask === "clock")
      return {
        name: `✓ ${city}. ולמה זה קורה?`,
        text: hints ? "השמש לא בוחרת שעון. מי כן?" : next("הולכים אל הסיבה"),
      };
    if (task.level === 1)
      return {
        name: "✓ כמה מעלות בכל שעה?",
        text: hints ? "כמה מעלות יש בסיבוב שלם? וכמה שעות הוא לוקח?" : next("הולכים אל התרגיל שמראה את זה"),
      };
    return {
      name: `✓ ${lineOf(right)}. איך מחשבים?`,
      text: hints ? "כמה שעות יש בדרך? ומוסיפים אותן או מחסירים?" : next("הולכים אל התרגיל שמראה את זה"),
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
    if (task.level === 1) return { name: `✓ ${ltr(`${360} : ${24} = 15`)}`, text: "15° בכל שעה" };
    return {
      name: `✓ ⁦${task.ask === "hour" ? task.now : 0} ${far > 0 ? "+" : "−"} ${Math.abs(far)} : ${15} = ${hour}⁩`,
      text: `${Math.abs(far)}° הם ${hoursOf(long)}`,
    };
  }

  const help =
    task.ask === "sky"
      ? ["החלק הכהה במפה הוא לילה", "השמש נעה ממזרח למערב, אז במזרח השעה כבר מאוחרת יותר"]
      : task.ask === "clock"
        ? ["על המפה כתובה שעת השמש, ועל הלוח מה שהשעון מראה", "בכל עיר משווים: כמה רחוקות שתי השעות זו מזו?"]
        : ["מזרחה השעה מאוחרת יותר, ומערבה מוקדמת יותר", "כל 15° הם שעה. כמה שעות צריך לעבור?"];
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
