import {
  type Animal,
  type Answer,
  breathes,
  type Choice,
  type Form,
  forms,
  type PaperPoint,
  type Point,
  type SeaPoint,
  type Session,
  type State,
  type Tool,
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
const isTool = (a: Choice): a is Tool => a in chisels;
/** What is written under each circle. */
export function answers(a: Choice): string {
  if (isTool(a)) return chisels[a].name;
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
  feast: {
    name: "החג",
    side: "right",
    drawing:
      "M3 5c6 2.500 12 2.500 18 0M5 6v8l2.200-1.800L9.400 14V6.800M14.600 6.800V14l2.200-1.800L19 14V6",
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
const paperPoints = (id: PaperPoint, round: number): Said =>
  id === "feast"
    ? {
        title: "לכבוד מה?",
        text: "ביום המתים תולים דפים כאלה מעל שולחן עם פרחים ונרות, וזוכרים את מי שאיננו.",
      }
    : id === "side"
      ? { title: "הערימה מהצד", text: "הדפים דקים מאוד, ומסומרים זה על זה. האזמל עובר בהם עד הלוח." }
      : round
        ? { title: "האזמל", text: "זה הקו שהוא משאיר במכה אחת. כמה כאלה מקיפים את הצורה?" }
        : { title: "האזמלים", text: "זה הקו שכל אזמל משאיר במכה אחת. מאיזה קו בנויה הצורה שחסרה?" };
const square: readonly Said[] = [
  { title: "דוגמה: ריבוע", text: "מסתכלים על הצד שלו: הוא ישר. לכן לוקחים אזמל עם קצה ישר." },
  { title: "דוגמה: ריבוע", text: "מכה אחת משאירה צלע אחת. מסובבים את האזמל, ומכים שוב." },
  { title: "דוגמה: ריבוע", text: "אחרי הצלע הרביעית הקו נסגר, והריבוע נופל." },
];
const paperHints = [
  [
    "מסתכלים על הצד של הצורה: הוא ישר, מתעגל או נשבר בפינה?",
    "בנקודה שבצד רואים מה כל אזמל משאיר. איפה אותו הקו?",
  ],
  ["עוברים עם האצבע סביב הצורה, וסופרים את הקווים.", "כל מכה משאירה קו אחד. הצורה נופלת כשהקו נסגר."],
  ["כל דף דק מאוד. כמה כאלה יש בערימה?", "בנקודה שבצד רואים את הערימה מהצד."],
] as const;

function paperSaid(session: Session): Said {
  const { paper } = session;
  const { phase, point, round, tried, chosen, hints: many } = paper.state;
  const step = paper.example.now;
  if (step !== null) return square[step] as Said;
  if (point) return paperPoints(point, round);
  const { one, made, why } = things[paper.form];
  const { the } = chisels[paper.tool];
  if (phase === "over")
    return {
      title: "הנייר תלוי לכבוד החג",
      text: "אזמל משאיר את הצורה של הקצה שלו, ומכה אחת חותכת ערימה שלמה.",
      mood: "right",
    };
  if (phase === "cuts")
    return {
      title: ["מה ישאיר האזמל?", "מתי הצורה נופלת?", "כמה דפים עולים אל החוטים?"][round],
      text: "",
    } as Said;
  if (phase === "right" || phase === "saw") {
    const mood = phase === "right" ? "right" : "wrong";
    if (round === 2)
      return {
        title: phase === "right" ? "כן, 50 דפים במכה אחת" : "היו שם 50 דפים",
        text: "האומן מסמר כ-50 דפים זה על זה, והמכה עוברת את כולם.",
        mood,
      };
    if (phase === "right") return { title: made, text: why, mood };
    if (!round) {
      const { the, leaves } = chisels[chosen as Tool];
      return { title: `${the} משאיר ${leaves}`, text: "זה לא הקו של הצורה שחסרה. איזה אזמל כן מתאים?", mood };
    }
    const n = Number(chosen?.split("-")[1]);
    return n < forms[paper.form].blows
      ? { title: "הצורה עוד מחוברת לדף", text: "הקו לא נסגר, ולכן היא לא נופלת. כמה מכות יסגרו אותו?", mood }
      : { title: "הצורה נפלה עוד קודם", text: "היא נופלת ברגע שהקו נסגר. אחרי כמה מכות זה קרה?", mood };
  }
  const hint = paperHints[round][many - 1];
  if (round === 2)
    return { title: "וכמה דפים נחתכו?", text: hint ?? "על הלוח יש ערימה. בכמה דפים עוברת מכה אחת של הפטיש?" };
  if (round)
    return { title: "כמה מכות צריך?", text: hint ?? `${the} מקיף עכשיו ${one}. אחרי כמה מכות הצורה תיפול?` };
  return {
    title: "מקסיקו: נייר גזור לחג",
    text: hint ?? `חסר ${one} אחד בפרח. ${tried.length ? "אז איזה" : "איזה"} אזמל ישאיר את הצורה הזאת?`,
  };
}
/** What is asked now, or what came of it. */
export function said(session: Session, { phase }: State): Said {
  if (phase === "paper") return paperSaid(session);
  if (phase === "sea") return seaSaid(session);
  if (phase === "over")
    return {
      title: "מהחצר במקסיקו ועד הים",
      text: "אפשר לצאת שוב: הנייר יהיה אחר, ובים ישחו חיות אחרות.",
      mood: "right",
    };
  return {
    title: "קופצים לשכנים",
    text: "מתחילים במקסיקו, אצל אומן שגוזר נייר לחג. משם יורדים אל הלווייתן שבים.",
  };
}
