import type { TaskPoint } from "@brainy/world/town";
import type { Choice, PlantsPicture } from "@brainy/world/town/plays";
import { plants } from "../logic";
import type { Words } from "./fractions/station";

const { DEGREES, HOMES } = plants;
type State = plants.PlantsState;

/** The points at the sides: one word, a drawing of a few lines, and what one reads when it is open. */
const POINTS: Readonly<
  Record<plants.PointId, Pick<TaskPoint, "name" | "drawing" | "side"> & { says: Words }>
> = {
  sun: {
    name: "אור",
    side: "left",
    drawing:
      "M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 3.500v1.800M12 18.700v1.800M3.500 12h1.800M18.700 12h1.800M6 6l1.300 1.300M16.700 16.700L18 18M18 6l-1.300 1.300M7.300 16.700L6 18",
    says: { name: "השמש כאן חזקה כל היום", text: "ואין עצים שנותנים צל" },
  },
  rain: {
    name: "גשם",
    side: "left",
    drawing:
      "M12 3.500c3.200 4.200 5.500 7 5.500 10.300a5.500 5.500 0 0 1-11 0c0-3.300 2.300-6.100 5.500-10.300z",
    says: { name: "גשם יורד כאן לעיתים רחוקות", text: "ואז האדמה מתייבשת מהר" },
  },
  stem: {
    name: "גבעול",
    side: "right",
    drawing: "M9 21V5a3 3 0 0 1 6 0v16M12 21V8M9 12H6.500M15 15h2.500",
    says: { name: "מה יש בתוך גבעול עבה?", text: "המון מים, לימים היבשים" },
  },
  leaves: {
    name: "עלים",
    side: "right",
    drawing: "M5 19C4 10 9 4.500 19.500 4.500 20 14.500 14.500 20 5 19zM5 19L14 10",
    says: { name: "עלה רחב מאבד הרבה מים", text: "וקוץ כמעט לא מאבד" },
  },
  root: {
    name: "שורש",
    side: "right",
    drawing: "M12 3v5M12 8c-1 3-4 3-5 7M12 8c1 3 4 3 5 7M12 8v12M9 12.500l-.5 6M15 12.500l.5 6M5 8h14",
    says: { name: "שורשים רחבים ולא עמוקים", text: "שותים מהר, לפני שהגשם נעלם" },
  },
  seed: {
    name: "זרע",
    side: "left",
    drawing:
      "M6 9.500C7.500 5 14 4 17.500 7.500 20.500 11 19 17.500 14.500 18.500c-2.500.5-3-1.500-4.500-3S4.800 13 6 9.500zM10.500 10.500c1.500-1.500 3.500-1.500 4.500 0",
    says: { name: "בתוך הזרע ישן צמח קטן", text: "ולידו אוכל לימים הראשונים" },
  },
  drinks: {
    name: "מים",
    side: "left",
    drawing:
      "M12 3.500c3.200 4.200 5.500 7 5.500 10.300a5.500 5.500 0 0 1-11 0c0-3.300 2.300-6.100 5.500-10.300z",
    says: { name: "קודם הזרע שותה ומתנפח", text: "ואז הקליפה נפתחת" },
  },
  warm: {
    name: "חום",
    side: "right",
    drawing: "M10 14V5.500a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0zM12 9v8",
    says: { name: "שעועית באה מארצות חמות", text: "קר מדי או חם מדי עוצרים אותה" },
  },
  soil: {
    name: "אדמה",
    side: "right",
    drawing:
      "M3 9h18M5.500 9l1.800 11h9.400l1.800-11M9 13.500v.1M14.500 12.800v.1M12 16.500v.1M12 9V4.500M12 5c-1.500-2-3.500-2-4.500-1.500.5 1.500 2.500 2.200 4.500 1.500zM12 6c1.500-2 3.500-2 4.500-1.500-.5 1.500-2.500 2.200-4.500 1.500z",
    says: { name: "בין גרגירי האדמה יש אוויר", text: "גם זרע צריך לנשום" },
  },
};
export const pointsOf = ({ step, found, point, seen }: State): TaskPoint[] | undefined =>
  plants.isGuess(step) && !found
    ? plants.POINTS[step].map((id) => {
        const { says: _, ...one } = POINTS[id];
        return {
          id,
          ...one,
          ...(point === id ? { open: "last" as const } : {}),
          ...(seen.has(id) ? { seen: true } : {}),
        };
      })
    : undefined;

