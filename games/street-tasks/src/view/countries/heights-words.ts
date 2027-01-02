import { type HeightsTask, heights, type Unlike } from "../../logic";
import { SAYS } from "../fractions/say";
import type { Words } from "../fractions/station";
import { ltr } from "../sums";

const { rightOf, threeOf } = heights;
export const NAMES = ["א", "ב"] as const;
export const REASONS: Readonly<Record<string, string>> = {
  level: "אותו גובה",
  path: "שביל",
  river: "נהר",
  dense: "קווים צפופים",
  wide: "קווים רחוקים",
  long: "דרך ארוכה",
  even: "אותם רווחים",
  color: "אותם צבעים",
  flag: "אותו דגל",
  count: "סופרים קווים",
  broad: "לפי הרוחב",
  paper: "לפי הדף",
};
/** Said after a reason that doesn't show it. */
const NOT: Readonly<Record<string, string>> = {
  path: "שביל עולה ויורד, והקו לא",
  river: "נהר יורד כל הזמן, והקו לא",
  wide: "רווח גדול הוא עלייה מתונה",
  long: "בדרך ארוכה עולים לאט",
  color: "הצבע מראה גובה, לא כמה תלול",
  flag: "גם דרך מתונה מגיעה לדגל",
  broad: "גם גבעה נמוכה יכולה להיות רחבה",
  paper: "גם הר ענק נכנס בדף קטן",
};
const peaks = (n: number) => (n === 1 ? "פסגה אחת" : n === 2 ? "שתי פסגות" : `${n} פסגות`);

