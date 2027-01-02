import {
  type Animal,
  type Answer,
  breathes,
  type CanoeAnswer,
  type CanoePoint,
  type Care,
  type CareAnswer,
  type Choice,
  type Clue,
  type Feast,
  type FeastAnswer,
  type Form,
  type From,
  forms,
  type Neighbour,
  type PaperPoint,
  type Point,
  type Rock,
  type RockPoint,
  type SeaPoint,
  type Session,
  type State,
  type Tool,
  type Tree,
  type Was,
  type Wood,
  ways,
} from "../logic";

/** What an animal is called, and how it is shown in the middle of a sentence. */
export const named: Record<Animal, { the: string; is: string }> = {
  dolphin: { the: "הדולפין", is: "דולפין" },
  "grey-whale": { the: "הלווייתן האפור", is: "לווייתן אפור" },
  "blue-shark": { the: "הכריש", is: "כריש כחול" },
  "whale-shark": { the: "הכריש הלווייתני", is: "כריש לווייתני" },
};
const inSea = (a: Answer): string =>
  a === "both" ? "שניהם" : a === "up" ? "עולה" : a === "stays" ? "נשאר" : named[a].the;
/** What each chisel is called under its circle, and in a sentence, and what it leaves. */
const chisels: Record<Tool, { name: string; the: string; leaves: string }> = {
  ring: { name: "עגול", the: "האזמל העגול", leaves: "עיגול" },
  gouge: { name: "קשת", the: "האזמל המקושת", leaves: "קשת" },
  flat: { name: "ישר", the: "האזמל הישר", leaves: "קו ישר" },
  corner: { name: "זווית", the: "אזמל הזווית", leaves: "פינה" },
};
const feastNames: Record<FeastAnswer, string> = {
  petals: "פרחים",
  sign: "שלט",
  string: "חוט",
  loved: "מי שאיננו",
  children: "הילדים",
  cook: "הטבח",
};
const lands: Record<Neighbour, string> = {
  US: "ארצות הברית",
  GT: "גואטמלה",
  BZ: "בליז",
  CA: "קנדה",
  MX: "מקסיקו",
  CU: "קובה",
};
const canyonNames: Record<CareAnswer | Rock | Was, string> = {
  everyone: "כולם",
  scholars: "מדענים",
  payers: "מי ששילם",
  draw: "מציירים",
  take: "לוקחים",
  hide: "מחביאים",
  lime: "אבן גיר",
  sand: "אבן חול",
  mud: "אבן בוץ",
  sea: "ים",
  dunes: "דיונות",
  river: "נהר",
};
const canoeNames: Record<CanoeAnswer, string> = {
  strip: "רצועה",
  all: "כל הקליפה",
  branches: "ענפים",
  spring: "אביב",
  autumn: "סתיו",
  winter: "חורף",
  stones: "אבנים חמות",
  sun: "שמש",
  hammer: "פטיש",
  cover: "מכסים",
  stir: "מערבבים",
  fan: "מנפנפים",
  ends: "הקצוות",
  middle: "האמצע",
  level: "הכול שווה",
};
const isTool = (a: Choice): a is Tool => a in chisels;
/** What is written under each circle. */
export function answers(a: Choice): string {
  if (isTool(a)) return chisels[a].name;
  if (a in feastNames) return feastNames[a as FeastAnswer];
  if (a in canyonNames) return canyonNames[a as Rock];
  if (a in canoeNames) return canoeNames[a as CanoeAnswer];
  if (a in lands) return lands[a as Neighbour];
  const [what, n] = a.split("-");
  if (what === "blows") return n === "1" ? "מכה אחת" : `${n} מכות`;
  if (what === "sheets") return n === "1" ? "דף אחד" : `${n} דפים`;
  return inSea(a as Answer);
}

