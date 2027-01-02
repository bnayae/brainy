import { isWhole, mixed, Stop, type StopState, whole } from "./stop";

/** The chisels of whoever cuts paper: each leaves the form of its own edge. */
export const tools = ["ring", "gouge", "flat", "corner"] as const;
export type Tool = (typeof tools)[number];
/** What is cut out of a sheet: with which chisel, and how many blows it takes to go all round. */
export const forms = {
  circle: { tool: "ring", blows: 1 },
  leaf: { tool: "gouge", blows: 2 },
  star: { tool: "gouge", blows: 4 },
  triangle: { tool: "flat", blows: 3 },
  diamond: { tool: "corner", blows: 2 },
} as const satisfies Record<string, { tool: Tool; blows: number }>;
export type Form = keyof typeof forms;
/** Chisels that could make a form in another way too. They aren't offered beside it, so that one answer is right. */
const also: Partial<Record<Form, readonly Tool[]>> = { circle: ["gouge"], diamond: ["flat"] };
const all = Object.keys(forms) as Form[];

/**
 * What one finds out about the day for which the paper is made. `way`: what shows those who are missed the way home.
 * `food`: whose favourite food they cook. The first answer is the right one.
 */
export const feasts = {
  way: ["petals", "sign", "string"],
  food: ["loved", "children", "cook"],
} as const;
export type Feast = keyof typeof feasts;
export type FeastAnswer = (typeof feasts)[Feast][number];
const days = Object.keys(feasts) as Feast[];

/** So many sheets lie on each other. One blow goes through them all. */
export const SHEETS = 50;
const counts = ["blows-1", "blows-2", "blows-3", "blows-4"] as const;
const piles = ["sheets-1", "sheets-10", "sheets-50"] as const;
export type PaperAnswer = FeastAnswer | Tool | (typeof counts)[number] | (typeof piles)[number];
const many = (a: PaperAnswer) => Number(a.split("-")[1]);

/**
 * `table`: what lies on the table and before it. `evening`: what the family does then. `chisels`: what each of them
 * leaves. `side`: how the sheets look from the side. `flower`: why there is a flower on the paper.
 */
export type PaperPoint = "table" | "evening" | "chisels" | "side" | "flower";
/** What is asked about the craft: which chisel makes the form, or how many blows it takes. */
export type Craft = "tool" | "blows";
export interface PaperTask {
  feast: Feast;
  offers: readonly FeastAnswer[];
  form: Form;
  craft: Craft;
  tools: readonly Tool[];
  blows: readonly PaperAnswer[];
  /** From 0 to 4: the colour that lies on top. */
  colour: number;
  /** 0 or 1: where the form is missing, at the left or at the right. */
  spot: number;
}
/** 0: the day it is for. 1: the craft. 2: how many sheets one blow goes through. */
export type PaperState = StopState<PaperTask, PaperAnswer, PaperPoint>;
export interface PaperKept {
  feast: Feast;
  form: Form;
  craft: Craft;
  colour: number;
  spot: number;
  round: number;
}
/** Seconds: until one stands at the board with the chisel, for one blow, and until one has seen what came of it. */
export const BLOW = { begins: 2.3, each: 0.62, ends: 1.1 } as const;
/** And so long the sheets fly up to their strings, and it is evening. */
export const OPENS = 5.4;
/** So long one goes to the table, and sees what lies there. */
export const GOES = 2.8;
export const SPOTS = 2;

type Made = Omit<PaperKept, "round">;
function taskOf(made: Made, random: () => number): PaperTask {
  const { tool, blows: is } = forms[made.form];
  const others = tools.filter((t) => t !== tool && !also[made.form]?.includes(t));
  const near = counts.filter((_, i) => i + 1 !== is);
  return {
    ...made,
    offers: mixed(feasts[made.feast], random),
    tools: mixed([tool, ...mixed(others, random).slice(0, 2)], random),
    // In the order of the numbers, and never at the same place.
    blows: [counts[is - 1] as PaperAnswer, ...mixed(near, random).slice(0, 2)].sort(
      (a, b) => many(a) - many(b),
    ),
  };
}
/** The first time a leaf, where it is easy to see that its sides are bent, and afterwards any form. */
export function paperTask(random: () => number, first = false): PaperTask {
  const craft = first ? "tool" : (mixed(["tool", "blows"], random)[0] as Craft);
  // Whoever counts blows needs a form that takes more than one.
  const can = craft === "blows" ? all.filter((f) => forms[f].blows > 1) : all;
  return taskOf(
    {
      feast: first ? "way" : (mixed(days, random)[0] as Feast),
      form: first ? "leaf" : (mixed(can, random)[0] as Form),
      craft,
      colour: whole(random, 5),
      spot: whole(random, SPOTS),
    },
    random,
  );
}
/** What one finds again after the app was closed: the same paper, and the same question. */
function found(kept: unknown): PaperKept | null {
  if (typeof kept !== "object" || !kept) return null;
  const { feast, form, craft, colour, spot, round } = kept as Partial<PaperKept>;
  if (!feast || !days.includes(feast) || !form || !all.includes(form)) return null;
  if (craft !== "tool" && !(craft === "blows" && forms[form].blows > 1)) return null;
  if (!isWhole(colour, 5) || !isWhole(spot, SPOTS) || !isWhole(round, 3)) return null;
  return { feast, form, craft, colour, spot, round };
}

/** The yard of whoever cuts paper in Mexico, before the day on which one remembers those who aren't there any more. */
export class Paper extends Stop<PaperTask, PaperAnswer, PaperPoint> {
  protected readonly rounds = 3;

  constructor(random: () => number, first = false, kept?: unknown) {
    const was = found(kept);
    super(was ? taskOf(was, random) : paperTask(random, first), was?.round);
  }
  get keeps(): PaperKept {
    const { task, round } = this.state;
    const { feast, form, craft, colour, spot } = task;
    return { feast, form, craft, colour, spot, round };
  }
  get form(): Form {
    return this.state.task.form;
  }
  get tool(): Tool {
    return forms[this.form].tool;
  }
  protected get offers() {
    const { round, task } = this.state;
    if (!round) return task.offers;
    return round === 1 ? (task.craft === "tool" ? task.tools : task.blows) : piles;
  }
  protected get is(): PaperAnswer {
    const { round, task } = this.state;
    if (!round) return feasts[task.feast][0];
    if (round === 2) return "sheets-50";
    return task.craft === "tool" ? this.tool : (counts[forms[this.form].blows - 1] as PaperAnswer);
  }
  /** All the sheets hang there already. */
  protected override get tells() {
    return this.state.round === 2;
  }
  /** The blows that one looks at now: with which chisel, and how many. */
  get blows(): { tool: Tool; many: number } | null {
    const { phase, chosen, round, task } = this.state;
    if (phase !== "looks" || !chosen || round !== 1) return null;
    if (task.craft === "blows") return { tool: this.tool, many: many(chosen) };
    // A chisel that isn't the right one leaves its form once, on a sheet for trying.
    return { tool: chosen as Tool, many: this.correct ? forms[this.form].blows : 1 };
  }
  protected get takes(): number {
    const { blows } = this;
    if (blows) return BLOW.begins + blows.many * BLOW.each + BLOW.ends;
    return this.state.round ? OPENS : GOES;
  }
  protected get sides(): readonly PaperPoint[] {
    return [["table", "evening"] as const, ["chisels", "flower"] as const, ["side", "flower"] as const][
      this.state.round
    ] as readonly PaperPoint[];
  }
}
