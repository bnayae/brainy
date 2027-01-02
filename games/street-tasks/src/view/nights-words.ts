import { type Kind, type Need, type NightsTask, nights } from "../logic";
import { SAYS } from "./fractions/say";
import type { Words } from "./fractions/station";

const { BEST, NIGHTS, partsOf } = nights;
/** What is written under a reason. */
export const REASONS: Readonly<Record<nights.Reason, string>> = {
  seeks: "מחפש אור",
  thirsty: "צמא",
  slow: "קר לו",
  healthy: "בריא יותר",
  "only-light": "רק האור",
  "only-water": "רק המים",
  "only-warm": "רק החום",
  both: "שני דברים",
  "looks-pale": "גבוה וחיוור",
  "looks-dry": "נבול ויבש",
  "looks-small": "קטן וירוק",
  "looks-well": "גבוה וירוק",
  "looks-drowned": "צהוב ורך",
  air: "לשורש חסר אוויר",
  desert: "רגיל למדבר",
  swamp: "רגיל לביצה",
  dark: "חסר לו אור",
  cold: "המים קרים",
  chance: "אחד יכול לטעות",
  faster: "ככה זה מהיר",
  nicer: "ככה זה יפה",
};
const THE: Readonly<Record<Need, string>> = { light: "האור", water: "המים", warm: "החום" };
const ONE: Readonly<Record<Need, string>> = { light: "אור", water: "מים", warm: "חום" };
const WAS: Readonly<Record<Need, string>> = { light: "היה", water: "היו", warm: "היה" };
const KIND: Readonly<Record<Kind, string>> = { leafy: "צמח עם עלים רכים", cactus: "קקטוס", papyrus: "גומא" };
const cups = (n: number) => (n === 1 ? "כוס אחת" : n === 2 ? "שתי כוסות" : `${n} כוסות`);
/** What is under the circles of the last level. */
export const designs = (about: Need): Readonly<Record<string, string>> => ({
  "1:1": "1 מול 1",
  "3:3": "3 מול 3",
  "0:6": about === "warm" ? "6 בקור" : `6 בלי ${ONE[about]}`,
});

