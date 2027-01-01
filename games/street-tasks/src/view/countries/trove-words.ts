import { type Stands, type TroveTask, trove } from "../../logic";
import { SAYS } from "../fractions/say";
import type { Words } from "../fractions/station";
import { ltr } from "../sums";

const { backOf, legs, onMap, sideOf, wayOf } = trove;
type Side = trove.Side;
const TO: Readonly<Record<Side, string>> = { north: "צפונה", south: "דרומה", east: "מזרחה", west: "מערבה" };
const AT: Readonly<Record<Side, string>> = { north: "צפון", south: "דרום", east: "מזרח", west: "מערב" };
const THE: Readonly<Record<Stands, string>> = { flag: "הדגל", tent: "האוהל", sledge: "המזחלת" };
/** "the flag" after a letter that is joined to it: to the flag. */
const to = (thing: Stands) => `ל${THE[thing].slice(1)}`;
const stepsOf = (n: number) => (n === 1 ? "צעד אחד" : `${n} צעדים`);

export const REASONS: Readonly<Record<string, string>> = {
  north: "צפון",
  south: "דרום",
  east: "מזרח",
  west: "מערב",
  turned: "הצפון לא למעלה",
  old: "המפה ישנה",
  large: "המפה גדולה",
};
/** "3 to the north and 1 to the east" */
const told = (way: readonly trove.Leg[]) =>
  way.map(({ side, many }) => `${many}\u00a0${TO[side]}`).join(" ו-");

