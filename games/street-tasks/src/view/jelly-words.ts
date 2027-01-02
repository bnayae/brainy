import { type Glow, INTRO, type Light, type PointId } from "../logic";

/** Every link that is spoken of: its name, and what it is made of before it joins the others. */
export const LINKS: Readonly<Record<string, readonly [name: string, formula: string]>> = {
  A: ["אלנין", "C3H7NO2"],
  R: ["ארגינין", "C6H14N4O2"],
  N: ["אספרגין", "C4H8N2O3"],
  D: ["חומצה אספרטית", "C4H7NO4"],
  C: ["ציסטאין", "C3H7NO2S"],
  E: ["חומצה גלוטמית", "C5H9NO4"],
  Q: ["גלוטמין", "C5H10N2O3"],
  G: ["גליצין", "C2H5NO2"],
  H: ["היסטידין", "C6H9N3O2"],
  I: ["איזולאוצין", "C6H13NO2"],
  L: ["לאוצין", "C6H13NO2"],
  K: ["ליזין", "C6H14N2O2"],
  M: ["מתיונין", "C5H11NO2S"],
  F: ["פנילאלנין", "C9H11NO2"],
  P: ["פרולין", "C5H9NO2"],
  S: ["סרין", "C3H7NO3"],
  T: ["תראונין", "C4H9NO3"],
  W: ["טריפטופן", "C11H12N2O2"],
  Y: ["טירוזין", "C9H11NO3"],
  V: ["ואלין", "C5H11NO2"],
};
export const nameOf = (link = "") => LINKS[link]?.[0] ?? "";
export const LIGHT: Readonly<Record<Light, string>> = {
  green: "ירוק",
  blue: "כחול",
  cyan: "תכלת",
  faint: "חלש",
};
type Said = { name: string; text: string };