const asks = (t: NightsTask): Words => {
  switch (t.ask) {
    case "change":
      return { name: `האם צמח צריך ${ONE[t.about]}?`, text: "מה לקחת מהעציץ הימני?" };
    case "fair":
      return { name: `בודקים רק את ${THE[t.about]}`, text: "מה להחזיר לעציץ הימני, שיהיה הוגן?" };
    case "read":
      return { name: "מה היה חסר לצמח הימני?", text: "השמאלי קיבל הכול. משווים ביניהם" };
    case "dose":
      return { name: "כמה כוסות מים הכי טובות?", text: `זה ${KIND[t.kind]}. מה הניחוש שלך?` };
    case "design":
      return { name: `האם צמח צריך ${ONE[t.about]}?`, text: "כמה עציצים לשים בניסוי?" };
  }
};
const helps = (t: NightsTask): readonly string[] => {
  switch (t.ask) {
    case "change":
      return ["משווים בין שני עציצים. כמה דברים כדאי לשנות?", "ואם משנים שניים, איך יודעים מי מהם השפיע?"];
    case "fair":
      return ["מתחת לעציץ רואים מה חסר לו", "על מה שואלים? רק זה צריך להישאר שונה"];
    case "read":
      return ["משווים גובה, צבע, והאם הוא עומד זקוף", "מה קורה לצמח בלי אור? בלי מים? ובקור?"];
    case "dose":
      return [
        t.kind === "cactus"
          ? "קקטוס אוגר מים בגזע"
          : t.kind === "papyrus"
            ? "גומא גדל על שפת הנהר"
            : "גם לשורשים צריך להגיע אוויר",
        "אחרי הלילות משווים: מי הכי גבוה וירוק?",
      ];
    case "design":
      return ["עם מה נשווה את הצמחים?", "ומה אם אחד מהם היה חולה עוד קודם?"];
  }
};
const SEEN: Readonly<Record<Need, string>> = {
  light: "הוא גבוה וחיוור",
  water: "הוא נבול",
  warm: "הוא כמעט לא גדל",
};
function off(t: NightsTask, offer: string): Words {
  switch (t.ask) {
    case "change":
      return partsOf(offer).length > 1
        ? { name: "שינינו שני דברים", text: "ואי אפשר לדעת מי מהם גרם לזה" }
        : { name: `בדקנו ${ONE[offer as Need]}, ולא ${ONE[t.about]}`, text: `השאלה היא על ${THE[t.about]}` };
    case "fair":
      return offer === t.about
        ? {
            name: `עכשיו ${THE[t.about]} ${t.about === "water" ? "שווים" : "שווה"} בשניהם`,
            text: "ואז לא בודקים אותו בכלל",
          }
        : { name: `${ONE[offer as Need]} כבר ${WAS[offer as Need]} לו`, text: "ועדיין חסרים לו שני דברים" };
    case "read":
      return {
        name: `בלי ${ONE[offer as Need]} הוא היה נראה אחרת`,
        text: offer === "light" ? "גבוה וחיוור" : offer === "water" ? "נבול ויבש" : "ירוק, אבל קטן",
      };
    case "dose":
      return +offer < BEST[t.kind]
        ? { name: `${cups(+offer)} זה עוד מעט מדי`, text: "מי מהם הכי גבוה וירוק?" }
        : { name: `${cups(+offer)} זה כבר יותר מדי`, text: "מי מהם הכי גבוה וירוק?" };
    case "design":
      return offer === "1:1"
        ? { name: "דווקא זה שקיבל הכול נבל", text: "אולי הוא סתם היה חולה?" }
        : { name: "אין עם מה להשוות", text: "צריך גם עציצים שקיבלו הכול" };
  }
}
function why({ task: t, hints, solved }: nights.State): Words {
  const go = hints || solved < SAYS ? "הולכים אל התשובה" : "";
  switch (t.ask) {
    case "change":
      return {
        name: t.about === "warm" ? `✓ בקור ${SEEN.warm}` : `✓ בלי ${ONE[t.about]} ${SEEN[t.about]}`,
        text: "מה זה אומר עליו?",
      };
    case "fair":
      return { name: "✓ עכשיו הניסוי הוגן", text: "מה שונה בין העציצים?" };
    case "read":
      return { name: `✓ חסר לו ${ONE[t.lost]}`, text: "איך רואים את זה?" };
    case "dose":
      return t.kind === "leafy"
        ? { name: "✓ שתי כוסות. ומה קרה עם 3?", text: "הוא מצהיב ונופל. למה?" }
        : { name: `✓ ${cups(BEST[t.kind])}. למה דווקא ככה?`, text: `זה ${KIND[t.kind]}` };
    case "design":
      return { name: "✓ אחד נבל, ושניים גדלו", text: go && "למה טוב שיש כמה מכל סוג?" };
  }
}
/** What is so about the reason that isn't the right one. */
function unsure({ task: t, reasons, chosen }: nights.State): Words {
  const r = reasons?.all[chosen ?? -1] as nights.Reason | undefined;
  switch (t.ask) {
    case "change": {
      if (r === "healthy")
        return {
          name: "הוא לא בריא יותר",
          text: t.about === "light" ? "הוא גבוה, אבל חלש וחיוור" : "משווים אותו לשמאלי",
        };
      const has: Need = r === "thirsty" ? "water" : r === "seeks" ? "light" : "warm";
      return { name: `${ONE[has]} דווקא ${WAS[has]} לו`, text: "מסתכלים מה חסר לו" };
    }
    case "fair":
      return r === "both"
        ? { name: "עכשיו חסר לו רק דבר אחד", text: "הסימן האדום מראה מה" }
        : { name: `${ONE[t.also]} כבר יש לשניהם`, text: "הסימן האדום מראה מה חסר" };
    case "read":
      return { name: `הוא לא ${REASONS[r ?? "both"]}`, text: "מסתכלים עליו שוב, ומשווים" };
    case "dose":
      return r === "dark"
        ? { name: "אור היה לכולם", text: "רק המים היו שונים" }
        : r === "cold"
          ? { name: "המים היו אותם מים", text: "רק הכמות הייתה שונה" }
          : {
              name: `זה ${KIND[t.kind]}`,
              text: t.kind === "cactus" ? "הוא אוגר מים בגזע" : "הוא גדל על שפת הנהר",
            };
    case "design":
      return { name: "הצמחים גדלים באותו קצב", text: "מה היה קורה עם צמח אחד, אם הוא חולה?" };
  }
}
function done(t: NightsTask): Words {
  switch (t.ask) {
    case "change":
      return t.about === "light"
        ? { name: "✓ בחושך הוא נמתח אל האור", text: "הוא גבוה, אבל חלש" }
        : t.about === "water"
          ? { name: "✓ המים מחזיקים אותו זקוף", text: "בלעדיהם הגבעול והעלים נופלים" }
          : { name: "✓ בקור צמחים גדלים לאט", text: "לכן הרבה מהם מחכים לאביב" };
    case "fair":
      return { name: "✓ משנים רק דבר אחד", text: "ואז יודעים מה גרם לתוצאה" };
    case "read":
      return {
        name: `✓ ${REASONS[`looks-${({ light: "pale", water: "dry", warm: "small" } as const)[t.lost]}`]}`,
        text: `כך נראה צמח שחסר לו ${ONE[t.lost]}`,
      };
    case "dose":
      return t.kind === "leafy"
        ? { name: "✓ יותר זה לא תמיד טוב יותר", text: "באדמה רטובה מדי אין אוויר לשורשים" }
        : {
            name: "✓ לכל צמח הכמות שלו",
            text: t.kind === "cactus" ? "קקטוס אוגר מים בגזע" : "גומא גדל על שפת הנהר",
          };
    case "design":
      return { name: "✓ חוזרים על ניסוי כמה פעמים", text: "כי מקרה אחד יכול להטעות" };
  }
}
const ONLY: Readonly<Record<Need, string>> = {
  light: "רק האור השתנה, אז בגללו",
  water: "רק המים השתנו, אז בגללם",
  warm: "רק החום השתנה, אז בגללו",
};
const LACKS = { light: "pale", water: "dry", warm: "small" } as const;
/** Another one, tried step by step. */
export function shown(t: NightsTask): readonly Words[] {
  switch (t.ask) {
    case "change":
      return [
        { name: `האם צמח צריך ${ONE[t.about]}?`, text: "שני עציצים זהים, ומשנים רק דבר אחד" },
        { name: `לוקחים רק את ${THE[t.about]}`, text: "אחרי שבעה לילות משווים בין השניים" },
        {
          name: t.about === "warm" ? `✓ בקור ${SEEN.warm}` : `✓ בלי ${ONE[t.about]} ${SEEN[t.about]}`,
          text: ONLY[t.about],
        },
      ];
    case "fair":
      return [
        { name: `בודקים רק את ${THE[t.about]}`, text: `אבל לימני חסר ${ONE[t.about]}, וגם ${ONE[t.also]}` },
        { name: `מחזירים לו את ${THE[t.also]}`, text: `עכשיו ההבדל היחיד הוא ${THE[t.about]}` },
        { name: "✓ עכשיו הניסוי הוגן", text: "אם הם גדלים אחרת, יודעים ממה" },
      ];
    case "read":
      return [
        { name: "מה היה חסר לצמח הימני?", text: "משווים אותו לשמאלי, שקיבל הכול" },
        { name: `הוא ${REASONS[`looks-${LACKS[t.lost]}`]}`, text: "כל דבר שחסר משאיר סימן אחר" },
        {
          name: `✓ חסר לו ${ONE[t.lost]}`,
          text: `כך נראה צמח שגדל ${t.lost === "warm" ? "בקור" : `בלי ${ONE[t.lost]}`}`,
        },
      ];
    case "dose":
      return [
        { name: "כמה כוסות מים הכי טובות?", text: `זה ${KIND[t.kind]}. מנסים כמה כמויות` },
        { name: "משווים אחרי שבעה לילות", text: "מי הכי גבוה וירוק? מי נבול או מצהיב?" },
        { name: `✓ ${cups(BEST[t.kind])}`, text: done(t).text },
      ];
    case "design":
      return [
        { name: `האם צמח צריך ${ONE[t.about]}?`, text: "שמים גם כאלה שקיבלו הכול, כדי להשוות" },
        { name: "אחד נבל, אף שקיבל הכול", text: "הוא היה חולה עוד קודם. זה קורה במקרה" },
        { name: "✓ אבל יש עוד אחד כמוהו", text: "והוא גדל יפה. לכן לא סומכים רק על אחד" },
      ];
  }
}
/** While the nights go by there is only something to look at. */
export const PASSING: Words = {
  name: `עוברים ${NIGHTS === 7 ? "שבעה" : NIGHTS} לילות`,
  text: "מסתכלים מה קורה לצמחים",
};
/** `picked`: what was chosen last. */
export function words(s: nights.State, picked: string | null): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const said = phase === "off" && picked ? off(task, picked) : asks(task);
  return { name: said.name, text: helps(task)[hints - 1] ?? said.text };
}
