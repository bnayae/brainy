import { z } from "@brainy/game-sdk";
import { inParts } from "./fraction";
import { lightsIn } from "./written";

const fraction = z
  .object({ n: z.number().int().min(1).max(24), of: z.number().int().min(2).max(24) })
  .strict();
const common = { id: z.string().min(1), level: z.number().int().min(0).max(5) };

/** A fraction of the fountain to flood, or to leave dry. So many parts are wet when it begins. */
export const fountainTask = z
  .object({
    ...common,
    at: z.literal("fountain"),
    ask: fraction,
    dry: z.boolean().default(false),
    wet: z.number().int().min(0).max(7),
  })
  .refine(({ ask }) => ask.n < ask.of && inParts(ask, 8) !== null, "it can be shown in eighths")
  .refine(({ ask, dry, wet }) => {
    const many = inParts(ask, 8) ?? 0;
    return wet !== (dry ? 8 - many : many);
  }, "it isn't done already when it begins");
export type FountainTask = z.infer<typeof fountainTask>;

/** Bricks to break into parts of `to`, or to glue, and on the last level to count. Three numbers are offered. */
export const wallTask = z
  .object({
    ...common,
    at: z.literal("wall"),
    does: z.enum(["break", "glue", "count"]),
    from: fraction,
    to: z.number().int().min(2).max(24),
    offers: z.array(z.number().int().min(1).max(24)).length(3),
  })
  .refine(({ offers }) => new Set(offers).size === 3, "three different numbers are offered")
  .refine(
    ({ from, to }) => from.n < from.of && inParts(from, to) !== null,
    "it is as long in the other parts",
  )
  .refine(({ does, from, to }) => (does === "glue" ? from.of % to : to % from.of) === 0, "no brick is cut")
  .refine(
    ({ does, from, to, offers }) =>
      offers.includes(
        does === "count" ? (from.n * to) / from.of : Math.max(from.of, to) / Math.min(from.of, to),
      ),
    "the right one is offered",
  )
  .refine(
    ({ does, from, offers }) => does !== "glue" || offers.every((by) => from.of % by === 0),
    "whatever is glued is a part of the whole",
  );
export type WallTask = z.infer<typeof wallTask>;

/**
 * Two boats to compare. `by`: what shows it best. `count`: parts of one size. `size`: as many of each. `half`: a half is
 * between them. `rest`: what is missing. `same`: both in parts of one size.
 */
export const boatsTask = z
  .object({
    ...common,
    at: z.literal("boats"),
    two: z.tuple([fraction, fraction]),
    by: z.enum(["count", "size", "half", "rest", "same"]),
  })
  .refine(
    ({ two }) => two.every(({ n, of }) => n < of && of <= 12),
    "both are less than the whole, and there is room for them",
  )
  .refine(({ two: [a, b], by }) => by !== "count" || a.of === b.of, "parts of one size")
  .refine(({ two: [a, b], by }) => by !== "size" || a.n === b.n, "as many of each")
  .refine(
    ({ two: [a, b], by }) => by !== "half" || (2 * a.n - a.of) * (2 * b.n - b.of) <= 0,
    "a half is between them",
  )
  .refine(({ two: [a, b], by }) => by !== "rest" || a.of - a.n === b.of - b.n, "as many are missing of each");
export type BoatsTask = z.infer<typeof boatsTask>;

/**
 * Two amounts in parts of one size. `add`: together, and `c` is a third one. `take`: the second one away. `fill`: what is
 * missing to the whole.
 */
export const barrelsTask = z
  .object({
    ...common,
    at: z.literal("barrels"),
    does: z.enum(["add", "take", "fill"]),
    a: z.number().int().min(1).max(11),
    b: z.number().int().min(0).max(11),
    c: z.number().int().min(1).max(11).optional(),
    of: z.number().int().min(3).max(12),
  })
  .refine(({ a, b, of }) => a < of && b < of, "each of them is in one barrel")
  .refine(
    ({ does, a, b }) => (does === "take" ? b < a : true) && (does === "fill") === (b === 0),
    "there is something to do",
  )
  .refine(({ does, a, b, c, of }) => c || does !== "add" || a + b !== of, "a full barrel is another question")
  .refine(
    ({ does, a, b, c, of }) => !c || (does === "add" && a + b + c <= of),
    "three of them are in one barrel",
  );
export type BarrelsTask = z.infer<typeof barrelsTask>;

/**
 * Two or three amounts in parts of different sizes, and three sizes to break them into: exactly one of them fits all. Of
 * three, another size may fit two: these come together first, and then the third.
 */
