import { farOf, straightOf } from "@brainy/world/town/plays";
import { PLACES, type SizesTask, sizes, TOWNS } from "../../logic";
import { SAYS } from "../fractions/say";
import type { Words } from "../fractions/station";
import { ltr } from "../sums";

const { largerOf, looks, ratioOf, rightOf, timesAt } = sizes;
export const REASONS: Readonly<Record<string, string>> = {
  ends: "היא נמתחה",
  ice: "הקרח נמס",
  old: "היא ישנה",
  far: "רחוק מ-0°",
  near: "קרוב ל-0°",
  cold: "קר שם",
  globe: "בגלובוס הוא ישר",
  wind: "הרוח עוזרת",
  hills: "עוקפים הרים",
  line: "אותו קו אורך",
  close: "קרובות מאוד",
  land: "אין ים באמצע",
};
/** Said after a reason that doesn't show it. */
const NOT: Readonly<Record<string, string>> = {
  ice: "גם בלי קרח המפה נראית ככה",
  old: "גם במפה חדשה זה ככה",
  near: "שם היא בגודל האמיתי",
  cold: "המפה לא יודעת איפה קר",
  wind: "גם בלי רוח הוא קצר יותר",
  hills: "גם בלי הרים הוא קצר יותר",
  close: "הן רחוקות אלפי קילומטרים",
  land: "גם מעל ים המרחק אותו מרחק",
};
/** In round numbers, as the shapes of the map aren't more exact. */
export const km = (n: number) => `${(Math.round(n / 100) * 100).toLocaleString("en")} ק״מ`;
/** How long both ways are. */
export const waysOf = (t: Extract<SizesTask, { ask: "way" }>) => {
  const [a, b] = [TOWNS[t.from], TOWNS[t.to]].map(({ lon, lat }) => [lon, lat] as [number, number]) as [
    [number, number],
    [number, number],
  ];
  return { round: farOf(a, b), straight: straightOf(a, b) };
};
/** A latitude as it is written on a map. */
export const latOf = (lat: number) => (lat < 0 ? `${-lat}° דרום` : `${lat}°`);

const asks = (t: SizesTask): Words => {
  switch (t.ask) {
    case "larger":
      return { name: "מי באמת גדולה יותר?", text: "מסתכלים על המפה והולכים אל התשובה" };
    case "where":
      return {
        name: `איפה ${PLACES[t.land].name} תיראה הכי גדולה?`,
        text: "הולכים אל קו רוחב, והיא זזה אליו",
      };
    case "times":
      return {
        name: "פי כמה המפה הגדילה את האריח?",
        text: `על ${t.lat}° הכול נמתח פי ${timesAt(t.lat)} לרוחב ופי ${timesAt(t.lat)} לגובה`,
      };
    case "real":
      return {
        name: `רואים ${looks(t)} אריחים. כמה באמת?`,
        text: `על ${t.lat}° כל אריח נראה כמו ${timesAt(t.lat) ** 2}`,
      };
    case "way":
      return {
        name: `מ${TOWNS[t.from].name} ל${TOWNS[t.to].name}, מה קצר יותר?`,
        text: "הקו הישר או הקו הצהוב? הולכים אל התשובה",
      };
  }
};
const helps = (t: SizesTask): readonly string[] => {
  switch (t.ask) {
    case "larger":
      return ["קו המשווה הוא הקו הכתום. שם הגודל נכון", "מי מהן רחוקה ממנו? אותה המפה מתחה יותר"];
    case "where":
      return ["קו המשווה הוא הקו הכתום. שם הגודל נכון", "מה קורה לגודל ככל שמתרחקים ממנו?"];
    case "times":
      return ["האריח הקטן הוא בגודל האמיתי", "כמה נכנסים בשורה אחת? וכמה שורות יש?"];
    case "real":
      return ["כמה אריחים רואים במקום כל אחד אמיתי?", "מחלקים את כל מה שרואים לקבוצות כאלה"];
    case "way":
      return ["כדור הארץ עגול, והמפה שטוחה", "איפה היה עובר חוט מתוח על גלובוס?"];
  }
};

