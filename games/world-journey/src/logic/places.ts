/** The places where a way begins or ends. A new one is a line here, and the lines of its ways in roads.ts. */
export const places = {
  haifa: { name: "חיפה", at: [34.99, 32.83] },
  "port-said": { name: "פורט סעיד", at: [32.3, 31.27] },
  brindisi: { name: "ברינדיזי", at: [17.95, 40.64] },
  hirtshals: { name: "הירטסהאלס", at: [9.96, 57.6] },
  seydisfjordur: { name: "סיידיספיורדור", at: [-14, 65.26] },
  reykjavik: { name: "רייקיאוויק", at: [-21.94, 64.15] },
  "dar-es-salaam": { name: "דאר א-סלאם", at: [39.3, -6.82] },
  singapore: { name: "סינגפור", at: [103.85, 1.26] },
  yokohama: { name: "יוקוהמה", at: [139.66, 35.44] },
  "san-francisco": { name: "סן פרנסיסקו", at: [-122.4, 37.79] },
  "new-york": { name: "ניו יורק", at: [-74, 40.7] },
  halifax: { name: "הליפקס", at: [-63.57, 44.65] },
  rio: { name: "ריו דה ז'ניירו", at: [-43.2, -22.9] },
  callao: { name: "קאייאו", at: [-77.14, -12.05] },
  // `at` is longitude and latitude, as on the globe.
} as const satisfies Record<string, { name: string; at: readonly [number, number] }>;
export type Place = keyof typeof places;
export const isPlace = (id: string): id is Place => Object.hasOwn(places, id);

/** Where each country of the globe is visited. Its two letters are the same as on the globe. */
export const lands = {
  EG: "port-said",
  TZ: "dar-es-salaam",
  JP: "yokohama",
  IS: "reykjavik",
  BR: "rio",
  PE: "callao",
} as const satisfies Record<string, Place>;
export type Land = keyof typeof lands;
export const isLand = (id: string): id is Land => Object.hasOwn(lands, id);
export const landAt = (place: Place) => (Object.keys(lands) as Land[]).find((l) => lands[l] === place);
