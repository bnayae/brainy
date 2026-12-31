// What a yard is told to show. Only numbers, and nothing about what is asked or how it is painted.
import type { MosaicState } from "../mosaic/state";

/** A tile of one metre, by its near left corner. Next to the floor there are tiles too, below 0 and past its sides. */
export type Tile = readonly [x: number, y: number];

/** A floor in whole metres. With `cut`, a far corner of it is missing. */
export interface FloorPlan {
  w: number;
  h: number;
  cut?: { w: number; h: number; side: "left" | "right" };
  /**
   * What divides a field: trees from both near corners to one point on the far side, so far from the left, or roads one
   * metre wide that go away from us or across.
   */
  field?: { peak?: number; down?: number; across?: number };
  /** The part of it that is asked about, so the camera is near to that. `far`: now all of the floor is seen. */
  part?: { x0: number; x1: number; y0: number; y1: number };
  far?: boolean;
}
/** A length that is written along the floor, from one point to another, on the outer side of it. */
export interface Length {
  from: Tile;
  to: Tile;
  long: number;
  /** One less is written beside it. */
  less?: boolean;
  face: "near" | "far" | "left" | "right";
}
/** A shape with straight sides that may lean, on the tiles of the floor. Its corners go around it. */
export interface Outline {
  dots: readonly Tile[];
  /**
   * What moves, one after another. With `turn` it is a twin, which turns around that point by half a turn. With `slide` it is
   * a part of the shape that goes so far, and `rest` is what stays.
   */
  moves: readonly { dots: readonly Tile[]; turn?: Tile; slide?: Tile; rest?: readonly Tile[] }[];
  /** How many of them are where they go to. */
  done: number;
  /** How far from the near side the light reaches, and how far it will, while it comes. */
  full: number;
  will?: number;
  /** The light fills the twin too, and there it isn't wanted. */
  over: boolean;
  /** The height, as a line that isn't a side. */
  height?: { from: Tile; to: Tile };
}
/** The places on the ground where one stands and does something. */
export const pads = ["aim", "line", "split", "twin", "shift", "way0", "way1", "way2"] as const;
export type Pad = (typeof pads)[number];
/** The circles of the ways to choose from, from the left. */
export const wayPads = ["way0", "way1", "way2"] as const;
/** A line on the ground that leads the eye, from `from` to `to`. */
export interface Mark {
  lines: readonly { from: Tile; to: Tile }[];
  /** The side that it runs along, on its outer side. Without it the line lies inside. */
  side?: "near" | "far" | "left" | "right";
  /** It cuts in two, and doesn't measure anything. */
  cut?: boolean;
}
/** One of the ways to choose from: a small drawing of the ground and an exercise, or only a word or a number. */
export interface Way {
  text: string;
  plan?: {
    outline: readonly Tile[];
    /** What it counts, and the lines that nothing is counted outside of. */
    cells: readonly Tile[];
    clip?: readonly (readonly Tile[])[];
    twin?: readonly Tile[];
    marks: readonly Mark[];
  };
  /** It was chosen already, and it isn't this one. */
  wrong: boolean;
}

export interface YardState {
  /** Another number is another floor. */
  id: number;
  floor: FloorPlan;
  /** What is on the floor instead of all of it. */
  shape?: Outline;
  /** All of them, or only the nearest row and the left column, or they fade away, or there are none from the start. */
  tiles: "clear" | "edge" | "fade" | "none";
  /** Softly marked: counted by walking or by a line of light. */
  counted: readonly Tile[];
  /** What a hint points at. `whole`: all of each tile, also on the other side of what divides it. */
  shown: readonly Tile[];
  whole?: boolean;
  /** The part of a divided field that is asked about stands out. */
  marked?: boolean;
  /** Full of light, on the floor and outside of it. */
  lit: readonly Tile[];
  spilled: readonly Tile[];
  lengths: readonly Length[];
  /** A line of light across the floor. */
  line: { from: Tile; to: Tile } | null;
  /** How much light is set, and whether the dial is open now. */
  amount: number;
  aiming: boolean;
  /** What is behind the trees lies over what is in front of them, or the parts that the roads left are together. */
  folded?: boolean;
  joined?: boolean;
  /** The parts of a mosaic, and what the light draws on it. */
  mosaic?: MosaicState;
  /** Lines that lead the eye, one after another. Another `again` begins with the first one. */
  trace?: { marks: readonly Mark[]; again: number } | null;
  /** The ways to choose from. Their circles are `wayPads`. */
  ways?: readonly Way[];
  pads: readonly Pad[];
  /** The circle that comes first now: it calls. */
  next?: Pad | null;
}
export const isOn = ({ w, h, cut }: FloorPlan, x: number, y: number) =>
  x >= 0 &&
  y >= 0 &&
  x < w &&
  y < h &&
  !(cut && y >= h - cut.h && (cut.side === "left" ? x < cut.w : x >= w - cut.w));

