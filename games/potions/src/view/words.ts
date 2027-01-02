import { sentence } from "@brainy/language";
import {
  answerOf,
  EVEN,
  GLOW,
  HEATS,
  heatOf,
  isRight,
  type Need,
  type Potion,
  type Side,
  type State,
  sideOf,
  sum,
  type Task,
  type Why,
} from "../logic";
import type { Line } from "./signs";

/** It is always said that this belongs only here. */
export const ONLY_HERE = "רק בחדר של המשחק";

export const NAMES: Record<Potion, { name: string; note: string; words: string[] }> = {
  light: { name: "שיקוי האור", note: "חם או קר, חזק או ארוך", words: ["אור", "זוהר", "חום", "light"] },
  ice: { name: "הקרח החם", note: "גביש שגדל מנקודה אחת", words: ["קרח", "גביש", "חם", "crystal"] },
  colour: { name: "שיקוי הצבע", note: "חומצה, בסיס ומה שנשאר", words: ["צבע", "חומצה", "בסיס", "acid"] },
};
/** What is in the three bottles, and in the cauldron, in letters. */
export const LETTERS: Record<Potion, { bottles: readonly [string, string, string]; pot: string }> = {
  light: { bottles: ["H2O2", "C14H10O4", "C26H18"], pot: "" },
  ice: { bottles: ["CH3COONa", "H2O", ""], pot: "CH3COONa·3H2O" },
  colour: { bottles: ["HCl", "H2O", "NaOH"], pot: "" },
};

/** What the light is for, by what it needs. */
const LONG = ["מערה ארוכה", "לילה שלם בסירה", "שביל ארוך בחושך", "אוהל עד הבוקר"] as const;
const BRIGHT = ["אות שרואים מרחוק", "במה גדולה", "חיפוש בבאר עמוקה", "מגדלור קטן"] as const;
const BOTH = ["ארוחת ערב בחוץ", "מפה שקוראים בדרך", "משחק קלפים באוהל", "תיקון גלגל בלילה"] as const;
const placeOf = (n: Need, i: number) =>
  (n.long > n.bright ? LONG : n.bright > n.long ? BRIGHT : BOTH)[i] ?? "";

const HEAT = ["קר", "פושר", "חם"] as const;
const SIDE: Record<Side, string> = { acid: "חומצה", even: "מים ומלח", base: "בסיס" };
const HUE: Record<Side, string> = { acid: "אדום", even: "ירוק", base: "סגול" };
const HUES = ["אדום", "ירוק", "סגול"] as const;
const MARKS = ["כוכב", "ירח", "שמש"] as const;
/** So many parts, as one says it. */
export const parts = (n: number) => (n === 1 ? "חלק אחד" : n === 2 ? "שני חלקים" : `${n} חלקים`);
const ofKind = (n: number) => SIDE[sideOf(n)];
const times = (n: number) => (n === 1 ? "פעם אחת" : n === 2 ? "פעמיים" : `${n} פעמים`);

/** What is asked about what one saw, the three answers with the right one first, and how it is so. */
export const WHY: Record<
  Why,
  { ask: string; answers: readonly [string, string, string]; so: string; hint: string }
> = {
  gone: {
    ask: "למה האור נגמר?",
    answers: ["החומר שמגיב נגמר", "הוא התקרר", "הבקבוק נסגר"],
    so: "האור בא מהתגובה. אין עוד מה שיגיב, אין אור",
    hint: "חם נגמר מהר. מה עוד נגמר מהר כשחם?",
  },
  fast: {
    ask: "למה חם מאיר חזק יותר?",
    answers: ["החלקיקים נפגשים יותר", "יש בו יותר חומר", "המים צלולים יותר"],
    so: "כשחם החלקיקים זזים מהר, נפגשים יותר, ומגיבים יותר",
    hint: "אותו חומר היה בקר ובחם. מה השתנה?",
  },
  heat: {
    ask: "מה מרגישים ליד הקדרה כשהכול נעשה גביש?",
    answers: ["חום", "קור", "שום דבר"],
    so: "חלקיקים שמסתדרים לגביש משחררים חום. לכן הקרח הזה חם",
    hint: "כדי לפרק גביש משקיעים אנרגיה. מה קורה כשהוא נבנה?",
  },
  melt: {
    ask: "מה יחזיר את הגביש לנוזל?",
    answers: ["לחמם אותו", "לקרר אותו", "לחכות"],
    so: "כשהוא נבנה יצא ממנו חום, וחום מפרק אותו שוב",
    hint: "כשהוא נבנה יצא חום. איך עושים את ההפך?",
  },
  even: {
    ask: "כשהשיקוי ירוק, מה יש בו?",
    answers: ["מים ומלח", "רק חומצה", "רק בסיס"],
    so: "H ו-OH נעשו מים, ומהשאר נהיה מלח",
    hint: "ירוק עומד באמצע הסולם, לא כאן ולא שם",
  },
  rules: {
    ask: "מה קובע את הצבע בסוף?",
    answers: ["מה שנשאר", "מה שנכנס אחרון", "מה שנכנס ראשון"],
    so: "כל זוג שנפגש נעלם מהחשבון. רק מה שנשאר צובע",
    hint: "חלק אחד חומצה וחלק אחד בסיס נעשים מים",
  },
};