function why(s: sizes.State): Words {
  const { task: t, hints, solved } = s;
  const help = (hint: string, next: string) => (hints ? hint : solved < SAYS ? next : "");
  const go = "הולכים אל הסיבה";
  const sum = "הולכים אל התרגיל שמראה את זה";
  switch (t.ask) {
    case "larger": {
      const one = largerOf(t.two);
      return {
        name: one ? `✓ ${PLACES[one].name}. ולמה המפה מטעה?` : "✓ הן כמעט שוות. למה המפה מטעה?",
        text: help("במפה אין רווחים. איך סגרו אותם?", "ככה נראה גלובוס שקילפו"),
      };
    }
    case "where":
      return {
        name: `✓ ${latOf(t.offers[rightOf(t)] ?? 0)}. מה מותח אותה שם?`,
        text: help("ב-0° היא בגודל האמיתי", go),
      };
    case "times":
      return {
        name: `✓ ${looks(t)}. איך מחשבים?`,
        text: help("כמה שורות יש? וכמה אריחים בכל שורה?", sum),
      };
    case "real":
      return {
        name: `✓ ${t.wide * t.high}. איך מחשבים?`,
        text: help("איך יודעים כמה קבוצות שוות יש?", sum),
      };
    case "way":
      return rightOf(t) === 1
        ? { name: "✓ זו אותה דרך. למה?", text: help("על איזה קו אורך נמצאת כל עיר?", go) }
        : { name: "✓ הקו הצהוב. איך זה יכול להיות?", text: help("מותחים חוט על גלובוס בין שתי הערים", go) };
  }
}
function unsure(s: sizes.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  const says = {
    larger: "מסתכלים על הרווחים בין הרצועות",
    where: "מה קורה כשמתרחקים מהקו הכתום?",
    way: rightOf(t) === 1 ? "מסתכלים על קווי האורך במפה" : "חושבים על חוט מתוח על גלובוס",
  };
  if (t.ask === "times")
    return {
      name: `זה לא יוצא ${looks(t)}`,
      text: `סופרים ${timesAt(t.lat)} שורות, ובכל אחת ${timesAt(t.lat)}`,
    };
  if (t.ask === "real")
    return { name: `זה לא יוצא ${t.wide * t.high}`, text: `כל ${timesAt(t.lat) ** 2} שרואים הם אחד אמיתי` };
  return { name: NOT[reason] ?? "", text: says[t.ask] };
}
function done(t: SizesTask): Words {
  switch (t.ask) {
    case "larger": {
      const one = largerOf(t.two);
      const times = Math.round(ratioOf(t.two));
      const [a, b] = one === t.two[0] ? t.two : [t.two[1], t.two[0]];
      return {
        name: "✓ סגרו רווחים, והקצוות נמתחו",
        text:
          one && times > 1
            ? `${PLACES[a].name} גדולה בערך פי ${times} מ${PLACES[b].name}`
            : "על קו המשווה הגודל נשאר נכון",
      };
    }
    case "where":
      return { name: "✓ ככל שמתרחקים, נמתחים יותר", text: "גם צפונה וגם דרומה" };
    case "times": {
      const k = timesAt(t.lat);
      return { name: `✓ ${ltr(`${k} × ${k} = ${k * k}`)}`, text: "כי הוא נמתח גם לרוחב וגם לגובה" };
    }
    case "real":
      return {
        name: `✓ ${ltr(`${looks(t)} : ${timesAt(t.lat) ** 2} = ${t.wide * t.high}`)}`,
        text: "על קו המשווה רואים את הגודל האמיתי",
      };
    case "way":
      return rightOf(t) === 1
        ? { name: "✓ לאורך קו אורך ישר הוא ישר", text: "גם במפה וגם בגלובוס" }
        : { name: "✓ על הגלובוס זו הדרך הישרה", text: "המפה השטוחה עיקמה אותה" };
  }
}
function off(s: sizes.State): Words {
  const { task: t, did } = s;
  const pick = did.pick ?? 0;
  switch (t.ask) {
    case "larger":
      return { name: "הנה שתיהן על אותו קו", text: "עכשיו הגודל אמיתי. הולכים אל התשובה" };
    case "where": {
      const lat = t.offers[pick] ?? 0;
      return lat === 0
        ? { name: "על קו המשווה היא לא נמתחת", text: "הולכים אל קו אחר" }
        : { name: `על ${latOf(lat)} היא נמתחת קצת`, text: "יש קו שמותח אותה יותר" };
    }
    case "times": {
      const n = t.offers[pick] ?? 0;
      return n < looks(t)
        ? { name: `שמנו ${n}, ונשאר מקום`, text: "סופרים את המשבצות והולכים אל מספר אחר" }
        : { name: `נכנסים פחות מ-${n}`, text: "סופרים את המשבצות והולכים אל מספר אחר" };
    }
    case "real": {
      const n = t.offers[pick] ?? 0;
      return {
        name: `${n} אריחים היו נראים כמו ${n * timesAt(t.lat) ** 2}`,
        text: `ורואים ${looks(t)}. הולכים אל מספר אחר`,
      };
    }
    case "way": {
      const { round, straight } = waysOf(t);
      return rightOf(t) === 1
        ? { name: "שני הקווים נופלים זה על זה", text: `${km(round)} בשניהם` }
        : { name: "מדדנו את שני הקווים", text: `הצהוב ${km(round)}, והישר ${km(straight)}` };
    }
  }
}
/** Another place on the map, step by step. */
export function shown(t: SizesTask): readonly Words[] {
  switch (t.ask) {
    case "larger": {
      const one = largerOf(t.two);
      const moves = sizes.movesOf(t.two);
      const stays = t.two[0] === moves ? t.two[1] : t.two[0];
      const times = Math.round(ratioOf(t.two));
      return [
        {
          name: `${PLACES[t.two[0]].name} או ${PLACES[t.two[1]].name}?`,
          text: "המפה מותחת את מה שרחוק מקו המשווה",
        },
        {
          name: `מזיזים את ${PLACES[moves].name}`,
          text: `אל הקו של ${PLACES[stays].name}. עכשיו שתיהן באותה מתיחה`,
        },
        one
          ? {
              name: `✓ ${PLACES[one].name} גדולה יותר`,
              text: times > 1 ? `בערך פי ${times}` : "ההפרש קטן, ורואים אותו רק כאן",
            }
          : { name: "✓ הן כמעט שוות", text: "המפה רק הראתה אותן אחרת" },
      ];
    }
    case "where": {
      const lat = t.offers[rightOf(t)] ?? 0;
      return [
        { name: asks(t).name, text: "משווים כמה כל קו רחוק מ-0°" },
        { name: `שמים אותה על ${latOf(lat)}`, text: "זה הקו הכי רחוק מ-0° מבין השלושה" },
        { name: "✓ כאן היא הכי מתוחה", text: "רק המרחק קובע, צפונה או דרומה" },
      ];
    }
    case "times": {
      const k = timesAt(t.lat);
      return [
        asks(t),
        { name: `בשורה אחת נכנסים ${k}`, text: `ויש ${k} שורות` },
        { name: `✓ ${ltr(`${k} × ${k} = ${k * k}`)}`, text: "כי הוא נמתח גם לרוחב וגם לגובה" },
      ];
    }
    case "real": {
      const k = timesAt(t.lat) ** 2;
      return [
        asks(t),
        { name: `מחלקים לקבוצות של ${k}`, text: "כל קבוצה היא אריח אחד אמיתי" },
        {
          name: `✓ ${ltr(`${looks(t)} : ${k} = ${t.wide * t.high}`)}`,
          text: "ועל קו המשווה רואים אותם באמת",
        },
      ];
    }
    case "way": {
      const { round, straight } = waysOf(t);
      const name = `מ${TOWNS[t.from].name} ל${TOWNS[t.to].name}`;
      return rightOf(t) === 1
        ? [
            { name, text: "חושבים על חוט מתוח ביניהן על גלובוס" },
            { name: "החוט עובר בדיוק על קו אורך", text: "גם במפה קו אורך הוא קו ישר" },
            { name: "✓ שני הקווים הם אותה דרך", text: "בודקים איפה החוט עובר, ואז משווים" },
          ]
        : [
            { name, text: "חושבים על חוט מתוח ביניהן על גלובוס" },
            { name: "החוט עולה לכיוון הקוטב", text: `הצהוב ${km(round)}, והישר ${km(straight)}` },
            { name: "✓ הקו הצהוב קצר יותר", text: "הוא ישר על הגלובוס, והמפה עיקמה אותו" },
          ];
    }
  }
}
export function words(s: sizes.State): Words {
  const { task, phase, hints, solved } = s;
  if (phase === "why") return why(s);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const said = phase === "off" ? off(s) : asks(task);
  // What the map does there is part of the question, and is always said.
  const always = phase === "off" || task.ask === "times" || task.ask === "real" || solved < SAYS;
  return { name: said.name, text: hint ?? (always ? said.text : "") };
}
