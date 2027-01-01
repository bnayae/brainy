import { done } from "./done";
import type { Act } from "./friends";
import { midst } from "./midst";
import { past } from "./past";
import { soon } from "./soon";

/**
 * When something happens, in sentences about somebody whom one sees. What tells the time in a sentence stands in braces
 * and is another colour, and `_` is what is missing there. The end of a verb that one puts there stands in `<>`.
 */
export interface Line {
  text: string;
  /** Its clip in `voice.json`. */
  clip: string;
}
/** Whoever a sentence tells about. */
export type Who = "she" | "he" | "they";
/** Which days a sentence speaks of, from Sunday on. `some`: any of them, but not all. */
export type When = readonly number[] | "some";
/** Who of them does it now: one goes there. */
export interface Happens {
  kind: "who";
  act: Act;
}
/** One lights the days on which it happens. */
export interface Returns {
  kind: "days";
  act: Act;
  /** Which of the ways to say when. */
  way: string;
}
/** Something is missing in the sentence. `right` is the first of `of`. */
export interface Missing {
  kind: "gap";
  act: Act;
  many: boolean;
  /** `of` what: the little word, the end of the verb, or the end that says again and again. */
  what: "is" | "ing" | "s";
}
export type Ask = (Happens | Returns | Missing) & { id: string; step: number };

const she = { she: "She", he: "He", they: "They" } as const;
/** In Hebrew: she does it, and he does it. */
const does: Record<Act, readonly [she: string, he: string]> = {
  run: ["רצה", "רץ"],
  wave: ["מנופפת", "מנופף"],
  drink: ["שותה", "שותה"],
  eat: ["אוכלת", "אוכל"],
  jump: ["קופצת", "קופץ"],
  read: ["קוראת", "קורא"],
};
const many: Record<Act, string> = {
  run: "רצים",
  wave: "מנופפים",
  drink: "שותים",
  eat: "אוכלים",
  jump: "קופצים",
  read: "קוראים",
};
/** The verb up to its ending, and what follows it where it returns. */
const verb: Record<Act, readonly [ing: string, plain: string, more: string]> = {
  run: ["runn", "run", ""],
  wave: ["wav", "wave", ""],
  drink: ["drink", "drink", " milk"],
  eat: ["eat", "eat", " an apple"],
  jump: ["jump", "jump", ""],
  read: ["read", "read", ""],
};
/** The ways to say on which days, and the same in Hebrew. */
const ways: Record<string, { says: string; before?: boolean; means: string; on: When }> = {
  every: { says: "every day", means: "בכל יום", on: [0, 1, 2, 3, 4, 5, 6] },
  mon: { says: "on Mondays", means: "בימי שני", on: [1] },
  sat: { says: "on Saturdays", means: "בשבתות", on: [6] },
  two: { says: "on Sundays and Wednesdays", means: "בימי ראשון ורביעי", on: [0, 3] },
  never: { says: "never", before: true, means: "אף פעם לא", on: [] },
  some: { says: "sometimes", before: true, means: "לפעמים", on: "some" },
};
const ask = (kind: "who", step: number, act: Act): Ask => ({ id: `${kind}-${act}`, kind, step, act });
const on = (step: number, act: Act, way: string): Ask => ({
  id: `${act}-${way}`,
  kind: "days",
  step,
  act,
  way,
});
const gap = (step: number, act: Act, what: Missing["what"], all = false): Ask => ({
  id: `${what}-${act}${all ? "-all" : ""}`,
  kind: "gap",
  step,
  act,
  many: all,
  what,
});