/** The points at the sides: what happens to what is too small to see. None of them gives the answer alone. */
export interface Point {
  id: string;
  name: string;
  drawing: Line;
  side: "left" | "right";
  title: string;
  text: string;
  /** What moves in its picture. */
  shows: "meets" | "same" | "cool" | "waits" | "grows" | "orders" | "pairs" | "scale" | "ten" | "names";
}
/** What each of the letters is called, and what it does here. Never how much of it, or what comes after what. */
export const CALLED: Record<Potion, readonly (readonly [of: string, name: string, does: string])[]> = {
  light: [
    ["H2O2", "מימן פראוקסיד", "מגיב"],
    ["C14H10O4", "דיפניל אוקסלט", "מגיב איתו"],
    ["C26H18", "דיפנילאנתרצן", "ממנו יוצא האור"],
  ],
  ice: [
    ["CH3COONa", "נתרן אצטט", "מומס במים"],
    ["H2O", "מים", "מחזיקים אותו"],
    ["CH3COONa·3H2O", "הגביש", "מים כלואים בתוכו"],
  ],
  colour: [
    ["HCl", "חומצה כלורית", "חומצה"],
    ["H2O", "מים", "באמצע הסולם"],
    ["NaOH", "נתרן הידרוקסידי", "בסיס"],
  ],
};
const names = {
  ...({ id: "names", name: "החומרים", drawing: "names", side: "left", shows: "names" } as const),
  title: "איך קוראים להם?",
  text: "בחדר של המשחק בלבד, ולא בבית.",
} satisfies Point;
export const POINTS: Record<Potion, readonly Point[]> = {
  light: [
    names,
    {
      ...{ id: "meets", name: "מפגשים", drawing: "pairs", side: "left", shows: "meets" },
      title: "מאיפה בא האור?",
      text: "שני חומרים נפגשים ומגיבים. כל מפגש נותן ניצוץ אחד, וכשחם נפגשים יותר.",
    },
    {
      ...{ id: "same", name: "כמה אור", drawing: "same_", side: "left", shows: "same" },
      title: "כמה ניצוצות יש בסך הכול?",
      text: "בכל הבקבוקים יש אותה כמות של חומר. אפשר לתת את האור בבת אחת, או לאט.",
    },
    {
      ...{ id: "cool", name: "בלי אש", drawing: "nowarm", side: "right", shows: "cool" },
      title: "מאיר, ולא שורף",
      text: "בנר רוב האנרגיה יוצאת כחום. כאן היא יוצאת כאור, ולכן אפשר להחזיק אותו ביד.",
    },
  ],
  ice: [
    names,
    {
      ...{ id: "waits", name: "מחכים", drawing: "waits", side: "left", shows: "waits" },
      title: "למה הוא עוד נוזל?",
      text: "מומס בו יותר ממה שהמים יכולים להחזיק. חסר רק גביש ראשון, שיראה איך מסתדרים.",
    },
    {
      ...{ id: "grows", name: "הגידול", drawing: "grows", side: "left", shows: "grows" },
      title: "איך גביש גדל?",
      text: "כל חלקיק נצמד לשורה שכבר עומדת. כך הוא מתקדם לכל הכיוונים באותה מהירות.",
    },
    {
      ...{ id: "orders", name: "הסדר", drawing: "orders", side: "right", shows: "orders" },
      title: "מבולגן, ואז מסודר",
      text: "בנוזל החלקיקים זזים לכל עבר. בגביש כל אחד עומד במקום שלו, ומחזיק את שכניו.",
    },
  ],
  colour: [
    names,
    {
      ...{ id: "pairs", name: "זוגות", drawing: "pairs", side: "left", shows: "pairs" },
      title: "מי פוגש את מי?",
      text: "כל H של חומצה פוגש OH אחד של בסיס, ושניהם נעשים מים.",
    },
    {
      ...{ id: "scale", name: "הסולם", drawing: "scale", side: "left", shows: "scale" },
      title: "מה הצבע אומר?",
      text: "אדום הוא חומצה, סגול הוא בסיס. באמצע, במספר 7, עומדים המים.",
    },
    {
      ...{ id: "ten", name: "פי עשרה", drawing: "ten", side: "right", shows: "ten" },
      title: "מה מים עושים לחומצה?",
      text: "הם רק מפזרים אותה. פי 10 מים הם צעד אחד אל האמצע, ולא מעבר לו.",
    },
  ],
};

