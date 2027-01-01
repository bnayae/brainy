import { z } from "@brainy/game-sdk";

/** Real places, and what the plates do there. */
export const LANDS = {
  himalaya: { name: "ההימלאיה", moves: "together" },
  alps: { name: "האלפים", moves: "together" },
  zagros: { name: "הרי הזגרוס", moves: "together" },
  iceland: { name: "איסלנד", moves: "apart" },
  africa: { name: "מזרח אפריקה", moves: "apart" },
  redSea: { name: "ים סוף", moves: "apart" },
  california: { name: "קליפורניה", moves: "aside" },
  turkey: { name: "צפון טורקיה", moves: "aside" },
  deadSea: { name: "ים המלח", moves: "aside" },
} as const;
export type Land = keyof typeof LANDS;
const land = z.enum(Object.keys(LANDS) as [Land, ...Land[]]);
export const MOVES = ["apart", "together", "aside"] as const;
export type Move = (typeof MOVES)[number];

/** Where the ground of a sea goes down under the land. */
export const SHORES = {
  japan: "יפן",
  chile: "צ'ילה",
  peru: "פרו",
  mexico: "מקסיקו",
  indonesia: "אינדונזיה",
  alaska: "אלסקה",
  kamchatka: "קמצ'טקה",
  oregon: "אורגון",
} as const;
export type Shore = keyof typeof SHORES;
const shore = z.enum(Object.keys(SHORES) as [Shore, ...Shore[]]);

/** Places on the map: at the edge of a plate, or far from any. */
export const SPOTS = {
  tokyo: { name: "טוקיו", lon: 139.7, lat: 35.7, edge: true },
  santiago: { name: "סנטיאגו", lon: -70.7, lat: -33.4, edge: true },
  lima: { name: "לימה", lon: -77, lat: -12, edge: true },
  mexico: { name: "מקסיקו סיטי", lon: -99.1, lat: 19.4, edge: true },
  francisco: { name: "סן פרנסיסקו", lon: -122.4, lat: 37.8, edge: true },
  anchorage: { name: "אנקורג'", lon: -149.9, lat: 61.2, edge: true },
  manila: { name: "מנילה", lon: 121, lat: 14.6, edge: true },
  jakarta: { name: "ג'קרטה", lon: 106.8, lat: -6.2, edge: true },
  wellington: { name: "ולינגטון", lon: 174.8, lat: -41.3, edge: true },
  perth: { name: "פרת'", lon: 115.9, lat: -32, edge: false },
  alice: { name: "אליס ספרינגס", lon: 133.9, lat: -23.7, edge: false },
  winnipeg: { name: "ויניפג", lon: -97.1, lat: 49.9, edge: false },
  dallas: { name: "דאלאס", lon: -96.8, lat: 32.8, edge: false },
  miami: { name: "מיאמי", lon: -80.2, lat: 25.8, edge: false },
  yakutsk: { name: "יקוטסק", lon: 129.7, lat: 62, edge: false },
} as const;
export type Spot = keyof typeof SPOTS;
const spot = z.enum(Object.keys(SPOTS) as [Spot, ...Spot[]]);

const common = { id: z.string().min(1), level: z.number().int().min(0).max(4) };
/**
 * `make`: how the plates moved, so that this came to be. `comes`: they move, and one says what will come of it. `sinks`: a sea
 * meets the land, and one goes down under the other. `fire`: where a mountain of fire will rise then. `years`: how far a
 * plate goes in so many years, or how many years it takes. `quakes`: where on the map the ground trembles.
 */
export const platesTask = z.discriminatedUnion("ask", [
  z.object({ ...common, ask: z.literal("make"), land }),
  z.object({ ...common, ask: z.literal("comes"), land }),
  z.object({ ...common, ask: z.literal("sinks"), shore }),
  z.object({ ...common, ask: z.literal("fire"), shore }),
  z.object({
    ...common,
    ask: z.literal("years"),
    /** Centimetres in a year, and either how many years, or how many centimetres there are to go. */
    speed: z.number().int().min(2).max(10),
    years: z.number().int().optional(),
    far: z.number().int().optional(),
    offers: z.tuple([z.number(), z.number(), z.number()]),
  }),
  z.object({ ...common, ask: z.literal("quakes"), spots: z.tuple([spot, spot, spot]) }),
]);
export type PlatesTask = z.infer<typeof platesTask>;

/** Mountains of fire, as they really lie: most of them where the plates meet, all around one ocean. */
export const FIRES: readonly (readonly [lon: number, lat: number])[] = [
  [138.7, 35.4],
  [131.1, 32.9],
  [140.9, 42.7],
  [148, 45.5],
  [153, 48.3],
  [158.8, 53.2],
  [160.6, 56.1],
  [-178, 51.8],
  [-169.9, 52.8],
  [-163.9, 54.8],
  [-155.2, 58.3],
  [-152.7, 61.3],
  [-121.8, 46.9],
  [-122.2, 46.2],
  [-121.7, 41.4],
  [-103.6, 19.5],
  [-98.6, 19],
  [-91.6, 14.8],
  [-86.2, 11.6],
  [-75.4, 4.9],
  [-78.4, -0.7],
  [-71.4, -16.3],
  [-67.7, -23.4],
  [-70.5, -36.9],
  [-72.5, -41.1],
  [175.6, -39.3],
  [177.2, -37.5],
  [-176, -20],
  [169.4, -19.5],
  [155.2, -6.1],
  [145, -5.4],
  [123.7, 13.3],
  [120.4, 15.1],
  [125.4, 2.8],
  [115.4, -8.3],
  [110.4, -7.5],
  [105.4, -6.1],
  [98.8, 2.6],
];
