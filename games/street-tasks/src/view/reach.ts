import {
  APPLE_CART,
  BERRY_STAND,
  DOORWAYS,
  FERRY_QUAY,
  FRUIT,
  fromCafe,
  fromGround,
  fromLab,
  fromTable,
  GARDEN_LAB,
  HILL,
  JETS_ROW,
  NIGHTS,
  SUN,
} from "@brainy/world/town/plays";
import { atAny } from "./fractions/reach";

/** Who is so near to what is asked about, beside the way, sees it whole. */
const NEAR = 4.6;
const close = ([x, z]: readonly [number, number] = [0, 0], a = 0, b = 0) => Math.hypot(a - x, b - z);

/**
 * Where somebody is at what is learned in a street, by the name of the street. Once there one stays in it for a little
 * longer, so that a step aside is no way out. Nobody who stands at a gate is ever in it, and nobody who has just come out
 * of one: the button belongs to the gate there (reach.test.ts).
 */
export const reach = {
  times: (on: boolean, x: number, z: number) => Math.abs(x) < 7 && z > -15.5 && z < (on ? 4 : 3.2),
  harbour: (on: boolean, x: number, z: number) => {
    const [wide, near, far] = on ? [5.4, 19.4, 13] : [3.9, 18, 14];
    return Math.abs(x) < wide && z < near && z > far;
  },
  biology: (on: boolean, x: number, z: number) => {
    const [wide, near, far] = on ? [5, -7.6, -15.5] : [3.4, -9.4, -14.5];
    return Math.abs(x) < wide && z < near && z > far;
  },
  /** In front of the table, which stands along the houses. */
  chemistry: (on: boolean, x: number, z: number) => {
    const [aside, near] = fromTable(x, z);
    return Math.abs(aside) < (on ? 3.1 : 2.5) && near > 0.5 && near < (on ? 5.6 : 4.6);
  },
  fractions: (on: boolean, x: number, z: number) => atAny(x, z, on),
  /** On the way itself, and no further beside it than one goes around somebody who stands there. */
  countries: (on: boolean, x: number, z: number) =>
    Math.abs(x) < (on ? 3 : 1.9) && z < (on ? 22.3 : 21.4) && z > -25.5,
  /** All of the ground before the three doors and right behind them, from wherever one comes. */
  geometry: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(DOORWAYS.ground, x, z);
    const [wide, back, front] = on ? [5.9, -4, 8.2] : [5, -2, 6.8];
    return Math.abs(side) < wide && near > back && near < front;
  },
  /** Before the box at the fruit stand, beside the board of the times table. It begins in its circle. */
  fruit: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(FRUIT.ground, x, z);
    if (on) return Math.abs(side) < 3.9 && near > 3 && near < 9.6;
    return (
      close([0, FRUIT.line], side, near) < 1.35 || (Math.abs(side) < 2.9 && Math.abs(near - FRUIT.pads) < 0.9)
    );
  },
  /** Before the cart with the apples, at the other side of the street. It begins in its circle. */
  apples: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(APPLE_CART.ground, x, z);
    if (on) return Math.abs(side) < 3.9 && near > 3 && near < 9.6;
    return (
      close([0, APPLE_CART.line], side, near) < 1.35 ||
      (Math.abs(side) < 2.9 && Math.abs(near - APPLE_CART.pads) < 0.9)
    );
  },
  /** Before the stand with the strawberries, across from the apples. It begins in its circle. */
  berries: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(BERRY_STAND.ground, x, z);
    if (on) return Math.abs(side) < 3.9 && near > 3 && near < 9.2;
    return (
      close([0, BERRY_STAND.line], side, near) < 1.35 ||
      (Math.abs(side) < 2.9 && Math.abs(near - BERRY_STAND.pads) < 0.9)
    );
  },
  /** On the quay before the canal in the west. It begins in its circle. */
  ferry: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(FERRY_QUAY.ground, x, z);
    if (on) return Math.abs(side) < 3.9 && near > 2 && near < 8.2;
    return (
      close([0, FERRY_QUAY.line], side, near) < 1.35 ||
      (Math.abs(side) < 2.9 && Math.abs(near - FERRY_QUAY.pads) < 0.9)
    );
  },
  /** Before the pots in the living garden. It begins in its circle. */
  nights: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(NIGHTS.ground, x, z);
    if (on) return Math.abs(side) < 3.4 && near > 1.2 && near < 8.4;
    return (
      close([0, NIGHTS.line], side, near) < 1.35 ||
      (Math.abs(side) < 2.8 && Math.abs(near - NIGHTS.pads) < 0.9)
    );
  },
  /** Before the fountain in the square, where its jets are. It begins in its circle. */
  jets: (on: boolean, x: number, z: number) => {
    const [side, near] = fromGround(JETS_ROW.ground, x, z);
    if (on) return Math.abs(side) < 3.9 && near > 3.4 && near < 10.4;
    return (
      close([0, JETS_ROW.line], side, near) < 1.35 ||
      (Math.abs(side) < 2.9 && Math.abs(near - JETS_ROW.pads) < 0.9)
    );
  },
  /** On the plate of bronze in the hall of skeletons, but not at the knee that leads into the blood vessels. */
  body: (on: boolean, x: number, z: number) =>
    Math.hypot(x, z + 9.6) < (on ? 7.4 : 6.7) &&
    Math.hypot(x + 0.92, z + 5.7) > 1.1 &&
    (on || Math.hypot(x + 0.92, z + 4.15) > 0.9),
  square: (on: boolean, x: number, z: number) => {
    const [right, near] = fromCafe(x, z);
    return Math.abs(right) < (on ? 3.3 : 2.8) && near > 0.8 && near < (on ? 5 : 4.2);
  },
} as const;
/** At one of the two things beside the way of the countries: the earth in the sun, or the mountain. */
export const beside = (what: "sun" | "hill", on: boolean, x: number, z: number) =>
  close((what === "sun" ? SUN : HILL).circles[1], x, z) < NEAR + (on ? 1 : 0);
/** Where the five things to do in the laboratory lie in two rows, before the glass: to the right, and towards whoever looks. */
export const FIRST_ROWS: readonly (readonly [number, number])[] = [
  [-1.75, 2.1],
  [0, 2.1],
  [1.75, 2.1],
  [-0.7, 4.3],
  [1.2, 4.3],
];
/** Before the laboratory of the living garden, which stands beside the way to the tower. */
export const atLab = (on: boolean, x: number, z: number) => {
  const [right, near] = fromLab(GARDEN_LAB, x, z);
  // Whoever stands on the far side of a circle of the first row is still at it (FIRST_ROWS).
  return Math.abs(right) < (on ? 4.6 : 3.7) && near > (on ? 1.2 : 1.9) && near < (on ? 9.5 : 8.5);
};