/** The name of each answer, by its place in the full list. */
export function answers(t: Task): readonly string[] {
  switch (t.ask) {
    case "need":
      return HEAT;
    case "mend":
      return ["חם יותר", "לא לשנות", "קר יותר"];
    case "left":
      return HUES;
    case "last":
    case "meet":
      return MARKS;
    default:
      return t.of.map(String);
  }
}
/** The words under the places on the floor, as they stand. Where a number lies there nothing is said twice. */
export const under = (s: State): readonly string[] => {
  const all = s.why ? WHY[s.why.of].answers : answers(s.task);
  const order = s.why?.order ?? s.task.order;
  return order.map((i) => sentence(all[i] ?? ""));
};

interface Said {
  title: string;
  text: string;
}
const HINTS: Record<Task["ask"], readonly [string, string]> = {
  need: ["מסתכלים על שתי השורות: כמה חזק, וכמה זמן", "חם מאיר חזק ונגמר מהר. קר מאיר חלש ונמשך"],
  mend: ["משווים: מה חסר, חוזק או זמן?", "לחמם מוסיף חוזק ולוקח זמן. לקרר עושה הפוך"],
  half: ["בכל צעד הזמן נחצה", "חוצים פעם אחת לכל צעד, אחד אחרי השני"],
  last: ["הגביש גדל לכל הכיוונים באותה מהירות", "מודדים בעין מהנקודה שנוגעים בה לכל סימן"],
  when: ["סופרים את הרווחים בין הנקודות", "כמה פעימות לקח כל רווח עד הכוכב?"],
  meet: ["שני הגבישים גדלים באותה מהירות", "מחפשים סימן שרחוק משניהם באותה מידה"],
  left: ["מחברים את כל החומצה לחוד, ואת כל הבסיס לחוד", "כל חלק של חומצה נעלם עם חלק אחד של בסיס"],
  hid: ["הצבע אומר מי נשאר בסוף", "אם נשאר משהו, היה ממנו יותר ממה ששפכו מולו"],
  water: ["מים רק מקרבים אל 7", "פי עשרה מים הם צעד אחד. סופרים צעדים"],
};