const asks = (t: TroveTask): Words => {
  const from = THE[t.from];
  switch (t.ask) {
    case "map":
      return { name: "האוצר ב-X. איפה לחפור?", text: "מוצאים במפה את הדגל ואת האוהל, והולכים לשם" };
    case "steps":
      return { name: `מ${from}: ${told(wayOf(t))}`, text: "כל משבצת היא צעד. הולכים לשם וחופרים" };
    case "turned":
      return { name: "האוצר ב-X, אבל המפה מסובבת", text: "מסובבים אותה בראש, עד שהחץ מראה צפונה" };
    case "scale":
      return {
        name: `מ${from} ${onMap(t)} ס״מ ${TO[wayOf(t)[0]?.side ?? "north"]}`,
        text: `כל ס״מ במפה הוא ${t.scale} צעדים בשלג`,
      };
    case "seen":
      return {
        name: "איפה עומדים? שם חופרים",
        text: `${from} בדיוק מ${AT[sideOf(t, t.from)]}, ו${THE[t.and]} בדיוק מ${AT[sideOf(t, t.and)]}`,
      };
  }
};
const DOT = "הנקודה הכחולה במפה מראה איפה עומדים";
const helps = (t: TroveTask): readonly string[] => {
  switch (t.ask) {
    case "map":
      return ["מה הכי קרוב ל-X במפה?", DOT];
    case "steps":
      return ["החץ האדום במצפן מראה את הצפון", DOT];
    case "turned":
      return ["החץ האדום במפה הוא הצפון שלה", DOT];
    case "scale":
      return ["כמה צעדים הולכים בשביל כל ס״מ?", DOT];
    case "seen":
      return [`איפה עומדים, אם ${THE[t.from]} מ${AT[sideOf(t, t.from)]}?`, DOT];
  }
};
function why(s: trove.State): Words {
  const { task: t, hints, solved } = s;
  const help = (hint: string) => (hints ? hint : solved < SAYS ? "הולכים אל התשובה" : "");
  switch (t.ask) {
    case "map":
      return {
        name: `✓ האוצר! לאן הלכנו מ${THE[t.from]}?`,
        text: help("מסתכלים על המצפן. החץ האדום הוא צפון"),
      };
    case "steps":
      return { name: `✓ האוצר! איך חוזרים ${to(t.from)}?`, text: help("מאיפה באנו? איך חוזרים לשם?") };
    case "turned":
      return { name: "✓ האוצר! למה המפה בלבלה?", text: help("משווים את החץ שבמפה למצפן") };
    case "scale":
      return { name: "✓ האוצר! איך מחשבים?", text: help(`בכל ס״מ יש ${t.scale} צעדים`) };
    case "seen":
      return {
        name: `✓ האוצר! ואיפה הוא מ${THE[t.from]}?`,
        text: help(`עכשיו עומדים ליד ${THE[t.from]}, ומסתכלים אלינו`),
      };
  }
}
function unsure(s: trove.State): Words {
  const t = s.task;
  switch (t.ask) {
    case "map":
    case "seen":
      return { name: "מסתכלים שוב על המצפן", text: "החץ האדום שלו מראה את הצפון" };
    case "steps":
      return { name: `כך לא מגיעים ${to(t.from)}`, text: "הולכים את אותה הדרך, רק הפוך" };
    case "turned":
      return { name: "זה לא מה שבלבל", text: "משווים את החץ שבמפה למצפן" };
    case "scale":
      return { name: `זה לא יוצא ${wayOf(t)[0]?.many ?? 0}`, text: `בכל ס״מ יש ${t.scale} צעדים` };
  }
}
function done(t: TroveTask): Words {
  const side = wayOf(t)[0]?.side ?? "north";
  switch (t.ask) {
    case "map":
      return { name: `✓ הלכנו ${TO[side]}`, text: "במפה הזאת הצפון למעלה, והמזרח מימין" };
    case "steps":
      return { name: "✓ בחזרה הכיוונים מתהפכים", text: "צפון מול דרום, מזרח מול מערב" };
    case "turned":
      return { name: "✓ קודם מוצאים את הצפון", text: "ואז אפשר לקרוא כל מפה" };
    case "scale":
      return {
        name: `✓ ${ltr(`${onMap(t)} × ${t.scale} = ${onMap(t) * t.scale}`)}`,
        text: `${stepsOf(onMap(t) * t.scale)} ${TO[side]}`,
      };
    case "seen":
      return {
        name: `✓ ${THE[t.from]} מ${AT[backOf(side)]}, והאוצר מ${AT[side]}`,
        text: "משני כיוונים יודעים בדיוק איפה עומדים",
      };
  }
}
/** Another map, read step by step. */
export function shown(t: TroveTask): readonly Words[] {
  const from = THE[t.from];
  const way = wayOf(t)
    .map(({ side, many }, i) => `${i ? (many === 1 ? "ו" : "ו-") : ""}${stepsOf(many)} ${TO[side]}`)
    .join(" ");
  const dig = `✓ מ${from} ${way}`;
  switch (t.ask) {
    case "map":
      return [
        { name: "האוצר ב-X. איפה לחפור?", text: `מחפשים במפה משהו שרואים גם בשלג: ${from}` },
        { name: `סופרים מ${from} עד ל-X`, text: "כל משבצת במפה היא צעד אחד בשלג" },
        { name: dig, text: "במפה הזאת הצפון למעלה, וכאן חופרים" },
      ];
    case "steps":
      return [
        asks(t),
        { name: "קודם מוצאים את הצפון", text: "החץ האדום במצפן מראה לשם" },
        { name: dig, text: `מתחילים ליד ${from}, סופרים וחופרים` },
      ];
    case "turned":
      return [
        { name: "האוצר ב-X, אבל המפה מסובבת", text: "מחפשים במפה את החץ האדום. שם הצפון שלה" },
        { name: "מסובבים אותה בראש", text: "עד שהחץ שלה מראה כמו החץ במצפן" },
        { name: dig, text: "אחרי שמוצאים את הצפון, קוראים כרגיל" },
      ];
    case "scale": {
      const cm = onMap(t);
      return [
        asks(t),
        { name: ltr(`${cm} × ${t.scale} = ${cm * t.scale}`), text: `כל ס״מ הוא עוד ${t.scale} צעדים` },
        { name: dig, text: "סופרים בשלג וחופרים" },
      ];
    }
    case "seen": {
      const [a, b] = [sideOf(t, t.from), sideOf(t, t.and)];
      const [far, near] = t.from === "sledge" ? ["ממנה", "איתה"] : ["ממנו", "איתו"];
      const stand = (side: Side) => (side === "north" || side === "south" ? "באותו טור" : "באותה שורה");
      return [
        asks(t),
        { name: `${from} מ${AT[a]}, אז אנחנו ${TO[backOf(a)]} ${far}`, text: `ועומדים ${near} ${stand(a)}` },
        { name: `✓ ועם ${THE[t.and]} ${stand(b)}`, text: "איפה שהטור והשורה נפגשים, שם חופרים" },
      ];
    }
  }
}
export function words(s: trove.State): Words {
  const { task, phase, hints, solved, did } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const said = asks(task);
  if (phase === "off" && did.at) {
    const way = legs(did.at, task.hidden).map(({ side }) => TO[side]);
    return { name: said.name, text: hint ?? `כאן אין אוצר. הוא יותר ${way.join(" ו")}` };
  }
  // What is told there belongs to the question, and is always said.
  const always = task.ask === "scale" || task.ask === "seen" || solved < SAYS;
  return { name: said.name, text: hint ?? (always ? said.text : "") };
}
