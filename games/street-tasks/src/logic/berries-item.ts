import { z } from "@brainy/game-sdk";

/** The most strawberries that find room in the box, so that one still sees each of them. */
export const BERRIES = 60;
const many = z.number().int().min(1).max(BERRIES);
const ask = z.enum(["both", "ten", "three", "tens", "near"]);
const sumOf = (parts: readonly number[]) => parts.reduce((a, b) => a + b, 0);
/**
 * So many strawberries in each basket, and all of them go into trays of ten. `both`: no more than ten. `ten`: over the ten.
 * `three`: three baskets, and two of them are ten together. `tens`: tens and ones. `near`: the second is a little less than
 * whole tens.
 */
export const berriesTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    ask,
    parts: z.array(many).min(2).max(3),
    offers: z.tuple([many, many, many]),
  })
  .refine(({ parts }) => sumOf(parts) <= BERRIES, "there is no room for so many")
  .refine(
    ({ ask: a, parts }) => (parts.length === 3) === (a === "three"),
    "three baskets are one level only",
  );
export type BerriesTask = z.infer<typeof berriesTask>;
export type BerryAsk = z.infer<typeof ask>;