export const towersTask = z
  .object({
    ...common,
    at: z.literal("towers"),
    does: z.enum(["add", "take"]),
    a: fraction,
    b: fraction,
    c: fraction.optional(),
    offers: z.array(z.number().int().min(2).max(24)).length(3),
  })
  .refine(
    ({ a, b, c }) => a.of !== b.of && c?.of !== a.of && c?.of !== b.of,
    "the parts are of different sizes",
  )
  .refine(({ does, a, b, c }) => {
    const sum = a.n / a.of + ((does === "add" ? 1 : -1) * b.n) / b.of + (c ? c.n / c.of : 0);
    return sum > 0 && sum < 1.0001;
  }, "what comes out is in one whole")
  .refine(({ does, c }) => !c || does === "add", "three are only put together")
  .refine(
    ({ a, b, c, offers }) =>
      offers.filter((of) => [a, b, c ?? a].every((f) => inParts(f, of) !== null)).length === 1,
    "one of them fits all",
  );
export type TowersTask = z.infer<typeof towersTask>;

/** Two fractions for the butterfly. Their bottom numbers are different, or it isn't needed. */
export const butterflyTask = z
  .object({ ...common, at: z.literal("butterfly"), does: z.enum(["add", "take"]), a: fraction, b: fraction })
  .refine(({ a, b }) => a.of !== b.of && a.of * b.of <= 60, "different bottom numbers, and not too large")
  .refine(({ does, a, b }) => {
    const sum = a.n * b.of + (does === "add" ? 1 : -1) * b.n * a.of;
    return sum > 0 && sum <= a.of * b.of;
  }, "what comes out is in one whole");
export type ButterflyTask = z.infer<typeof butterflyTask>;

/** A place on the bridge from 0 to 1. `marks`: into how many parts it is marked, or 0 when one has to feel it. */
export const bridgeTask = z
  .object({ ...common, at: z.literal("bridge"), ask: fraction, marks: z.number().int().min(0).max(12) })
  .refine(({ ask }) => ask.n > 1 && ask.n < ask.of, "more than one jump, and less than all of it")
  .refine(({ ask, marks }) => !marks || inParts(ask, marks) !== null, "there is a mark where it is");
export type BridgeTask = z.infer<typeof bridgeTask>;

/** Slices of a pie on plates. `serve`: so many slices wait, and fill plates. `order`: so much is asked for, and one takes it. */
export const piesTask = z
  .object({
    ...common,
    at: z.literal("pies"),
    does: z.enum(["serve", "order"]),
    n: z.number().int().min(3).max(14),
    of: z.number().int().min(2).max(6),
  })
  .refine(
    ({ n, of }) => n > of && n % of > 0 && n < 3 * of,
    "more than one whole, with something over, on three plates",
  );
export type PiesTask = z.infer<typeof piesTask>;

/**
 * Two amounts of pies, each more than a part of one, that are put together or of which one is taken away. Three are offered as
 * one writes them, such as "3 1/4".
 */
export const mixedTask = z
  .object({
    ...common,
    at: z.literal("mixed"),
    does: z.enum(["add", "take"]),
    a: fraction,
    b: fraction,
    offers: z.array(z.string().regex(/^(\d{1,2} )?\d{1,2}\/\d{1,2}$|^\d{1,2}$/)).length(3),
  })
  .refine(
    ({ a, b }) => Math.max(a.of, b.of) % Math.min(a.of, b.of) === 0,
    "only one of them has to be cut smaller",
  )
  .refine(({ a, b }) => a.n % a.of > 0 && b.n % b.of > 0, "both of them have slices")
  .refine(
    ({ does, a, b }) =>
      does === "add"
        ? Math.ceil(a.n / a.of) <= 2 && Math.ceil(b.n / b.of) <= 2
        : a.n / a.of > b.n / b.of && a.n / a.of < 4,
    "there is room for them on four plates",
  )
  .refine(({ offers }) => new Set(offers).size === 3, "three different answers are offered");
export type MixedTask = z.infer<typeof mixedTask>;

/** Tiles to light. With `down` it is a part of a part, and without it a part of an amount that lies in so many `rows`. */
export const mosaicTask = z
  .object({
    ...common,
    at: z.literal("mosaic"),
    across: fraction,
    down: fraction.nullable().default(null),
    rows: z.number().int().min(1).max(5).default(1),
  })
  .refine(
    ({ across, down }) =>
      across.n < across.of && across.of <= 6 && (!down || (down.n <= down.of && down.of <= 5)),
    "there is room for it",
  )
  .refine(
    ({ across, down, rows }) => down !== null || across.n !== rows || rows !== 2,
    "two and two are four in every way",
  );
