export type Point = [x: number, y: number];

/** A shape that stands in the street, in metres around the middle of its base. y goes up. */
export interface Thing {
  /** The part of the street where it stands. */
  stand: string;
  points: Point[];
}

/** One part of the street where things stand next to each other and can be asked about. */
export interface Part {
  /** Where each thing stands: the middle of its base, and how wide its place is. */
  places: readonly { x: number; y: number; z: number; width: number }[];
  /** What the camera shows: its middle, half its width, and the height of the top. */
  view: { x: number; half: number; high: number; besideButtons: number };
  /** Where the explorer comes to. */
  start: { x: number; z: number };
  /** Where the explorer stands to touch a thing, sideways from its middle. */
  touch: { x: number; z: number };
  /** How far back the ground is where the number of a thing is shown. */
  foot: number;
  /** The explorer goes around these things, and not through them. */
  solid?: { half: number; z: number };
  /** What stands here when nothing is asked. */
  resting: readonly Thing[];
}

/** What stands where in a street, and how far one can walk. How it is painted is up to a look. */
export interface Scenery {
  parts: Record<string, Part>;
  /** The part that is shown first. */
  first: string;
  walk: { x0: number; x1: number; z0: number; z1: number };
  /** The point of a thing that a ball flies to. */
  middle(points: readonly Point[]): Point;
}