/** The stage, in metres of the world: x to the right, z towards us. Its front edge is at 0, and the floors are on it. */
export const STAGE = {
  top: 1,
  half: 7,
  deep: 11,
  /** The steps in the middle of its front, and how far they come out. */
  steps: { half: 2.05, out: 1.3 },
} as const;
/** The near side of every floor: one square in from the edge. */
export const NEAR = -1;

/** The left side of a floor in the world. It is on the squares of the stage. */
export const leftOf = ({ w }: FloorPlan) => -Math.ceil(w / 2);
/** Whether a tile of this floor is still on the stage. */
export const onStage = (floor: FloorPlan, [x, y]: Tile) => {
  const i = leftOf(floor) + x;
  return i >= -STAGE.half && i < STAGE.half && y >= -1 && y < STAGE.deep - 1;
};

/** Where things are, in metres: x from the middle of the floor, and y away from the player from its near side. */
export interface Plan {
  pads: Record<Pad, Tile>;
  /** The middle of the dial, while it is open. */
  dial: Tile;
  /** And upright, when there is no room for it under the circle. Without it: at the side of the picture. */
  beside?: Tile;
  start: Tile;
  /** Where a sign to another place stands, at the left side. */
  sign?: Tile;
  /** What has to be seen: from and to. */
  view: { x0: number; x1: number; y0: number; y1: number };
}
/** How big the circles of the ways are when there are `room` metres from their middle to each side: up to the edges. */
export const wayBig = (room: number) => Math.min(1.5, Math.max(1, room / 3.4));
/** Three circles beside each other in one row, that fill the room at both sides. */
export const inRow = (y: number, room: number) => {
  const apart = room - 1.1 * wayBig(room);
  return { way0: [-apart, y] as Tile, way1: [0, y] as Tile, way2: [apart, y] as Tile };
};
/** Only one of these is on a floor, always at the same place. */
export const toRight = (at: Tile) => ({ split: at, twin: at, shift: at });
/** The circles are on the ground in front of the stage, and the closer together the narrower the picture is. */
export function planOf({ w, h }: FloorPlan, upright: boolean): Plan {
  const half = w / 2;
  if (upright) {
    const side = Math.min(Math.max(2.5, half - 0.3), 3.7);
    // The circles at the sides are seen whole.
    const wide = Math.max(half + 0.9, side + 1.35);
    return {
      pads: { aim: [0, -4], line: [-side, -4], ...toRight([side, -4]), ...inRow(-4, wide) },
      dial: [0, -6],
      start: [0, -5.4],
      sign: [-wide + 0.75, -1.9],
      view: { x0: -wide, x1: wide, y0: -5.3, y1: h + 0.5 },
    };
  }
  return {
    pads: { aim: [0, -3.7], line: [-3.1, -3.7], ...toRight([3.1, -3.7]), ...inRow(-3.7, 4.2) },
    dial: [half + 3.1, 0.4],
    start: [1.6, -4],
    sign: [-Math.max(half + 1.6, 4.5) + 0.35, -1.9],
    view: { x0: -Math.max(half + 1.6, 4.5), x1: half + 4.6, y0: -4.9, y1: h + 0.4 },
  };
}
