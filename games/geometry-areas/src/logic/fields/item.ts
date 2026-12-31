import { z } from "@brainy/game-sdk";
import { around } from "../floor";
import { area, type Field, halves } from "./field";

/**
 * What a field is for. half: trees from corner to corner. road: one road. cross: two roads that cross. peak: a triangle
 * with its height inside. The tests have fields of their own.
 */
export const uses = ["half", "road", "cross", "peak", "test-trees", "test-roads"] as const;
/** What the place has room for: the trees are on its left, the roads on its right, and the water is behind them. */
export const ROOM = { trees: { w: 6, h: 6 }, roads: { w: 7, h: 6 } } as const;

const shapeOf = (t: Field) =>
  t.peak !== undefined
    ? t.peak === 0 || t.peak === t.w
      ? "half"
      : "peak"
    : t.down !== undefined && t.across !== undefined
      ? "cross"
      : "road";
const long = z.number().int().min(2).max(9);
const at = z.number().int().min(0).max(9).optional();
/** One field. The numbers that a mistake leads to are never the answer, or a wrong way would look right. */
export const item = z
  .object({ use: z.enum(uses), w: long, h: long, peak: at, down: at, across: at })
  .refine(
    (t) => (t.peak !== undefined) !== (t.down !== undefined || t.across !== undefined),
    "a field is divided by trees or by roads",
  )
  .refine((t) => {
    const room = t.peak === undefined ? ROOM.roads : ROOM.trees;
    return t.w <= room.w && t.h <= room.h;
  }, "the field is bigger than its place")
  .refine((t) => {
    const shape = shapeOf(t);
    const trees = shape === "half" || shape === "peak";
    return t.use === shape || t.use === (trees ? "test-trees" : "test-roads");
  }, "the field belongs to another stage or test")
  .refine(
    (t) => t.peak === undefined || (t.peak <= t.w && halves(t).every((p) => p.w >= 2)),
    "both sides of the point are at least two beds wide",
  )
  .refine((t) => halves(t).every((p) => (p.w * p.h) % 2 === 0), "every half is a whole number of beds")
  .refine(
    (t) =>
      (t.down === undefined || (t.down > 0 && t.down < t.w - 1)) &&
      (t.across === undefined || (t.across > 0 && t.across < t.h - 1)),
    "a road goes through the field, and not beside it",
  )
  .refine((t) => shapeOf(t) !== "road" || t.w !== t.h, "on a square the wrong side can't be seen")
  .refine((t) => area(t) !== t.w && area(t) !== t.h, "the area can't be the same number as a side")
  .refine((t) => area(t) !== around(t), "the area can't be the same number as the way around")
  .refine((t) => area(t) !== t.w + t.h, "the area can't be the same number as both sides together");
export type FieldItem = z.infer<typeof item>;
export type Use = FieldItem["use"];

/** The same field has the same name, also when it is mirrored, and wherever the road goes through it. */
export function nameOf(t: Field): string {
  const shape = shapeOf(t);
  if (shape === "peak") return `peak ${t.w}x${t.h} ${Math.min(t.peak as number, t.w - (t.peak as number))}`;
  if (shape === "road") return `road ${t.down === undefined ? `${t.h}x${t.w}` : `${t.w}x${t.h}`}`;
  return `${shape} ${t.w}x${t.h}`;
}
