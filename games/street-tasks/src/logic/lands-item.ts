import { z } from "@brainy/game-sdk";

/** The places of the street, from the equator to the pole, in degrees. */
export const LATS = [0, 15, 30, 45, 60, 75, 90] as const;
export type Lat = (typeof LATS)[number];
/** What the weather is there, in the large. */
export type Air = "wet" | "two" | "dry" | "four" | "cold" | "tundra" | "ice";
export const AIR: Readonly<Record<Lat, Air>> = {
  0: "wet",
  15: "two",
  30: "dry",
  45: "four",
  60: "cold",
  75: "tundra",
  90: "ice",
};
export const PLANTS = ["banana", "palm", "oak", "fir"] as const;
export type Plant = (typeof PLANTS)[number];
/** Why a plant doesn't grow somewhere. */
export type Harm = "dry" | "wet" | "rains" | "hot" | "cold" | "short" | "ice";
/** What becomes of each plant in each weather. Null: it grows there. */
const HARMS: Readonly<Record<Plant, Readonly<Record<Air, Harm | null>>>> = {
  banana: { wet: null, two: "dry", dry: "dry", four: "cold", cold: "cold", tundra: "ice", ice: "ice" },
  palm: { wet: "wet", two: "rains", dry: null, four: "cold", cold: "cold", tundra: "ice", ice: "ice" },
  oak: { wet: "hot", two: "hot", dry: "dry", four: null, cold: "short", tundra: "ice", ice: "ice" },
  // It is at home far in the north, and it also grows where there are four seasons.
  fir: { wet: "hot", two: "hot", dry: "dry", four: null, cold: null, tundra: "ice", ice: "ice" },
};
export const harmIn = (plant: Plant, air: Air): Harm | null => HARMS[plant][air];
export const harmOf = (plant: Plant, lat: Lat): Harm | null => harmIn(plant, AIR[lat]);
export const homesOf = (plant: Plant): Lat[] => LATS.filter((lat) => !harmOf(plant, lat));

/** So many degrees colder it is for each kilometre that one goes up. */
export const COLDER = 6;
/** How warm it is, over a whole year, where there are four seasons. */
export const MILD = 9;

const common = { id: z.string().min(1), level: z.number().int().min(0).max(4) };
/**
 * `plant`: where it grows. `weather`: somebody tells how it is somewhere, and one finds where that is. `sun`: why it is
 * colder in the north, seen on the globe. `peak`: the same way, but up a mountain.
 */
export const landsTask = z.discriminatedUnion("ask", [
  z.object({ ...common, ask: z.literal("plant"), plant: z.enum(PLANTS) }),
  z.object({
    ...common,
    ask: z.literal("weather"),
    says: z.string().min(4).max(34),
    at: z.array(z.literal(LATS)).min(1).max(2),
  }),
  z.object({ ...common, ask: z.literal("sun"), about: z.enum(["cold", "twice"]) }),
  z.object({
    ...common,
    ask: z.literal("peak"),
    /** How warm it is at the foot. Zero and the mild height come out in halves of a kilometre. */
    warm: z
      .number()
      .int()
      .min(15)
      .max(30)
      .refine((n) => n % 3 === 0, "in halves of a kilometre"),
  }),
]);
export type LandsTask = z.infer<typeof landsTask>;