export type MosaicTask = z.infer<typeof mosaicTask>;

/**
 * A hundred lights are one whole. `light`: so much of them to light, and then the same amount in another way of writing. Three
 * are offered. `compare`: which of two is more.
 */
const written = z.string().regex(/^(\d{1,3}\/\d{1,3}|\d\.\d{1,3}|\d{1,3}%)$/);
const some = (text: string) => {
  const n = lightsIn(text);
  return Number.isInteger(n) && n > 0 && n < 100;
};
export const lightsTask = z
  .object({
    ...common,
    at: z.literal("lights"),
    does: z.enum(["light", "compare"]),
    /** What is asked for, or both that are compared. */
    asked: z.array(written).min(1).max(2),
    offers: z.array(written).length(3).optional(),
  })
  .refine(
    ({ asked }) => asked.every(some),
    "it can be shown with a hundred lights, and not with none or all of them",
  )
  .refine(
    ({ does, asked, offers }) =>
      does === "light" ? asked.length === 1 && !!offers : asked.length === 2 && !offers,
    "one is lit, and two are compared",
  )
  .refine(
    ({ asked: [one = ""], offers }) =>
      !offers ||
      (new Set(offers.map(lightsIn)).size === 3 && offers.some((o) => lightsIn(o) === lightsIn(one))),
    "three different amounts are offered, and one of them is the same",
  );
export type LightsTask = z.infer<typeof lightsTask>;

/** So far from each other they hang at least, as a part of the rope, or one would hide another. */
const ROOM = 0.12;
export const hangs = (all: readonly string[], most: number) => {
  const at = all.map((t) => lightsIn(t) / 100 / most).sort((a, b) => a - b);
  return at.every((v, i) => v > 0 && v < 1 && (!i || v - (at[i - 1] ?? 0) > ROOM));
};
/** Lanterns on a rope from 0 to `most`. Those that hang there, in their order, and one that one hangs among them. */
export const lanternsTask = z
  .object({
    ...common,
    at: z.literal("lanterns"),
    hung: z.array(written).min(1).max(2),
    mine: written,
    most: z.union([z.literal(1), z.literal(2)]).default(1),
  })
  .refine(
    ({ hung, mine, most }) => hangs([...hung, mine], most),
    "each of them hangs on the rope, and none hides another",
  )
  .refine(({ hung: [a = "", b] }) => !b || lightsIn(a) < lightsIn(b), "they hang in their order");
export type LanternsTask = z.infer<typeof lanternsTask>;

/** A ditch so long, and boards of one length. Whole numbers are written over 1. */
const length = z.object({ n: z.number().int().min(1).max(12), of: z.number().int().min(1).max(12) }).strict();
export const boardsTask = z
  .object({
    ...common,
    at: z.literal("boards"),
    way: length,
    board: length,
    offers: z.array(z.number().int().min(1).max(16)).length(3),
  })
  .refine(({ offers }) => new Set(offers).size === 3, "three different numbers are offered")
  .refine(
    ({ way, board, offers }) => offers.includes((way.n * board.of) / (way.of * board.n)),
    "the right one is offered",
  );
export type BoardsTask = z.infer<typeof boardsTask>;
/** The same where it doesn't come out even. Three numbers of boards are offered, each with a part of one. */
export const restTask = z
  .object({
    ...common,
    at: z.literal("rest"),
    way: length,
    board: length,
    offers: z.array(z.string().regex(/^(\d{1,2} )?\d{1,2}\/\d{1,2}$/)).length(3),
  })
  .refine(({ way, board }) => {
    const all = (way.n * board.of) / way.of;
    return Number.isInteger(all) && all % board.n > 0 && all / board.n > 1 && all / board.n < 6;
  }, "some boards fit, and a part of one is over")
  .refine(({ offers }) => new Set(offers).size === 3, "three different answers are offered");
export type RestTask = z.infer<typeof restTask>;

/** What is asked in the street of the fractions, each at its own place. */
export const fractionsTask = z.union([
  fountainTask,
  wallTask,
  boatsTask,
  barrelsTask,
  towersTask,
  butterflyTask,
  bridgeTask,
  piesTask,
  mixedTask,
  mosaicTask,
  lightsTask,
  lanternsTask,
  boardsTask,
  restTask,
]);
export type FractionsTask = z.infer<typeof fractionsTask>;
