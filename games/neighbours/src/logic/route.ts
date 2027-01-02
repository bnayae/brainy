import { z } from "@brainy/game-sdk";

/** The countries that a way can go through. */
export const countries = ["MX", "US", "CA"] as const;
export type Country = (typeof countries)[number];
/** One way: neighbours in their order, from one end to the other. It is gone from either of them. */
export interface Route {
  id: string;
  title: string;
  /** What one finds out at the end. */
  asks: string;
  stops: readonly Country[];
}
export const route: z.ZodType<Route> = z
  .object({
    id: z.string().min(1).max(40),
    title: z.string().min(1).max(40),
    asks: z.string().min(1).max(80),
    stops: z.array(z.enum(countries)).min(3).max(4),
  })
  .refine((r) => new Set(r.stops).size === r.stops.length, "a country is in the list twice");
