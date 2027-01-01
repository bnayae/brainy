import type { Line } from "./tenses";

/** What somebody did, so that something is left of it. */
export const deeds = ["eat", "drink", "run", "draw", "write", "plant", "spill"] as const;
export type Deed = (typeof deeds)[number];
/** What is left of it: one goes there. */
export interface Left {
  kind: "left";
  deed: Deed;
}
/** The verb is missing: in a sentence, or in a question, where `did` says already when it was. */
export interface Lost {
  kind: "gap";
  deed: Deed;
  asked: boolean;
}
export type Then = (Left | Lost) & { id: string; step: number };

const verbs: Record<
  Deed,
  {
    did: string;
    does: string;
    /** As one sees it happen, up to its ending. */
    ing: string;
    what: string;
    /** In Hebrew: she did it, and what is left. */
    means: string;
    left: string;
  }
> = {
  eat: { did: "ate", does: "eats", ing: "eat", what: " the cake", means: "אכלה את העוגה", left: "פירורים" },
  drink: {
    did: "drank",
    does: "drinks",
    ing: "drink",
    what: " the milk",
    means: "שתתה את החלב",
    left: "כוס ריקה",
  },
  run: { did: "ran", does: "runs", ing: "runn", what: " here", means: "רצה כאן", left: "עקבות" },
  draw: { did: "drew", does: "draws", ing: "draw", what: " a star", means: "ציירה כוכב", left: "כוכב וגיר" },
  write: {
    did: "wrote",
    does: "writes",
    ing: "writ",
    what: " a letter",
    means: "כתבה מכתב",
    left: "מכתב ועט",
  },
  plant: {
    did: "planted",
    does: "plants",
    ing: "plant",
    what: " a flower",
    means: "שתלה פרח",
    left: "פרח באדמה",
  },
  spill: {
    did: "spilled",
    does: "spills",
    ing: "spill",
    what: " the water",
    means: "שפכה את המים",
    left: "שלולית",
  },
};
const left = (deed: Deed): Then => ({ id: `left-${deed}`, kind: "left", step: 0, deed });
const gap = (step: number, deed: Deed, asked = false): Then => ({
  id: `${asked ? "did" : "gap"}-${deed}`,
  kind: "gap",
  step,
  deed,
  asked,
});

/** What English has to say about what is over. */
export const past = {
  asks: [
    ...deeds.map(left),
    gap(1, "eat"),
    gap(1, "drink"),
    gap(1, "run"),
    gap(1, "draw"),
    gap(1, "plant"),
    gap(2, "eat", true),
    gap(2, "drink", true),
    gap(2, "run", true),
    gap(2, "write", true),
  ] as readonly Then[],
  /** "She ate the cake yesterday." */
  did: (deed: Deed): Line => ({
    text: `She {${verbs[deed].did}}${verbs[deed].what} {yesterday}.`,
    clip: `did-${deed}`,
  }),
  /** The same without the day: only the verb says that it is over. */
  once: (deed: Deed): Line => ({
    text: `She {${verbs[deed].did}}${verbs[deed].what}.`,
    clip: `once-${deed}`,
  }),
  /** "She is eating the cake." */
  is: (deed: Deed): Line => ({
    text: `She {is} ${verbs[deed].ing}{ing}${verbs[deed].what}.`,
    clip: `is-${deed}`,
  }),
  /** The sentence without its verb, and whole. What one may choose, the right one first. */
  missing: ({ deed, asked }: Lost): { text: string; whole: Line; of: readonly string[] } => {
    const { did, does, ing, what } = verbs[deed];
    if (asked)
      return {
        text: `Did she {_}${what}?`,
        whole: { text: `{Did} she {${deed}}${what}?`, clip: `asks-${deed}` },
        of: [deed, did],
      };
    return {
      text: `She {_}${what} yesterday.`,
      whole: past.did(deed),
      of: [did, does, `is ${ing}ing`],
    };
  },
  verb: (deed: Deed): string => verbs[deed].did,
  means: (deed: Deed): string => verbs[deed].means,
  left: (deed: Deed): string => verbs[deed].left,
};
