import { answerOf, type Item, type Shape } from "./item";
import { correct, LEARNED, mixedUp, type Round, type Stage } from "./round";
import { type Kind, kindOf } from "./triangle";
import { against, kindName, question } from "./words";

/** One triangle in the summary, with what is said about it. */
export interface Shown {
  shape: Shape;
  stand: Item["stand"];
  /** Which of the three it was. */
  index: number;
  text: string;
}
export interface Summary {
  title: string;
  text: string;
  /** What is suggested first. The other one can be chosen too. */
  next: Stage;
  test: boolean;
  /** Only after a test: every task, what was chosen when it wasn't right, and the answer. */
  answers: { question: string; right: boolean; chosen?: Shown; answer: Shown }[];
  /** Only after a test: how to tell apart the kinds that were mixed up. */
  mixed: (Shown & { title: string })[];
}

const example: Record<Kind, Shape> = {
  right: { angles: [90, 35, 55] },
  acute: { angles: [58, 52, 70] },
  obtuse: { angles: [34, 26, 120] },
};

export function summaryOf(round: Round): Summary {
  const good = correct(round);
  const all = round.items.length;
  const test = round.stage === "test";
  if (!test)
    return {
      title: "חמש המשימות נפתרו",
      text:
        good === all
          ? "כל המשולשים זוהו כבר בניסיון הראשון."
          : `${good} מהם זוהו כבר בניסיון הראשון, והשאר אחרי בדיקה עם הפינה.`,
      next: "test",
      test,
      answers: [],
      mixed: [],
    };
  const learned = good >= LEARNED;
  return {
    title: `${good} מתוך ${all} במבחן`,
    text: learned
      ? "הנושא נלמד: ההבדל בין המשולשים ברור."
      : "חלק מהסוגים עוד מתבלבלים. ההסבר שלהם מחכה כאן, ואחריו אפשר להתאמן ולנסות מבחן חדש.",
    next: learned ? "test" : "practice",
    test,
    answers: round.items.map((t, i) => {
      const a = round.answers[i];
      const first = a?.first ?? 0;
      const answer = answerOf(t);
      const chosen = t.things[first] as Shape;
      return {
        question: question(t),
        right: !!a?.right,
        chosen: a?.right
          ? undefined
          : { shape: chosen, stand: t.stand, index: first, text: `נבחר: ${kindName[kindOf(chosen.angles)]}` },
        answer: {
          shape: t.things[answer] as Shape,
          stand: t.stand,
          index: answer,
          text: `${a?.right ? "" : "התשובה: "}${kindName[t.ask]}`,
        },
      };
    }),
    mixed: mixedUp(round).map((k) => ({
      title: `משולש ${kindName[k]}`,
      shape: example[k],
      stand: "roof",
      index: 0,
      text: against[k],
    })),
  };
}
