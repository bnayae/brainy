import type { Line } from "./tenses";

/** What somebody has done, so that one sees now that it is done. */
export const feats = ["open", "close", "eat", "drink", "plant", "paint"] as const;
export type Feat = (typeof feats)[number];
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
  many: boolean;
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
    form: string;
    /** The other forms that one may take for it. */
    others: readonly [string, string];
    what: string;
    /** In Hebrew: what she has done, and how it looks now and before that. */
    means: string;
    now: string;
    before: string;
  }
> = {
  open: {
    form: "opened",
    others: ["opening", "open"],
    what: " the door",
    means: "היא פתחה את הדלת",
    now: "הדלת פתוחה",
    before: "הדלת סגורה",
  },
  close: {
    form: "closed",
    others: ["closing", "close"],
    what: " the door",
    means: "היא סגרה את הדלת",
    now: "הדלת סגורה",
    before: "הדלת פתוחה",
  },
  eat: {
    form: "eaten",
    others: ["ate", "eating"],
    what: " the cake",
    means: "היא אכלה את העוגה",
    now: "העוגה איננה",
    before: "העוגה עוד כאן",
  },
  drink: {
    form: "drunk",
    others: ["drank", "drinking"],
    what: " the milk",
    means: "היא שתתה את החלב",
    now: "הכוס ריקה",
    before: "הכוס מלאה",
  },
  plant: {
    form: "planted",
    others: ["planting", "plant"],
    what: " a flower",
    means: "היא שתלה פרח",
    now: "יש פרח באדמה",
    before: "יש רק אדמה",
  },
  paint: {
    form: "painted",
    others: ["painting", "paint"],
    what: " the box",
    means: "היא צבעה את הקופסה",
    now: "הקופסה צבועה",
    before: "הקופסה עוד לא צבועה",
  },
};
/** Each of them: how long, whether it is a while or a moment, and in Hebrew. */
const longs: Record<string, readonly [time: string, word: "for" | "since", means: string]> = {
  ten: ["ten minutes", "for", "עשר דקות"],
  two: ["two days", "for", "יומיים"],
  monday: ["Monday", "since", "יום שני"],
  morning: ["this morning", "since", "הבוקר"],
};
const looks = (feat: Feat): Done => ({ id: `looks-${feat}`, kind: "looks", step: 0, feat });
const gap = (step: number, feat: Feat, what: Wants["what"], many = false): Done => ({
  id: `${what}-${feat}${many ? "-all" : ""}`,
  kind: "gap",
  step,
  feat,
  what,
  many,
});
const long = (of: string): Done => ({ id: `long-${of}`, kind: "long", step: 2, of });

/** What English has to say about what is done already, and one sees it now. */
export const done = {
  asks: [
    ...feats.map(looks),
    gap(1, "open", "has"),
    gap(1, "paint", "has", true),
    gap(1, "eat", "form"),
    gap(1, "drink", "form"),
    gap(1, "plant", "form"),
    long("ten"),
    long("monday"),
    long("two"),
    long("morning"),
  ] as readonly Done[],
  /** "She has opened the door." */
  has: (feat: Feat, many = false): Line => ({
    text: `${many ? "They" : "She"} {${many ? "have" : "has"} ${all[feat].form}}${all[feat].what}.`,
    clip: `has-${feat}${many ? "-all" : ""}`,
  }),
  /** "She has not opened the door yet." */
  not: (feat: Feat): Line => ({
    text: `She {has not ${all[feat].form}}${all[feat].what} {yet}.`,
    clip: `not-${feat}`,
  }),
  /** "She opened the door yesterday." It says nothing about now. */
  once: (feat: "open" | "close"): Line => ({
    text: `She {${all[feat].form}}${all[feat].what} {yesterday}.`,
    clip: `once-${feat}`,
  }),
  /** The sentence without what is missing, and whole. What one may choose, the right one first. */
  missing: ({ feat, what, many }: Wants): { text: string; whole: Line; of: readonly string[] } => {
    const whole = done.has(feat, many);
    const { form, others, what: more } = all[feat];
    const who = many ? "They" : "She";
    return what === "has"
      ? { text: `${who} {_} ${form}${more}.`, whole, of: many ? ["have", "has"] : ["has", "have"] }
      : { text: `${who} ${many ? "have" : "has"} {_}${more}.`, whole, of: [form, ...others] };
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