const NOT: Readonly<Record<plants.Guess, readonly (Words | null)[]>> = {
  home: [
    { name: "הגומא עומד עם הרגליים במים", text: "בלי גשם הוא יתייבש. מי מסתדר עם מעט?" },
    { name: "השרך אוהב צל ואדמה לחה", text: "השמש תייבש אותו. מי מסתדר עם מעט?" },
    null,
  ],
  warm: [
    { name: "ב-10° קר לו, והוא ממשיך לישון", text: "חשוב על יום שנעים בו בחוץ" },
    null,
    { name: "ב-40° חם מדי, והוא נחלש", text: "חשוב על יום שנעים בו בחוץ" },
  ],
};
export function plantsWords(s: State): Words {
  const { step, found, last, point } = s;
  if (point) return POINTS[point].says;
  switch (step) {
    case "home":
      return found
        ? { name: "✓ הקקטוס, כי הוא אוגר מים", text: "ולשניים האחרים יש בית אחר" }
        : (NOT.home[last ?? 2] ?? {
            name: "מי ירגיש כאן בבית?",
            text: "שמש חזקה כל היום, וכמעט אין גשם",
          });
    case "dark":
      return { name: "למה הוא גבוה וחיוור?", text: "בחושך הוא משקיע בגובה, ואולי יגיע לאור" };
    case "sugar":
      return { name: "איך עלה מכין לעצמו אוכל?", text: "בעזרת האור הוא בונה סוכר" };
    case "warm":
      return found
        ? { name: "✓ ב-27°, כי לזרע נעים וחם", text: "חום מתאים מעיר את הזרע לצמוח" }
        : (NOT.warm[last ?? 1] ?? {
            name: "באיזה חום תנבוט השעועית?",
            text: "בכל עציץ יש זרע אחד",
          });
    case "roots":
      return { name: "למה יותר מדי מים מזיקים?", text: "גם השורש צריך חמצן" };
    case "on":
      return { name: "לאן ממשיכים?", text: "או חוזרים לניסוי" };
  }
}
/** What is under the circles on the floor. */
export const NAMES = ["גומא", "שרך", "קקטוס"] as const;
export const WAYS: Readonly<Record<plants.Onward, string>> = {
  countries: "איפה זה גדל?",
  chemistry: "אל הכימיה",
  rain: "אל מעגל הגשם",
};
/** What one sees, with all that is written in it. */
export function pictureOf({ step, found, point }: State): PlantsPicture {
  const lens = point ?? undefined;
  switch (step) {
    case "home":
      return found
        ? {
            show: "homes",
            needs: HOMES.map(({ sun, water }, i) => ({
              sun,
              water,
              name: ["על שפת אגם", "בצל היער", "במדבר"][i] as string,
            })),
          }
        : { show: "homes", lens, names: NAMES };
    case "dark":
      return {
        show: "dark",
        under: [
          ["הירוק בעלים תופס אור", "ומזה הוא חי וגדל"],
          ["עוד אין ירוק", "הוא חי מהאוכל ששמר"],
        ],
      };
    case "sugar":
      return {
        show: "sugar",
        light: "אור",
        air: ["פחמן דו-חמצני", "מהאוויר"],
        water: ["מים", "מהשורשים"],
        sugar: "סוכר",
        oxygen: ["חמצן", "יוצא לאוויר"],
      };
    case "warm":
      return {
        show: "seeds",
        lens,
        names: DEGREES.map((d) => `${d}°`),
        came: found ? ["קר מדי", "נובט מהר", "חם מדי"] : undefined,
      };
    case "roots":
      return {
        show: "roots",
        under: [
          ["בין הגרגירים יש אוויר", "השורש נושם ושותה"],
          ["המים דחקו את האוויר", "השורש נחנק ונרקב"],
        ],
      };
    case "on":
      return { show: "homes", names: plants.WAYS.map((w) => WAYS[w]) };
  }
}

const PICTURES: Readonly<Record<"home" | "warm" | "on", readonly string[]>> = {
  home: [
    "M12 21V9M8.500 21c0-5-.5-8-2.500-10.500M15.500 21c0-5 .5-8 2.500-10.500M12 9c-2.500-.5-4-2-4.500-4M12 9c2.500-.5 4-2 4.500-4M12 9V3.500M12 9c-1.200-1.500-2-3-2-4.800M12 9c1.200-1.500 2-3 2-4.800",
    "M12 21V4M12 18c-4 0-6-1.500-7.500-4M12 18c4 0 6-1.500 7.500-4M12 13c-3 0-4.500-1.200-5.500-3.200M12 13c3 0 4.500-1.200 5.500-3.200M12 8.500c-2 0-3-1-3.500-2.300M12 8.500c2 0 3-1 3.500-2.300",
    "M12 21V4.500M9.500 21V6a2.500 2.500 0 0 1 5 0v15M9.500 14.500H7a2 2 0 0 1-2-2V10M14.500 16.500H17a2 2 0 0 0 2-2V12",
  ],
  // The warmer, the higher it stands.
  warm: [
    "M10 14V5.500a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0zM12 16v1.500",
    "M10 14V5.500a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0zM12 11v6.500",
    "M10 14V5.500a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0zM12 6v11.500",
  ],
  on: [
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.500 9.500h17M3.500 14.500h17M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18",
    "M9.500 3h5M10.500 3v6L5 18.500A1.800 1.800 0 0 0 6.600 21h10.800a1.800 1.800 0 0 0 1.600-2.500L13.500 9V3M7.500 15h9",
    "M7 15.500a4 4 0 0 1 .300-8 5.500 5.500 0 0 1 10.300 1.200 3.500 3.500 0 0 1-.600 6.800zM8.500 18.500l-1 2.500M12.500 18.500l-1 2.500M16.500 18.500l-1 2.500",
  ],
};
/** What is drawn in a circle on the floor, in a few lines. */
export function drawWay(step: plants.Step, i: number): Choice["draw"] {
  const all = PICTURES[step === "home" || step === "warm" ? step : "on"];
  return (c, w) => {
    c.save();
    c.translate(w * 0.2, w * 0.23);
    c.scale((w * 0.6) / 24, (w * 0.6) / 24);
    c.strokeStyle = "#fff8e6";
    c.lineWidth = 1.5;
    c.lineCap = c.lineJoin = "round";
    c.stroke(new Path2D(all[i]));
    c.restore();
  };
}