export const points: Record<Point, { name: string; side: "left" | "right"; drawing: string }> = {
  tail: {
    name: "הזנב",
    side: "left",
    drawing: "M3 12c4-4 8-4 11 0 2-3 4-5 7-6-1.500 4-1.500 8 0 12-3-1-5-3-7-6-3 4-7 4-11 0",
  },
  head: {
    name: "הראש",
    side: "right",
    drawing: "M20 7c-7-2.500-13-.5-16 6 3 3.500 9 4.500 16 3.500M9 11v.1M13.500 9.500v5M16 9.500v5",
  },
  chisels: {
    name: "האזמלים",
    side: "left",
    drawing: "M3 8q4-5 8 0M13.500 6.500h7.500M4 20l3.500-6 3.500 6M19.500 17a2.700 2.700 0 1 1-.1-.1",
  },
  side: { name: "הערימה", side: "left", drawing: "M4 9l8-4 8 4-8 4zM4 12.500l8 4 8-4M4 16l8 4 8-4" },
  flower: {
    name: "הפרח",
    side: "right",
    drawing:
      "M12 9.300a2.700 2.700 0 1 1-.1 0M12 9.300c-2.600-2.100-2.200-5.600 0-7 2.200 1.400 2.600 4.900 0 7M14.600 11.200c1.200-3.100 4.700-3.800 6.700-2.100-.7 2.500-3.700 4.300-6.700 2.100M13.600 14.300c3.300-.3 5.100 2.700 4.100 5.200-2.600.1-5.200-2.200-4.100-5.200M10.400 14.300c1.100 3-1.500 5.300-4.100 5.200-1-2.500.8-5.500 4.100-5.200M9.400 11.200c-3 2.200-6 .4-6.700-2.100 2-1.700 5.500-1 6.700 2.100",
  },
  table: {
    name: "השולחן",
    side: "left",
    drawing: "M3 11.500h18M5 11.500V20M19 11.500V20M7 11.500c0-5.500 10-5.500 10 0",
  },
  evening: {
    name: "הערב",
    side: "right",
    drawing:
      "M9 20.500V11.500h6v9zM12 11.500V9.500M12 9.500c-2.300-1.700-1.300-4 0-6 1.300 2 2.300 4.300 0 6M6 20.500h12",
  },
  border: {
    name: "הגבולות",
    side: "left",
    drawing:
      "M4 5l6-1.500 1.500 4 4.500 1 4-1.500V18l-5 2.500-4-3-7 1.500zM11.500 7.500l-1 4 2 2.500-1.500 3.500",
  },
  story: {
    name: "עוד על זה",
    side: "right",
    drawing:
      "M12 7C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 2 2-2 5-2.500 8.500-2V5C17 4.500 14 5 12 7v13",
  },
  scope: {
    name: "הטלסקופ",
    side: "left",
    drawing:
      "M3.500 9.500l12-5 2 4.800-12 5zM15.500 4.500l4-1.500 2.500 6-4.500.300M10.500 13l-4 8M10.500 13l4 8M10.500 13v5",
  },
  bench: {
    name: "הספסל",
    side: "right",
    drawing: "M3 13h18M5.500 13v7M18.500 13v7M4 16.500h16M9 9.800a2.800 2.800 0 1 1-.1 0M14 11l6-6",
  },
  lens: {
    name: "מקרוב",
    side: "left",
    drawing: "M10 3.500a6.500 6.500 0 1 1-.1 0M14.700 14.700l6 6",
  },
  layers: {
    name: "הקערה",
    side: "right",
    drawing:
      "M3 7h18c0 7-3.500 11.500-6.500 11.500h-5C6.500 18.500 3 14 3 7M4 11.500c2.700-1.500 5.300 1.500 8 0s5.300 1.500 8 0",
  },
  trace: {
    name: "מה נשאר",
    side: "right",
    drawing:
      "M12 20.500C7 17 3.500 12.500 4 8.500c1-.8 2-.9 3-.5 1-1.700 2.500-2.200 3.500-1.800q1.500-1.400 3 0c1-.4 2.500.1 3.500 1.800 1-.4 2-.3 3 .5.500 4-3 8.500-8 12M12 20.500V7M12 20.500L7.500 9M12 20.500L16.500 9",
  },
  forest: {
    name: "היער",
    side: "left",
    drawing:
      "M8 20.500V17M8 3.500 3.500 17h9zM16.500 20.500V17.500M16.500 7.500l-3.500 10h7.500zM2.500 20.500h19",
  },
  house: {
    name: "הבית",
    side: "right",
    drawing: "M3 11l9-6.500 9 6.500M5 10v10h14V10M10 20v-5.500h4V20M8.500 10.500h7",
  },
  fire: {
    name: "האש",
    side: "left",
    drawing:
      "M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.800 2C12.500 8.500 11 6 12 3M4 20.500l16-2M4 18.500l16 2",
  },
  grain: {
    name: "העץ מקרוב",
    side: "right",
    drawing: "M10 3.500a6.500 6.500 0 1 1-.1 0M14.700 14.700l6 6M7.500 5.500v9M10 4v12M12.500 5.500v9",
  },
  pod: {
    name: "תרמיל",
    side: "left",
    drawing:
      "M2.500 7q2 11 9.500 11t9.500-11q-4 3.500-9.500 3.500T2.500 7M8 12.300a1.700 1.700 0 1 1-.1 0M12 13a1.700 1.700 0 1 1-.1 0M16 12.300a1.700 1.700 0 1 1-.1 0",
  },
  // One presses these themselves, where they are in the picture.
  jelly: { name: "אל ה-DNA", side: "left", drawing: "" },
  lily: { name: "מי זה?", side: "right", drawing: "" },
};
export interface Said {
  title: string;
  text: string;
  mood?: "right" | "wrong";
}
const pointSaid = (id: SeaPoint, far: boolean): Said =>
  id === "jelly"
    ? {
        title: "מדוזה זוהרת",
        text: "נוגעים בה, ורק השוליים נדלקים בירוק. מה מאיר שם? מגלים ב-DNA.",
      }
    : id === "head"
      ? {
          title: "הראש",
          text: "לאחד יש פתח מעל הראש. לשני יש בצד זימים, שלוקחים חמצן מהמים.",
        }
      : {
          title: "הזנב",
          text: far
            ? "איך הוא זז: עולה ויורד, או מצד לצד? אצל מי כבר ראינו זנב כזה?"
            : "אחד מרים ומוריד את הזנב, והשני מזיז אותו מצד לצד. למי זה עוזר לעלות?",
        };
const example: readonly Said[] = [
  { title: "דוגמה: הדגים הקטנים", text: "מסתכלים על הזנב שלהם. הוא עומד, וזז מצד לצד." },
  { title: "דוגמה: הדגים הקטנים", text: "מסתכלים על הראש. בצד שלו יש זימים, שלוקחים חמצן מהמים." },
  { title: "דוגמה: הדגים הקטנים", text: "יש להם חמצן מהמים, ולכן הם לא צריכים לעלות לנשום." },
];
const hints = {
  two: ["משווים את הזנבות: איזה מהם שוכב, ואיזה עומד?", "מי שיש לו זימים לוקח חמצן מהמים. למי מהם אין?"],
  far: ["משווים לזנבות של השניים שראינו קודם.", "זנב ששוכב דוחף למעלה ולמטה. זנב שעומד דוחף לצדדים."],
} as const;

/** Who came by far away, and how its tail told it. */
const bared = (a: Animal): Said =>
  breathes(a)
    ? {
        title: `זה ${named[a].is}, והוא עולה לנשום`,
        text: "הזנב שלו שוכב, ועולה ויורד. הוא יונק, עם ריאות כמו שלנו.",
      }
    : {
        title: `זה ${named[a].is}, והוא נשאר למטה`,
        text: "הזנב שלו עומד, וזז מצד לצד. הוא דג, ונושם במים דרך הזימים.",
      };

