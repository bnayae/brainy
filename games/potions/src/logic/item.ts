import { z } from "@brainy/game-sdk";

/**
 * Three potions, and each is made by one true thing. All that is asked here comes from these few rules, so an exercise is
 * never written ahead (made.ts). The sources stand in specs/2027-01-02-1347-potions-room.md.
 */
export const POTIONS = ["light", "ice", "colour"] as const;
export type Potion = (typeof POTIONS)[number];

// ---- Light: the same glow is given at once or slowly

/** How warm it is. Warm shines strongly and is over soon, cold shines weakly and for long. */
export const HEATS = ["cold", "mild", "warm"] as const;
export type Heat = (typeof HEATS)[number];
/** How strong it shines and for how long, in parts. Together it is always the same. */
export const GLOW: Readonly<Record<Heat, { bright: number; long: number }>> = {
  cold: { bright: 1, long: 4 },
  mild: { bright: 2, long: 2 },
  warm: { bright: 4, long: 1 },
};
/** What the light is for: how strong it has to be at least, and how long it has to last. */
export interface Need {
  bright: number;
  long: number;
}
export const enough = (h: Heat, n: Need) => GLOW[h].bright >= n.bright && GLOW[h].long >= n.long;
/** What can be done to a potion that was not enough. */
export const TURNS = ["warmer", "same", "colder"] as const;

// ---- Ice: it grows from where it was touched, everywhere as fast

/** A place on the glass: to the right and up from the middle of the cauldron, in tenths of a metre. */
export const spot = z.object({ x: z.number(), y: z.number() });
export type Spot = z.infer<typeof spot>;
export const MARKS = ["star", "moon", "sun"] as const;
export const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);

// ---- Colour: what is left over when acid and base have met

/** A pour into the cauldron: parts of acid, or below 0 parts of base. */
export const sum = (pours: readonly number[]) => pours.reduce((a, b) => a + b, 0);
export const SIDES = ["acid", "even", "base"] as const;
export type Side = (typeof SIDES)[number];
export const sideOf = (left: number): Side => (left > 0 ? "acid" : left < 0 ? "base" : "even");
/** In the middle of the scale it is neither. */
export const EVEN = 7;

const base = {
  /** Which way the answers stand on the floor, by their place in the full list. */
  order: z.array(z.number().int().min(0).max(2)).length(3),
  level: z.number().int().min(0).max(3),
};
const part = z.number().int().min(1).max(4);
const need = z.object({ bright: part, long: part });
const marks = z.tuple([spot, spot, spot]);
const numbers = z
  .tuple([z.number().int().positive(), z.number().int().positive(), z.number().int().positive()])
  .refine((n) => new Set(n).size === 3, "three different numbers");
const pour = z
  .number()
  .int()
  .refine((n) => n !== 0 && Math.abs(n) <= 5, "1 to 5 parts");

/**
 * light: `need`, which warmth is enough for it. `mend`, it wasn't enough, and what does one change? `half`, each step warmer
 * is twice as strong and half as long. ice: `last`, which mark it reaches last. `when`, after how many beats. `meet`, where
 * two meet that began together. colour: `left`, which colour it has in the end. `hid`, how much was in it. `water`, where on
 * the scale it is after ten times as much water.
 */
