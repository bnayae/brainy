import { fill, type Mix, type Session, type Step, type Waits } from "../logic";

/** What the button shows: what is in the hands of whoever does it. */
const presses = {
  hammer: "לוחצים על הפטיש.",
  cloth: "לוחצים על המטלית.",
  turn: "לוחצים על החץ שמסתובב.",
  balance: "לוחצים על המאזניים.",
};

/**
 * What to do now, in one short sentence. `chosen`: which of the two metals the circle sets now. `here`: the circle
 * of a question that one stands in, or -1; without the 3D (`flat`) there are buttons. What is only watched, and what has a page of its own, says nothing here.
 */
export function lineOf(
  step: Step,
  session: Session,
  { chosen, flat, here = -1 }: { chosen?: keyof Mix; flat?: boolean; here?: number } = {},
): string | null {
  const { know, why, tried, script } = session.state;
  const { base, extra, trial, tried: was, fit, done } = script.words;
  const fresh = here >= 0 && !session.choice?.wrong.includes(here);
  switch (step) {
    case "where":
      if (flat) return "לוחצים על הניחוש.";
      return fresh ? "זה הניחוש? לוחצים על הווי." : "מציצים בצדדים, והולכים לעיגול של הניחוש.";
    case "closer":
      return "לוחצים על החץ ומסתכלים מקרוב.";
    case "stone":
      return "לוחצים על הווי, ומגלים מאיפה מביאים עוד.";
    case "lift":
      return "יורדים במעלית, או לוחצים על החץ וממשיכים לבנות.";
    case "ore":
      return "לוחצים על הלהבה.";
    case "build":
      return "לוחצים על החץ וממשיכים לבנות.";
    case "pick":
      if (flat) return know.wrong.length ? "לוחצים על מטיל אחר." : "לוחצים על המטיל הנכון.";
      if (fresh) return "זה המטיל? לוחצים על הווי.";
      return know.wrong.length ? "הולכים לעיגול של מטיל אחר." : "הולכים לעיגול של המטיל הנכון.";
    case "known":
      return "לוחצים על החץ וממשיכים.";
    case "guess":
      if (flat) return "לוחצים על הניחוש.";
      return fresh ? "זה הניחוש? לוחצים על הווי." : "הולכים לעיגול של הניחוש.";
    case "peek":
      return "לוחצים על החץ ומציצים פנימה.";
    case "work":
      return trial?.work.line ?? null;
    case "base":
      return `בוחרים כמה ${base.name}.`;
    case "extra":
      return chosen === "extra" ? `בוחרים כמה ${extra.name}.` : `לוחצים על ${extra.the} ובוחרים כמה.`;
    case "change": {
      const { size, cast } = tried?.verdict ?? {};
      return `${was[size ?? (cast === "soft" ? "soft" : "brittle")]} משנים את הכמות.`;
    }
    case "pour":
      return session.given.length > 1 ? "לוחצים על הלהבה ויוצקים." : "הכמויות נכונות? לוחצים על הלהבה.";
    case "strike":
      return presses[script.words.strike.tool ?? "hammer"];
    case "why":
      return script.thing ? "לוחצים על החץ ומגלים למה הוא טוב." : "לוחצים על החץ ומגלים למה.";
    case "again":
      return "לוחצים על החץ העגול ומנסים שוב.";
    case "hit":
      return presses[session.attempt?.act?.tool ?? "hammer"];
    case "on":
      return "לוחצים על החץ וממשיכים.";
    case "question":
      return "לוחצים על החץ לשאלה הבאה.";
    case "sum":
      return "לוחצים על החץ ורואים איך היה.";
    case "reason":
      if (flat) return why.picked === null ? "לוחצים על הסיבה הנכונה." : "לוחצים על סיבה אחרת.";
      if (fresh) return "זאת התשובה? לוחצים על הווי.";
      return why.picked === null ? "הולכים לעיגול של התשובה הנכונה." : "הולכים לעיגול אחר.";
    case "fly":
      return fit.line;
    case "order":
      return session.whole ? done.more : done.next;
    default:
      return null;
  }
}

/** For whoever walks around: first what was reached, and then what waits at the bench. */
export function walkLine(waits: Waits, session: Session): [said: string, next: string] {
  if (waits === "asks") return ["", "בשולחן מחכה אבן ירוקה. בואו לגלות מאיפה באה המתכת"];
  if (waits === "ore") return ["הבאתם אבנים ירוקות!", "בשולחן מכניסים אותן לאש"];
  if (waits === "test") return ["המבחן מחכה.", "בשולחן ממשיכים אותו"];
  const { script, order } = session.state;
  const [said, next] = script.words.walk[waits];
  return [said, fill(next, { name: order.name })];
}
