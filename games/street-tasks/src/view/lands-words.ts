import {
  AIR,
  type Air,
  type Ask,
  COLDER,
  type Harm,
  harmOf,
  homesOf,
  type LandsState,
  type Lat,
  type Plant,
} from "../logic";

/** For so many tasks it is also said what one does next. */
const SAYS = 3;
/** Each with its name, and as one speaks about it. */
const PLANT: Readonly<Record<Plant, { the: string; she?: true; likes: string }>> = {
  banana: { the: "הבננה", she: true, likes: "היא צריכה חום וגשם בכל השנה" },
  palm: { the: "התמר", likes: "הוא אוהב חום, והתמרים צריכים יובש" },
  oak: { the: "האלון", likes: "הוא צריך גם קיץ חם וגם חורף קר" },
  fir: { the: "האשוח", likes: "השלג לא מפריע לו, והחום כן" },
};
const HARM: Readonly<Record<Harm, (the: string, she: boolean) => [name: string, text: string]>> = {
  dry: (the, she) => [`${the} ${she ? "מתייבשת" : "מתייבש"}`, "כאן כמעט לא יורד גשם"],
  wet: () => ["התמרים נרקבים", "כאן יורד גשם כמעט כל יום"],
  hot: (the) => [`ל${the.slice(1)} חם מדי`, "כאן אין חורף בכלל"],
  cold: (the, she) => [`${the} ${she ? "קופאת" : "קופא"}`, "החורף כאן קר מדי"],
  short: (the) => [`${the} לא מספיק לגדול`, "הקיץ כאן קצר מדי"],
  ice: () => ["האדמה כאן קפואה", "שום עץ לא גדל כאן"],
};
/** What the weather is there, and the same in two words under a circle. */
const WEATHER: Readonly<Record<Air, { says: string; short: string }>> = {
  wet: { says: "חם, ויורד גשם כל השנה", short: "חם ולח" },
  dry: { says: "חם מאוד, וכמעט אין גשם", short: "חם ויבש" },
  four: { says: "יש ארבע עונות", short: "ארבע עונות" },
  cold: { says: "החורף ארוך ומושלג", short: "חורף ארוך" },
  ice: { says: "קפוא כמעט כל השנה", short: "קפוא" },
};
const REASON = {
  spread: "הקרן נמרחת",
  far: "רחוק מהשמש",
  snow: "בגלל השלג",
  ice: "קפוא גם בקיץ",
  dark: "תמיד חושך",
  air: "אין אוויר",
  half: "חצי",
  same: "אותו דבר",
  twice: "פי 2",
} as const;

/** What is written under a circle, or nothing. */
export function underOf(ask: Ask, i: number): string {
  if (ask.is === "air") return WEATHER[ask.of[i] ?? "wet"].short;
  if (ask.is === "cold" || ask.is === "bare" || ask.is === "half") return REASON[ask.of[i] ?? "same"];
  return "";
}
const places = (lats: readonly Lat[]) => lats.map((lat) => `${lat}°`).join(" או ");

function helps(ask: Ask): string[] {
  switch (ask.is) {
    case "plant":
      return [PLANT[ask.plant].likes, "ב-0° הכי חם, וב-90° הכי קר", `מנסים ב-${places(homesOf(ask.plant))}`];
    case "weather":
      return [
        "0° הוא קו המשווה, ו-90° הוא הקוטב",
        "מסתכלים על הקרקע: יער, חול, דשא, שלג",
        `מנסים ב-${places(ask.at)}`,
      ];
    case "air":
      return [
        "מסתכלים מה יש על הקרקע",
        PLANT[ask.plant].likes,
        `ב-${ask.lat}° ${WEATHER[AIR[ask.lat]].says}`,
      ];
    case "grows": {
      const fits = ask.of.find((p) => !harmOf(p, ask.lat)) ?? "fir";
      return ["מסתכלים מה יש על הקרקע", `ב-${ask.lat}° ${WEATHER[AIR[ask.lat]].says}`, PLANT[fits].likes];
    }
    case "bare":
      return ["מסתכלים מה יש על הקרקע", "עץ שותה מים מהאדמה", "ומים קפואים הוא לא יכול לשתות"];
    case "cold":
      return [
        "שתי הקרניים רחבות אותו דבר",
        "מסתכלים על הכתם שכל קרן מאירה",
        "ב-60° אותו חום מתחלק על יותר שטח",
      ];
    case "twice":
      return [
        "שתי הקרניים רחבות אותו דבר",
        "גם הכתמים רחבים אותו דבר. רק האורך שונה",
        "הכתם ב-60° ארוך פי 2",
      ];
    case "half":
      return ["אותה קרן מביאה אותו חום", "והיא מתחלקת על שטח גדול פי 2", "1 : 2 זה חצי"];
    case "freeze":
      return [
        `אחרי 1 ק״מ כבר ${ask.warm - COLDER}°`,
        `אחרי 2 ק״מ כבר ${ask.warm - 2 * COLDER}°`,
        `בודקים כמה פעמים ${COLDER} נכנס ב-${ask.warm}`,
      ];
    case "like":
      return ["ב-0° חם כל השנה", "ב-90° קפוא כל השנה", "9° זה לא חם ולא קפוא"];
  }
}

