import { ARC, places } from "@brainy/world/rooftops";
import { type Angles, height, type Item, largest, onBase, type Shape, type Triangle, turned } from "../logic";

/** The lowest and the highest roof that fits on the screen, in metres. */
const LOW = 0.9;
const HIGH = 3;
const STATUE = 3.3;
export const houseWidth = (index: number) => places.roof[index]?.width ?? 4;

/** The points of a triangle as it stands in the street, in metres. y goes up. */
export const shapeOf = (t: Shape, stand: Item["stand"], index: number): Triangle =>
  stand === "roof" ? onBase(t.angles, houseWidth(index)) : turned(t.angles, t.turn ?? 0, STATUE);

/** Whether the roofs of a task fit the houses of the street as they are now, and every mark fits in its triangle. */
export const fits = (t: Item) =>
  t.things.every((x, i) => {
    const h = height(x.angles as Angles, houseWidth(i));
    return (t.stand === "statue" || (h >= LOW && h <= HIGH)) && largest(shapeOf(x, t.stand, i)).room > ARC;
  });
