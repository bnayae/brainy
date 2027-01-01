import { z } from "@brainy/game-sdk";

/** Every hour the earth turns by so many degrees: 360 in 24 hours. */
export const PER_HOUR = 15;
/** What one sees in the sky, at which hour by the sun. */
export const SKY = { rise: 6, noon: 12, set: 18, midnight: 0 } as const;
export type Sky = keyof typeof SKY;

/**
 * A city, and what its clock shows. `ahead`: how many hours it is before the clock of Greenwich, in winter. Every
 * country chooses that by itself, so it isn't always the hour of the sun there.
 */
export const CITIES = {
  reykjavik: { name: "רייקיאוויק", lon: -21.9, lat: 64.1, ahead: 0 },
  dakar: { name: "דקר", lon: -17.4, lat: 14.7, ahead: 0 },
  madrid: { name: "מדריד", lon: -3.7, lat: 40.4, ahead: 1 },
  london: { name: "לונדון", lon: 0, lat: 51.5, ahead: 0 },
  jerusalem: { name: "ירושלים", lon: 35.2, lat: 31.8, ahead: 2 },
  kashgar: { name: "קשגר", lon: 76, lat: 39.5, ahead: 8 },
  urumqi: { name: "אורומצ׳י", lon: 87.6, lat: 43.8, ahead: 8 },
  tokyo: { name: "טוקיו", lon: 139.7, lat: 35.7, ahead: 9 },
  newYork: { name: "ניו יורק", lon: -74, lat: 40.7, ahead: -5 },
  cairo: { name: "קהיר", lon: 31.2, lat: 30, ahead: 2 },
  rio: { name: "ריו דה ז׳ניירו", lon: -43.2, lat: -22.9, ahead: -3 },
} as const;
export type City = keyof typeof CITIES;
const cities = Object.keys(CITIES) as [City, ...City[]];

const lon = z
  .number()
  .int()
  .min(-180)
  .max(300)
  .refine((n) => n % PER_HOUR === 0, "a line of a whole hour");
const hour = z.number().int().min(0).max(23);
const common = { id: z.string().min(1), level: z.number().int().min(0).max(4) };
/** Three lines of the map to choose from, so far apart that one can stand on each. */
const offers = z
  .array(lon)
  .length(3)
  .refine((all) => apart(all), "one stands on one line at a time");

/**
 * `sky`: where the sun rises or sets now. One sees the hour of every line that one stands on. `hour`: on one line it is
 * that late, and one finds the line of another hour. `clock`: three cities, and in one of them the clock is furthest from
 * the sun. A longitude may go on over 180, so that the map is never torn between two of them.
 */
export const hoursTask = z.discriminatedUnion("ask", [
  z.object({
    ...common,
    ask: z.literal("sky"),
    noon: lon,
    sky: z.enum(["rise", "noon", "set", "midnight"]),
    offers,
  }),
  z.object({ ...common, ask: z.literal("hour"), from: lon, now: hour, want: hour, offers }),
  z.object({
    ...common,
    ask: z.literal("clock"),
    offers: z
      .array(z.enum(cities))
      .length(3)
      .refine((all) => apart(all.map((c) => CITIES[c].lon)), "one stands on one line at a time"),
  }),
]);
export type HoursTask = z.infer<typeof hoursTask>;

/** So far apart the circles of two lines must be, in degrees. */
export const APART = 55;
function apart(all: readonly number[]) {
  return all.every((a, i) => all.every((b, k) => i === k || Math.abs(a - b) >= APART));
}
