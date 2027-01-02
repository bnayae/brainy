import type { Shot } from "./stage";

/** The printing press, and how it is turned. The sheet hangs before it, and the circles are before the sheet. */
export const AT = [-4.8, -6] as const;
export const TURN = 0.42;
export const [SIN, COS] = [Math.sin(TURN), Math.cos(TURN)];
/** So far to the side of the press, and so far before it. */
export const from = (u: number, v: number) => [AT[0] + u * COS + v * SIN, AT[1] - u * SIN + v * COS] as const;
/** Where somebody stops before its circles: between two of them, so that they hide no words. */
export const PRESS = from(0.92, 10.4);
/** How far before the press the sheet hangs, where the circles are, how far they are from each other, and where their words are. */
export const SHEET_AT = 4.78;
export const ROW = 8.7;
export const NEXT = 1.72;
export const NAMED = ROW + 1.2;

/** From where one looks. `near`: at the sheet alone, while there are no circles. */
export const looks = (near: boolean, up: boolean): Shot => {
  const [tx, tz] = from(0, SHEET_AT);
  if (up) {
    // From far back and narrow: the sheet stays big, and the circles with their words stay over the stick and the buttons.
    const [x, z] = from(0, SHEET_AT + 24);
    return near
      ? { at: [x, 6, z], to: [tx, 1.75, tz], fov: 25.6 }
      : { at: [x, 7.5, z], to: [tx, 1.1, tz], fov: 29 };
  }
  // Sideways the words have their place over the sheet.
  const [x, z] = from(0, SHEET_AT + 10.2);
  return near
    ? { at: [x, 4.9, z], to: [tx, 3.5, tz], fov: 32 }
    : { at: [1.73, 3.7, 8.9], to: [-2.7, 1.95, -1.3], fov: 51 };
};
