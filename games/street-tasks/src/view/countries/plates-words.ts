import { LANDS, MOVES, type Move, type PlatesTask, plates, SHORES, SPOTS } from "../../logic";
import { SAYS } from "../fractions/say";
import type { Words } from "../fractions/station";
import { ltr } from "../sums";

const { comesTo, rightOf } = plates;
export const LETTERS = ["א", "ב", "ג"] as const;
export const REASONS: Readonly<Record<string, string>> = {
  folds: "הקרקע התקפלה",
  snow: "נערם שלג",
  wind: "הרוח ערמה",
  gap: "סלע לוהט",
  rain: "מי גשם",
  digs: "חול",
  slides: "לא נדחפו למעלה",
  old: "ההר נשחק",
  car: "מכונית עברה",
  heavy: "הוא כבד יותר",
  wet: "הוא רטוב",
  low: "הוא נמוך",
  melts: "נמס עמוק למטה",
  sun: "השמש חיממה",
  high: "ההר גבוה",
  edge: "קצה של לוח",
  beach: "יש שם ים",
  hot: "חם שם",
};
/** Said after a reason that doesn't show it. */
const NOT: Readonly<Record<string, string>> = {
  snow: "שלג רק מכסה את ההר",
  wind: "רוח בונה גבעות חול, לא סלע",
  rain: "הגשם מגיע רק אחר כך",
  digs: "הרווח נפתח עד עמוק למטה",
  old: "כאן אף פעם לא היה הר",
  car: "השבר עובר בתוך הסלע",
  wet: "גם יבשה נרטבת ולא צוללת",
  low: "הוא נמוך כי הוא כבד",
  sun: "השמש לא ממיסה סלע",
  high: "ההר גדל רק אחרי שהסלע עלה",
  beach: "גם במיאמי יש ים, ושם שקט",
  hot: "חום של אוויר לא מזיז לוחות",
};
/** What is asked about a place, what its plates do, and what one knows of it in the end. */
const TOLD: Readonly<Record<keyof typeof LANDS, readonly [asks: string, goes: string, knows: string]>> = {
  himalaya: ["איך נולדו ההימלאיה?", "הודו נדחפת אל אסיה", "הודו עדיין דוחפת, וההימלאיה עוד גדלים"],
  alps: ["איך נולדו האלפים?", "אפריקה נדחפת אל אירופה", "האלפים עלו כשאפריקה דחפה את אירופה"],
  zagros: ["איך נולדו הרי הזגרוס?", "ערב נדחפת אל איראן", "הרי הזגרוס באיראן עוד גדלים"],
  iceland: ["איך נפתח הבקע באיסלנד?", "אמריקה ואירופה מתרחקות", "באיסלנד אפשר ללכת בין שני הלוחות"],
  africa: ["איך נפתח הבקע באפריקה?", "מזרח אפריקה מתרחקת", "בעוד מיליוני שנים אולי יהיה שם ים"],
  redSea: ["איך נפתח ים סוף?", "ערב מתרחקת מאפריקה", "ים סוף התחיל כבקע, והוא עוד מתרחב"],
  california: [
    "איך נשבר הכביש בקליפורניה?",
    "קליפורניה: לוח מחליק ליד לוח",
    "בקליפורניה עובר שבר כזה, ארוך מאוד",
  ],
  turkey: ["איך נשבר הכביש בטורקיה?", "טורקיה: לוח מחליק ליד לוח", "בטורקיה הם נתקעים, קופצים, והאדמה רועדת"],
  deadSea: ["איך נשבר השביל בים המלח?", "ים המלח: לוח מחליק ליד לוח", "גם ים המלח נמצא על שבר כזה"],
};
const yearsOf = (n: number) => (n < 11 ? `${n} שנים` : `${n} שנה`);

