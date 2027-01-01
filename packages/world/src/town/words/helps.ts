import { alike } from "@brainy/game-sdk";
import type { Done } from "./done";
import type { Amid } from "./midst";
import type { Change, Scene } from "./pack";
import { type Seen, seen } from "./seen";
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
  thrice: (a: Seen): string => a.when,
  bell: (a: Amid): string =>
    a.kind === "bell" ? a.when : (tenses.midst.missing(a.act, a.what).of[0] as string),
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
  of: "now" | "days" | "thrice";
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
/** What was already: another verb. */
export const over = (): Extra => {
  const [did, does] = ["ate", "eats"];
  return {
    text: seen.missing("eat", "she", "past").text,
    whole: seen.line("eat", "she", "past"),
    of: "thrice",
    choices: [did, does],
    hints: ["מחפשים במשפט מתי זה קרה.", WHEN],
    shown: { name: own("yesterday"), text: "בעברית: אתמול. זה כבר נגמר." },
    good: `נכון. ${own(did)} אומרת: כבר אכלה.`,
  };
};
/** The word that tells when, and what it says. */
const WORDS: Readonly<Record<Seen["when"], readonly [word: string, means: string]>> = {
  past: ["yesterday", "בעברית: אתמול. זה כבר קרה."],
  now: ["now", "בעברית: עכשיו. זה קורה ברגע זה."],
  soon: ["going to", "עומד לקרות. זה עוד לא קרה."],
};
/** What one sees at the thing itself, and how the verb says so. */
const SEES: Readonly<Record<Seen["when"], readonly [sees: string, says: string]>> = {
  past: ["זה כבר קרה", "הפועל השתנה, והוא עומד לבד."],
  now: ["זה קורה עכשיו", `ולזה יש ${own("ing")} בסוף.`],
  soon: ["זה עוד לא קרה", `ולזה אומרים ${own("going to")}.`],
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
  thrice(now: Pick<Seen, "kind" | "when">): Helps {
    if (now.kind === "hear") {
      const [name, text] = WORDS[now.when];
      return {
        hints: [
          "מסתכלים: איפה זה כבר קרה, איפה זה קורה, ואיפה זה עוד יקרה?",
          `${own("yesterday")}: אתמול. ${own("now")}: עכשיו. ${own("going to")}: עוד מעט. מה שומעים?`,
        ],
        shown: { name: own(name), text },
      };
    }
    const [name, text] = SEES[now.when];
    return {
      hints: [
        "מסתכלים: זה כבר קרה, קורה, או עוד יקרה?",
        `${own("going to")}: עוד לא קרה. ${own("ing")}: קורה עכשיו. בלי שניהם: כבר קרה.`,
      ],
      shown: { name, text },
    };
  },
  bell(now: Bare<Amid>): Helps {
    const { midst } = tenses;
    if (now.kind === "bell")
      return {
        hints: [
          "מסתכלים על הדבר: זה לפני, באמצע או אחרי?",
          `${own("was … ing")}: באמצע. ${own("finished")}: נגמר. פועל לבד: קודם צלצל הפעמון.`,
        ],
        shown: {
          name: { starts: "הפועל עומד לבד", midst: own("was … ing"), stops: own("finished") }[now.when],
          text: `${midst.means(now.act, now.when)}.`,
        },
      };
    const all = "הכול כבר קרה: גם מה שעשו, וגם הצלצול.";
    const many = midst.who(now.act) === "they";
    if (now.what === "was")
      return {
        hints: [all, `${own("was")} לאחת או לאחד, ${own("were")} לכמה. וכמה הם כאן?`],
        shown: { name: many ? "הם כמה" : "זה על אחד", text: "וזה כבר היה, לפני הצלצול." },
      };
    if (now.what === "ing")
      return {
        hints: [all, `${own(midst.was(now.act))} אומרת: כבר היה. ומה יגיד שזה היה באמצע?`],
        shown: {
          name: "זה היה באמצע",
          text: `${own(midst.was(now.act))} ו-${own("ing")} ביחד אומרות את זה.`,
        },
      };
    return { hints: [all, "הפעמון מצלצל בכל יום, או צלצל פעם אחת?"], shown: over().shown };
  },
  done(now: Bare<Done>): Helps {
    const { done } = tenses;
    if (now.kind === "looks")
      return {
        hints: [
          `${own(done.have(now.feat))} לפני הפועל אומרת: זה כבר נעשה.`,
          "אם זה כבר נעשה, מה היינו רואים עכשיו?",
        ],
        shown: {
          name: own(`${done.have(now.feat)} ${done.form(now.feat)}`),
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
    const have = own(done.have(now.feat));
    const many = done.who(now.feat) === "they";
    return now.what === "has"
      ? {
          hints: ["סופרים: אחד, או כמה?", counted("has", "have")],
          shown: {
            name: own(many ? "They" : done.who(now.feat) === "he" ? "He" : "She"),
            text: many ? "הם כמה ביחד." : "זה אחד, ולא כמה.",
          },
        }
      : {
          hints: [
            "מקשיבים לפועל שוב.",
            `אחרי ${have} בא הפועל בצורה של מה שכבר נעשה, ולא של עכשיו או של אתמול.`,
          ],
          shown: {
            name: own(`${done.have(now.feat)} ${done.form(now.feat)}`),
            text: `אחרי ${have} באה הצורה ${own(done.form(now.feat))}.`,
          },
        };
  },
};
