import { mixed } from "./rounds";
import type { Line } from "./tenses";

/** When: one sees it in the thing itself. From left to right on the ground, because Hebrew is read from the right. */
export const whens = ["soon", "now", "past"] as const;
export type When = (typeof whens)[number];
/** What one sees happen to a thing. Each has a scene of its own (`scenes.ts`). */
export const turns = ["spill", "plant", "eat", "open", "write", "paint", "rain"] as const;
export type Turn = (typeof turns)[number];
/** Nobody makes it rain. */
export type Whose = "she" | "he" | "they" | "it";
/** `hear`: a sentence, and one goes to its time. `gap`: the verb is missing, and one sees when it is. */
export interface Seen {
  id: string;
  step: number;
  kind: "hear" | "gap";
  turn: Turn;
  who: Whose;
  when: When;
}
const people: readonly Whose[] = ["she", "he", "they"];
const names = { she: "She", he: "He", they: "They", it: "It" } as const;
const four = (she: string, he: string, they: string) => ({ she, he, they, it: "" });
const verbs: Record<
  Turn,
  {
    did: string;
    /** As one sees it happen, up to its ending. */
    ing: string;
    what: string;
    means: Record<When, Record<Whose, string>>;
  }
> = {
  spill: {
    did: "spilled",
    ing: "spill",
    what: " the milk",
    means: {
      past: four("היא שפכה את החלב", "הוא שפך את החלב", "הם שפכו את החלב"),
      now: four("היא שופכת את החלב", "הוא שופך את החלב", "הם שופכים את החלב"),
      soon: four("היא תשפוך את החלב", "הוא ישפוך את החלב", "הם ישפכו את החלב"),
    },
  },
  plant: {
    did: "planted",
    ing: "plant",
    what: " a flower",
    means: {
      past: four("היא שתלה פרח", "הוא שתל פרח", "הם שתלו פרח"),
      now: four("היא שותלת פרח", "הוא שותל פרח", "הם שותלים פרח"),
      soon: four("היא תשתול פרח", "הוא ישתול פרח", "הם ישתלו פרח"),
    },
  },
  eat: {
    did: "ate",
    ing: "eat",
    what: " the cake",
    means: {
      past: four("היא אכלה את העוגה", "הוא אכל את העוגה", "הם אכלו את העוגה"),
      now: four("היא אוכלת את העוגה", "הוא אוכל את העוגה", "הם אוכלים את העוגה"),
      soon: four("היא תאכל את העוגה", "הוא יאכל את העוגה", "הם יאכלו את העוגה"),
    },
  },
  open: {
    did: "opened",
    ing: "open",
    what: " the box",
    means: {
      past: four("היא פתחה את הקופסה", "הוא פתח את הקופסה", "הם פתחו את הקופסה"),
      now: four("היא פותחת את הקופסה", "הוא פותח את הקופסה", "הם פותחים את הקופסה"),
      soon: four("היא תפתח את הקופסה", "הוא יפתח את הקופסה", "הם יפתחו את הקופסה"),
    },
  },
  write: {
    did: "wrote",
    ing: "writ",
    what: " a letter",
    means: {
      past: four("היא כתבה מכתב", "הוא כתב מכתב", "הם כתבו מכתב"),
      now: four("היא כותבת מכתב", "הוא כותב מכתב", "הם כותבים מכתב"),
      soon: four("היא תכתוב מכתב", "הוא יכתוב מכתב", "הם יכתבו מכתב"),
    },
  },
  paint: {
    did: "painted",
    ing: "paint",
    what: " the wall",
    means: {
      past: four("היא ציירה על הקיר", "הוא צייר על הקיר", "הם ציירו על הקיר"),
      now: four("היא מציירת על הקיר", "הוא מצייר על הקיר", "הם מציירים על הקיר"),
      soon: four("היא תצייר על הקיר", "הוא יצייר על הקיר", "הם יציירו על הקיר"),
    },
  },
  rain: {
    did: "rained",
    ing: "rain",
    what: "",
    means: {
      past: { ...four("", "", ""), it: "ירד גשם" },
      now: { ...four("", "", ""), it: "יורד גשם" },
      soon: { ...four("", "", ""), it: "יירד גשם" },
    },
  },
};
const tells: Record<When, string> = { past: "אתמול", now: "עכשיו", soon: "עוד מעט" };
const be = (who: Whose) => (who === "they" ? "are" : "is");
/** The verb as it is at each of the times. */
const form = (turn: Turn, who: Whose, when: When) =>
  when === "past"
    ? verbs[turn].did
    : when === "now"
      ? `${be(who)} ${verbs[turn].ing}ing`
      : `${be(who)} going to ${turn}`;
