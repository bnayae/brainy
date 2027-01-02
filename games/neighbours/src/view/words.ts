import {
  type Animal,
  type Answer,
  breathes,
  type Choice,
  type Clue,
  type Feast,
  type FeastAnswer,
  type Form,
  forms,
  type Neighbour,
  type PaperPoint,
  type Point,
  type SeaPoint,
  type Session,
  type State,
  type Tool,
  type WayPoint,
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
const lands: Record<Neighbour, string> = { US: "ארצות הברית", GT: "גואטמלה", BZ: "בליז" };
const isTool = (a: Choice): a is Tool => a in chisels;
/** What is written under each circle. */
export function answers(a: Choice): string {
  if (isTool(a)) return chisels[a].name;
  if (a in feastNames) return feastNames[a as FeastAnswer];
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
  // One presses the jelly itself.
  jelly: { name: "אל ה-DNA", side: "left", drawing: "" },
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

// ---- Before the globe: who is the next neighbour?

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
    story: { title: "הלווייתן האפור", text: "בחורף הוא במים החמים של מקסיקו, ובקיץ בים הקר שבצפון." },
  },
};
const rhine: readonly Said[] = [
  { title: "דוגמה: צרפת", text: "מחפשים שכנה של צרפת. הרמז: נהר הריין זורם בגבול שלה, ממזרח." },
  { title: "דוגמה: צרפת", text: "על הגלובוס הצפון למעלה, ולכן המזרח מימין. מסתכלים מימין לצרפת." },
  { title: "דוגמה: צרפת", text: "שם נמצאת גרמניה, והריין זורם ביניהן." },
];
const wayPoints = (id: WayPoint, clue: Clue): Said =>
  id === "story"
    ? clues[clue].story
    : { title: "הגבולות", text: "שלוש ארצות נוגעות במקסיקו: אחת מצפון, ושתיים בצד השני שלה." };

function waySaid(session: Session): Said {
  const { way } = session;
  const { phase, point, chosen, hints: many, task, tried } = way.state;
  const step = way.example.now;
  if (step !== null) return rhine[step] as Said;
  if (point) return wayPoints(point, task.clue);
  const { asks, why } = clues[task.clue];
  if (phase === "looks") return { title: `איפה ${lands[chosen ?? "US"]}?`, text: "" };
  if (phase === "right" || phase === "over") return { title: "ארצות הברית, מצפון", text: why, mood: "right" };
  if (phase === "saw")
    return {
      title: `${lands[chosen ?? "GT"]} נמצאת מדרום`,
      text: "גם היא נוגעת במקסיקו, אבל בצד השני. מי נמצאת מצפון?",
      mood: "wrong",
    };
  const hint = ["על הגלובוס הצפון למעלה. מי נמצאת מעל מקסיקו?", "בנקודה 'הגבולות' כל שם כתוב במקום שלו."][
    many - 1
  ];
  return { title: tried.length ? "אז מי השכנה הבאה?" : "מי השכנה הבאה?", text: hint ?? asks };
}
/** What is asked now, or what came of it. */
export function said(session: Session, { phase }: State): Said {
  if (phase === "paper") return paperSaid(session);
  if (phase === "way") return waySaid(session);
  if (phase === "sea") return seaSaid(session);
  if (phase === "over")
    return {
      title: "מהחצר במקסיקו ועד הים",
      text: "אפשר לצאת שוב: השאלות יהיו אחרות, ובים ישחו חיות אחרות.",
      mood: "right",
    };
  return {
    title: "קופצים לשכנים",
    text: "מתחילים במקסיקו, אצל אומן שגוזר נייר לחג. אחר כך מוצאים את השכנה הבאה.",
  };
}
