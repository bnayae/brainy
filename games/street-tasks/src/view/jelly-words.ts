import { buildOf, type Glow } from "../logic";

/** Every link that is spoken of: its name, and what it is made of before it joins the others. */
export const LINKS: Readonly<Record<string, readonly [name: string, formula: string]>> = {
  S: ["סרין", "C3H7NO3"],
  Y: ["טירוזין", "C9H11NO3"],
  G: ["גליצין", "C2H5NO2"],
  H: ["היסטידין", "C6H9N3O2"],
  F: ["פנילאלנין", "C9H11NO2"],
  L: ["לאוצין", "C6H13NO2"],
  I: ["איזולאוצין", "C6H13NO2"],
  W: ["טריפטופן", "C11H12N2O2"],
  V: ["ואלין", "C5H11NO2"],
};
const nameOf = (link = "") => LINKS[link]?.[0] ?? "";
const LIGHT = { green: "אור ירוק", blue: "אור כחול" } as const;

/** What is said now, and under it what one does next or what there is to know about it. */
export function jellyWords({ state, next, light, links, task }: Glow): { name: string; text: string } {
  const { tried, last, hints, letters } = state;
  if (next) {
    const help = [
      "חלבון הוא שרשרת של חרוזים: חומצות אמינו",
      "קוראים את ה-DNA בשלשות, והסדר חשוב",
      `מחפשים את העיגול שכתוב בו ${next.letters}, בסדר הזה`,
    ][hints - 1];
    const wrong = tried.at(-1);
    return {
      name: `החרוז הבא: ${nameOf(buildOf(next.letters))}`,
      text:
        help ??
        (wrong
          ? `${wrong} בונה ${nameOf(buildOf(wrong))}. הסדר חשוב`
          : letters
            ? `האותיות שלו: ${next.letters}`
            : `3 אותיות בונות חרוז: ${next.letters}`),
    };
  }
  const help = [
    `אלה 3 מתוך ${task.whole} החרוזים של החלבון`,
    "החרוז האמצעי קובע את הצבע",
    "מאירים על החלבון במנורה, והוא מאיר בחזרה",
  ][hints - 1];
  const shines = light ? LIGHT[light] : "";
  if (!last) return { name: `9 אותיות, ויש ${shines}`, text: help ?? "עומדים על אות ומחליפים אותה" };
  const at = Math.floor(last.at / 3);
  const now = nameOf(links[at]);
  if (last.same)
    return {
      name: `${last.to} במקום ${last.from}: אותו אור`,
      text: help ?? `גם ${letters.slice(at * 3, at * 3 + 3)} בונה ${now}`,
    };
  return {
    name: `${last.to} במקום ${last.from}: ${shines}`,
    text: help ?? (light === "green" ? `שוב ${now}, כמו במדוזה` : `נולד חרוז אחר: ${now}`),
  };
}
