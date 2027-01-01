import type { Line } from "./tenses";

/** What is about to happen, and one sees already that it is. */
export const plans = ["rain", "soup", "cake", "letter", "door", "floor", "box"] as const;
export type Plan = (typeof plans)[number];
/** What one needs for it: one brings it. */
export interface Needs {
  kind: "needs";
  plan: Plan;
}
/** Something is missing in the sentence: the little word, or the verb after `to`. */
export interface Gap {
  kind: "gap";
  plan: Plan;
  what: "is" | "do";
}
/** One promises something to somebody who needs it. */
export interface Vow {
  kind: "will";
  plan: Plan;
}
export type Ahead = (Needs | Gap | Vow) & { id: string; step: number };

const all: Record<
  Plan,
  {
    who: string;
    does: string;
    /** As one sees it happen, up to its ending, and as it is when it returns. */
    ing: string;
    again: string;
    what: string;
    /** The thing that one needs for it. */
    takes: string;
    /** In Hebrew: what is about to happen, and the thing. */
    means: string;
    thing: string;
    /** What shows that it is about to happen. */
    sign: string;
  }
> = {
  rain: {
    who: "It",
    does: "rain",
    ing: "rain",
    again: "rains",
    what: "",
    takes: "umbrella",
    means: "עומד לרדת גשם",
    thing: "מטרייה",
    sign: "הענן",
  },
  soup: {
    who: "She",
    does: "eat",
    ing: "eat",
    again: "eats",
    what: " soup",
    takes: "spoon",
    means: "היא עומדת לאכול מרק",
    thing: "כף",
    sign: "המרק",
  },
  cake: {
    who: "She",
    does: "cut",
    ing: "cutt",
    again: "cuts",
    what: " the cake",
    takes: "knife",
    means: "היא עומדת לחתוך את העוגה",
    thing: "סכין",
    sign: "העוגה",
  },
  letter: {
    who: "She",
    does: "write",
    ing: "writ",
    again: "writes",
    what: " a letter",
    takes: "pen",
    means: "היא עומדת לכתוב מכתב",
    thing: "עט",
    sign: "המכתב",
  },
  door: {
    who: "She",
    does: "open",
    ing: "open",
    again: "opens",
    what: " the door",
    takes: "key",
    means: "היא עומדת לפתוח את הדלת",
    thing: "מפתח",
    sign: "הדלת",
  },
  floor: {
    who: "She",
    does: "clean",
    ing: "clean",
    again: "cleans",
    what: " the floor",
    takes: "broom",
    means: "היא עומדת לנקות את הרצפה",
    thing: "מטאטא",
    sign: "הלכלוך",
  },
  box: {
    who: "She",
    does: "paint",
    ing: "paint",
    again: "paints",
    what: " the box",
    takes: "paintbrush",
    means: "היא עומדת לצבוע את הקופסה",
    thing: "מכחול",
    sign: "הקופסה",
  },
};
/** What one promises, and what would be too late to say. */
const promises: Partial<Record<Plan, readonly [will: string, did: string, means: string]>> = {
  rain: ["I {will} bring an umbrella.", "I {brought} an umbrella.", "אני אביא מטרייה"],
  box: ["I {will} help you.", "I {helped} you.", "אני אעזור לך"],
  door: ["I {will} open the door.", "I {opened} the door.", "אני אפתח את הדלת"],
};
const needs = (plan: Plan): Ahead => ({ id: `needs-${plan}`, kind: "needs", step: 0, plan });
const gap = (plan: Plan, what: Gap["what"]): Ahead => ({
  id: `${what}-${plan}`,
  kind: "gap",
  step: 1,
  plan,
  what,
});
const will = (plan: Plan): Ahead => ({ id: `will-${plan}`, kind: "will", step: 2, plan });

/** What English has to say about what is about to happen. */
export const soon = {
  asks: [
    ...plans.map(needs),
    gap("soup", "do"),
    gap("letter", "do"),
    gap("rain", "do"),
    gap("box", "is"),
    gap("floor", "is"),
    will("rain"),
    will("box"),
    will("door"),
  ] as readonly Ahead[],
  /** "It is going to rain." */
  going: (plan: Plan): Line => {
    const { who, does, what } = all[plan];
    return { text: `${who} {is going to} ${does}${what}.`, clip: `going-${plan}` };
  },
  /** "It is raining." */
  is: (plan: Plan): Line => {
    const { who, ing, what } = all[plan];
    return { text: `${who} {is} ${ing}{ing}${what}.`, clip: `is-${plan}` };
  },
  /** What one promises, and the same when it is over already. */
  will: (plan: Plan): { will: Line; did: Line; means: string } => {
    const [w, d, means] = promises[plan] ?? (promises.box as NonNullable<(typeof promises)["box"]>);
    return { will: { text: w, clip: `will-${plan}` }, did: { text: d, clip: `past-${plan}` }, means };
  },
  /** The sentence without what is missing, and whole. What one may choose, the right one first. */
  missing: ({ plan, what }: Gap): { text: string; whole: Line; of: readonly string[] } => {
    const { who, does, ing, again, what: more } = all[plan];
    const whole = soon.going(plan);
    return what === "is"
      ? { text: `${who} {_} going to ${does}${more}.`, whole, of: ["is", "are"] }
      : { text: `${who} is going to {_}${more}.`, whole, of: [does, `${ing}ing`, again] };
  },
  takes: (plan: Plan): string => all[plan].takes,
  thing: (plan: Plan): string => all[plan].thing,
  means: (plan: Plan): string => all[plan].means,
  sign: (plan: Plan): string => all[plan].sign,
  verb: (plan: Plan): string => all[plan].does,
};
