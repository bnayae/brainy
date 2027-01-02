import { z } from "@brainy/game-sdk";

/** The most crates that stand apart at once, and the most that one cart holds. */
export const LOOSE = 24;
const HIGH = { tens: 3, ones: 5 };

/** So many crates for so many carts, the same for each. `tens`: they come in big crates of ten, and one opens those that are left. */
export const shareTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    crates: z.number().int().min(4).max(99),
    carts: z.number().int().min(2).max(4),
    tens: z.boolean().optional(),
  })
  .refine(({ crates, carts }) => crates >= 2 * carts, "every cart gets more than one")
  .refine(({ crates, carts, tens }) => {
    const each = Math.floor(crates / carts);
    return tens
      ? each >= 10 && Math.floor(each / 10) <= HIGH.tens && each % 10 <= HIGH.ones
      : each <= HIGH.ones + 1;
  }, "a pile isn't too high")
  .refine(
    ({ crates, carts, tens }) =>
      (tens ? crates - Math.floor(crates / 10 / carts) * carts * 10 : crates) <= LOOSE,
    "there is room for what stands apart",
  );
export type ShareTask = z.infer<typeof shareTask>;
