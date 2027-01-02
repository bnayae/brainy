import { z } from "@brainy/game-sdk";
import { buildOf } from "./code";

const three = z.string().regex(/^[ATGC]{3}$/);
const light = z.enum(["green", "blue", "cyan", "faint"]);
/**
 * A few letters of a protein that gives light, as they are known: every three letters are one link of it. The link in the
 * middle is the one that decides about the light, and the goals ask for a light. The letters here are those of nature, and the same links
 * are written in others each time (`rewritten`).
 */
export const glowTask = z
  .object({
    id: z.literal("jelly"),
    /** How many links the whole protein has. */
    whole: z.number().int().positive(),
    links: z.array(z.object({ letters: three, others: z.array(three).length(2) })).length(3),
    /** What light comes of the link in the middle. What isn't here gives none. */
    lights: z.record(z.string().length(1), light),
    /** What light is asked for, one after the other. `not`: these letters were there already, and others are meant. */
    goals: z.array(z.object({ light: light.exclude(["faint"]), not: three.optional() })).min(1),
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine(
    (t) => t.links.every(({ letters, others }) => others.every((o) => buildOf(o) !== buildOf(letters))),
    "the others build another link",
  )
  .refine((t) => t.goals.every((g) => Object.values(t.lights).includes(g.light)), "each goal can be reached");
export type GlowTask = z.infer<typeof glowTask>;
/** A light that one can see. `faint`: there is one, and it is too weak. */
export type Light = GlowTask["lights"][string];
