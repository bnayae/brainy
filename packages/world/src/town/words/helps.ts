import { alike } from "@brainy/game-sdk";
import type { Done } from "./done";
import type { Amid } from "./midst";
import type { Change, Scene } from "./pack";
import type { Then } from "./past";
import type { Ahead } from "./soon";
import { type Ask, tenses, type Who } from "./tenses";

/** A piece of the language inside of a Hebrew sentence. */
const own = (text: string) => `\u2066${text}\u2069`;

/**
 * What the help says at the stations of the sentences. It teaches how one finds it and never says what it is
 * (docs/game-patterns.md): `hints` are about the question itself, and never point at one of its choices. `shown` is said
 * only once one looks at another question, where it was found already.
 */
export interface Helps {
  hints: readonly [string, string];
  shown: { name: string; text: string };
}
/** How one knows it is asked about what one has just found, and so there is no example of it. */
export const NONE: Helps["shown"] = { name: "", text: "" };
/** In each circle one hears what is there, and compares it. */
const HEARS = "עומדים בעיגול, ושומעים מה קורה בו. משווים למשפט.";
const COUNTS = "סופרים: אחת, או כמה?";
const WHEN = "שואלים על כל מילה: עכשיו, שוב ושוב, או כבר היה?";
const counted = (one: string, many: string) => `${own(one)}: אחת או אחד. ${own(many)}: כמה ביחד.`;

/** What is asked, wherever it came from. */
type Bare<A> = A extends unknown ? Omit<A, "id" | "step"> : never;
/** What is right there, so that no example comes out the same. */
export const answerOf = {
  now: (a: Ask): string =>
    a.kind === "who" ? a.act : a.kind === "days" ? a.way : (tenses.missing(a, "she").of[0] as string),
  before: (a: Then): string => (a.kind === "left" ? a.deed : (tenses.past.missing(a).of[0] as string)),
  soon: (a: Ahead): string => (a.kind === "gap" ? (tenses.soon.missing(a).of[0] as string) : a.plan),
  bell: (a: Amid): string => (a.kind === "bell" ? a.when : (tenses.midst.missing(a).of[0] as string)),
  done: (a: Done): string =>
    a.kind === "looks"
      ? a.feat
      : ((a.kind === "long" ? tenses.done.long(a.of) : tenses.done.missing(a)).of[0] as string),
};

/** Another one of its kind, where something else is right. Nothing, where the same is right in all of them. */
export function another<A extends { id: string; step: number; kind: string; what?: string; asked?: boolean }>(
  all: readonly A[],
  now: A,
  answer: (a: A) => string,
  turn = 0,
): A | null {
  const kind = (a: A) => `${a.kind} ${a.what} ${a.asked}`;
  return alike(all, now, { kind, tells: (a) => [answer(a)], answer, size: (a) => a.step }, turn);
}

/** And at the other places of the street: another word, and another picture. */
export const otherOf = {
  /** Another letter changes there. Where a silent one comes at the end it is the same in all, and so one looks at a sound. */
  sounds(all: readonly Change[], now: Change, turn = 0): Change | null {
    const letter = (c: Change) => c.letters[0];
    const among = () => all.filter((c) => (now.step === 2 ? c.step === 1 : c.step === now.step));
    return alike(all, now, { among, tells: (c) => [letter(c)], answer: letter, size: (c) => c.step }, turn);
  },
  press(all: readonly Scene[], now: Scene, turn = 0): Scene | null {
    const among = () => all.filter((s) => s.deed !== now.deed);
    const time = (s: Scene) => s.time;
    return alike(all, now, { among, tells: (s) => [s.time], answer: time, size: () => 0 }, turn);
  },
};
/** What the help says at the press. */
export const pressed = {
  hints: [
    "מחפשים בציור סימן: מתי זה קורה?",
    `${own("s")} בסוף: כל יום. ${own("is")} ו-${own("ing")}: עכשיו. ${own("ed")}: כבר קרה.`,
  ],
  when: { every: "קורה כל יום", now: "קורה עכשיו", before: "כבר קרה אתמול" },
} as const;

