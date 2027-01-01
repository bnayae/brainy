import type { Line, Who } from "./tenses";

/** When: one sees it in the thing itself. From left to right on the ground, because Hebrew is read from the right. */
export const whens = ["soon", "now", "past"] as const;
export type When = (typeof whens)[number];
/** What one sees happen to a thing, and it was whole before. */
export type Turn = "spill";
export interface Seen {
  id: string;
  step: number;
  turn: Turn;
  who: Who;
  when: When;
}
const people: readonly Who[] = ["she", "he", "they"];
const names = { she: "She", he: "He", they: "They" } as const;
const verbs: Record<
  Turn,
  {
    did: string;
    ing: string;
    what: string;
    means: Record<When, Record<Who, string>>;
  }
> = {
  spill: {
    did: "spilled",
    ing: "spill",
    what: " the milk",
    means: {
      past: { she: "היא שפכה את החלב", he: "הוא שפך את החלב", they: "הם שפכו את החלב" },
      now: { she: "היא שופכת את החלב", he: "הוא שופך את החלב", they: "הם שופכים את החלב" },
      soon: { she: "היא תשפוך את החלב", he: "הוא ישפוך את החלב", they: "הם ישפכו את החלב" },
    },
  },
};
const tells: Record<When, string> = { past: "אתמול", now: "עכשיו", soon: "עוד מעט" };

/** The same deed in three times. */
export const seen = {
  /** All of them, so ordered that in every three each of the times comes once, and she, he and they once too. */
  asks: (random: () => number): readonly Seen[] => {
    const from = Math.floor(random() * 3);
    return people.flatMap((who, w) =>
      whens.map((when, i) => ({
        id: `spill-${when}-${who}`,
        step: (i + w + from) % 3,
        turn: "spill" as const,
        who,
        when,
      })),
    );
  },
  /** "She spilled the milk yesterday." "They are spilling the milk now." "He is going to spill the milk." */
  line: (turn: Turn, who: Who, when: When): Line => {
    const { did, ing, what } = verbs[turn];
    const [name, be] = [names[who], who === "they" ? "are" : "is"];
    if (when === "past") return { text: `${name} {${did}}${what} {yesterday}.`, clip: `did-${turn}-${who}` };
    if (when === "now")
      return { text: `${name} {${be}} ${ing}{ing}${what} {now}.`, clip: `is-${turn}-${who}` };
    return { text: `${name} {${be} going to} ${turn}${what}.`, clip: `going-${turn}-${who}` };
  },
  means: (turn: Turn, who: Who, when: When): string => verbs[turn].means[when][who],
  tells: (when: When): string => tells[when],
  /** Only the verb, as it is at each of the times. */
  verb: (turn: Turn, when: When): string =>
    when === "past"
      ? `{${verbs[turn].did}}`
      : when === "now"
        ? `{is} ${verbs[turn].ing}{ing}`
        : `{is going to}\n${turn}`,
};