function seaSaid(session: Session): Said {
  const { sea } = session;
  const { phase, point, round, tried, chosen, hints: many, task } = sea.state;
  const step = sea.example.now;
  if (step !== null) return example[step] as Said;
  if (point) return pointSaid(point, !!round);
  const { far } = sea;
  if (phase === "over")
    return {
      title: "הזנב מספר מי עולה לנשום",
      text: "זנב ששוכב: יונק, שנושם אוויר. זנב שעומד: דג, שנושם במים.",
      mood: "right",
    };
  if (phase === "follows") {
    // It stands on the floor while one looks up, so it is one line.
    if (far) return { title: "הוא עולה לנשום, או נשאר?", text: "" };
    if (chosen === "both") return { title: "מי מהם עולה עד למעלה?", text: "" };
    return { title: `האם ${answers(chosen ?? "both")} עולה למעלה?`, text: "" };
  }
  if (far) {
    if (phase !== "guess") return { ...bared(far), mood: phase === "right" ? "right" : "wrong" };
    return {
      title: "מי עובר שם?",
      text: hints.far[many - 1] ?? "רואים רק זנב. הוא עולה למעלה כדי לנשום, או נשאר במים?",
    };
  }
  if (phase === "right") {
    const [mammal, fish] = [...task.pair].sort((a, b) => +breathes(b) - +breathes(a)) as [Animal, Animal];
    return {
      title: `${named[mammal].the} עלה לנשום`,
      text: `הוא יונק, עם ריאות כמו שלנו. ${named[fish].the} הוא דג, ונושם במים דרך הזימים.`,
      mood: "right",
    };
  }
  if (phase === "saw")
    return chosen === "both"
      ? { title: "רק אחד מהם עלה", text: "השני המשיך לשחות למטה, ולא היה צריך אוויר.", mood: "wrong" }
      : {
          title: `${answers(chosen ?? "both")} נשאר למטה`,
          text: "הוא המשיך לשחות, ולא עלה לנשום. אז מי כן?",
          mood: "wrong",
        };
  return {
    title: "חלון בתוך הים",
    text:
      hints.two[many - 1] ??
      (tried.length ? "אז מי מהם צריך לעלות למעלה כדי לנשום?" : "מי מהם צריך לעלות למעלה כדי לנשום?"),
  };
}

// ---- The yard in Mexico

const things: Record<Form, { one: string; made: string; why: string }> = {
  circle: {
    one: "עיגול",
    made: "מכה אחת, וזה עיגול",
    why: "הקצה של האזמל עגול, ולכן הוא מקיף את הכול בבת אחת.",
  },
  leaf: {
    one: "עלה",
    made: "שתי קשתות, וזה עלה",
    why: "מכה אחת לכל צד. האזמל משאיר את הצורה של הקצה שלו.",
  },
  star: {
    one: "כוכב",
    made: "ארבע קשתות, וזה כוכב",
    why: "הקשתות פונות פנימה, ולכן נשארים ארבעה חודים.",
  },
  triangle: {
    one: "משולש",
    made: "שלושה קווים, וזה משולש",
    why: "מכה אחת לכל צלע. כשהקו נסגר, הצורה נופלת.",
  },
  diamond: {
    one: "מעוין",
    made: "שתי פינות, וזה מעוין",
    why: "כל מכה עושה שתי צלעות יחד, ולכן מספיקות שתיים.",
  },
};
/** What one finds out about the day: what is asked, and why it is so. */
const days: Record<
  Feast,
  { asks: string; looks: string; off: string; made: string; why: string; table: string }
> = {
  way: {
    asks: "הערב המשפחה מזמינה הביתה את מי שאיננו. מה יראה להם את הדרך?",
    looks: "מה מראה את הדרך אל השולחן?",
    off: "מסתכלים על השולחן ועל האבנים שלפניו. מה חוזר שם בכל מקום?",
    made: "הפרחים מראים את הדרך",
    why: "הצבע והריח החזק שלהם מובילים אל השולחן, כך מאמינים כאן. פרח כזה יש גם על הנייר.",
    table: "לחם, נרות ופרחים כתומים. אותם הפרחים מונחים גם על האבנים. למה דווקא שם?",
  },
  food: {
    asks: "הערב תהיה כאן ארוחה חגיגית. מי אהב את המאכלים שעל השולחן?",
    looks: "בשביל מי השולחן?",
    off: "מסתכלים על השולחן: הכול מוכן, ואף אחד עוד לא נוגע באוכל. למי מחכים?",
    made: "מבשלים מה שהם אהבו",
    why: "מניחים את האוכל ליד נרות, פרחים ונייר גזור, וכך זוכרים יחד את מי שאיננו.",
    table: "לחם, קערה וכוס, ואף אחד לא אוכל מהם. למי הם מחכים?",
  },
};
const paperPoints = (id: PaperPoint, round: number, feast: Feast): Said => {
  if (id === "table") return { title: "השולחן", text: days[feast].table };
  if (id === "evening")
    return { title: "הערב", text: "מדליקים נרות, והבית פתוח לזיכרון. זה חג של געגוע, וגם של שמחה." };
  if (id === "flower")
    return { title: "למה פרח?", text: "זה הטגטס, הפרח של החג. הוא מוביל אל השולחן, והוא מופיע גם על הנייר." };
  if (id === "side")
    return { title: "הערימה מהצד", text: "הדפים דקים מאוד, ומסומרים זה על זה. האזמל עובר בהם עד הלוח." };
  return round
    ? { title: "האזמל", text: "זה הקו שהוא משאיר במכה אחת. כמה כאלה מקיפים את הצורה?" }
    : { title: "האזמלים", text: "זה הקו שכל אזמל משאיר במכה אחת. מאיזה קו בנויה הצורה שחסרה?" };
};
const square: readonly Said[] = [
  { title: "דוגמה: ריבוע", text: "מסתכלים על הצד שלו: הוא ישר. לכן לוקחים אזמל עם קצה ישר." },
  { title: "דוגמה: ריבוע", text: "מכה אחת משאירה צלע אחת. מסובבים את האזמל, ומכים שוב." },
  { title: "דוגמה: ריבוע", text: "אחרי הצלע הרביעית הקו נסגר, והריבוע נופל." },
];
/** Another feast, which one knows from home. */
const birthday: readonly Said[] = [
  { title: "דוגמה: יום הולדת", text: "נכנסים לחדר, ומחפשים מה חוזר בו: בלונים. בלון תלוי גם על הדלת." },
  { title: "דוגמה: יום הולדת", text: "שואלים למה דווקא שם. מי שבא מבחוץ רואה אותו עוד לפני שנכנס." },
  {
    title: "דוגמה: יום הולדת",
    text: "אז הבלון שעל הדלת אומר לאורחים: כאן החגיגה. כך מבינים מנהג: מסתכלים, ושואלים למה.",
  },
];
const paperHints = {
  way: ["בנקודה 'השולחן' רואים אותו מקרוב.", "מחפשים משהו עם צבע חזק וריח חזק, שאפשר לפזר על האבנים."],
  food: ["בנקודה 'השולחן' רואים אותו מקרוב.", "החג הוא לזכר מישהו. את מי זוכרים?"],
  tool: [
    "מסתכלים על הצד של הצורה: הוא ישר, מתעגל או נשבר בפינה?",
    "בנקודה שבצד רואים מה כל אזמל משאיר. איפה אותו הקו?",
  ],
  blows: ["עוברים עם האצבע סביב הצורה, וסופרים את הקווים.", "כל מכה משאירה קו אחד. הצורה נופלת כשהקו נסגר."],
  sheets: ["כל דף דק מאוד. כמה כאלה יש בערימה?", "בנקודה שבצד רואים את הערימה מהצד."],
} as const;