/** What English has to say about now and about every day. */
export const tenses = {
  /** What one sees happen now: first who does it, then the little word, and then the end of the verb. */
  now: [
    ...(["run", "wave", "drink", "eat", "jump", "read"] as const).map((a) => ask("who", 0, a)),
    gap(1, "wave", "is"),
    gap(1, "jump", "is", true),
    gap(1, "read", "is"),
    gap(1, "run", "is", true),
    gap(2, "jump", "ing"),
    gap(2, "drink", "ing"),
    gap(2, "eat", "ing"),
    gap(2, "wave", "ing", true),
  ],
  /** And what returns: on all days and on some, then never and sometimes, and then the end of the verb. */
  days: [
    on(0, "run", "every"),
    on(0, "drink", "mon"),
    on(0, "read", "sat"),
    on(0, "eat", "every"),
    on(0, "run", "two"),
    on(0, "read", "every"),
    on(1, "drink", "never"),
    on(1, "eat", "some"),
    on(1, "run", "never"),
    on(1, "read", "some"),
    gap(2, "run", "s"),
    gap(2, "read", "s", true),
    gap(2, "drink", "s"),
    gap(2, "run", "s", true),
  ],
  /** What is over, and what is about to happen. */
  past,
  soon,
  /** What was going on when something else happened, and what is done already. */
  midst,
  done,
  week: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  /** "She is waving." */
  happens: (who: Who, act: Act, not = false): Line => ({
    text: `${she[who]} {${who === "they" ? "are" : "is"}${not ? " not" : ""}} ${verb[act][0]}{ing}.`,
    clip: `${who}-${not ? "not" : "is"}-${act}`,
  }),
  /** What whoever does it says about it. */
  tells: (act: Act, he: boolean): Line => ({
    text: `I {am} ${verb[act][0]}{ing}.`,
    clip: `${he ? "me-he" : "me"}-${act}`,
  }),
  /** "She runs every day." */
  returns: (who: Who, act: Act, way: string): Line => {
    const { says, before } = ways[way] as (typeof ways)[string];
    const [, plain, more] = verb[act];
    const does = `${plain}${who === "they" ? "" : "<s>"}${more}`;
    return {
      text: before ? `${she[who]} {${says}} ${does}.` : `${she[who]} ${does} {${says}}.`,
      clip: `${who}-${way}-${act}`,
    };
  },
  /** The same sentence with a gap where the end of its verb belongs. */
  open: (text: string): string => text.replace("<s>", "<_>"),
  /** The sentence without what is missing, and whole. What one may choose, the right one first. */
  missing: ({ act, what, many }: Missing, who: Who): { text: string; whole: Line; of: readonly string[] } => {
    const w = many ? "they" : who;
    const [ing, plain, more] = verb[act];
    if (what === "is")
      return {
        text: `${she[w]} {_} ${ing}ing.`,
        whole: tenses.happens(w, act),
        of: many ? ["are", "is"] : ["is", "are"],
      };
    if (what === "ing")
      return {
        text: `${she[w]} ${many ? "are" : "is"} ${ing}{_}.`,
        whole: tenses.happens(w, act),
        of: ["ing", "s", "ed"],
      };
    return {
      text: `${she[w]} {_}${more} every day.`,
      whole: tenses.returns(w, act, "every"),
      of: many ? [plain, `${plain}<s>`] : [`${plain}<s>`, plain],
    };
  },
  on: (way: string): When => ways[way]?.on ?? [],
  /** Whether it is told of them too. Where "never" or "sometimes" is new, nothing else is. */
  many: (way: string): boolean => !["never", "some"].includes(way),
  means: (way: string): string => ways[way]?.means ?? "",
  says: (way: string): string => ways[way]?.says ?? "",
  /** The whole sentence in Hebrew: "היא רצה בכל יום". */
  tell: (who: Who, act: Act, way: string): string => {
    const { means, before } = ways[way] as (typeof ways)[string];
    const [one, what] = [{ she: "היא", he: "הוא", they: "הם" }[who], tenses.does(who, act)];
    return before ? `${one} ${means} ${what}` : `${one} ${what} ${means}`;
  },
  /** In Hebrew what somebody does. */
  does: (who: Who, act: Act): string => (who === "they" ? many[act] : does[act][who === "he" ? 1 : 0]),
  /** The verb as one sees it happen. */
  ing: (act: Act): string => `${verb[act][0]}ing`,
};
export type Tenses = typeof tenses;
