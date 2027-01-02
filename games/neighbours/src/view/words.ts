import { type Animal, type Answer, breathes, type SeaPoint, type Session, type State } from "../logic";

/** What an animal is called, and how it is shown in the middle of a sentence. */
export const named: Record<Animal, { the: string; is: string }> = {
  dolphin: { the: "הדולפין", is: "דולפין" },
  "grey-whale": { the: "הלווייתן האפור", is: "לווייתן אפור" },
  "blue-shark": { the: "הכריש", is: "כריש כחול" },
  "whale-shark": { the: "הכריש הלווייתני", is: "כריש לווייתני" },
};
/** What is written under each circle. */
export const answers = (a: Answer): string =>
  a === "both" ? "שניהם" : a === "up" ? "עולה" : a === "stays" ? "נשאר" : named[a].the;

export const points: Record<SeaPoint, { name: string; side: "left" | "right"; drawing: string }> = {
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
/** What is asked now, or what came of it. */
export function said(session: Session, { phase }: State): Said {
  if (phase === "sea") return seaSaid(session);
  if (phase === "over")
    return {
      title: "עכשיו יודעים מי עולה לנשום",
      text: "אפשר לרדת שוב אל הים, ולפגוש חיות אחרות.",
      mood: "right",
    };
  return {
    title: "קופצים לשכנים",
    text: "האונייה מורידה חלון אל תוך הים. נגלה מי מהחיות שם צריכה לעלות כדי לנשום.",
  };
}