function paperSaid(session: Session): Said {
  const { paper } = session;
  const { phase, point, round, tried, chosen, hints: many, task } = paper.state;
  const counts = task.craft === "blows";
  const day = days[task.feast];
  const step = paper.example.now;
  if (step !== null) return (round ? square : birthday)[step] as Said;
  if (point) return paperPoints(point, +counts, task.feast);
  const { one, made, why } = things[paper.form];
  const { the } = chisels[paper.tool];
  if (phase === "over")
    return {
      title: "ערב יום המתים",
      text: "הנייר תלוי, הנרות דולקים והפרחים מובילים אל השולחן. לאן ממשיכים מכאן?",
      mood: "right",
    };
  if (phase === "looks") {
    const craft = counts ? "מתי הצורה נופלת?" : "מה ישאיר האזמל?";
    return { title: [day.looks, craft, "כמה דפים עולים אל החוטים?"][round] as string, text: "" };
  }
  if (phase === "right" || phase === "saw") {
    const mood = phase;
    if (round === 2)
      return {
        title: phase === "right" ? "כן, 50 דפים במכה אחת" : "היו שם 50 דפים",
        text: "כך יש נייר לכל הבתים. השמש יורדת, ומתחיל הערב.",
        mood: mood === "right" ? "right" : "wrong",
      };
    if (phase === "right")
      return { title: round ? made : day.made, text: round ? why : day.why, mood: "right" };
    if (!round) return { title: `לא ${answers(chosen as Choice)}`, text: day.off, mood: "wrong" };
    if (!counts) {
      const { the, leaves } = chisels[chosen as Tool];
      return {
        title: `${the} משאיר ${leaves}`,
        text: "זה לא הקו של הצורה שחסרה. איזה אזמל כן מתאים?",
        mood: "wrong",
      };
    }
    const n = Number(chosen?.split("-")[1]);
    return n < forms[paper.form].blows
      ? {
          title: "הצורה עוד מחוברת לדף",
          text: "הקו לא נסגר, ולכן היא לא נופלת. כמה מכות יסגרו אותו?",
          mood: "wrong",
        }
      : {
          title: "הצורה נפלה עוד קודם",
          text: "היא נופלת ברגע שהקו נסגר. אחרי כמה מכות זה קרה?",
          mood: "wrong",
        };
  }
  const hint = paperHints[([task.feast, task.craft, "sheets"] as const)[round] ?? "sheets"][many - 1];
  if (!round) return { title: "מקסיקו: מתכוננים ליום המתים", text: hint ?? day.asks };
  if (round === 2)
    return { title: "נייר לכל הרחוב", text: hint ?? "על הלוח יש ערימה. בכמה דפים עוברת מכה אחת של הפטיש?" };
  if (counts)
    return {
      title: "מכינים נייר לשולחן",
      text: hint ?? `${the} מקיף עכשיו ${one}. אחרי כמה מכות הצורה תיפול?`,
    };
  return {
    title: "מכינים נייר לשולחן",
    text:
      hint ??
      (tried.length
        ? `אז איזה אזמל ישאיר את ה${one} שחסר?`
        : `בעיירה של האומן גוזרים נייר כזה כבר כתשעים שנה. איזה אזמל ישאיר את ה${one} שחסר?`),
  };
}

// ---- The canyon in the United States

/** What one finds out about the place: what is asked, what one looks for, and why it is so. */
const keeps: Record<
  Care,
  {
    asks: string;
    looks: string;
    made: string;
    why: string;
    off: Record<string, Said>;
    scope: Said;
    bench: string;
  }
> = {
  whose: {
    asks: "נהר חפר את הקניון העמוק הזה במשך מיליוני שנים. בשביל מי שומרים עליו?",
    looks: "בשביל מי שומרים?",
    made: "שומרים עליו בשביל כולם",
    why: "זה פארק לאומי. הראשון בעולם נפתח בארצות הברית. 11 עמים ילידים קשורים לכאן מלפניו.",
    off: {
      scholars: { title: "לא רק מדענים", text: "הם חוקרים כאן, וגם משפחות וילדים באים לטייל. אז בשביל מי?" },
      payers: { title: "לא רק מי ששילם", text: "שומרים עליו גם בשביל ילדים שעוד לא נולדו. אז בשביל מי?" },
    },
    scope: {
      title: "בטלסקופ: קונדור",
      text: "ב-1985 נשארו בטבע רק תשעה. שמרו עליהם, והם שוב עפים כאן. מי יכול לבוא לראות?",
    },
    bench: "כפפה, כדור ומחבט: בייסבול, משחק שאוהבים כאן. גם מי שרק הגיע יכול להצטרף.",
  },
  found: {
    asks: "מישהי מצאה בשביל מאובן: סימן של חיה שחיה כאן מזמן. מה עושים איתו?",
    looks: "מה עושים עם המאובן?",
    made: "מציירים, ומשאירים במקום",
    why: "כך גם מי שיבוא מחר ימצא אותו. מפארק לאומי לא לוקחים אפילו אבן.",
    off: {
      take: { title: "לא לוקחים", text: "אם כל מי שבא ייקח אחד, לא יישאר מה לגלות. מה עוד אפשר?" },
      hide: { title: "לא מחביאים", text: "אז אף אחד לא יראה אותו, גם לא מי שמצאה. מה עוד אפשר?" },
    },
    scope: {
      title: "בטלסקופ: פסים בסלע",
      text: "כל פס הוא סלע מזמן אחר. מה יישאר לראות, אם כל מי שבא ייקח חתיכה?",
    },
    bench: "מישהו השאיר כאן כפפה, כדור ומחבט לבייסבול, ואיש לא נגע בהם. למה?",
  },
};
const walls: Record<
  Rock,
  {
    the: string;
    kept: string;
    here: string;
    asks: string;
    why: string;
    trace: string;
    off: string;
    was: Said;
  }