const asks = (t: PlatesTask): Words => {
  switch (t.ask) {
    case "make":
      return { name: TOLD[t.land][0], text: "לאן זזו הלוחות? הולכים ומזיזים אותם" };
    case "comes":
      return { name: TOLD[t.land][1], text: "מה יקרה לקרקע? הולכים אל התשובה" };
    case "sinks":
      return { name: `${SHORES[t.shore]}: ים נדחף אל יבשה`, text: "אין מקום לשניהם. איזה לוח יצלול?" };
    case "fire":
      return { name: `${SHORES[t.shore]}: איפה יעלה הר געש?`, text: "לוח הים צולל מתחת ליבשה" };
    case "years":
      return {
        name: `הלוח זז ${t.speed} ס״מ בשנה`,
        text:
          t.years === undefined
            ? `כמה שנים ייקח לו לזוז ${t.far} ס״מ?`
            : `כמה ס״מ הוא יזוז ב-${yearsOf(t.years)}?`,
      };
    case "quakes":
      return { name: "איפה האדמה רועדת יותר?", text: "כל משולש אדום במפה הוא הר געש" };
  }
};
const MOVED: Readonly<Record<Move, string>> = {
  apart: "מתרחקים",
  together: "נדחפים זה אל זה",
  aside: "מחליקים זה ליד זה",
};
const COMES: Readonly<Record<Move, string>> = { apart: "בקע", together: "הר", aside: "שבר" };
export const unders = { MOVED: { ...MOVED, together: "מתקרבים", aside: "מחליקים" }, COMES };
const helps = (t: PlatesTask): readonly string[] => {
  switch (t.ask) {
    case "make":
      return ["אפשר לנסות. הקרקע חוזרת למקום", "שמים שתי ידיים זו ליד זו, ומזיזים כמו הלוחות"];
    case "comes": {
      const { moves } = LANDS[t.land];
      return [
        "החצים מראים לאן כל לוח זז",
        moves === "together"
          ? "הקרקע נדחסת. לאן היא יכולה ללכת?"
          : moves === "apart"
            ? "מה נשאר באמצע כשהם מתרחקים?"
            : "מה קורה לכביש שעובר על שניהם?",
      ];
    }
    case "sinks":
      return ["בשכבות רואים סלע כהה וסלע בהיר", "מה שוקע בקלות, משהו קל או משהו כבד?"];
    case "fire":
      return ["מסתכלים לאן הולך לוח הים", "עמוק מתחת ליבשה חם מאוד"];
    case "years":
      return [
        `כל שנה הוא זז עוד ${t.speed} ס״מ`,
        t.years === undefined
          ? `כמה פעמים ${t.speed} נכנס ב-${t.far}?`
          : "זה אותו מספר שוב ושוב. איך סופרים מהר?",
      ];
    case "quakes":
      return ["הרי הגעש מסתדרים בשורות", "איזו עיר קרובה לשורה כזאת?"];
  }
};
function why(s: plates.State): Words {
  const { task: t, hints, solved } = s;
  const help = (hint: string, next = "הולכים אל התשובה") => (hints ? hint : solved < SAYS ? next : "");
  switch (t.ask) {
    case "make":
    case "comes": {
      const { moves } = LANDS[t.land];
      return moves === "together"
        ? { name: "✓ נולד הר. ממה הוא עשוי?", text: help("מסתכלים על השכבות בחתך") }
        : moves === "apart"
          ? { name: "✓ נפתח בקע. מה ממלא אותו?", text: help("מסתכלים מה עולה מלמטה") }
          : { name: "✓ הכביש נשבר. למה אין שם הר?", text: help("לאן כל לוח זז?") };
    }
    case "sinks":
      return { name: "✓ לוח הים צולל. למה דווקא הוא?", text: help("משווים בין הסלע הכהה לבהיר") };
    case "fire":
      return { name: "✓ ליד החוף. מאיפה הסלע הלוהט?", text: help("עוקבים אחרי הצינור בתוך ההר") };
    case "years":
      return {
        name: `✓ ${comesTo(t)}. איך מחשבים?`,
        text: help(
          t.years === undefined
            ? `כמה פעמים ${t.speed} נכנס ב-${t.far}?`
            : `כל שנה מוסיפה עוד ${t.speed} ס״מ`,
          "הולכים אל התרגיל שמראה את זה",
        ),
      };
    case "quakes":
      return {
        name: `✓ ${SPOTS[t.spots[rightOf(t)] ?? "tokyo"].name}. מה מיוחד שם?`,
        text: help("מה מציירים הרי הגעש?"),
      };
  }
}
function unsure(s: plates.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  const name = NOT[reason] ?? "";
  switch (t.ask) {
    case "make":
    case "comes":
      return { name, text: "מסתכלים מה קרה לשכבות של הקרקע" };
    case "sinks":
      return { name, text: "משווים בין הסלע הכהה לבהיר" };
    case "fire":
      return { name, text: "עוקבים אחרי הצינור בתוך ההר" };
    case "years":
      return { name: `זה לא יוצא ${comesTo(t)}`, text: `בכל שנה עוד ${t.speed} ס״מ` };
    case "quakes":
      return { name, text: "מסתכלים איפה יש שורות של הרי געש" };
  }
}
function done(t: PlatesTask): Words {
  switch (t.ask) {
    case "make":
    case "comes": {
      const { moves } = LANDS[t.land];
      const name = {
        together: "✓ השכבות התקפלו ועלו",
        apart: "✓ סלע לוהט עולה וממלא",
        aside: "✓ הם החליקו, והקרקע נקרעה",
      }[moves];
      return { name, text: TOLD[t.land][2] };
    }
    case "sinks":
      return { name: "✓ הסלע של הים כבד יותר", text: "עמוק למטה הוא מתחמם, ומעליו נולדים הרי געש" };
    case "fire":
      return { name: "✓ סלע שנמס למטה עולה למעלה", text: `לכן יש הרי געש ב${SHORES[t.shore]}` };
    case "years":
      return {
        name: `✓ ${ltr(
          t.years === undefined
            ? `${t.far} : ${t.speed} = ${comesTo(t)}`
            : `${t.speed} × ${t.years} = ${comesTo(t)}`,
        )}`,
        text: "לוחות זזים לאט, בערך כמו שציפורניים גדלות",
      };
    case "quakes":
      return { name: "✓ בקצוות הלוחות זזים ורועדים", text: "סביב האוקיינוס השקט הם יוצרים טבעת של אש" };
  }
}
const SEEN: Readonly<Record<Move, string>> = {
  apart: "נפתח בקע, ועולה סלע לוהט",
  together: "הקרקע התקפלה, ועלה הר",
  aside: "הכביש נשבר לשניים",
};
const WANTS: Readonly<Record<Move, string>> = {
  apart: "אנחנו מחפשים רווח שנפתח. מנסים תנועה אחרת",
  together: "אנחנו מחפשים הר. מנסים תנועה אחרת",
  aside: "אנחנו מחפשים כביש שבור. מנסים תנועה אחרת",
};
const WHEN: Readonly<Record<Move, string>> = {
  apart: "בקע נפתח כשהם מתרחקים",
  together: "הר נולד כשהם נדחפים",
  aside: "כביש נשבר כשהם מחליקים",
};
function off(s: plates.State): Words {
  const { task: t, did } = s;
  const pick = did.pick ?? 0;
  const move = MOVES[pick] ?? "apart";
  switch (t.ask) {
    case "make":
      return { name: SEEN[move], text: WANTS[LANDS[t.land].moves] };
    case "comes":
      return { name: WHEN[move], text: "מסתכלים על החצים. לאן הלוחות זזים כאן?" };
    case "sinks":
      return pick === 1
        ? { name: "הם נדחפים, ואין מקום לשניהם", text: "אחד מהם חייב לרדת. הולכים אליו" }
        : { name: "הסלע של היבשה קל, והוא נשאר", text: "משווים בין הסלע הכהה לבהיר" };
    case "fire":
      return pick === 0
        ? { name: "שם הלוח רק מתחיל לצלול", text: "הסלע נמס רק כשעמוק וחם" }
        : { name: "לשם הלוח הצולל לא מגיע", text: "מחפשים מקום מעל הלוח הצולל" };
    case "years": {
      const n = t.offers[pick] ?? 0;
      return t.years === undefined
        ? {
            name: `ב-${yearsOf(n)} הוא יזוז ${n * t.speed} ס״מ`,
            text: `צריך ${t.far} ס״מ. הולכים אל מספר אחר`,
          }
        : { name: `זה לא ${n} ס״מ`, text: `בכל שנה עוד ${t.speed} ס״מ, ויש ${yearsOf(t.years)}` };
    }
    case "quakes":
      return {
        name: `ב${SPOTS[t.spots[pick] ?? "perth"].name} האדמה כמעט לא זזה`,
        text: "מחפשים מקום על שורה של הרי געש",
      };
  }
}
/** What the plates do there, and what comes of it, as one sees it in an example. */
const GOES: Readonly<Record<Move, Words>> = {
  together: { name: "שתי היבשות נדחפות זו אל זו", text: "שתיהן קלות, ואף אחת לא צוללת" },
  apart: { name: "כל לוח הולך לצד שלו", text: "באמצע נפתח רווח, עד הסלע הלוהט בעומק" },
  aside: { name: "הם מחליקים זה ליד זה", text: "מה שעומד על שניהם נמשך לשני צדדים" },
};
const MADE: Readonly<Record<Move, string>> = {
  together: "✓ הקרקע התקפלה, ונולד הר",
  apart: "✓ נפתח בקע, וסלע לוהט עולה",
  aside: "✓ הכביש נשבר לשניים",
};
/** Other plates, step by step. */
export function shown(t: PlatesTask): readonly Words[] {
  switch (t.ask) {
    case "make":
    case "comes": {
      const { moves } = LANDS[t.land];
      return [
        { name: TOLD[t.land][t.ask === "make" ? 0 : 1], text: "חושבים מה קורה לקרקע שעל הלוחות" },
        GOES[moves],
        { name: MADE[moves], text: TOLD[t.land][2] },
      ];
    }
    case "years": {
      const n = comesTo(t);
      const two = `אחרי שנה ${t.speed} ס״מ, אחרי שנתיים ${t.speed * 2}`;
      return t.years === undefined
        ? [
            asks(t),
            { name: two, text: `כמה פעמים ${t.speed} נכנס ב-${t.far}?` },
            { name: `✓ ${ltr(`${t.far} : ${t.speed} = ${n}`)}`, text: `אז זה לוקח ${yearsOf(n)}` },
          ]
        : [
            asks(t),
            { name: two, text: `וכך ${t.years} פעמים` },
            { name: `✓ ${ltr(`${t.years} × ${t.speed} = ${n}`)}`, text: `הוא זז ${n} ס״מ` },
          ];
    }
    case "quakes":
      return [
        asks(t),
        { name: "מחפשים שורות של הרי געש", text: "שם נפגשים הקצוות של הלוחות" },
        {
          name: `✓ ${SPOTS[t.spots[rightOf(t)] ?? "tokyo"].name} נמצאת על שורה כזאת`,
          text: "הלוחות זזים שם, והאדמה רועדת",
        },
      ];
    // These two are shown with other plates, as their own always come out the same (logic/plates.ts).
    default:
      return [];
  }
}
export function words(s: plates.State): Words {
  const { task, phase, hints, solved } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const said = phase === "off" ? off(s) : asks(task);
  // Only the first question says all of it in its name.
  const always = phase === "off" || (task.ask !== "make" && task.ask !== "quakes") || solved < SAYS;
  return { name: said.name, text: hint ?? (always ? said.text : "") };
}
