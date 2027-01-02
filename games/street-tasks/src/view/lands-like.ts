import { dir } from "@brainy/language";
import { AIR, type Ask, COLDER, harmOf, homesOf, type Lat, PLANTS, type Plant } from "../logic";
import { LAND, PLANT, WEATHER } from "./lands-words";

/**
 * It comes only for whoever asks to see an example.
 *
 * Another question of the same kind, from what is asked to why it is so. Nothing where only the question itself would do.
 */
export function shownLike(
  ask: Ask,
  turn = 0,
): { says: readonly { name: string; text: string }[]; plant?: readonly [Lat, Plant] } | null {
  const one = <V>(all: readonly V[]) => all[turn % Math.max(1, all.length)];
  switch (ask.is) {
    case "plant": {
      // It grows nowhere where the one that is asked about grows.
      const homes = homesOf(ask.plant);
      const plant = one(PLANTS.filter((p) => !homesOf(p).some((lat) => homes.includes(lat))));
      const lat = plant && homesOf(plant).at(-1);
      if (!plant || lat === undefined) return null;
      const { the, she, likes } = PLANT[plant];
      return {
        says: [
          { name: `איפה ${she ? "תגדל" : "יגדל"} ${the}?`, text: likes },
          { name: "איפה מזג האוויר כזה?", text: `ב-${lat}° ${WEATHER[AIR[lat]].says}` },
          {
            name: `✓ ${the} ${she ? "גדלה" : "גדל"} ב-${lat}°`,
            text: `מזג האוויר שם מתאים ${she ? "לה" : "לו"} בדיוק`,
          },
        ],
        plant: [lat, plant],
      };
    }
    case "weather": {
      const lat = one(([30, 45, 60] as const).filter((l) => !ask.at.includes(l)));
      if (!lat) return null;
      return {
        says: [
          { name: WEATHER[AIR[lat]].says, text: "מה רואים על הקרקע במקום כזה?" },
          { name: `רואים ${LAND[lat]}`, text: "הולכים לאורך הדרך, ומחפשים אותו" },
          { name: `✓ זה ב-${lat}°`, text: "הקרקע מספרת איזה מזג אוויר יש" },
        ],
      };
    }
    case "air":
    case "grows": {
      const all = ([45, 60, 0] as const).filter((l) => AIR[l] !== AIR[ask.lat]);
      const lat = one(
        all.filter((l) => ask.is === "air" || !PLANTS.some((p) => !harmOf(p, l) && !harmOf(p, ask.lat))),
      );
      const plant = lat !== undefined && PLANTS.find((p) => !harmOf(p, lat));
      if (lat === undefined || !plant) return null;
      const { the, she, likes } = PLANT[plant];
      return {
        says: [
          { name: `ב-${lat}° ${she ? "גדלה" : "גדל"} ${the}`, text: likes },
          { name: `איך שם? רואים ${LAND[lat]}`, text: WEATHER[AIR[lat]].says },
          { name: "✓ זה מתאים", text: `לכן ${the} ${she ? "גדלה" : "גדל"} דווקא שם` },
        ],
      };
    }
    case "bare":
      return {
        says: [
          { name: "ב-30° כמעט אין עצים. למה?", text: "מסתכלים על הקרקע: חול" },
          { name: "עץ שותה מים מהאדמה", text: "וב-30° כמעט אין גשם" },
          { name: "✓ יבש מדי", text: "עץ גדל רק איפה שיש לו מה לשתות" },
        ],
      };
    case "twice":
      return {
        says: [
          { name: "פי כמה גדול הכתם ב-70°?", text: "מניחים טבעות לבנות לאורך הכתם" },
          { name: "נכנסות שם 3 טבעות", text: "הרוחב נשאר אותו דבר" },
          { name: "✓ פי 3", text: "ככל שמתקרבים לקוטב, הכתם ארוך יותר" },
        ],
      };
    case "half":
      return {
        says: [
          { name: "ואם השטח גדול פי 4?", text: "אותה קרן מביאה אותו חום" },
          { name: "מחלקים את החום ל-4 חלקים", text: "כל חלק של השטח מקבל אחד מהם" },
          { name: "✓ רבע", text: "יותר שטח, פחות חום לכל מקום" },
        ],
      };
    case "freeze": {
      const warm = one([12, 18, 24].filter((w) => w !== ask.warm)) ?? 12;
      const down = Array.from({ length: warm / COLDER }, (_, i) => warm - COLDER * (i + 1));
      return {
        says: [
          { name: `למטה ${warm}°. באיזה גובה 0°?`, text: `בכל ק״מ מורידים ${COLDER}°` },
          {
            name: [warm, ...down].map((w) => `${w}°`).join(dir === "ltr" ? " → " : " ← "),
            text: "כל ירידה היא קילומטר אחד למעלה",
          },
          { name: `✓ ב-${down.length} ק״מ`, text: `${down.length} ירידות של ${COLDER}° עד 0°` },
        ],
      };
    }
    case "like":
      return {
        says: [
          { name: "ב-6 ק״מ קפוא כל השנה. איפה עוד?", text: "חושבים על כל קו: איך שם כל השנה?" },
          { name: "איפה הקרח לא נמס גם בקיץ?", text: "במקום שהשמש מאירה באלכסון" },
          { name: "✓ כמו ב-90°", text: "גם שם קפוא כל השנה" },
        ],
      };
    default:
      return null;
  }
}
