import { said, z } from "@brainy/game-sdk";
import { type WorldId, worlds } from "./leap";
import { layers } from "./slope";

const line = said(2, 110);
/** Where it pulls less than here, and where it pulls more. */
const ways = z.object({ weak: line, strong: line });
/** One came higher than one said, or not so high. */
const gap = z.object({ over: line, under: line });
/** What one can choose in the circles: where to stand, what lands first, how far it falls, and how fast one throws. */
const SLOPE = ["layer", "grain", "tilt", "start", "load", "dare"] as const;
const CART = ["puff", "wall", "stones", "size"] as const;
/** The rounds at the board that rises. */
export const onBoard: readonly Id[] = SLOPE;
/** The rounds of the cart, which one may also come to from another subject. */
export const onRails: readonly Id[] = CART;
export const acts = [
  ...([
    "under",
    "iron",
    "together",
    "apple",
    "two",
    "one",
    "5",
    "6",
    "7",
    "coin",
    "both",
    "sinks",
    "floats",
  ] as const),
  ...([...layers, "low", "mid", "high", "goes", "stays", "light", "heavy", "8", "12"] as const),
  ...(["right", "still", "left", "walled", "equal", "open", "big", "small"] as const),
  ...worlds,
] as const;
export type Act = (typeof acts)[number];
const from = {
  story: ["under"],
  first: ["iron", "together", "apple"],
  /** The same once more with something else, for whoever didn't expect it. */
  twins: ["two", "together", "one"],
  next: ["7", "6", "5"],
  /** In the water: which of two floats, and where ice belongs. */
  float: ["coin", "both", "apple", "iron", "ice"],
  same: ["sinks", "floats"],
  /** Beside the ruler: where one jumps. Three of them are there each time. */
  leap: worlds,
  /** On the board that rises: what holds best, and how rough it is. */
  layer: ["rubber", "wood", "ice"],
  grain: ["smooth", "rough", "coarse"],
  /** Where one sets the mark before the board is turned up. */
  tilt: ["high", "mid", "low"],
  /** It slides already, and the board goes down. */
  start: ["goes", "stays"],
  load: ["light", "together", "heavy"],
  dare: ["rubber", "rough", "ice", "smooth", "coarse"],
  /** On the rails: which way the cart goes, whether it needs something to push against, and a light one and a heavy one, and a big balloon and a small one. */
  puff: ["right", "still", "left"],
  wall: ["walled", "equal", "open"],
  stones: ["light", "together", "heavy"],
  size: ["big", "together", "small"],
  around: ["12", "8", "5"],
} as const;
export type Id = keyof typeof from;

/** What the points at the sides show. Those on the left are for understanding, and those on the right are hints. */
const inWater = ["push", "air", "fall", "size", "weight", "shape"] as const;
const atBoard = ["rub", "pulls", "begin", "layers", "angle", "loads"] as const;
const atRails = ["pair", "gas", "moves", "aim", "brick", "mass"] as const;
const atRuler = ["tug", "arrows", "soil", "metre", "flip", "share"] as const;
export const ideas = [...inWater, ...atBoard, ...atRails, ...atRuler] as const;
export type Idea = (typeof ideas)[number];
/** In each of these places the first three are to the left. */
export const sideOf = (id: Idea) => (ideas.indexOf(id) % 6 < 3 ? "left" : "right");
const point = z.object({
  id: z.enum(ideas),
  /** One word under it. */
  name: said(2, 7),
  title: line,
  more: line,
});
export type Point = z.infer<typeof point>;

export const round = z
  .object({
    id: z.enum(["story", "first", "twins", "next", "float", "same", "leap", ...SLOPE, ...CART, "around"]),
    title: line,
    more: line,
    /** Before the first step: what the whole street asks, or a new place in it. */
    opens: z.object({ title: line, more: line }).optional(),
    /** The same for whoever was brought here by what they saw in another subject. */
    comes: z.object({ title: line, more: line }).optional(),
    /** From right to left. */
    choices: z.array(z.object({ act: z.enum(acts), word: said(1, 14) })).min(1),
    /** What came out of a choice that wasn't it, and why. */
    tells: z.partialRecord(z.enum(acts), line),
    done: line,
    why: line,
    /** A small push, which doesn't give the answer. */
    hint: line.optional(),
    /** In another world: what one is asked before the jump, and what came out of it (leap.ts). */
    asks: line.optional(),
    ends: z
      .object({ right: line, built: line, mended: line, all: z.object({ title: line, more: line }) })
      .optional(),
    /** How one works it out there before the jump, one step after the other, and sets it right after it. */
    builds: z
      .object({
        guess: ways,
        /** The guess was on the other side of a metre. */
        way: line,
        ways,
        only: z.object({ title: line, more: line }),
        one: z.object({
          weak: z.object({ title: line, more: line }),
          strong: z.object({ title: line, more: line }),
        }),
        count: line,
        share: z.object({ title: line, more: line }),
        test: z.object({ mark: line, tower: line }),
        came: z.object({ mark: gap, tower: gap }),
        mend: line,
        hints: z.object({ guess: line, one: line, share: line }),
      })
      .optional(),
    /** What to do once the mark is set. */
    turns: line.optional(),
    /**
     * What is said instead, when the round came out another way (made.ts). In all of it {mouth}, {few}, {many}, {was} and
     * {now} are written as they came out, {on} is what lies on the board, {times} is
     * how much heavier the iron is, and {x3} is three times what a line stands for.
     */
    kinds: z
      .record(
        z.string(),
        z.object({
          title: line.optional(),
          more: line.optional(),
          done: line.optional(),
          why: line.optional(),
          hint: line.optional(),
          tells: z.partialRecord(z.enum(acts), line).optional(),
          words: z.partialRecord(z.enum(acts), said(1, 14)).optional(),
          points: z.partialRecord(z.enum(ideas), z.object({ title: line.optional(), more: line.optional() })).optional(), // biome-ignore format: in a line
        }),
      )
      .optional(),
    /** In the order in which they help. */
    points: z.array(point).max(6).optional(),
  })
  .refine(
    (r) => r.choices.map((c) => c.act).join() === from[r.id].join(),
    "the choices are those of its round",
  );
/** What the circles of the ruler stand for. */
export const isWorld = (act: Act): act is WorldId => (worlds as readonly string[]).includes(act);
export type Round = z.infer<typeof round>;