/** What one makes, what is asked, and under it what one goes by. */
export function said(s: State): Said {
  const { task: t, phase, chosen, hints, why } = s;
  const hint = hints ? (why ? WHY[why.of].hint : HINTS[t.ask][hints - 1]) : undefined;
  if (phase === "opens")
    return {
      title: "חדר השיקויים",
      text: "מכינים שיקויים שנראים כמו קסם, ומגלים איזה מדע עושה אותם. מי שמבין אותו מכין בדיוק מה שצריך.",
    };
  if (phase === "why" && why) {
    const w = WHY[why.of];
    const last = why.tried.at(-1);
    return last === undefined
      ? { title: w.ask, text: hint ?? so(t) }
      : { title: w.ask, text: hint ?? `"${w.answers[last]}"? לא זה. עוד רעיון?` };
  }
  if (phase === "fill" || phase === "done") {
    const known = why && WHY[why.of].so;
    if (phase === "done" && s.badge === "now")
      return {
        title: "התג שלך: מבין בשיקויים",
        text: "הסברת את האור, את הקרח החם ואת הצבע, וכל אחד מהם יצא בדיוק כמו שצריך.",
      };
    if (phase === "done")
      return {
        title: s.shelf.length % 6 ? "עוד בקבוק שלך" : "שישה שיקויים, והמסלול מלא",
        text: known ?? so(t),
      };
    return { title: made(t), text: ready(t) ?? known ?? so(t) };
  }
  if (phase === "off") return { title: "יצא אחרת. רואים למה?", text: off(t, chosen ?? 0) };
  const q = asked(t);
  return phase === "runs" ? { title: q.title, text: runs(t, chosen ?? 0) } : { ...q, text: hint ?? q.text };
}
function asked(t: Task): Said {
  switch (t.ask) {
    case "need":
      return {
        title: `שיקוי אור בשביל ${placeOf(t.need, t.place)}`,
        text: "כמה חם הוא צריך להיות, כדי שיספיק?",
      };
    case "mend":
      return {
        title: `שיקוי אור בשביל ${placeOf(t.need, t.place)}`,
        text: `כשהיה ${HEAT[HEATS.indexOf(t.was)]}, ככה הוא האיר. מה עושים?`,
      };
    case "half":
      return {
        title: "שיקוי אור שמחממים",
        text: `כל צעד חם יותר: חזק פי 2, והזמן נחצה. עכשיו הוא מאיר ${t.from} דקות. וכשמחממים ${t.steps === 1 ? "צעד אחד" : `${t.steps} צעדים`}?`,
      };
    case "last":
      return { title: "הופכים נוזל לקרח חם", text: "נוגעים בו עם גביש קטן, והוא גדל משם. לאן יגיע אחרון?" };
    case "when":
      return {
        title: "הופכים נוזל לקרח חם",
        text: `עד הכוכב הוא גדל ${t.near * t.beats} פעימות, תמיד באותו קצב. כמה עד הירח?`,
      };
    case "meet":
      return { title: "הופכים נוזל לקרח חם", text: "נוגעים בשתי נקודות ביחד. איפה שני הגבישים ייפגשו?" };
    case "left":
      return { title: "שיקוי שמחליף צבע", text: "שופכים לפי הסדר. איזה צבע יהיה בסוף?" };
    case "hid":
      return {
        title: `כמה ${ofKind(t.had)} הייתה כאן קודם?`.replace("בסיס הייתה", "בסיס היה"),
        text: `שפכו פנימה ${parts(Math.abs(t.pour))} של ${ofKind(t.pour)}, ו${
          sideOf(t.had + t.pour) === sideOf(t.had) ? "הצבע עוד" : "עכשיו הוא"
        } ${HUE[sideOf(t.had + t.pour)]}. כמה חלקים יכלו להיות?`,
      };
    case "water":
      return {
        title: "מחלישים שיקוי עם מים",
        text: `הוא ב-${t.from} בסולם. מוסיפים פי 10 מים, ${times(t.times)}. לאן הוא יגיע?`,
      };
  }
}
/** What is poured into the bottle, where what one saw is over or solid. */
function ready(t: Task) {
  if (t.ask === "need" || t.ask === "mend") return "האור הראשון כבר נגמר, אז מכינים שיקוי טרי לבקבוק.";
  if ("touch" in t) return "מחממים אותו עד שהוא שוב נוזל. בבקבוק הוא יקפא מחדש.";
}
/** While one looks on. */
function runs(t: Task, i: number): string {
  const mine = answers(t)[i];
  if (t.ask === "need" || t.ask === "mend") return `${mine}. סופרים חוזק וזמן`;
  if (t.ask === "left") return `שיערת ${mine}. כל זוג שנפגש נעשה מים`;
  if (t.ask === "last" || t.ask === "meet") return `שיערת ${mine}. עוקבים אחרי הקצה`;
  if (t.ask === "hid") return `ואם היו ${mine}?`;
  return `שיערת ${mine}. עכשיו סופרים`;
}
/** Why it came out that way. */
function off(t: Task, i: number): string {
  const mine = answers(t)[i];
  switch (t.ask) {
    case "need": {
      const { bright } = GLOW[HEATS[i] ?? "cold"];
      return bright < t.need.bright
        ? "חלש מדי: כשקר החלקיקים נפגשים מעט."
        : "האור נגמר באמצע: כשחם הכול מגיב מהר, ונגמר.";
    }
    case "mend":
      return GLOW[t.was].bright < t.need.bright
        ? "עדיין חלש מדי. חוזק בא ממפגשים, ומפגשים באים מחום."
        : GLOW[t.was].long < t.need.long
          ? "עדיין נגמר מוקדם. זמן מקבלים כשהחלקיקים איטיים."
          : "הוא כבר הספיק בשתי השורות, אז לא היה מה לשנות.";
    case "half":
      return `${chain(t)}. בכל צעד חוצים את מה שנשאר.`;
    case "last":
      return `הגיע אחרון אל ה${answers(t)[answerOf(t)]}: הוא הכי רחוק מהנקודה שנגענו בה.`;
    case "when":
      return `${t.near * t.beats} פעימות ל-${t.near === 1 ? "רווח אחד" : `${t.near} רווחים`} הן ${t.beats} לכל רווח, ועד הירח יש ${t.far}.`;
    case "meet":
      return `נפגשו ב${answers(t)[answerOf(t)]}: הוא רחוק משתי הנקודות באותה מידה.`;
    case "left":
      return `${balance(t.pours)} ${remains(sum(t.pours))}`;
    case "hid":
      return `אם היו ${mine}, ${remains(Math.sign(t.had) * Number(mine) + t.pour)} זה לא הצבע שראינו.`;
    case "water":
      return `הגיע ל-${t.of[answerOf(t)]}: כל פי 10 מים הם צעד אחד אל ${EVEN}.`;
  }
}
const chain = (t: Extract<Task, { ask: "half" }>) =>
  Array.from({ length: t.steps + 1 }, (_, i) => t.from / 2 ** i).join(", ");
