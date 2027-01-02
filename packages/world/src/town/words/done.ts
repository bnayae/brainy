import type { Line } from "./tenses";

/** What somebody has done, so that one sees now that it is done. Each has its scene (`scenes.ts`). */
export const feats = ["plant", "open", "eat", "write", "paint", "spill"] as const;
export type Feat = (typeof feats)[number];
type Doer = "she" | "he" | "they";
/** One goes to how it looks now. */
export interface Looks {
  kind: "looks";
  feat: Feat;
}
/** Something is missing in the sentence: the little word, or the form of the verb. */
export interface Wants {
  kind: "gap";
  feat: Feat;
  what: "has" | "form";
}
/** How long it has been so: `for` a while, or `since` a moment. */
export interface Long {
  kind: "long";
  of: string;
}
export type Done = (Looks | Wants | Long) & { id: string; step: number };

const all: Record<
  Feat,
  {
    who: Doer;
    form: string;
    /** The other forms that one may take for it. */
    others: readonly [string, string];
    what: string;
    /** In Hebrew: what they have done, and how it looks now and before that. */
    means: string;
    now: string;
    before: string;
  }
> = {
  plant: {
    who: "she",
    form: "planted",
    others: ["planting", "plant"],
    what: " a flower",
    means: "היא שתלה פרח",
    now: "הפרח כבר גדל",
    before: "הפרח עוד לא באדמה",
  },
  open: {
    who: "he",
    form: "opened",
    others: ["opening", "open"],
    what: " the box",
    means: "הוא פתח את הקופסה",
    now: "הקופסה פתוחה",
    before: "הקופסה עוד סגורה",
  },
  eat: {
    who: "they",
    form: "eaten",
    others: ["ate", "eating"],
    what: " the cake",
    means: "הם אכלו את העוגה",
    now: "נשארו רק פירורים",
    before: "העוגה עוד שלמה",
  },
  write: {
    who: "he",
    form: "written",
    others: ["wrote", "writing"],
    what: " a letter",
    means: "הוא כתב מכתב",
    now: "הדף מלא",
    before: "הדף עוד ריק",
  },
  paint: {
    who: "they",
    form: "painted",
    others: ["painting", "paint"],
    what: " the wall",
    means: "הם ציירו על הקיר",
    now: "יש ציור על הקיר",
    before: "הקיר עוד ריק",
  },
  spill: {
    who: "she",
    form: "spilled",
    others: ["spilling", "spill"],
    what: " the milk",
    means: "היא שפכה את החלב",
    now: "החלב על הרצפה",
    before: "הכוס עוד מלאה",
  },
};
const names: Record<Doer, string> = { she: "She", he: "He", they: "They" };
const have = (who: Doer) => (who === "they" ? "have" : "has");
/** Each of them: how long, whether it is a while or a moment, and in Hebrew. */
const longs: Record<string, readonly [time: string, word: "for" | "since", means: string]> = {
  ten: ["ten minutes", "for", "עשר דקות"],
  two: ["two days", "for", "יומיים"],
  monday: ["Monday", "since", "יום שני"],
  morning: ["this morning", "since", "הבוקר"],
};
const looks = (feat: Feat): Done => ({ id: `looks-${feat}`, kind: "looks", step: 0, feat });
const gap = (feat: Feat, what: Wants["what"]): Done => ({
  id: `${what}-${feat}`,
  kind: "gap",
  step: 1,
  feat,
  what,
});
const long = (of: string): Done => ({ id: `long-${of}`, kind: "long", step: 2, of });

/** What English has to say about what is done already, and one sees it now. */
export const done = {
  asks: [
    ...feats.map(looks),
    gap("open", "has"),
    gap("paint", "has"),
    gap("eat", "form"),
    gap("write", "form"),
    gap("plant", "form"),
    long("ten"),
    long("monday"),
    long("two"),
    long("morning"),
  ] as readonly Done[],
  who: (feat: Feat): Doer => all[feat].who,
  /** The little word: one has, and some have. */
  have: (feat: Feat): string => have(all[feat].who),
  /** "She has planted a flower." "They have eaten the cake." */
  has: (feat: Feat): Line => {
    const { who, form, what } = all[feat];
    return { text: `${names[who]} {${have(who)} ${form}}${what}.`, clip: `has-${feat}` };
  },
  /** "She has not planted a flower yet." */
  not: (feat: Feat): Line => {
    const { who, form, what } = all[feat];
    return { text: `${names[who]} {${have(who)} not ${form}}${what} {yet}.`, clip: `not-${feat}` };
  },
  /** "He opened the box yesterday." It says nothing about now. */
  once: (): Line => ({ text: "He {opened} the box {yesterday}.", clip: "once-open" }),
  /** The sentence without what is missing, and whole. What one may choose, the right one first. */
  missing: ({ feat, what }: Wants): { text: string; whole: Line; of: readonly string[] } => {
    const whole = done.has(feat);
    const { who, form, others, what: more } = all[feat];
    return what === "has"
      ? {
          text: `${names[who]} {_} ${form}${more}.`,
          whole,
          of: who === "they" ? ["have", "has"] : ["has", "have"],
        }
      : { text: `${names[who]} ${have(who)} {_}${more}.`, whole, of: [form, ...others] };
  },
  /** "She has waited for ten minutes." */
  long: (of: string): { text: string; whole: Line; of: readonly string[]; means: string } => {
    const [time, word, means] = longs[of] ?? (longs.ten as (typeof longs)[string]);
    return {
      text: `She has waited {_} ${time}.`,
      whole: { text: `She {has waited ${word}} ${time}.`, clip: `long-${of}` },
      of: word === "for" ? ["for", "since"] : ["since", "for"],
      means,
    };
  },
  form: (feat: Feat): string => all[feat].form,
  means: (feat: Feat): string => all[feat].means,
  now: (feat: Feat): string => all[feat].now,
  before: (feat: Feat): string => all[feat].before,
};