/** A sentence that isn't asked there, for where the same is right in all that are. */
export interface Extra extends Helps {
  text: string;
  whole: { text: string; clip: string };
  /** The recording that has it. */
  of: "now" | "days" | "before";
  /** The right one first. */
  choices: readonly string[];
  good: string;
}
/** The end of a verb: here it happens again and again. */
export const ending = (): Extra => ({
  text: "She run{_} every day.",
  whole: { text: "She run{s} every day.", clip: "she-every-run" },
  of: "days",
  choices: ["s", "ing", "ed"],
  hints: helps.now({ kind: "gap", act: "run", many: false, what: "ing" }, "she").hints,
  shown: { name: own("every day"), text: `בכל יום, שוב ושוב. ולשוב ושוב יש ${own("s")} בסוף.` },
  good: "נכון. הסוף של הפועל אומר מתי זה קורה.",
});
/** One or some: here there are some. */
export const counting = (): Extra => ({
  text: "They {_} jumping.",
  whole: { text: "They {are} jumping.", clip: "they-is-jump" },
  of: "now",
  choices: ["are", "is"],
  hints: [COUNTS, counted("is", "are")],
  shown: { name: own("They"), text: "בעברית: הם. זה כמה ביחד." },
  good: `נכון. ${own("are")}, כי הם כמה.`,
});
/** What was already: another verb. */
export const over = (): Extra => {
  const { text, whole, of } = tenses.past.missing({ kind: "gap", deed: "eat", asked: false });
  return {
    text,
    whole,
    of: "before",
    choices: of,
    hints: ["מחפשים במשפט מתי זה קרה.", WHEN],
    shown: { name: own("yesterday"), text: "בעברית: אתמול. זה כבר נגמר." },
    good: `נכון. ${own(of[0] as string)} אומרת: כבר אכלה.`,
  };
};