> = {
  lime: {
    the: "אבן הגיר",
    kept: "צדפה",
    here: "כאן נשארה צדפה",
    asks: "בשכבה הזאת נשארה צדפה.",
    why: "זו חיה מהים, והיא נמצאת גבוה מעל נהר, רחוק מכל חוף. איך היא הגיעה לכאן?",
    trace: "צדפה, ולידה שברים של עוד הרבה כאלה. איפה מוצאים כל כך הרבה?",
    off: "ליד הצדפה נמצאו גם אלמוגים וספוגים. איפה כולם חיים יחד?",
    was: {
      title: "פעם היה כאן ים",
      text: "זה היה לפני כ-270 מיליון שנה. אחר כך היבשה עלתה, והנהר חפר וחשף את הסלע.",
    },
  },
  sand: {
    the: "אבן החול",
    kept: "שורה של עקבות",
    here: "כאן נשארו עקבות",
    asks: "בשכבה הזאת נשארו עקבות של עקרב.",
    why: "עקרב עבר כאן, ומה שהוא דרך עליו נהיה סלע. איזה מקום זה היה?",
    trace: "עקבות קטנות, של שמונה רגליים. על מה הולכים, כדי שיישארו סימנים כאלה?",
    off: "במים העקבות היו נמחקות. איפה הכול יבש, והרוח מכסה את הסימנים?",
    was: {
      title: "פעם היו כאן דיונות",
      text: "לפני כ-280 מיליון שנה הרוח ערמה כאן חול. הוא כיסה את העקבות, ונהיה סלע.",
    },
  },
  mud: {
    the: "אבן הבוץ",
    kept: "צורה של עלה",
    here: "כאן נשאר עלה",
    asks: "בשכבה הזאת נשארה צורה של עלה.",
    why: "משהו רך כיסה את העלה והתקשה. איפה צומחים עלים, וגם יש הרבה בוץ?",
    trace: "עלה שלם, שנלחץ בתוך בוץ. מי הביא לכאן כל כך הרבה בוץ?",
    off: "עלה כזה צומח ביבשה, והבוץ מגיע עם מים. איפה יש גם וגם?",
    was: {
      title: "פעם זרם כאן נהר",
      text: "לפני כ-285 מיליון שנה נהרות הביאו לכאן בוץ, וצמחים גדלו לידם.",
    },
  },
};
const library: readonly Said[] = [
  { title: "דוגמה: ספר בספרייה", text: "מצאנו ספר יפה. שואלים: מי עוד ירצה לקרוא בו?" },
  { title: "דוגמה: ספר בספרייה", text: "אם מישהו יתלוש ממנו דף, הבאים אחריו כבר לא יראו אותו." },
  { title: "דוגמה: ספר בספרייה", text: "לכן קוראים, רושמים מה שאהבנו, ומחזירים למדף." },
];
const sands: readonly Said[] = [
  { title: "דוגמה: חול בקערה", text: "שופכים חול אדום לקערה. הוא מכסה את התחתית." },
  { title: "דוגמה: חול בקערה", text: "מניחים עליו כפתור. הוא נשאר במקום שבו הוא נפל." },
  { title: "דוגמה: חול בקערה", text: "מכסים בחול צהוב. מה שלמטה הגיע קודם, והכפתור מספר מה קרה באמצע." },
];
const rockHints = {
  whose: ["בנקודה 'הספסל' יש משחק. מי יכול להצטרף אליו?", "חושבים גם על מי שיבוא לכאן בעוד מאה שנה."],
  found: ["חושבים על מי שיעבור בשביל מחר.", "איך זוכרים משהו בלי להזיז אותו?"],
  trace: [
    "בנקודה 'מקרוב' רואים ממה עשויה כל שכבה.",
    "מה היה שם לפני שזה נהיה סלע, ומי היה יכול להשאיר שם סימן?",
  ],
  order: ["כששופכים חול על חול, מי מהם נשאר למטה?", "קוראים את הקיר מלמטה למעלה."],
  was: ["בנקודה 'מה נשאר' רואים אותו שוב.", "מי משאיר סימן כזה היום, ובאיזה מקום?"],
} as const;

