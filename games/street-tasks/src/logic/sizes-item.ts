import { z } from "@brainy/game-sdk";

/** Every country of Africa on the map. */
const AFRICA =
  "DZ LY EG TN MA EH MR ML NE TD SD ER DJ ET SO SS CF CM NG BJ TG GH BF CI LR SL GN GW SN GM GQ GA CG CD UG KE RW BI TZ AO ZM MW MZ ZW BW NA SZ LS ZA MG";
/**
 * What can be pushed over the map: its countries as the globe knows them, how large it is, in millions of square
 * kilometres, and where its middle lies. A test measures them on the globe.
 */
export const PLACES = {
  greenland: { name: "גרינלנד", ids: ["GL"], km: 2.15, lon: -41, lat: 75 },
  africa: { name: "אפריקה", ids: AFRICA.split(" "), km: 30, lon: 17, lat: 1 },
  congo: { name: "קונגו", ids: ["CD"], km: 2.34, lon: 24, lat: -3 },
  algeria: { name: "אלג׳יריה", ids: ["DZ"], km: 2.32, lon: 3, lat: 28 },
  sweden: { name: "שוודיה", ids: ["SE"], km: 0.44, lon: 17, lat: 63 },
  madagascar: { name: "מדגסקר", ids: ["MG"], km: 0.59, lon: 47, lat: -19 },
  norway: { name: "נורווגיה", ids: ["NO"], km: 0.38, lon: 14, lat: 64 },
  kenya: { name: "קניה", ids: ["KE"], km: 0.59, lon: 38, lat: 1 },
  finland: { name: "פינלנד", ids: ["FI"], km: 0.33, lon: 26, lat: 65 },
  vietnam: { name: "וייטנאם", ids: ["VN"], km: 0.33, lon: 106, lat: 17 },
  russia: { name: "רוסיה", ids: ["RU"], km: 16.9, lon: 100, lat: 62 },
  canada: { name: "קנדה", ids: ["CA"], km: 9.87, lon: -102, lat: 58 },
  brazil: { name: "ברזיל", ids: ["BR"], km: 8.5, lon: -53, lat: -11 },
  india: { name: "הודו", ids: ["IN"], km: 3.16, lon: 80, lat: 23 },
  kazakhstan: { name: "קזחסטן", ids: ["KZ"], km: 2.71, lon: 67, lat: 48 },
  ecuador: { name: "אקוודור", ids: ["EC"], km: 0.26, lon: -78, lat: -1 },
  britain: { name: "בריטניה", ids: ["GB"], km: 0.24, lon: -2, lat: 54 },
  uganda: { name: "אוגנדה", ids: ["UG"], km: 0.24, lon: 32, lat: 1 },
} as const;
export type Place = keyof typeof PLACES;
/** Where a flat map is stretched about twice, three times and four times, to each side. */
export const STRETCH = { 60: 2, 70: 3, 75: 4 } as const;
/** Cities, by where they lie. */
export const TOWNS = {
  london: { name: "לונדון", lon: 0, lat: 51.5 },
  tokyo: { name: "טוקיו", lon: 139.7, lat: 35.7 },
  paris: { name: "פריז", lon: 2.3, lat: 48.9 },
  vancouver: { name: "ונקובר", lon: -123, lat: 49.3 },
  oslo: { name: "אוסלו", lon: 10.7, lat: 59.9 },
  jerusalem: { name: "ירושלים", lon: 35.2, lat: 31.8 },
  toronto: { name: "טורונטו", lon: -79.4, lat: 43.7 },
  moscow: { name: "מוסקבה", lon: 37.6, lat: 55.8 },
  nairobi: { name: "ניירובי", lon: 36.8, lat: -1.3 },
  quito: { name: "קיטו", lon: -78.5, lat: -0.2 },
} as const;
export type Town = keyof typeof TOWNS;

const place = z.enum(Object.keys(PLACES) as [Place, ...Place[]]);
const town = z.enum(Object.keys(TOWNS) as [Town, ...Town[]]);
const stretch = z.union([z.literal(60), z.literal(70), z.literal(75)]);
const common = { id: z.string().min(1), level: z.number().int().min(0).max(4) };
const three = z
  .array(z.number().int())
  .length(3)
  .refine((all) => new Set(all).size === 3, "three that are different");

/**
 * `larger`: of two countries, which is larger on the globe. `where`: on which latitude a country looks largest. `times`: how
 * many tiles go into one that is stretched. `real`: how many they really are, when one sees them stretched. `way`: between two
 * cities, which way is shorter.
 */
export const sizesTask = z.discriminatedUnion("ask", [
  z.object({ ...common, ask: z.literal("larger"), two: z.tuple([place, place]) }),
  z.object({ ...common, ask: z.literal("where"), land: place, offers: three }),
  z.object({ ...common, ask: z.literal("times"), lat: stretch, offers: three }),
  z.object({
    ...common,
    ask: z.literal("real"),
    lat: stretch,
    wide: z.number().int().min(1).max(3),
    high: z.number().int().min(1).max(2),
    offers: three,
  }),
  z.object({ ...common, ask: z.literal("way"), from: town, to: town }),
]);
export type SizesTask = z.infer<typeof sizesTask>;