export const helps = {
  now(now: Bare<Ask>, who: Who): Helps {
    if (now.kind === "who")
      return {
        hints: [`המילה שלפני ${own("ing")} אומרת מה עושים.`, HEARS],
        shown: { name: own(tenses.ing(now.act)), text: `בעברית: ${tenses.does(who, now.act)}.` },
      };
    if (now.kind === "days")
      return {
        hints: ["חלק אחד במשפט אומר מתי זה קורה.", "שואלים על כל אבן: המשפט מדבר גם על היום הזה?"],
        shown: { name: own(tenses.says(now.way)), text: `בעברית: ${tenses.means(now.way)}.` },
      };
    if (now.what === "s")
      return {
        hints: ["מקשיבים לסוף של הפועל.", COUNTS],
        shown: now.many
          ? { name: own("They"), text: `הם כמה, ואז אין ${own("s")} בסוף.` }
          : {
              name: own(who === "he" ? "He" : "She"),
              text: `${who === "he" ? "הוא אחד" : "היא אחת"}, ואז יש ${own("s")} בסוף.`,
            },
      };
    if (now.what === "is")
      return {
        hints: [COUNTS, counted("is", "are")],
        shown: {
          name: own(now.many ? "They" : who === "he" ? "He" : "She"),
          text: now.many ? "הם כמה ביחד." : who === "he" ? "הוא אחד." : "היא אחת.",
        },
      };
    return {
      hints: [
        "מחפשים מתי זה קורה: במשפט, ולנגד עינינו.",
        `${own("ing")}: עכשיו. ${own("s")}: שוב ושוב. ${own("ed")}: כבר היה.`,
      ],
      shown: { name: "זה קורה לנגד עינינו", text: `עכשיו, ולזה יש ${own("ing")} בסוף.` },
    };
  },
  before(now: Bare<Then>): Helps {
    const { past } = tenses;
    if (now.kind === "left")
      return {
        hints: [`המילה שאחרי ${own("She")} אומרת מה היא עשתה.`, HEARS],
        shown: {
          name: own(past.verb(now.deed)),
          text: `בעברית: ${past.means(now.deed)}. מה נשאר מזה? ${past.left(now.deed)}.`,
        },
      };
    return now.asked
      ? {
          hints: ["מי כבר אומר בשאלה שזה היה?", "כשהזמן כבר נאמר, הפועל לא אומר אותו שוב."],
          shown: { name: own("Did"), text: "כבר אומרת שזה היה. הפועל נשאר פשוט." },
        }
      : {
          hints: ["מחפשים במשפט מתי זה קרה.", WHEN],
          shown: { name: own("yesterday"), text: "בעברית: אתמול. זה כבר נגמר." },
        };
  },
  soon(now: Bare<Ahead>): Helps {
    const { soon } = tenses;
    if (now.kind === "needs")
      return {
        hints: [
          `המילים שאחרי ${own("going to")} אומרות מה עומד לקרות.`,
          "מסתכלים מה כבר כאן, ושואלים: מה עוד חסר בשביל זה?",
        ],
        shown: { name: own("is going to"), text: `עומד לקרות. ${soon.means(now.plan)}.` },
      };
    if (now.kind === "will")
      return {
        hints: ["הבטחה היא על משהו שעוד לא קרה.", "שואלים על כל משפט: זה כבר קרה, או עוד יקרה?"],
        shown: { name: own("will"), text: `זה עוד יקרה. בעברית: ${soon.will(now.plan).means}.` },
      };
    return now.what === "is"
      ? { hints: [COUNTS, counted("is", "are")], shown: counting().shown }
      : {
          hints: ["מקשיבים לסוף של הפועל.", `${own("going to")} כבר אומרת שזה עוד מעט. צריך לומר את זה שוב?`],
          shown: { name: own("going to"), text: "כבר אומרת שזה עוד מעט. הפועל נשאר פשוט." },
        };
  },
  bell(now: Bare<Amid>): Helps {
    const { midst } = tenses;
    if (now.kind === "bell")
      return {
        hints: [
          "שואלים: כשהפעמון צלצל, היא התחילה, הייתה באמצע, או הפסיקה?",
          "עומדים בעיגול, ושומעים את המשפט שלו. משווים.",
        ],
        shown: {
          name: own(midst.key(now.act, now.when)),
          text: `בעברית: ${midst.means(now.act, now.when)}.`,
        },
      };
    const all = "הכול כבר קרה: גם מה שעשו, וגם הצלצול.";
    if (now.what === "was")
      return {
        hints: [all, COUNTS],
        shown: {
          name: own(now.many ? "They" : "She"),
          text: now.many ? "הם כמה, וזה כבר היה." : "היא אחת, וזה כבר היה.",
        },
      };
    if (now.what === "ing")
      return {
        hints: [all, `${own("was")} אומרת: היה. ומה יגיד שהיא הייתה באמצע?`],
        shown: { name: "היא הייתה באמצע", text: `${own("was")} ו-${own("ing")} ביחד אומרות את זה.` },
      };
    return { hints: [all, WHEN], shown: over().shown };
  },
  done(now: Bare<Done>): Helps {
    const { done } = tenses;
    if (now.kind === "looks")
      return {
        hints: [`${own("has")} כאן אומרת: זה כבר נעשה, ורואים את זה.`, HEARS],
        shown: {
          name: own(`has ${done.form(now.feat)}`),
          text: `בעברית: ${done.means(now.feat)}. איך זה נראה עכשיו?`,
        },
      };
    if (now.kind === "long") {
      const { of, means } = done.long(now.of);
      return {
        hints: [
          `${own("for")}: כמה זמן. ${own("since")}: ממתי.`,
          "מה כתוב אחרי הרווח: כמה זמן, או הרגע שבו זה התחיל?",
        ],
        shown: {
          name: `בעברית: ${means}`,
          text: of[0] === "since" ? "זה הרגע שבו זה התחיל." : "זה כמה זמן.",
        },
      };
    }
    return now.what === "has"
      ? {
          hints: [COUNTS, counted("has", "have")],
          shown: { name: own(now.many ? "They" : "She"), text: now.many ? "הם כמה ביחד." : "היא אחת." },
        }
      : {
          hints: [
            "מקשיבים לפועל שוב.",
            `אחרי ${own(now.many ? "have" : "has")} באה צורה מיוחדת. משווים כל מילה למה ששומעים.`,
          ],
          shown: {
            name: own(`has ${done.form(now.feat)}`),
            text: `אחרי ${own("has")} באה הצורה ${own(done.form(now.feat))}.`,
          },
        };
  },
};