export const task = z.discriminatedUnion("ask", [
  z.object({ ...base, ask: z.literal("need"), place: z.number().int().min(0).max(3), need }),
  z.object({
    ...base,
    ask: z.literal("mend"),
    place: z.number().int().min(0).max(3),
    was: z.enum(HEATS),
    need,
  }),
  z.object({
    ...base,
    ask: z.literal("half"),
    from: z.number().int().positive(),
    steps: z.number().int().min(1).max(3),
    of: numbers,
  }),
  z.object({ ...base, ask: z.literal("last"), touch: spot, marks }),
  z.object({
    ...base,
    ask: z.literal("when"),
    touch: spot,
    /** How many equal gaps to the first mark and to the second, and how many beats each takes. */
    near: z.number().int().min(1).max(3),
    far: z.number().int().min(2).max(6),
    beats: z.number().int().min(2).max(5),
    of: numbers,
  }),
  z.object({ ...base, ask: z.literal("meet"), touch: spot, other: spot, marks }),
  z.object({ ...base, ask: z.literal("left"), pours: z.array(pour).min(2).max(4) }),
  z.object({
    ...base,
    ask: z.literal("hid"),
    /** What was in it, and what was poured in after it: one is acid and the other base. */
    had: pour,
    pour,
    of: numbers,
  }),
  z.object({
    ...base,
    ask: z.literal("water"),
    from: z.number().int().min(1).max(13),
    times: z.number().int().min(1).max(3),
    of: numbers,
  }),
]);
export type Task = z.infer<typeof task>;
export type Ask = Task["ask"];

/** What is asked of each potion, from the first that one meets to the last. */
export const ASKS = {
  light: ["need", "mend", "half"],
  ice: ["last", "when", "meet"],
  colour: ["left", "hid", "water"],
} as const satisfies Record<Potion, readonly Ask[]>;
export const potionOf = (ask: Ask): Potion =>
  POTIONS.find((p) => (ASKS[p] as readonly Ask[]).includes(ask)) as Potion;

/** After that water the number on the scale is nearer to the middle, one step for every ten times. It never goes past it. */
export const watered = (from: number, times: number) =>
  from < EVEN ? Math.min(EVEN, from + times) : Math.max(EVEN, from - times);

/** Could there have been so much in it, by the colour that one saw? */
export const fits = (t: Extract<Task, { ask: "hid" }>, n: number) =>
  sideOf(Math.sign(t.had) * n + t.pour) === sideOf(t.had + t.pour);

/** Is this answer right? `i`: its place in the full list, whichever way they stand on the floor. */
export function isRight(t: Task, i: number): boolean {
  switch (t.ask) {
    case "need":
      return enough(HEATS[i] as Heat, t.need);
    case "mend": {
      const { bright, long } = GLOW[t.was];
      return TURNS[i] === (bright < t.need.bright ? "warmer" : long < t.need.long ? "colder" : "same");
    }
    case "half":
      return t.of[i] === t.from / 2 ** t.steps;
    case "last": {
      const all = t.marks.map((m) => far(m, t.touch));
      return all[i] === Math.max(...all);
    }
    case "when":
      return t.of[i] === t.far * t.beats;
    case "meet": {
      const all = t.marks.map((m) => Math.abs(far(m, t.touch) - far(m, t.other)));
      return all[i] === Math.min(...all);
    }
    case "left":
      return SIDES[i] === sideOf(sum(t.pours));
    case "hid":
      return fits(t, t.of[i] as number);
    case "water":
      return t.of[i] === watered(t.from, t.times);
  }
}
export const answerOf = (t: Task) => [0, 1, 2].find((i) => isRight(t, i)) as number;
/** How warm the light is with this answer. What can't get warmer or colder stays as it was. */
export function heatOf(t: Extract<Task, { ask: "need" | "mend" }>, i: number): Heat {
  if (t.ask === "need") return HEATS[i] as Heat;
  if (isRight(t, i)) return enough(t.was, t.need) ? t.was : (HEATS.find((h) => enough(h, t.need)) ?? t.was);
  const by = TURNS[i] === "warmer" ? 1 : TURNS[i] === "colder" ? -1 : 0;
  return HEATS[Math.max(0, Math.min(2, HEATS.indexOf(t.was) + by))] as Heat;
}
/** One sees here what comes of it whatever one guessed, so there is nothing left to try: the next one is another of its kind. */
export const TOLD: readonly Ask[] = ["half", "last", "when", "meet", "left", "water"];
/** What tells two exercises apart, whichever way their answers stand. */
export const keyOf = ({ order: _, level: __, ...t }: Task) => JSON.stringify(t);
