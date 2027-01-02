/** How much of the street is drawn. The same street and the same tasks at every level. */
export type Level = 0 | 1 | 2;

export interface Quality {
  title: string;
  /** Real pixels for each pixel of the page, at most. */
  pixels: number;
  /** Share of the leaves that are drawn, and how much bigger each one gets instead. */
  leaves: number;
  leafSize: number;
  /** The neighbourhood behind the wall: a model, or one picture. */
  far: boolean;
  /** Largest side of a map, in pixels. */
  map: number;
  /** In a painted area: whether shadows fall on the walls too. The ground always has them. */
  shadows: 0 | 1;
  shadowMap: number;
}

export const qualities: [Quality, Quality, Quality] = [
  {
    title: "קל",
    pixels: 1.25,
    leaves: 0.2,
    leafSize: 1.9,
    far: false,
    map: 2048,
    shadows: 0,
    shadowMap: 2048,
  },
  {
    title: "בינוני",
    pixels: 1.6,
    leaves: 0.55,
    leafSize: 1.28,
    far: true,
    map: 2048,
    shadows: 1,
    shadowMap: 3072,
  },
  {
    title: "עשיר",
    pixels: 2.2,
    leaves: 1,
    leafSize: 1,
    far: true,
    map: 4096,
    shadows: 1,
    shadowMap: 4096,
  },
];

/** Until 1.14.0 it was called `brainy.street.level`. One slow moment was enough to lower it, and nothing raised it again, so what
 * is remembered under that name isn't asked for any more. */
const KEY = "brainy.street.detail";
/** The level this device ended with last time. The middle one until something is known. */
export function savedLevel(): Level {
  const n = Number(localStorage.getItem(KEY) ?? 1);
  return n === 0 || n === 2 ? n : 1;
}
export function saveLevel(level: Level) {
  try {
    localStorage.setItem(KEY, String(level));
  } catch {
    // Private browsing: the level is found again next time.
  }
}