/** How many of a round are about the verb itself, once one has heard some. */
const GAPS = 2;

/** The same deed in three times. */
export const seen = {
  /**
   * A round: every time another thing happens, so never the same one twice in a row. The times are spread evenly, and
   * she, he and they take turns. What one hasn't `met` comes first.
   */
  asks: (met: (id: string) => boolean, random: () => number, long = 6): readonly Seen[] => {
    const all = mixed(turns, random);
    const met_ = (turn: Turn) => whens.some((w) => met(`hear-${turn}-${w}`));
    const news = all.filter((t) => !met_(t));
    const olds = all.filter(met_);
    // At first it is only heard. Later the last ones are about the verb, of things that one knows.
    const gaps = olds.length >= GAPS ? olds.slice(0, GAPS) : [];
    const hears = [...news, ...olds.filter((t) => !gaps.includes(t))].slice(0, long - gaps.length);
    const times = [...mixed(whens, random), ...mixed(whens, random)];
    const ones = [...mixed(people, random), ...mixed(people, random)];
    return [...mixed(hears, random), ...gaps].map((turn, i): Seen => {
      const kind = gaps.includes(turn) ? "gap" : "hear";
      const [when, one] = [times[i % times.length] as When, ones[i % ones.length] as Whose];
      return {
        id: `${kind}-${turn}-${when}`,
        step: Number(kind === "gap"),
        kind,
        turn,
        when,
        who: turn === "rain" ? "it" : one,
      };
    });
  },
  /** All of the same kind about another thing, for whoever wants to look at one. */
  others: ({ kind, turn: own, who }: Seen): readonly Seen[] =>
    turns
      .filter((turn) => turn !== own)
      .flatMap((turn) =>
        whens.map((when) => ({
          id: `${kind}-${turn}-${when}`,
          step: Number(kind === "gap"),
          kind,
          turn,
          when,
          who: turn === "rain" ? "it" : who === "it" ? "she" : who,
        })),
      ),
  /** "She spilled the milk yesterday." "They are spilling the milk now." "It is going to rain." */
  line: (turn: Turn, who: Whose, when: When): Line => {
    const { did, ing, what } = verbs[turn];
    const name = names[who];
    if (when === "past") return { text: `${name} {${did}}${what} {yesterday}.`, clip: `did-${turn}-${who}` };
    if (when === "now")
      return { text: `${name} {${be(who)}} ${ing}{ing}${what} {now}.`, clip: `is-${turn}-${who}` };
    return { text: `${name} {${be(who)} going to} ${turn}${what}.`, clip: `going-${turn}-${who}` };
  },
  /** The sentence without its verb, and the three that one may choose. */
  missing: (turn: Turn, who: Whose, when: When): { text: string; of: readonly string[] } => ({
    text: `${names[who]} {_}${verbs[turn].what}${when === "past" ? " yesterday" : when === "now" ? " now" : ""}.`,
    of: whens.map((w) => form(turn, who, w).replace("going to ", "going to\n")),
  }),
  means: (turn: Turn, who: Whose, when: When): string => verbs[turn].means[when][who],
  tells: (when: When): string => tells[when],
  form,
};