/** `first`: the letters of the first link, as they are written this time. */
const steps = (first: string): readonly Said[] => [
  { name: "מדוזה שמאירה בירוק", text: "איך היא יודעת להאיר?" },
  { name: "בכל תא שלה יש DNA", text: "הוראות בנייה, כתובות ב-4 אותיות" },
  { name: "כל 3 אותיות מביאות חרוז", text: `${first} מביאה את החרוז סרין` },
  { name: "הרבה חרוזים יחד הם חלבון", text: "בחלבון הזה יש 238, והוא מאיר" },
];
const HELP = {
  intro: ["ממשיכים עם החץ, בקצב שלך", "אפשר גם לחזור צעד אחורה", `אחרי ${INTRO} צעדים בונים את האור`],
  free: ["יש 64 שלשות, ולכל אחת יש תפקיד", "3 מהן אומרות עצור", "רק מעט חרוזים יודעים להאיר כאן"],
} as const;
/** What a point says. What it shows is on the glass. */
function pointWords(glow: Glow, point: PointId): Said {
  const { page, seen } = glow.state;
  const { goal, wanted } = glow;
  switch (point) {
    case "dna":
      return page
        ? { name: "4 אותיות, 4 חומרים", text: "כל אות היא חומר אחר" }
        : { name: "מה זה DNA?", text: "הוראות בנייה שיש בכל תא" };
    case "chain":
      return { name: "מה זה חלבון?", text: "שרשרת של חרוזים: חומצות אמינו" };
    case "light":
      return page
        ? { name: "יש עוד צבעים?", text: "צהוב ממקום אחר בשרשרת, ואדום מאלמוגים" }
        : { name: "למה הוא מאיר?", text: "לחרוז באמצע יש טבעת. בלעדיה אין אור" };
    case "place":
      return { name: "איזה חרוז קובע את הצבע?", text: "החרוז שבאמצע. אותו מחליפים" };
    case "colour":
      return {
        name: "איזה חרוז מביא איזה צבע?",
        text: goal ? `מחפשים את החרוז של ה${LIGHT[goal.light]}` : "שלושה חרוזים, שלושה צבעים",
      };
    case "letters":
      return {
        name: "אילו אותיות מביאות אותו?",
        // Who knows the link already reads its letters. Who doesn't finds it in the clue before.
        text:
          goal && seen.includes("colour")
            ? `קוראים מה כתוב ליד ${nameOf(wanted)}`
            : "מוצאים את החרוז, וקוראים את האותיות",
      };
  }
}
/** What came of the letters. */
function testedWords({ state, goal }: Glow): Said | null {
  const { tested, part } = state;
  if (!tested) return null;
  const { three, link, light, kind } = tested;
  const brings = `${three} מביאה ${nameOf(link)}`;
  const shines = light ? LIGHT[light] : "";
  switch (kind) {
    case "stop":
      return { name: `${three} אומרת עצור`, text: "השרשרת נגמרת לפני החרוז שמאיר" };
    case "dark":
      // This one has a ring too, and it isn't of the kind that gives light.
      return {
        name: brings,
        text: link === "P" ? "הטבעת שלו אחרת, ולכן אין אור" : "אין לו טבעת, ולכן אין אור",
      };
    case "faint":
      return { name: brings, text: "יש לו טבעת, אבל האור חלש מאוד" };
    case "same":
      return { name: brings, text: `${shines}, אבל באותיות שכבר היו` };
    case "other":
      return {
        name: brings,
        text: part === "free" || !goal ? `והאור ${shines}` : `האור ${shines}, ומחפשים ${LIGHT[goal.light]}`,
      };
    case "goal":
      return goal?.not
        ? { name: `${three} במקום ${goal.not}: אותו אור`, text: `שתיהן מביאות ${nameOf(link)}` }
        : { name: `יש אור ${shines}!`, text: brings };
  }
}
/** What is said now, and under it what one does next or what there is to know about it. `here`: the circle one stands in. */
export function jellyWords(glow: Glow, here = -1): Said {
  const { state, next, links, task, goal, middle } = glow;
  const { tried, hints, letters, part, point, fresh } = state;
  if (point) return pointWords(glow, point);
  const help = (all: readonly string[]) => all[hints - 1];
  if (part === "intro") {
    const now = steps(task.links[0]?.letters ?? "")[state.step] ?? { name: "", text: "" };
    return { ...now, text: help(HELP.intro) ?? now.text };
  }
  if (next) {
    const wrong = tried.at(-1);
    const more = help([
      "חלבון הוא שרשרת של חרוזים: חומצות אמינו",
      "קוראים את ה-DNA בשלשות, והסדר חשוב",
      "אותן אותיות בסדר אחר בונות חרוז אחר",
    ]);
    const mine = task.links[links.length];
    return {
      name: `החרוז הבא: ${nameOf(glow.linkOf(next.letters))}`,
      text:
        more ??
        (wrong
          ? `${wrong} מביאה ${nameOf(glow.linkOf(wrong))}. הסדר חשוב`
          : letters
            ? `האותיות שלו: ${mine?.letters}`
            : `3 אותיות מביאות חרוז: ${mine?.letters}`),
    };
  }
  if (part === "lit")
    return {
      name: "9 אותיות, ויש אור ירוק",
      text:
        help([
          `אלה 3 מתוך ${task.whole} החרוזים של החלבון`,
          "מאירים על החלבון במנורה, והוא מאיר בחזרה",
          "ממשיכים עם החץ אל האתגר",
        ]) ?? "ועכשיו אתגר: לשנות את הצבע",
    };
  const said = fresh ? null : testedWords(glow);
  const more = goal
    ? help([
        // The help shows the way, and never the answer itself.
        "הרמזים מחכים בצדדים, מימין",
        `קודם מוצאים איזה חרוז מאיר ב${LIGHT[goal.light]}`,
        "אחר כך קוראים אילו אותיות מביאות אותו",
      ])
    : help(HELP.free);
  if (said) return { ...said, text: more ?? said.text };
  const doing =
    here === 3 && !state.tested
      ? `בודקים מה ${middle} מביאה`
      : !state.tested
        ? "כל לחיצה מחליפה את האות"
        : goal && glow.nextPoint
          ? "הרמזים מחכים בצדדים"
          : "מחליפים אותיות, ובודקים במנורה";
  return {
    name: goal
      ? goal.not
        ? `האתגר: ${LIGHT[goal.light]} באותיות אחרות`
        : `האתגר: אור ${LIGHT[goal.light]}`
      : "עכשיו מנסים מה שרוצים",
    text: more ?? doing,
  };
}