const asks = (t: HeightsTask): Words => {
  switch (t.ask) {
    case "shape":
      return { name: "איזו מפה היא של האי הזה?", text: "כל קו במפה עובר בגובה אחד. הולכים אל המפה" };
    case "steep":
      return { name: "באיזו דרך העלייה תלולה יותר?", text: "שתי הדרכים עולות אל אותו דגל" };
    case "climb":
      return { name: "באיזה גובה עומד הדגל?", text: `מקו לקו עולים ${t.metres} מטר. החוף הוא 0` };
    case "sea":
      return { name: `הים עולה ${t.up * t.metres} מטר. כמה איים?`, text: `מקו לקו עולים ${t.metres} מטר` };
    case "side":
      return { name: "איך האי הזה נראה מהצד?", text: "המפה מראה אותו מלמעלה. הולכים אל הציור" };
  }
};
const helps = (t: HeightsTask): readonly string[] => {
  switch (t.ask) {
    case "shape":
      return ["כמה פסגות יש לאי?", "ובאיזה צד הוא תלול? שם הקווים צפופים"];
    case "steep":
      return ["בשתי הדרכים חוצים אותם קווים", "כמה הולכים בכל דרך מקו לקו?"];
    case "climb":
      return ["מתחילים מהחוף וסופרים קווים", `כל קו שעוברים הוא עוד ${t.metres} מטר`];
    case "sea":
      return ["כמה קווים הים יכסה?", "מחפשים את הטבעות שהמים לא יגיעו אליהן"];
    case "side":
      return ["כמה קבוצות של טבעות יש במפה?", "ובאיזו קבוצה יש יותר טבעות?"];
  }
};
function why(s: heights.State): Words {
  const { task: t, hints, solved } = s;
  const help = (hint: string, next = "הולכים אל התשובה") => (hints ? hint : solved < SAYS ? next : "");
  const sum = "הולכים אל התרגיל שמראה את זה";
  switch (t.ask) {
    case "shape":
      return { name: "✓ זאת המפה. מה כל קו בה?", text: help("הולכים על קו בלי לעלות ובלי לרדת") };
    case "steep":
      return rightOf(t) === 1
        ? { name: "✓ אותו דבר. איך רואים במפה?", text: help("מסתכלים על הרווחים בין הקווים") }
        : {
            name: `✓ דרך ${NAMES[rightOf(t) / 2]}. איך רואים במפה?`,
            text: help("מסתכלים על הרווחים בין הקווים"),
          };
    case "climb":
      return {
        name: `✓ ${t.line * t.metres} מטר. איך מחשבים?`,
        text: help("כמה קווים עברנו? וכמה עולים בכל אחד?", sum),
      };
    case "sea":
      return {
        name: `✓ ${rightOf(t) ? `${rightOf(t) + 1} איים` : "אי אחד"}. כמה קווים הים כיסה?`,
        text: help(`כל ${t.metres} מטר הם קו אחד`, sum),
      };
    case "side":
      return { name: "✓ נכון. ואיך יודעים מה גבוה?", text: help("מה קורה במפה כשמטפסים?") };
  }
}
function unsure(s: heights.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  switch (t.ask) {
    case "climb":
      return {
        name: `זה לא יוצא ${t.line * t.metres}`,
        text: `עולים ${t.metres} מטר, ${t.line} פעמים`,
      };
    case "sea":
      return { name: `זה לא יוצא ${t.up}`, text: `כל ${t.metres} מטר הם קו אחד` };
    case "shape":
      return { name: NOT[reason] ?? "", text: "הולכים על קו בלי לעלות ובלי לרדת" };
    case "steep":
      return { name: NOT[reason] ?? "", text: "מסתכלים על הרווחים בין הקווים" };
    case "side":
      return { name: NOT[reason] ?? "", text: "מה קורה במפה כשמטפסים?" };
  }
}
function done(t: HeightsTask): Words {
  switch (t.ask) {
    case "shape":
      return { name: "✓ כל קו הוא גובה אחד", text: "כשהים עולה, החוף עובר בדיוק על הקו" };
    case "steep":
      return rightOf(t) === 1
        ? { name: "✓ אותם רווחים, אותה עלייה", text: "הדרכים ארוכות באותה מידה" }
        : { name: "✓ קווים צפופים, עלייה תלולה", text: "עולים לאותו גובה בדרך קצרה יותר" };
    case "climb":
      return {
        name: `✓ ${ltr(`${t.line} × ${t.metres} = ${t.line * t.metres}`)}`,
        text: "ככה יודעים כמה גבוה בלי לטפס",
      };
    case "sea":
      return {
        name: `✓ ${ltr(`${t.up * t.metres} : ${t.metres} = ${t.up}`)}`,
        text: "מה שמעל הקו הזה נשאר יבש",
      };
    case "side":
      return { name: "✓ כל קו הוא עוד מדרגה", text: "ככה רואים הר שלם מתוך דף שטוח" };
  }
}
/** What the other island has that this one doesn't. */
const UNLIKE: Readonly<Record<Exclude<Unlike, "tops">, Words>> = {
  high: { name: "שם הפסגה הגבוהה בצד השני", text: "יותר טבעות, יותר גבוה" },
  steep: { name: "שם הצד התלול הוא בצד השני", text: "בצד תלול הקווים צפופים" },
};
function off(s: heights.State): Words {
  const { task: t, did } = s;
  const pick = did.pick ?? 0;
  switch (t.ask) {
    case "shape":
    case "side": {
      const one = threeOf(t)[pick];
      const what = one?.unlike ?? "tops";
      return what === "tops"
        ? {
            name: `שם יש ${peaks(one?.tops.length ?? 1)}`,
            text: t.ask === "shape" ? "כמה פסגות יש לאי שלנו?" : "כמה קבוצות של טבעות יש במפה?",
          }
        : UNLIKE[what];
    }
    case "steep":
      return pick === 1
        ? { name: "הדרכים לא תלולות באותה מידה", text: "האי עומד. באיזה צד עולים מהר?" }
        : {
            name: `בדרך ${NAMES[pick / 2]} לא עולים מהר יותר`,
            text: "האי עומד. משווים בין שני הצדדים",
          };
    case "climb":
      return {
        name: `הדגל לא בגובה ${t.offers[pick]} מטר`,
        text: `סופרים קווים. כל אחד הוא ${t.metres} מטר`,
      };
    case "sea":
      return { name: "הים עלה. סופרים מה נשאר", text: "הולכים אל המספר של האיים היבשים" };
  }
}
/** Another island, step by step. */
export function shown(t: HeightsTask): readonly Words[] {
  const right = rightOf(t);
  switch (t.ask) {
    case "shape":
      return [
        { name: `לאי הזה יש ${peaks(t.tops.length)}`, text: "במפה, כל פסגה היא קבוצה של טבעות" },
        { name: "האי שוקע אל תוך המפה", text: "בצד התלול הקווים קרובים זה לזה" },
        { name: "✓ כל קו הוא גובה אחד", text: "הים עולה, והחוף עובר בדיוק על הקו" },
      ];
    case "steep":
      return [
        { name: "איזו דרך תלולה יותר, א או ב?", text: "שתיהן עולות לאותו דגל" },
        {
          name: "מודדים כמה הולכים מקו לקו",
          text: right === 1 ? "בשתיהן הרווחים שווים" : `בדרך ${NAMES[right / 2]} הקווים צפופים יותר`,
        },
        done(t),
      ];
    case "climb":
      return [
        asks(t),
        {
          name: `סופרים קווים: ${Array.from({ length: t.line }, (_, i) => i + 1).join(", ")}`,
          text: "מתחילים מהחוף, והוא עצמו 0",
        },
        done(t),
      ];
    case "sea":
      return [
        asks(t),
        { name: ltr(`${t.up * t.metres} : ${t.metres} = ${t.up}`), text: `אז הים יעלה עד קו ${t.up}` },
        { name: right ? `✓ נשארו ${right + 1} איים` : "✓ נשאר אי אחד", text: "מה שגבוה מהקו הזה נשאר יבש" },
      ];
    case "side":
      return [
        { name: "איך האי הזה נראה מהצד?", text: `סופרים קבוצות של טבעות: ${peaks(t.tops.length)}` },
        { name: "איפה יש יותר טבעות?", text: "כל טבעת היא עוד מדרגה למעלה" },
        { name: "✓ והנה הוא עומד", text: "יותר טבעות, יותר גבוה. צפופות, תלול" },
      ];
  }
}
export function words(s: heights.State): Words {
  const { task, phase, hints, solved } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const said = phase === "off" ? off(s) : asks(task);
  // How much a line is belongs to the question, and is always said.
  const always = phase === "off" || task.ask === "climb" || task.ask === "sea" || solved < SAYS;
  return { name: said.name, text: hint ?? (always ? said.text : "") };
}
