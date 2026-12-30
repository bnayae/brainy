import type { Color, Group, Texture } from "three";
import type { Blob3D } from "../load";
import type { Point } from "../scenery";

export type Mark = "right" | "wrong" | null;
/** Builds one thing around the middle of its base. `index` is its place in the row, for its paint. */
export type Model = (points: readonly Point[], index: number, mark: Mark) => Group;

/** What the street needs from whoever runs in it. Another body, with other joints, only has to do the same. */
export interface Explorer {
  readonly group: Group;
  /** Where the hand is, for the ball. */
  readonly hand: Group;
  onStep?: () => void;
  act(act: "touch" | "throw" | "cheer"): void;
  /** speed in metres a second. */
  move(dt: number, speed: number): void;
  turn(angle: number): void;
  dispose(): void;
}

/**
 * Everything that decides how the street looks. A new look is a file here and a line in index.ts, and it may take
 * parts from another look: `{ ...city, models: { ...city.models, roof: mine } }`.
 */
export interface StreetLook {
  /** The body of the street with its houses, and how it is painted: made by packages/world/model/street.py. */
  street: string;
  maps: {
    near: string;
    ground: string;
    far: string;
    decal: string;
    /** The sky alone, or null when there is only paper. */
    sky: string | null;
    /** The sky with the far neighbourhood in it, for the light level. */
    skyFar: string;
  };
  /** The colour far away, and how far one can see. */
  haze: string;
  sight: number;
  /** The light on the explorer. */
  light: { sun: number; air: number; ground: number };
  /** Trees in their own colours, or white with a black line around them. */
  trees: "painted" | "inked";
  /** The ball: its paint and its lines. */
  ball: [paint: string, lines: string];
  /** What stands in each part of the street. */
  models: Record<string, Model>;
  explorer: {
    /** The body, made by packages/world/model/hero.py, and the picture on its face. */
    mesh: string;
    face: string;
    make(body: Blob3D, face: Texture): Explorer;
  };
}

/** How the body of hero.py is painted. */
export interface HeroPaint {
  /** The colour of one point. `lit` is a part that glows. */
  color(own: Color, lit: boolean): Color;
  /** A black line around the body. */
  line: boolean;
  /** How dark the shadow on the ground is, from 0 to 1. */
  shadow: number;
  face: number;
}
