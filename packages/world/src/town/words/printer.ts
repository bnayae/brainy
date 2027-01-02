/** The printing press, and how it is turned. The sheet hangs before it, and the circles are before the sheet. */
export const AT = [-4.8, -6] as const;
export const TURN = 0.42;
export const [SIN, COS] = [Math.sin(TURN), Math.cos(TURN)];
/** So far to the side of the press, and so far before it. */
export const from = (u: number, v: number) => [AT[0] + u * COS + v * SIN, AT[1] - u * SIN + v * COS] as const;
/** Where somebody stops before its circles: between two of them, so that they hide no words. */
export const PRESS = from(0.92, 10.4);
