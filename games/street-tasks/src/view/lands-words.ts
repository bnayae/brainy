import {
  AIR,
  type Air,
  type Ask,
  COLDER,
  enough,
  type Harm,
  harmOf,
  homesOf,
  type LandsState,
  type Lat,
  PLANTS,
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
  rains: () => ["התמרים נרקבים", "כאן יש עונה של גשם חזק"],
  hot: (the) => [`ל${the.slice(1)} חם מדי`, "כאן אין חורף בכלל"],
  cold: (the, she) => [`${the} ${she ? "קופאת" : "קופא"}`, "החורף כאן קר מדי"],
  short: (the) => [`${the} לא מספיק לגדול`, "הקיץ כאן קצר מדי"],
  ice: () => ["האדמה כאן קפואה", "שום עץ לא גדל כאן"],
};
/** What one sees at each place. */
const LAND: Readonly<Record<Lat, string>> = {
  0: "ג׳ונגל",
  15: "סוואנה",
  30: "מדבר",
  45: "יער",
  60: "יער מחטים",
  75: "טונדרה",
  90: "קרח",
};
/** What the weather is there, and the same in two words under a circle. */
const WEATHER: Readonly<Record<Air, { says: string; short: string }>> = {
  wet: { says: "חם, ויורד גשם כל השנה", short: "חם ולח" },
  two: { says: "עונה של גשם, ואז עונה יבשה", short: "גשם ואז יובש" },
  dry: { says: "האוויר יבש, וכמעט אין גשם", short: "חם ויבש" },
  four: { says: "יש ארבע עונות", short: "ארבע עונות" },
  cold: { says: "החורף ארוך ומושלג", short: "חורף ארוך" },
  tundra: { says: "האדמה קפואה. רק צמחים נמוכים", short: "אדמה קפואה" },
  ice: { says: "קפוא כל השנה. שום צמח לא גדל", short: "קפוא" },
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

/** What one looks at and what one begins with. It never says which one is right. */
export function helps(ask: Ask): readonly [string, string] {
  switch (ask.is) {
    case "look":
      return ["0° הוא קו המשווה, ו-90° הוא הקוטב", "בכל עיגול גדל משהו אחר"];
    case "beam":
      return ["הקרן רחבה אותו דבר בכל מקום", "מסתכלים על הכתם שהיא מאירה"];
    case "plant":
      return [PLANT[ask.plant].likes, "עוצרים בעיגולים, וקוראים מה קורה בכל קו"];
    case "weather":
      return ["0° הוא קו המשווה, ו-90° הוא הקוטב", "מסתכלים על הקרקע: יער, חול, דשא, שלג"];
    case "air":
      return ["מסתכלים מה עוד גדל כאן", "נזכרים: היה כאן גשם, יובש או שלג?"];
    case "grows":
      return ["מסתכלים מה יש על הקרקע", `ב-${ask.lat}° ${WEATHER[AIR[ask.lat]].says}`];
    case "bare":
      return ["מסתכלים מה יש על הקרקע", "עץ שותה מים מהאדמה. אילו מים יש כאן?"];
    case "cold":
      return ["הקרן רחבה אותו דבר בכל מקום", "מסתכלים מה קורה לכתם כשהקרן עולה"];
    case "twice":
      return ["הטבעת הלבנה היא הכתם ב-0°", "כמה טבעות כאלה נכנסות לאורך הכתם?"];
    case "half":
      return ["אותה קרן מביאה אותו חום", "עכשיו החום מתחלק על שטח גדול יותר"];
    case "freeze":
      return [`מתחילים מ-${ask.warm}°, ועולים קילומטר אחר קילומטר`, `בכל קילומטר מורידים ${COLDER}°`];
    case "like":
      return ["איזה בגד לובשים ב-9°?", "חושבים על כל קו: איך שם כל השנה?"];
  }
}
/** Another question of the same kind, from what is asked to why it is so. Nothing where only the question itself would do. */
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
          { name: [warm, ...down].map((w) => `${w}°`).join(" ← "), text: "כל ירידה היא קילומטר אחד למעלה" },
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

/** What is asked, and under it how one answers. */
function asks(ask: Ask, says: string): [name: string, text: string] {
  switch (ask.is) {
    case "look":
      return ["למה כאן ג׳ונגל ושם שלג?", "עוצרים על עיגול, ורואים מה גדל"];
    case "beam":
      return ["למה ליד הקוטב קר?", "עומדים על עיגול, והקרן זזה אליו"];
    case "plant": {
      const { the, she } = PLANT[ask.plant];
      return [`איפה ${she ? "תגדל" : "יגדל"} ${the}?`, "הולכים אל המקום שמתאים"];
    }
    case "weather":
      return [says, "לאיזה קו רוחב זה מתאים?"];
    case "air":
      return [`✓ ב-${ask.lat}°. מה ${PLANT[ask.plant].she ? "היא צריכה" : "הוא צריך"}?`, "עומדים על התשובה"];
    case "grows":
      return [`✓ ${ask.lat}°. מי גדל כאן?`, "עומדים על הצמח שמתאים"];
    case "bare":
      return [`✓ ${ask.lat}°. למה אין כאן עצים?`, "עומדים על הסיבה"];
    case "cold":
      return ["אז למה שם קר יותר?", "עומדים על הסיבה"];
    case "twice":
      return ["פי כמה גדול הכתם ב-60°?", "הטבעת הלבנה היא הכתם ב-0°"];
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
    case "look":
    case "beam":
      return asks(ask, says);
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
      return [`לא ${WEATHER[ask.of[i] ?? "wet"].short}`, "מסתכלים מה גדל כאן"];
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
        ? ["המרחק כמעט אותו דבר", "מסתכלים איך הכתם גדל"]
        : ["השלג בא אחרי הקור", "מסתכלים איך הכתם גדל"];
    case "twice":
      return [`לא פי ${ask.of[i]}`, "משווים לטבעת הלבנה"];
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

/** What one sees where one has stopped. */
function seen(ask: Ask, lat: Lat): [name: string, text: string] | null {
  if (ask.is === "look") return [`${lat}°: ${LAND[lat]}`, WEATHER[AIR[lat]].says];
  if (ask.is !== "beam") return null;
  return lat === 0
    ? ["0°: הקרן מאירה ישר", "כל החום על כתם קטן"]
    : lat < 45
      ? [`${lat}°: הקרן קצת באלכסון`, "הכתם גדל מעט"]
      : [`${lat}°: הקרן באלכסון`, "אותו חום, על כתם גדול"];
}

/**
 * What is said now, and under it what one does next. `far`: one isn't yet where it is asked. `on`: one stands on another
 * circle already, and what was said of the place before isn't true here. `at`: the place where one has stopped.
 */
export function landsWords(
  s: LandsState,
  far: string | null,
  on = false,
  at: Lat | null = null,
): { name: string; text: string } {
  const says = s.task.ask === "weather" ? s.task.says : "";
  if (s.phase === "done") {
    const [name, text] = ends(s.ask);
    return { name, text };
  }
  if (far) return { name: asks(s.ask, says)[0], text: far };
  const known = s.solved >= SAYS;
  const now = at === null ? null : seen(s.ask, at);
  if (now) return { name: now[0], text: now[1] };
  // Before one plants, one sees what the weather is where one stands.
  if (s.ask.is === "plant" && at !== null && !s.hints)
    return { name: asks(s.ask, says)[0], text: `${at}°: ${WEATHER[AIR[at]].says}` };
  if (enough(s)) return { name: asks(s.ask, says)[0], text: "אפשר לראות עוד, ואפשר לענות" };
  const help = helps(s.ask)[s.hints - 1];
  const [name, text] =
    s.phase === "unsure" && s.chosen !== null && !(on && s.ask.is === "plant")
      ? wrong(s.ask, s.chosen, says)
      : asks(s.ask, says);
  // What one needs for the answer is always there; how one answers is said only at first.
  const how = known && s.phase === "ask" && /^(עומדים|הולכים|עוצרים)/.test(text);
  return { name, text: help || (how ? "" : text) };
}
