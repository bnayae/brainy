import type { Group, Material } from "three";
import type { Paint } from "../../characters/paint";
import type { CirclePaint } from "../circles";
import type { GatePaint } from "../gate";
import type { MarkPaint } from "../marks";
import type { Place } from "../place/place";
import type { Point } from "../scenery";

export type Mark = "right" | "wrong" | null;
/**
 * Builds one thing around the middle of its base. `index` is its place in the row, for its paint. `cover` is the
 * painting that the place around it is covered with, if it has one.
 */
export type Model = (points: readonly Point[], index: number, mark: Mark, cover?: Material) => Group;

/**
 * Everything that decides how the street looks. A new look is a file here and a line in index.ts, and it may take
 * parts from another look: `{ ...city, models: { ...city.models, roof: mine } }`.
 */
export interface StreetLook {
  /** What stands around the game, and how it is made. */
  place(signal: AbortSignal): Place;
  /** The picture on the gate to another place: made by packages/world/model/gate.py. */
  gateMap: string;
  /** The light on whoever runs here. */
  people: Paint;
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