function rockSaid(session: Session): Said {
  const { rock: c } = session;
  const { phase, point, round, chosen, hints: many, task, tried } = c.state;
  const { care, find, rock } = task;
  const place = keeps[care];
  const wall = walls[rock];
  const step = c.example.now;
  if (step !== null) return (round ? sands : library)[step] as Said;
  if (point) {
    const told: Record<RockPoint, Said> = {
      scope: place.scope,
      bench: { title: "הספסל", text: place.bench },
      lens: {
        title: "השכבות מקרוב",
        text: "למעלה שברים קטנים, באמצע גרגירים, ולמטה דפים דקים. מה כל אחד מספר?",
      },
      layers: { title: "חול בקערה", text: "מה ששופכים מכסה את מה שכבר היה שם. מה בקערה הגיע קודם?" },
      trace: { title: "מה נשאר בשכבה", text: wall.trace },
      lily: {
        title: "חבצלת ים: בעל חיים, ולא צמח",
        text: "היא נראית כמו פרח, אבל יש לה מערכת עיכול. היא קרובה לכוכב הים, וחיה גם היום.",
      },
    };
    return told[point];
  }
  if (phase === "over")
    return {
      title: "כל שכבה מספרת על מקום אחר",
      text: "פעם ים, פעם דיונות ופעם נהר. היום זה פארק, ושומרים עליו בשביל כולם. לאן ממשיכים?",
      mood: "right",
    };
  if (phase === "looks") {
    const wallSays = find === "trace" ? "מה רואים בזכוכית המגדלת?" : "באיזה סדר השכבות הגיעו?";
    return { title: [place.looks, wallSays, "מה היה כאן פעם?"][round] as string, text: "" };
  }
  const right = phase === "right";
  if (right || phase === "saw") {
    const mood = right ? "right" : "wrong";
    if (!round) {
      if (right) return { title: place.made, text: place.why, mood };
      return { ...(place.off[chosen ?? ""] as Said), mood };
    }
    if (round === 2) {
      if (right) return { ...wall.was, mood };
      const not = chosen === "dunes" ? "מסבירות" : "מסביר";
      return { title: `${answers(chosen ?? "sea")} לא ${not} את זה`, text: wall.off, mood };
    }
    const at = walls[chosen as Rock];
    if (find === "trace") {
      if (right) return { title: at.here, text: at.why, mood };
      return { title: at.here, text: `זה מה ש${at.the} שמרה. איפה נשארה ${wall.kept}?`, mood };
    }
    if (right)
      return find === "first"
        ? {
            title: `${at.the} הייתה כאן ראשונה`,
            text: "החול כיסה אותה, ואחריו הגיר. מה שלמטה הגיע קודם.",
            mood,
          }
        : { title: `${at.the} הגיעה אחרונה`, text: "היא כיסתה את כל מה שתחתיה. מה שלמטה הגיע קודם.", mood };
    return find === "first"
      ? {
          title: `${at.the} לא הייתה ראשונה`,
          text: "כשהיא הגיעה, כבר הייתה שכבה מתחתיה. מי הגיעה לפניה?",
          mood,
        }
      : {
          title: `${at.the} לא הגיעה אחרונה`,
          text: "אחריה הגיעה עוד שכבה וכיסתה אותה. מי כיסתה את כולן?",
          mood,
        };
  }
  const hint =
    rockHints[([care, find === "trace" ? "trace" : "order", "was"] as const)[round] ?? "was"][many - 1];
  if (!round) return { title: "ארצות הברית: הגרנד קניון", text: hint ?? place.asks };
  if (round === 2) return { title: "מה היה כאן פעם?", text: hint ?? `${wall.asks} איזה מקום היה כאן אז?` };
  const again = tried.length > 0;
  if (find === "trace")
    return {
      title: "קוראים את הקיר של הקניון",
      text: hint ?? `${again ? "אז" : "לפקחית יש מודל של הקיר, שכבה על שכבה."} באיזו מהן נשארה ${wall.kept}?`,
    };
  return {
    title: "קוראים את הקיר של הקניון",
    text:
      hint ??
      `${again ? "אז" : "השכבות במודל הגיעו אחת אחרי השנייה."} מי משלוש אלה הגיעה ${find === "first" ? "ראשונה" : "אחרונה"}?`,
  };
}

// ---- The coast of Canada

const cedars: Record<
  Tree,
  {
    asks: string;
    looks: string;
    made: string;
    why: string;
    off: Partial<Record<CanoeAnswer, Said>>;
    forest: string;
    house: string;
  }
> = {
  bark: {
    asks: "על החוף הזה חי עם הנוּ-צ'ה-נולת. מקליפת ארז אורגים כאן מחצלות. מה לוקחים מעץ אחד?",
    looks: "מה לוקחים מהעץ?",
    made: "לוקחים רק רצועה",
    why: "כך הארז ממשיך לגדול. מי שאוספות את הקליפה הן בדרך כלל נשים, והן יודעות בדיוק כמה.",
    off: {
      all: { title: "לא את כל הקליפה", text: "היא מגינה על העץ, ובלעדיה הוא לא יחיה. אז מה כן לוקחים?" },
      branches: {
        title: "לא ענפים",
        text: "מחצלת אורגים מפסים דקים וארוכים. מאיפה בעץ אפשר לקלף פס כזה?",
      },
    },
    forest: "ארז חי כאן מאות שנים. מה הוא צריך שיישאר לו, כדי להמשיך לגדול?",
    house: "גם הבית והסירה עשויים מארז. מה יקרה ליער, אם ניקח יותר ממה שצריך?",
  },
  season: {
    asks: "על החוף הזה חי עם הנוּ-צ'ה-נולת. סירה שלמה עושים מארז אחד. באיזו עונה לא כורתים?",
    looks: "באיזו עונה לא כורתים?",
    made: "באביב לא כורתים",
    why: "אז ציפורים מקננות בעצים. מחכים לסתיו או לחורף, ורק אז בוחרים ארז אחד.",
    off: {
      autumn: { title: "בסתיו דווקא כן", text: "הגוזלים כבר עפו, והקינים ריקים. באיזו עונה הם מלאים?" },
      winter: { title: "בחורף דווקא כן", text: "אז אין גוזלים על העצים. באיזו עונה הקינים מלאים?" },
    },
    forest: "בין הענפים יש קינים של ציפורים. מתי יש בהם ביצים וגוזלים?",
    house: "גם הבית עשוי מארז. אפשר לחכות כמה חודשים עד שמביאים עץ. בשביל מי מחכים?",
  },
};
const steams: Record<
  Wood,
  {
    asks: string;
    looks: string;
    made: string;
    why: string;
    off: Partial<Record<CanoeAnswer, Said>>;
    fire: string;
  }
