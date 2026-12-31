import type { Tile } from "../yard/ground";

/** The parts of the fox in the order that they were laid in (model/fox/shape.py). Their number is in the picture of the stones. */
export const parts = [
  "tip",
  "tail",
  "hip",
  "body",
  "chest",
  "head",
  "snout",
  "ear1",
  "ear2",
  "leg1",
  "paw1",
  "leg2",
  "paw2",
  "leg4",
  "paw4",
  "leg3",
  "paw3",
] as const;
export type Part = (typeof parts)[number];
/** The picture with its frame, in units of the drawing, and how many metres one of them is. */
export const SIZE = { x0: -6, x1: 31, y0: -2, y1: 19, unit: 0.4 } as const;
export const WIDE = (SIZE.x1 - SIZE.x0) * SIZE.unit;
export const DEEP = (SIZE.y1 - SIZE.y0) * SIZE.unit;
/** From the drawing to the floor, in metres from its near left corner. */
export const onFloor = ([x, y]: Tile): Tile => [(x - SIZE.x0) * SIZE.unit, (y - SIZE.y0) * SIZE.unit];

/** What the mosaic is told to show. All of it is in units of the drawing. */
export interface MosaicState {
  /** Parts that have their colour, those that are asked about, one for each of `full`, and those that get theirs with them. */
  done: readonly Part[];
  asked: readonly Part[];
  also: readonly Part[];
  /** What the light draws: the shape that is asked about, or one over the mosaic when `ghost`. */
  shapes: readonly (readonly Tile[])[];
  ghost: boolean;
  /** How the first one becomes a rectangle, and how many steps of that are seen. */
  moves: { turn?: Tile; lean: number; level: number; steps: number } | null;
  joined: number;
  /** Its heights, and where the base is drawn out until under them. */
  heights: readonly { from: Tile; to: Tile; on?: readonly [Tile, Tile] }[];
  /** How much of each shape is full, from 0 to 1. Null before it was sent. */
  full: readonly number[] | null;
  /** The twin was counted too. */
  over: boolean;
  /** Someone asked where to look: at the height. */
  tall: boolean;
  /** All of the fox is seen now, and not only what is asked about. */
  all: boolean;
  /** Every part has its colour. */
  whole: boolean;
  /** Only a few parts are left, so the living fox is brought. */
  soon: boolean;
}