const balance = (p: readonly number[]) => {
  const acid = sum(p.filter((n) => n > 0));
  return `${acid} של חומצה מול ${acid - sum(p)} של בסיס.`;
};
const remains = (n: number) =>
  n
    ? `${Math.abs(n) === 1 ? "נשאר" : "נשארו"} ${parts(Math.abs(n))} של ${ofKind(n)}.`
    : "לא נשאר כלום, והוא ירוק.";
/** What was made, by its name. */
function made(t: Task): string {
  switch (t.ask) {
    case "need":
    case "mend":
      return `יש אור בשביל ${placeOf(t.need, t.place)}`;
    case "half":
      return `נכון, ${t.of[answerOf(t)]} ${t.of[answerOf(t)] === 1 ? "דקה" : "דקות"} של אור חזק`;
    case "last":
      return `נכון, ה${answers(t)[answerOf(t)]}. הקרח החם מוכן`;
    case "when":
      return `נכון, ${t.of[answerOf(t)]} פעימות. הקרח החם מוכן`;
    case "meet":
      return `נכון, ב${answers(t)[answerOf(t)]}. הקרח החם מוכן`;
    case "left":
      return `נכון, ${HUE[sideOf(sum(t.pours))]}`;
    case "hid":
      return `נכון, רק ${t.of[answerOf(t)]} מתאים`;
    case "water":
      return `נכון, ${t.of[answerOf(t)]} בסולם`;
  }
}
/** Why it worked. */
function so(t: Task): string {
  switch (t.ask) {
    case "need":
    case "mend":
      return [
        "קר: מעט מפגשים בכל רגע, ולכן האור נמשך",
        "פושר: לא הכי חזק ולא הכי ארוך, ומספיק לשניהם",
        "חם: הרבה מפגשים בבת אחת, ולכן האור חזק",
      ][HEATS.indexOf(heatOf(t, answerOf(t)))] as string;
    case "half":
      return `${chain(t)}: אותו אור, בפחות זמן`;
    case "last":
      return "הגביש גדל לכל הכיוונים באותה מהירות, אז הרחוק מחכה";
    case "when":
      return `${t.far} רווחים, ${t.beats} פעימות לכל אחד`;
    case "meet":
      return "שניהם גדלו באותה מהירות, אז נפגשו באמצע";
    case "left":
    case "hid":
      return t.ask === "left" ? `${balance(t.pours)} ${remains(sum(t.pours))}` : remains(t.had + t.pour);
    case "water":
      return `${times(t.times)} פי 10 מים, ${t.times === 1 ? "צעד אחד" : `${t.times} צעדים`} אל ${EVEN}`;
  }
}

/** One step of another exercise, which is solved together to the end. */
export interface Step {
  say: string;
  /** How much of it is already shown in its picture: what is asked, how one thinks, and what comes out. */
  shows: 0 | 1 | 2;
}
/** With a full stop, where it doesn't end with a mark of its own. */
const ended = (text: string) => (/[.?]$/.test(text) ? text : `${text}.`);
export function example(t: Task): readonly Step[] {
  const think = HINTS[t.ask];
  const q = asked(t);
  const right = answers(t)[answerOf(t)];
  const more: Partial<Record<Task["ask"], string>> = {
    need:
      t.ask === "need"
        ? HEATS.map((h, i) => `${HEAT[i]}: חזק ${GLOW[h].bright}, זמן ${GLOW[h].long}`).join(". ")
        : "",
    when:
      t.ask === "when" ? `עד הכוכב ${t.near === 1 ? "רווח אחד" : `${t.near} רווחים`}, ועד הירח ${t.far}` : "",
  };
  return [
    { say: `${ended(q.title)} ${ended(q.text)}`, shows: 0 },
    { say: ended(think[0]), shows: 0 },
    { say: ended(more[t.ask] || think[1]), shows: 1 },
    { say: `${right}. ${ended(so(t))}`, shows: 2 },
  ];
}
export const rightOf = (t: Task) => answers(t).filter((_, i) => isRight(t, i));
