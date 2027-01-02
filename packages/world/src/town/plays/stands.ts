import { fromGround, type Ground } from "./grounds";

// Where each thing stands that one learns from, outside the street of the fractions (grounds.ts). Whoever only has to know
// whether somebody is there brings this file, and not all the stands of all the streets (docs/speed.md).

/** Before the three doors of the geometry. */
export const DOORWAYS = { ground: [0, 1.9, 0], line: 3.1 } as const;
/** The quay before the canal in the west of the harbour: the circle that calls one in, and the circles to choose from. */
export const FERRY_QUAY = { ground: [-13, 11.3, 0], line: 5.6, pads: 3.75 } as const;
/**
 * The van with the oranges, and it looks where the stand of the painted street looked that was there before. The circle that calls one in is so far back that whoever
 * stands there hides no number in the circle in the middle.
 */
export const FRUIT = { ground: [9.4, 1.2, -0.62], line: 7.7, pads: 5.2 } as const;
/** The van with the apples stands on the other side of the street, where there is room. */
export const APPLE_CART = { ground: [-9.6, 15.8, 1.2], line: FRUIT.line, pads: FRUIT.pads } as const;
/** The van with the strawberries, across from the apples and before the shops. */
export const BERRY_STAND = { ground: [11.1, 14.4, -1.25], line: FRUIT.line, pads: FRUIT.pads } as const;
/** Before the fountain in the square, where its jets are. */
export const JETS_ROW = { ground: [0, 1, 0], line: 7.9, pads: 5.25 } as const;
/** Beside the way through the living garden, before the circle of life, and the tower stands behind it. */
export const NIGHTS = { ground: [-1.6, 5.2, 0], line: 6.1, pads: 3.9 } as const;

/** The board of the café in the square, as large as it stands there (`larger` in places.ts). */
export const CAFE = { x: 9.4, z: 9.6, turn: -0.45 };
/** From the board: to its right for whoever looks at it, and towards them. */
export const fromCafe = (x: number, z: number) => fromGround([CAFE.x, CAFE.z, CAFE.turn], x, z);

/** The table of the chemistry stands along the brick house, and one looks at it from the middle of the street. */
export const TABLE: Ground = [-10.1, 22.75, Math.PI / 2];
/** A point of the street as the table sees it: to its right, and how far before it. */
export const fromTable = (x: number, z: number) => fromGround(TABLE, x, z);

/**
 * Where the laboratory stands: the foot of the middle of its round glass, which way it looks, and how large it is next
 * to how it was made. It is one thing in itself, so another street can have it too.
 */
export interface LabSpot {
  x: number;
  z: number;
  turn: number;
  large: number;
}
/** The microscope of the living garden, as large as it stands there (`larger` in places.ts). */
const LARGE = 1.85;
const MICROSCOPE = { x: 10.6, z: 9, turn: -0.55 };
/** From its foot to the glass: to the right, and towards whoever looks. */
export const GLASS = { right: 2.7, near: -0.38, high: 2.9, wide: 1.245 };
export const beforeLab = (
  { x, z, turn }: Omit<LabSpot, "large">,
  right: number,
  near: number,
): [number, number] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [x + right * c + near * s, z - right * s + near * c];
};
const [glassX, glassZ] = beforeLab(MICROSCOPE, GLASS.right * LARGE, GLASS.near * LARGE);
export const GARDEN_LAB: LabSpot = { x: glassX, z: glassZ, turn: MICROSCOPE.turn, large: LARGE };
/** From the laboratory: to its right for whoever looks at it, and towards them. */
export const fromLab = (at: LabSpot, x: number, z: number) => fromGround([at.x, at.z, at.turn], x, z);

/** Where one looks at something beside the way: where it stands, which way one looks, and how wide it is for who walks. */
export interface Spot {
  at: readonly [x: number, z: number];
  /** As the camera of the street counts it. */
  side: number;
  round: number;
  /** How far before it the circles lie, and how high one looks. */
  near: number;
  eye: number;
}
/** In the street of the countries: the earth in the sun, and the mountain. */
export const sunny: Spot = { at: [5.2, -3.4], side: -0.64, round: 1.8, near: 3.7, eye: 2.3 };
export const hilly: Spot = { at: [-9.6, 17.4], side: 1.47, round: 2.7, near: 4.1, eye: 2.1 };
export const aheadOf = ({ side }: Spot) => [-Math.sin(side), -Math.cos(side)] as const;
/** How far apart their circles are. */
export const WIDE = 2.02;
/** The three circles before it, side by side for whoever looks at it. */
const before = (s: Spot, wide: number) => {
  const [x, z] = aheadOf(s);
  const mid = [s.at[0] - x * s.near, s.at[1] - z * s.near] as const;
  return [-1, 0, 1].map((i) => [mid[0] - z * i * wide, mid[1] + x * i * wide] as const);
};
export const SUN = { side: sunny.side, at: sunny.at, circles: before(sunny, WIDE) };
export const HILL = { side: hilly.side, at: hilly.at, circles: before(hilly, WIDE) };
