import type { CourtShapes, GroundMap } from "./court";

export type Point = [x: number, y: number];

/** How far the mark of a corner reaches, in metres. The same for every thing, so it never tells which one is right. */
export const ARC = 0.86;

/** A shape that stands in the street, in metres around the middle of its base. y goes up. */
export interface Thing {
  /** The part of the street where it stands. */
  stand: string;
  points: Point[];
  /** The corner that a question is about. It is marked with an arc. */
  corner?: Corner;
}
/** A corner of a shape: going from the direction `from` by `sweep`, in radians, crosses the shape. */
export interface Corner {
  at: Point;
  from: number;
  sweep: number;
  /** The shorter of its two sides. */
  side: number;
}

/** One part of the street where things stand next to each other and can be asked about. */
export interface Part {
  /** Where each thing stands: the middle of its base, and how wide its place is. */
  places: readonly { x: number; y: number; z: number; width: number }[];
  /** What the camera shows: its middle, half its width, and the height of the top. */
  view: { x: number; half: number; high: number };
  /** Where the explorer comes to. */
  start: { x: number; z: number };
  /** Where the explorer stands to touch a thing, sideways from its middle. */
  touch: { x: number; z: number };
  /** How far back the ground meets what stands here. */
  foot: number;
  /** How far in front of a thing a sign hangs, so that nothing here covers it. */
  sign: number;
  /** The explorer goes around these things, and not through them. */
  solid?: { half: number; z: number };
  /** What stands here when nothing is asked. */
  resting: readonly Thing[];
}

/** What stands where in a street, and how far one can walk. How it is painted is up to a look. */
export interface Scenery {
  /** What is painted on the ground, and which part of the street the map of the ground covers. */
  ground?: { court: CourtShapes; map: GroundMap };
  parts: Record<string, Part>;
  /** The part that is shown first. */
  first: string;
  /** The part where the gate to another place stands, and how much of its width is open. */
  gate?: { part: string; open: number };
  walk: { x0: number; x1: number; z0: number; z1: number };
}
