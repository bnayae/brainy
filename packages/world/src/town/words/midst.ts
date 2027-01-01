import type { Act } from "./friends";
import type { Line } from "./tenses";

/** When the bell rang: before somebody began, in the midst of it, or at its end. */
export const whens = ["starts", "midst", "stops"] as const;
export type When = (typeof whens)[number];
/** One puts the bell where the sentence has it. */
export interface Rings {
  kind: "bell";
  act: Act;
  when: When;
}
/** Something is missing in the sentence: the little word, or the end of the verb. */
export interface Lacks {
  kind: "gap";
  act: Act;
  what: "was" | "ing" | "rang";
  many: boolean;
}
export type Amid = (Rings | Lacks) & { id: string; step: number };

/** As one sees it happen, and when it is over. */
const verb: Record<Act, readonly [ing: string, did: string, again: string]> = {
  run: ["runn", "ran", "runs"],
  wave: ["wav", "waved", "waves"],
  drink: ["drink", "drank", "drinks"],
  eat: ["eat", "ate", "eats"],
  jump: ["jump", "jumped", "jumps"],
  read: ["read", "read", "reads"],
};
/** In Hebrew what she was in the midst of, what she began, and what she stopped. */
const means: Record<Act, readonly [midst: string, starts: string, stops: string]> = {
  run: ["רצה", "התחילה לרוץ", "הפסיקה לרוץ"],
  wave: ["נופפה", "התחילה לנופף", "הפסיקה לנופף"],
  drink: ["שתתה", "התחילה לשתות", "הפסיקה לשתות"],
  eat: ["אכלה", "התחילה לאכול", "הפסיקה לאכול"],
  jump: ["קפצה", "התחילה לקפוץ", "הפסיקה לקפוץ"],
  read: ["קראה", "התחילה לקרוא", "הפסיקה לקרוא"],
};
const bell = (step: number, act: Act, when: When): Amid => ({
  id: `${when}-${act}`,
  kind: "bell",
  step,
  act,
  when,
});
const gap = (step: number, act: Act, what: Lacks["what"], many = false): Amid => ({
  id: `${what}-${act}${many ? "-all" : ""}`,
  kind: "gap",
  step,
  act,
  what,
  many,
});

/** What English has to say about what was going on when something else happened. */
export const midst = {
  asks: [
    bell(0, "run", "midst"),
    bell(0, "jump", "starts"),
    bell(0, "read", "midst"),
    bell(0, "run", "stops"),
    bell(0, "jump", "midst"),
    bell(0, "run", "starts"),
    gap(1, "run", "ing"),
    gap(1, "jump", "was", true),
    gap(1, "read", "was"),
    gap(1, "jump", "ing"),
    gap(2, "run", "rang"),
    gap(2, "read", "rang"),
  ] as readonly Amid[],
  /** "She was running when the bell rang." "She ran when the bell rang." "She stopped when the bell rang." */
  says: (act: Act, when: When, many = false): Line => {
    const who = many ? "They" : "She";
    const [ing, did] = verb[act];
    const clip = `${when}-${when === "stops" ? "any" : act}${many ? "-all" : ""}`;
    if (when === "midst")
      return { text: `${who} {${many ? "were" : "was"}} ${ing}{ing} when the bell {rang}.`, clip };
    return { text: `${who} {${when === "stops" ? "stopped" : did}} when the bell {rang}.`, clip };
  },
  /** The sentence without what is missing, and whole. What one may choose, the right one first. */
  missing: ({ act, what, many }: Lacks): { text: string; whole: Line; of: readonly string[] } => {
    const whole = midst.says(act, "midst", many);
    const [ing, did, again] = verb[act];
    const who = many ? "They" : "She";
    const was = many ? "were" : "was";
    if (what === "was")
      return {
        text: `${who} {_} ${ing}ing when the bell rang.`,
        whole,
        of: many ? ["were", "was", "are"] : ["was", "were", "is"],
      };
    if (what === "ing")
      return {
        text: `${who} ${was} {_} when the bell rang.`,
        whole,
        of: [`${ing}ing`, did === act ? act : did, again],
      };
    return { text: `${who} ${was} ${ing}ing when the bell {_}.`, whole, of: ["rang", "rings"] };
  },
  /** What happened, in Hebrew. */
  means: (act: Act, when: When): string => {
    const [amid, starts, stops] = means[act];
    return when === "midst"
      ? `היא ${amid}, ובאמצע צלצל הפעמון`
      : when === "starts"
        ? `הפעמון צלצל, ואז היא ${starts}`
        : `הפעמון צלצל, והיא ${stops}`;
  },
  /** The word that says it. */
  key: (act: Act, when: When): string =>
    when === "midst" ? `was ${verb[act][0]}ing` : when === "starts" ? verb[act][1] : "stopped",
};
