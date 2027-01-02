import type { Mix, Session, Step, Waits } from "../logic";

/**
 * What to do now, in one short sentence. `chosen`: the metal that the circle sets now. `here`: the circle
 * of a question that one stands in, or -1; without the 3D (`flat`) there are buttons. What is only watched, and what has a page of its own, says nothing here.
 */
export function lineOf(
  step: Step,
  session: Session,
  { chosen, flat, here = -1 }: { chosen?: keyof Mix; flat?: boolean; here?: number } = {},
): string | null {
  const { know, why, tried } = session.state;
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
      return "לוחצים על החץ ויוצקים לוח חדש.";
    case "copper":
      return "בוחרים כמה נחושת.";
    case "tin":
      return chosen === "tin" ? "בוחרים כמה בדיל." : "לוחצים על הבדיל ובוחרים כמה.";
    case "change": {
      const { size, cast } = tried?.verdict ?? {};
      const was = size ? (size === "less" ? "קטן מדי" : "גדול מדי") : cast === "soft" ? "רך מדי" : "שביר מדי";
      return `הלוח היה ${was}. משנים את הכמות.`;
    }
    case "pour":
      return session.given.length > 1 ? "לוחצים על הלהבה ויוצקים." : "הכמויות נכונות? לוחצים על הלהבה.";
    case "strike":
      return "לוחצים על הפטיש.";
    case "why":
      return "לוחצים על החץ ומגלים למה.";
    case "again":
      return "לוחצים על החץ העגול ומנסים שוב.";
    case "question":
      return "לוחצים על החץ לשאלה הבאה.";
    case "sum":
      return "לוחצים על החץ ורואים איך היה.";
    case "reason":
      if (flat) return why.picked === null ? "לוחצים על הסיבה הנכונה." : "לוחצים על סיבה אחרת.";
      if (fresh) return "זאת התשובה? לוחצים על הווי.";
      return why.picked === null ? "הולכים לעיגול של התשובה הנכונה." : "הולכים לעיגול אחר.";
    case "fly":
      return "לוחצים על החץ, והלוח עף אל הענק.";
    case "order":
      return session.whole ? "לוחצים על החץ לעוד הזמנה." : "לוחצים על החץ ללוח הבא.";
    default:
      return null;
  }
}

/** For whoever walks around: first what was reached, and then what waits at the bench. */
export function walkLine(waits: Waits, session: Session): [said: string, next: string] {
  switch (waits) {
    case "asks":
      return ["", "בשולחן מחכה אבן ירוקה. בואו לגלות מאיפה באה המתכת"];
    case "ore":
      return ["הבאתם אבנים ירוקות!", "בשולחן מכניסים אותן לאש"];
    case "test":
      return ["המבחן מחכה.", "בשולחן ממשיכים אותו"];
    case "held":
      return ["הלוח מחזיק!", "בשולחן מחברים אותו לענק"];
    case "missed":
      return ["הלוח לא החזיק.", "בשולחן מנסים שוב"];
    case "begun":
      return ["היציקה מחכה.", "בשולחן ממשיכים אותה"];
    case "placed":
      return ["הלוח במקום!", `עכשיו ${session.state.order.name}`];
    case "whole":
      return ["טאלוס שלם!", "בשולחן אפשר לצקת עוד"];
    case "fresh":
      return ["", "בונים ענק מברונזה. בואו לשולחן, יוצקים לו לוח"];
  }
}
