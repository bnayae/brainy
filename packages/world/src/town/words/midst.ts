import { mixed } from "./rounds";
import { type Turn, turns, type Whose } from "./seen";
import type { Line } from "./tenses";

/** How it was when the bell rang: nobody had begun yet, in the midst of it, or it was finished just then. */
export const whens = ["starts", "midst", "stops"] as const;
export type When = (typeof whens)[number];
/** One goes to how it was when the bell rang. */
export interface Rings {
  kind: "bell";
  when: When;
}
/** Something is missing in the sentence: the little word, the end of the verb, or what the bell did. */
export interface Lacks {
  kind: "gap";
  what: "was" | "ing" | "rang";
}
export type Amid = (Rings | Lacks) & { id: string; step: number; act: Turn };

const four = (midst: string, starts: string, stops: string) => ({ midst, starts, stops });
const verbs: Record<
  Turn,
  {
    who: Whose;
    /** As one sees it happen up to its ending, what they did, and what they do. */
    ing: string;
    did: string;
    does: string;
    what: string;
    /** In Hebrew: what was in the midst of it, what came after the bell, and what was finished. */
    means: Record<When, string>;
  }
> = {
  spill: {
    who: "he",
    ing: "spill",
    did: "spilled",
    does: "spills",
    what: " the milk",
    means: four("הוא שפך את החלב, ובאמצע צלצל הפעמון", "הפעמון צלצל, ואז הוא שפך את החלב", ""),
  },
  plant: {
    who: "they",
    ing: "plant",
    did: "planted",
    does: "plant",
    what: " a flower",
    means: four(
      "הם שתלו פרח, ובאמצע צלצל הפעמון",
      "הפעמון צלצל, ואז הם שתלו פרח",
      "הם סיימו לשתול בדיוק כשהפעמון צלצל",
    ),
  },
  eat: {
    who: "she",
    ing: "eat",
    did: "ate",
    does: "eats",
    what: " the cake",
    means: four(
      "היא אכלה את העוגה, ובאמצע צלצל הפעמון",
      "הפעמון צלצל, ואז היא אכלה את העוגה",
      "היא סיימה לאכול בדיוק כשהפעמון צלצל",
    ),
  },
  open: {
    who: "they",
    ing: "open",
    did: "opened",
    does: "open",
    what: " the box",
    means: four("הם פתחו את הקופסה, ובאמצע צלצל הפעמון", "הפעמון צלצל, ואז הם פתחו את הקופסה", ""),
  },
  write: {
    who: "she",
    ing: "writ",
    did: "wrote",
    does: "writes",
    what: " a letter",
    means: four(
      "היא כתבה מכתב, ובאמצע צלצל הפעמון",
      "הפעמון צלצל, ואז היא כתבה מכתב",
      "היא סיימה לכתוב בדיוק כשהפעמון צלצל",
    ),
  },
  paint: {
    who: "he",
    ing: "paint",
    did: "painted",
    does: "paints",
    what: " the wall",
    means: four(
      "הוא צייר על הקיר, ובאמצע צלצל הפעמון",
      "הפעמון צלצל, ואז הוא צייר על הקיר",
      "הוא סיים לצייר בדיוק כשהפעמון צלצל",
    ),
  },
  rain: {
    who: "it",
    ing: "rain",
    did: "rained",
    does: "rains",
    what: "",
    means: four("ירד גשם, ובאמצע צלצל הפעמון", "הפעמון צלצל, ואז ירד גשם", ""),
  },
};
const names = { she: "She", he: "He", they: "They", it: "It" } as const;
const was = (act: Turn) => (verbs[act].who === "they" ? "were" : "was");
/** What one can finish: it takes its time, and then it is whole. */
const ends = (act: Turn) => !!verbs[act].means.stops;
/** What a round asks about, one thing after another. In the midst of it comes most, because that is what is new. */
const ROUND: readonly When[] = ["midst", "starts", "midst", "stops", "midst", "starts"];
const GAPS: readonly Lacks["what"][] = ["was", "ing", "rang"];

/** What English has to say about what was going on when something else happened. */
export const midst = {
  /** A round: every time another thing. Once one has heard some, the last ones are about the words themselves. */
  asks: (met: (id: string) => boolean, random: () => number): readonly Amid[] => {
    const all = mixed(turns, random);
    const knows = turns.filter((t) => whens.some((w) => met(`${w}-${t}`)));
    const gaps = knows.length > 3 ? mixed(GAPS, random).slice(0, 2) : [];
    const last = gaps.length ? mixed(knows, random).slice(0, 2) : [];
    const rest = all.filter((t) => !last.includes(t));
    const list: Amid[] = [];
    for (const when of ROUND.slice(0, ROUND.length - gaps.length)) {
      const i = rest.findIndex((t) => when !== "stops" || ends(t));
      const act = rest.splice(Math.max(0, i), 1)[0];
      if (act) {
        const at = ends(act) || when !== "stops" ? when : "midst";
        list.push({ id: `${at}-${act}`, kind: "bell", step: 0, act, when: at });
      }
    }
    gaps.forEach((what, i) => {
      const act = last[i] as Turn;
      list.push({ id: `${what}-${act}`, kind: "gap", step: 1, act, what });
    });
    return list;
  },
  /** All of the same kind about another thing, for whoever wants to look at one. */
  others: (now: Amid): readonly Amid[] =>
    turns
      .filter((act) => act !== now.act)
      .flatMap((act): Amid[] =>
        now.kind === "gap"
          ? [{ id: `${now.what}-${act}`, kind: "gap", step: 1, act, what: now.what }]
          : whens
              .filter((when) => when !== "stops" || ends(act))
              .map((when) => ({ id: `${when}-${act}`, kind: "bell", step: 0, act, when })),
      ),
  who: (act: Turn): Whose => verbs[act].who,
  ends,
  /** "She was eating the cake when the bell rang." "She ate the cake when …" "She finished when …" */
  says: (act: Turn, when: When): Line => {
    const { who, ing, did, what } = verbs[act];
    const name = names[who];
    if (when === "midst")
      return {
        text: `${name} {${was(act)}} ${ing}{ing}${what} when the bell {rang}.`,
        clip: `midst-${act}`,
      };
    if (when === "starts")
      return { text: `${name} {${did}}${what} when the bell {rang}.`, clip: `starts-${act}` };
    return { text: `${name} {finished} when the bell {rang}.`, clip: `stops-${who}` };
  },
  /** The sentence without what is missing, and whole. What one may choose, the right one first. */
  missing: (act: Turn, what: Lacks["what"]): { text: string; whole: Line; of: readonly string[] } => {
    const whole = midst.says(act, "midst");
    const { who, ing, did, does, what: more } = verbs[act];
    const name = names[who];
    const be = was(act);
    if (what === "was")
      return {
        text: `${name} {_} ${ing}ing${more} when the bell rang.`,
        whole,
        of: be === "were" ? ["were", "was", "are"] : ["was", "were", "is"],
      };
    if (what === "ing")
      return { text: `${name} ${be} {_}${more} when the bell rang.`, whole, of: [`${ing}ing`, did, does] };
    return { text: `${name} ${be} ${ing}ing${more} when the bell {_}.`, whole, of: ["rang", "rings"] };
  },
  /** What happened, in Hebrew. */
  means: (act: Turn, when: When): string => verbs[act].means[when],
  was,
};
