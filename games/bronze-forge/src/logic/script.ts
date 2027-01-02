import { said as text, z } from "@brainy/game-sdk";
import { answer, metals } from "./alloy";
import { order, why } from "./order";
import { type Waits, waits } from "./waits";

const line = text(2, 170);
const short = text(1, 60);
/** What is in the hands of whoever does it, when it isn't the hammer. */
const tool = z.enum(["cloth", "turn", "balance"]);
const said = z.object({ title: short, text: line });
const two = <T extends z.ZodType>(one: T) => z.object({ base: one, extra: one });
/** A question about the plate that came out otherwise: how it is called when it is bad, and when it is nearly right. */
const off = { much: short, little: short, text: line };

/** An exercise that is made from numbers (made.ts says which there are). */
const made = z.object({ say: line, hints: z.array(line).length(2), why });
/**
 * Everything that is said about one material while one makes it. What stands in braces is filled in at that moment:
 * {base}, {extra} and {all} are how much was cast, {and} is the second metal with its amount, {total} what was asked.
 */
const words = z.object({
  base: z.object({ name: short, the: short }),
  extra: z.object({ name: short, the: short, one: short, many: short }),
  /** In front of the bench, and what comes after one knows which bar is which. */
  begin: z.object({ here: line, walk: line, about: line, go: short, mix: line }),
  /** Two plates of it under the same weight. */
  trial: z
    .object({
      cooled: z.object({ name: short, short }),
      hammered: z.object({ name: short, short }),
      guess: said,
      load: said,
      seen: said,
      look: said,
      work: z.object({ line, name: short }),
    })
    .optional(),
  pour: z.object({ both: said, one: said }),
  /** `name` and `tool`: what the button says and shows, where one does something else than to hammer. */
  strike: z.object({ waits: said, struck: said, name: short.optional(), tool: tool.optional() }),
  told: z.object({
    good: said,
    size: said,
    less: line,
    more: line,
    soft: z.object({ ...off, alone: line }),
    brittle: z.object({ ...off, test: line }),
  }),
  tried: z.object({ less: line, more: line, soft: line, brittle: line }),
  fit: z.object({ text: line, line, name: short }),
  done: z.object({ placed: said, whole: said, next: line, more: line }),
  walk: z.object(
    Object.fromEntries(
      waits
        .filter((w) => w !== "test")
        .map((w) => [w, z.tuple([z.union([z.literal(""), text(1, 60)]), line])]),
    ) as unknown as Record<Exclude<Waits, "test">, z.ZodTuple<[z.ZodString, z.ZodString]>>,
  ),
  /** After a test. */
  sum: z.object({ title: line, all: line, some: line }).optional(),
  /** By what is given: much of the first metal, of the second, or of both. */
  make: z.object({
    test: z.object({ name: short, ask: z.object({ base: line, extra: line, total: line }) }).optional(),
    base: made,
    extra: made,
    total: made,
  }),
});

/**
 * What is found out about a thing once it was made: one guesses, sees, and hears what came of it. No guess is a mistake.
 * `press`: the hammer is in the hands of whoever plays, and it waits for them. `act`: what they do instead of hammering.
 */
const attempt = z
  .object({
    id: z.enum(["battle", "cost", "hard", "long", "back", "half", "weigh", "years"]),
    press: said.optional(),
    act: z.object({ name: short, tool }).optional(),
    guess: said,
    guesses: z
      .array(z.object({ text: short, draw: z.string().min(1).max(20), right: z.literal(true).optional() }))
      .min(2)
      .max(3),
    show: said,
    seen: said,
  })
  .refine((t) => t.guesses.filter((g) => g.right).length === 1, "one of the guesses is what happens");
export type Attempt = z.infer<typeof attempt>;
const says = z.enum(["thud", "clang", "bell", "wind"]);
/** A thing of its own that is made of a material, and doesn't belong to the giant. */
const thing = z.object({
  id: z.enum(["shield", "bell", "mirror", "flower"]),
  name: line,
  /** How it sounds under the hammer, by what came out of the mould. */
  sounds: z.object({ good: says, soft: says, brittle: says }),
  tries: z.array(attempt).min(1),
  /** The first of them comes the first time, and later any. */
  whys: z.array(why).min(1),
});

/**
 * One material that is made in the forge, whole: its recipe, everything that is said about it, the help, what one sees
 * inside, and its orders. Nothing about a material is written anywhere else, so a new one never brings a line of another.
 */
export const script = z
  .object({
    id: z.string(),
    /** What comes out, and what goes in: much of the one, and a little of the other. */
    made: z.enum(metals),
    of: two(z.enum(metals)),
    /** How many parts of the first go with one part of the second. Whole, so that a child can count them. */
    parts: z.number().int().min(1).max(20),
    /** How big a bar of one part is. A part of each weighs the same, so what is lighter is a little bigger. */
    sizes: two(z.number().min(0.5).max(1.5)),
    /** The most of each that one can take. */
    most: two(z.number().int().min(1).max(50)),
    /** This much more or less of the second, as a part of all, and it is as bad as it gets. */
    wide: z.number().positive().max(0.5),
    words,
    /** What one may look into at the anvil: why it is as it is. `known`: once one was asked about it already. */
    inside: z.array(
      z.object({
        id: z.enum(["tin", "hammer", "alike", "good", "hard", "plays", "light", "stars", "steam", "horn"]),
        name: short,
        title: short,
        say: line,
        known: line.optional(),
      }),
    ),
    /** How one finds the numbers, in steps: so many whole sets, and the exercise that belongs to them. */
    guide: z.array(z.object({ say: line, sets: z.number().int().min(1).max(5), math: short })).min(2),
    orders: z.array(order),
    thing: thing.optional(),
  })
  .superRefine((s, tell) => {
    if (s.thing ? s.orders.length : !s.orders.length || !s.words.trial || !s.words.sum || !s.words.make.test)
      tell.addIssue({
        code: "custom",
        message: "either a thing of its own, or the giant with all that he needs",
      });
    for (const { id, ask } of s.orders) {
      const { base, extra } = answer(s, ask);
      if (!Number.isInteger(base) || !Number.isInteger(extra) || extra < 1)
        tell.addIssue({ code: "custom", message: `${id}: the parts come out whole` });
      if (base > s.most.base || extra > s.most.extra)
        tell.addIssue({ code: "custom", message: `${id}: it doesn't fit on the bench` });
    }
  });
export type Script = z.infer<typeof script>;

/** Puts what is known now into the places that wait for it. */
export const fill = (text: string, all: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => String(all[name] ?? whole));