> = {
  soft: {
    asks: "הסירה נחצבה מארז אחד, והיא עוד צרה. מה ירכך את העץ, כדי שאפשר יהיה לפתוח אותה?",
    looks: "האם העץ מתרכך?",
    made: "החום והמים מרככים את העץ",
    why: "האבנים מהאש מחממות את המים, והאדים נכנסים לעץ. עכשיו הוא מתכופף ולא נשבר.",
    off: {
      sun: { title: "השמש רק מייבשת אותו", text: "עץ יבש נסדק כשפותחים אותו. מה ייתן לו גם חום וגם מים?" },
      hammer: { title: "העץ רעד, ונשאר קשה", text: "ממכה חזקה הוא עלול להיסדק. מה ירכך אותו מבפנים?" },
    },
    fire: "שמים אבנים באש עד שהן לוהטות. מה יקרה למים, אם אחת מהן תיפול לתוכם?",
  },
  steam: {
    asks: "אבנים לוהטות מחממות את המים שבסירה, אבל האדים בורחים. מה ישאיר אותם ליד העץ?",
    looks: "האם האדים נשארים?",
    made: "המחצלות שומרות על האדים",
    why: "החום נשאר בסירה כמעט שעה, והעץ מתרכך מקצה לקצה. גם המחצלות עשויות מארז.",
    off: {
      stir: { title: "האדים ממשיכים לברוח", text: "כשמערבבים, המים רק מתקררים מהר יותר. מה יעצור את האדים?" },
      fan: { title: "הרוח לקחה את האדים", text: "הם התפזרו, והעץ מתקרר. מה יעצור אותם מלמעלה?" },
    },
    fire: "האבנים לוהטות, והן מחממות את המים. לאן הולכים האדים שעולים מהם?",
  },
};
const berries: readonly Said[] = [
  { title: "דוגמה: שיח אוכמניות", text: "רוצים אוכמניות לעוגה. גם הציפורים אוכלות מהשיח הזה." },
  { title: "דוגמה: שיח אוכמניות", text: "שואלים: כמה צריך לעוגה אחת? ומה יישאר לציפורים?" },
  { title: "דוגמה: שיח אוכמניות", text: "ממלאים קערה קטנה ועוצרים. גם בשנה הבאה יהיה מה לקטוף." },
];
const pasta: readonly Said[] = [
  { title: "דוגמה: ספגטי", text: "ספגטי יבש הוא ישר וקשה. אם מכופפים אותו, הוא נשבר." },
  { title: "דוגמה: ספגטי", text: "שמים אותו בסיר עם מים רותחים. החום והמים נכנסים לתוכו." },
  { title: "דוגמה: ספגטי", text: "עכשיו הוא רך. אפשר לכופף אותו לכל צורה, והוא לא נשבר." },
];
const hammock: readonly Said[] = [
  { title: "דוגמה: ערסל", text: "ערסל ריק הוא צר, והבד שלו כמעט ישר." },
  { title: "דוגמה: ערסל", text: "נכנסים אליו, והצדדים שלו מתרחקים זה מזה. מסתכלים עליו מהצד." },
  { title: "דוגמה: ערסל", text: "מי ששוכב בו נמוך מהחבלים. כשמשהו מתרחב, גם הגובה שלו משתנה." },
];
const canoeHints = {
  bark: ["מחצלת ארוגה מפסים דקים וארוכים. מאיפה בעץ הם באים?", "מה יעזור לעץ להמשיך לגדול אחרי שלקחנו?"],
  season: ["מי עוד גר בתוך העצים?", "בנקודה 'היער' רואים את הענפים. מתי מגדלים שם גוזלים?"],
  soft: ["מתי ספגטי מתכופף: כשהוא יבש, או אחרי שבישלו אותו?", "העץ צריך חום וגם מים. מה מביא את שניהם?"],
  steam: ["מה עושים בסיר, כדי שהמים יישארו חמים?", "אדים עולים למעלה. מה יעצור אותם שם?"],
  opens: [
    "לוקחים דף שמקופל לאורך, כמו סירה, ופותחים אותו לאט באמצע.",
    "בנקודה 'תרמיל' רואים משהו שנפתח כך. מה זז בו למעלה?",
  ],
} as const;

function canoeSaid(session: Session): Said {
  const { canoe } = session;
  const { phase, point, round, chosen, hints: many, task, tried } = canoe.state;
  const [tree, wood] = [cedars[task.tree], steams[task.wood]];
  const step = canoe.example.now;
  if (step !== null) return [berries, pasta, hammock][round]?.[step] as Said;
  if (point) {
    const told: Record<CanoePoint, Said> = {
      forest: { title: "היער", text: tree.forest },
      house: { title: "הבית", text: tree.house },
      fire: { title: "האש", text: wood.fire },
      grain: {
        title: "העץ מקרוב",
        text:
          round > 1
            ? "הסיבים עוברים לאורך הסירה, ולא נמתחים. אם הצדדים זזים, מה עוד חייב לזוז?"
            : "העץ בנוי מסיבים ארוכים, צמודים זה לזה. מה יעזור להם לזוז ולא להישבר?",
      },
      pod: { title: "תרמיל של אפונה", text: "לוחצים עליו, והצדדים שלו נפתחים. מה קורה לשני החודים שלו?" },
    };
    return told[point];
  }
  if (phase === "over")
    return {
      title: "הסירה על המים",
      text: "היא נעשתה מעץ אחד, והאדים פתחו אותה. מאחוריה עובר הלווייתן האפור, בדרך צפונה.",
      mood: "right",
    };
  if (phase === "looks")
    return { title: [tree.looks, wood.looks, "מה עולה, ומה יורד?"][round] as string, text: "" };
  const right = phase === "right";
  if (right || phase === "saw") {
    const mood = right ? "right" : "wrong";
    if (round === 2)
      return {
        title: right ? "כן, הקצוות עלו" : "דווקא הקצוות עלו",
        text: "הצדדים זזו החוצה, והקצוות התרוממו. סירה כזאת רחבה, ועוברת טוב יותר מעל גלים.",
        mood,
      };
    const at = round ? wood : tree;
    return right ? { title: at.made, text: at.why, mood } : { ...(at.off[chosen ?? "all"] as Said), mood };
  }
  const hint = canoeHints[([task.tree, task.wood, "opens"] as const)[round] ?? "opens"][many - 1];
  if (!round) return { title: "קנדה: הארזים שליד הים", text: hint ?? tree.asks };
  if (round === 2)
    return {
      title: "פותחים את הסירה",
      text: hint ?? "העץ רך, ומושכים את הצדדים החוצה. מה יהיה אז הכי גבוה בסירה?",
    };
  return { title: tried.length ? "אז מה כן יעזור?" : "סירה מעץ אחד", text: hint ?? wood.asks };
}

// ---- Before the globe: who is the next neighbour?