/** What is asked, and under it how one answers. */
function asks(ask: Ask, says: string): [name: string, text: string] {
  switch (ask.is) {
    case "plant": {
      const { the, she } = PLANT[ask.plant];
      return [`איפה ${she ? "תגדל" : "יגדל"} ${the}?`, `הולכים לקו הרוחב ${she ? "שלה" : "שלו"}`];
    }
    case "weather":
      return [says, "לאיזה קו רוחב זה מתאים?"];
    case "air":
      return [`✓ ${ask.lat}°. מה מזג האוויר כאן?`, "עומדים על התשובה"];
    case "grows":
      return [`✓ ${ask.lat}°. מי גדל כאן?`, "עומדים על הצמח שמתאים"];
    case "bare":
      return [`✓ ${ask.lat}°. למה אין כאן עצים?`, "עומדים על הסיבה"];
    case "cold":
      return ["למה בצפון קר יותר?", "עומדים על הסיבה"];
    case "twice":
      return ["פי כמה גדול הכתם ב-60°?", "עומדים על המספר"];
    case "half":
      return ["✓ פי 2. וכמה חום לכל מקום?", "בהשוואה ל-0°"];
    case "freeze":
      return [`למטה ${ask.warm}°. באיזה גובה 0°?`, `בכל ק״מ למעלה קר יותר ב-${COLDER}°`];
    case "like":
      return [`ב-${ask.high} ק״מ יש 9°. איפה עוד?`, "עומדים על קו הרוחב שדומה לזה"];
  }
}

/** What one sees about something that isn't it. The question itself stays when one needs it to go on. */
function wrong(ask: Ask, i: number, says: string): [name: string, text: string] {
  switch (ask.is) {
    case "plant": {
      const { the, she } = PLANT[ask.plant];
      const harm = harmOf(ask.plant, ask.of[i] ?? 0);
      return harm ? HARM[harm](the, !!she) : [the, ""];
    }
    case "weather": {
      const lat = ask.of[i] ?? 0;
      return [says, `ב-${lat}° ${WEATHER[AIR[lat]].says}`];
    }
    case "air":
      return [`לא ${WEATHER[ask.of[i] ?? "wet"].short}`, "מסתכלים מה יש על הקרקע"];
    case "grows": {
      const { the, she } = PLANT[ask.of[i] ?? "fir"];
      return [`${the} לא ${she ? "תסתדר" : "יסתדר"} כאן`, `ב-${ask.lat}° ${WEATHER[AIR[ask.lat]].says}`];
    }
    case "bare":
      return ask.of[i] === "dark"
        ? ["בקיץ אור כאן גם בלילה", "אז למה אין עצים?"]
        : ["יש כאן אוויר, והוא קר", "אז למה אין עצים?"];
    case "cold":
      return ask.of[i] === "far"
        ? ["המרחק כמעט אותו דבר", "מסתכלים על הכתם של כל קרן"]
        : ["השלג בא אחרי הקור", "מסתכלים על הכתם של כל קרן"];
    case "twice":
      return [`לא פי ${ask.of[i]}`, "משווים את האורך של שני הכתמים"];
    case "half":
      return ["אותה קרן, שטח גדול פי 2", "אז כמה חום לכל מקום?"];
    case "freeze": {
      const at = ask.of[i] ?? 0;
      const left = ask.warm - COLDER * at;
      return [
        left > 0 ? `ב-${at} ק״מ עוד ${left}°` : `ב-${at} ק״מ כבר ${-left}° מתחת ל-0`,
        `למטה ${ask.warm}°, ובכל ק״מ ${COLDER}° פחות`,
      ];
    }
    case "like":
      return ask.of[i] === 0
        ? ["ב-0° חם כל השנה", `מחפשים איפה יש 9°`]
        : ["ב-90° קפוא כל השנה", `מחפשים איפה יש 9°`];
  }
}
function ends(ask: Ask): [name: string, text: string] {
  switch (ask.is) {
    case "air":
      return [
        `✓ ב-${ask.lat}° ${WEATHER[AIR[ask.lat]].says}`,
        `ולכן ${PLANT[ask.plant].the} ${PLANT[ask.plant].she ? "גדלה" : "גדל"} כאן`,
      ];
    case "grows":
      return ["✓ זה הצמח שמתאים", "צמחים חיים לפי מזג האוויר"];
    case "bare":
      return ["✓ קפוא גם בקיץ", "עץ לא יכול לשתות מים קפואים"];
    case "cold":
      return ["✓ אותה קרן, שטח גדול יותר", "לכן כל מקום שם מתחמם פחות"];
    case "half":
      return ["✓ חצי", "לכן ככל שמתקרבים לקוטב קר יותר"];
    case "like":
      return ["✓ כמו ב-45°", "לטפס על הר זה כמו ללכת אל הקוטב"];
    default:
      return ["✓", ""];
  }
}

/**
 * What is said now, and under it what one does next. `far`: one isn't yet where it is asked. `on`: one stands on another
 * circle already, and what was said of the place before isn't true here.
 */
export function landsWords(s: LandsState, far: string | null, on = false): { name: string; text: string } {
  const says = s.task.ask === "weather" ? s.task.says : "";
  if (s.phase === "done") {
    const [name, text] = ends(s.ask);
    return { name, text };
  }
  if (far) return { name: asks(s.ask, says)[0], text: far };
  const known = s.solved >= SAYS;
  const help = helps(s.ask)[s.hints - 1];
  const [name, text] =
    s.phase === "unsure" && s.chosen !== null && !(on && s.ask.is === "plant")
      ? wrong(s.ask, s.chosen, says)
      : asks(s.ask, says);
  // What one needs for the answer is always there; how one answers is said only at first.
  const how = known && s.phase === "ask" && /^(עומדים|הולכים)/.test(text);
  return { name, text: help || (how ? "" : text) };
}
