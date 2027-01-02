import { z } from "@brainy/game-sdk";

/** The bones that one looks for. The hall knows them by these names in every skeleton that stands in it. */
export const SAME = ["skull", "ribs", "arm", "thigh", "hand"] as const;
export type Same = (typeof SAME)[number];

/** Who stands in the hall, and all of them together. */
const BODIES = ["person", "dog", "bat", "all"] as const;
export type Body = (typeof BODIES)[number];

const words = z.string().min(3).max(44);
/** One bone to look for in the plate on the floor: what it is called, and what is different about it in each body. */
export const boneTask = z.object({
  id: z.enum(SAME),
  /** As it is asked for, and as it is called. */
  name: z.string().min(3).max(16),
  /** The bones in the plate that are right, as the hall knows them. */
  plate: z.array(z.string().min(3)).min(1),
  /** First where it is in our body, and then what it does there. */
  hints: z.tuple([words, words]),
  /** Why it isn't the same everywhere, in two short lines. */
  why: z.tuple([words, words]),
  /** Whom each of these lines is about, so that one looks at them. */
  shows: z.tuple([z.enum(BODIES), z.enum(BODIES)]),
  sources: z.array(z.string().min(1)).min(1),
});
export type BoneTask = z.infer<typeof boneTask>;