const whale: Said = {
  title: "הלווייתן האפור",
  text: "בחורף הוא במים החמים של מקסיקו, ובקיץ בים הקר שבצפון.",
};
const clues: Record<Clue, { asks: string; why: string; story: Said }> = {
  butterflies: {
    asks: "בימי החג מגיעים למקסיקו המוני פרפרים כתומים, מצפון. מאיזו שכנה?",
    why: "הם עפים גם מקנדה, ומגיעים בדיוק לחג. יש מי שרואים בהם את הנשמות שבאות לבקר.",
    story: {
      title: "פרפר המונרך",
      text: "הוא עף אלפי קילומטרים אל ההרים של מקסיקו, ושם הוא עובר את החורף.",
    },
  },
  river: {
    asks: "נהר גדול, הריו גרנדה, זורם לאורך הגבול הצפוני של מקסיקו. מי בצד השני?",
    why: "הנהר הוא חלק ארוך מהגבול. במקסיקו קוראים לו ריו בראבו.",
    story: { title: "הריו גרנדה", text: "השם אומר 'הנהר הגדול'. הוא נשפך אל מפרץ מקסיקו, ממזרח." },
  },
  north: {
    asks: "הלווייתן האפור יוצא ממקסיקו ושט צפונה לאורך החוף. ליד איזו שכנה הוא עובר?",
    why: "הוא שט לאורך כל החוף שלה, ואחר כך ליד קנדה. בדרך אליה יורדים לפגוש אותו.",
    story: whale,
  },
  falls: {
    asks: "מפלי הניאגרה נופלים ממש על הגבול הצפוני של ארצות הברית. מי בצד השני?",
    why: "הגבול עובר בתוך הנהר, ולכן רואים את המפלים משתי המדינות.",
    story: { title: "מפלי הניאגרה", text: "אלה שלושה מפלים יחד. הגדול שבהם נקרא 'הפרסה', לפי הצורה שלו." },
  },
  line: {
    asks: "חלק ארוך מהגבול הצפוני הוא קו ישר, לאורך קו הרוחב 49. מי מעל הקו?",
    why: "במערב הגבול הולך לפי קו שעל המפה, ולא לפי נהר או הר.",
    story: { title: "קו הרוחב 49", text: "כל המקומות שעל הקו הזה רחוקים במידה שווה מקו המשווה." },
  },
  coast: {
    asks: "הלווייתן האפור ממשיך לשוט צפונה לאורך החוף. ליד איזו שכנה הוא עובר עכשיו?",
    why: "הוא עובר לאורך החוף שלה, בדרך אל הים הקר שבו הוא אוכל כל הקיץ.",
    story: { ...whale, text: "בקיץ הוא אוכל בים הקר שבצפון, ובסתיו הוא חוזר דרומה אל המים החמים." },
  },
};
const rhine: readonly Said[] = [
  { title: "דוגמה: צרפת", text: "מחפשים שכנה של צרפת. הרמז: נהר הריין זורם בגבול שלה, ממזרח." },
  { title: "דוגמה: צרפת", text: "על הגלובוס הצפון למעלה, ולכן המזרח מימין. מסתכלים מימין לצרפת." },
  { title: "דוגמה: צרפת", text: "שם נמצאת גרמניה, והריין זורם ביניהן." },
];
const borders: Record<From, string> = {
  MX: "שלוש ארצות נוגעות במקסיקו: אחת מצפון, ושתיים בצד השני שלה.",
  US: "שלושתן קרובות לארצות הברית. שתיים נוגעות בה ביבשה, ואחת היא אי.",
};
/** Whom one took for it, and where that one is. */
const others: Partial<Record<Neighbour, Said>> = {
  GT: { title: "גואטמלה נמצאת מדרום", text: "גם היא נוגעת במקסיקו, אבל בצד השני. מי נמצאת מצפון?" },
  BZ: { title: "בליז נמצאת מדרום", text: "גם היא נוגעת במקסיקו, אבל בצד השני. מי נמצאת מצפון?" },
  MX: { title: "מקסיקו נמצאת מדרום", text: "ממנה הגענו. מי נוגעת בארצות הברית בצד השני, מצפון?" },
  CU: { title: "קובה היא אי", text: "ים מפריד בינה לבין ארצות הברית. מי נוגעת בה ביבשה, מצפון?" },
};

function waySaid(session: Session): Said {
  const { way } = session;
  const { phase, point, chosen, hints: many, task, tried } = way.state;
  const step = way.example.now;
  if (step !== null) return rhine[step] as Said;
  const { asks, why, story } = clues[task.clue];
  if (point) return point === "story" ? story : { title: "הגבולות", text: borders[task.from] };
  const { next } = ways[task.from];
  if (phase === "looks") return { title: `איפה ${lands[chosen ?? next]}?`, text: "" };
  if (phase === "right" || phase === "over")
    return { title: `${lands[next]}, מצפון`, text: why, mood: "right" };
  if (phase === "saw") return { ...(others[chosen ?? "GT"] as Said), mood: "wrong" };
  const from = lands[task.from];
  const hint = [`על הגלובוס הצפון למעלה. מי נמצאת מעל ${from}?`, "בנקודה 'הגבולות' כל שם כתוב במקום שלו."][
    many - 1
  ];
  return { title: tried.length ? "אז מי השכנה הבאה?" : "מי השכנה הבאה?", text: hint ?? asks };
}
/** What is asked now, or what came of it. */
export function said(session: Session, { phase }: State): Said {
  if (phase === "paper") return paperSaid(session);
  if (phase === "way" || phase === "north") return waySaid(session);
  if (phase === "rock") return rockSaid(session);
  if (phase === "canoe") return canoeSaid(session);
  if (phase === "sea") return seaSaid(session);
  if (phase === "over")
    return {
      title: "מקסיקו, ארצות הברית וקנדה",
      text: "הלווייתן האפור עובר ליד שלושתן. אפשר לצאת שוב, והשאלות יהיו אחרות.",
      mood: "right",
    };
  return {
    title: "קופצים לשכנים",
    text: "מתחילים במקסיקו, אצל אומן שגוזר נייר לחג. אחר כך מוצאים את השכנה הבאה.",
  };
}
