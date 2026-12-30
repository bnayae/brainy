import type { Group } from "three";
import type { Paint } from "../../characters/paint";
import type { CirclePaint } from "../circles";
import type { CourtPaint } from "../court";
import type { GatePaint } from "../gate";
import type { MarkPaint } from "../marks";
import type { Point } from "../scenery";

export type Mark = "right" | "wrong" | null;
/** Builds one thing around the middle of its base. `index` is its place in the row, for its paint. */
export type Model = (points: readonly Point[], index: number, mark: Mark) => Group;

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
    /** The gate to another place: made by packages/world/model/gate.py. */
    gate: string;
    /** The sky alone, or null when there is only paper. */
    sky: string | null;
    /** The sky with the far neighbourhood in it, for the light level. */
    skyFar: string;
  };
  /** The colour far away, and how far one can see. */
  haze: string;
  sight: number;
  /** Trees in their own colours, or white with a black line around them. */
  trees: "painted" | "inked";
  /** The light on whoever runs here. */
  people: Paint;
  /** The paint on the ground. */
  court: CourtPaint;
  /** The gate to another place. */
  gate: GatePaint;
  /** The circles on the ground, where one stands to answer. */
  circles: CirclePaint;
  /** The marked corner of a thing, and what is laid on it. */
  marks: MarkPaint;
  /** What stands in each part of the street. */
  models: Record<string, Model>;
  /** How far the face of each model stands out, in metres: what is marked on it lies right over it. */
  front: Record<string, number>;
}
