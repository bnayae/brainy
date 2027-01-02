/**
 * The street of the race: one piece of it again and again. In each piece the way splits around a round house, and comes
 * together behind it. `s` is how far one ran, in metres, and it goes on for ever. Nothing here knows how it looks.
 */
export const PIECE = 72;
/** Where things are in a piece, from its beginning. */
export const AT = {
  /** Who calls the word stands there, beside the way. */
  caller: 13,
  /** Here the word is heard, a little before one passes whoever calls it. */
  call: 4,
  /** The two circles, and how far each of them is from the middle. */
  rings: 31,
  /** Who hasn't chosen yet stops here: from there both circles are in the picture, in a tall one too. */
  stands: 23.6,
  /** The front of the round house, and its back. */
  house: 41,
  back: 58,
  /** On the way that wasn't said something stands. One stops here. */
  meets: 47,
  stops: 40.4,
} as const;
/** How far the circles are from the middle, and how far the way goes round the house. */
export const SIDE = 2.55;
export const ROUND = 9.4;
export type Side = -1 | 1;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const inPiece = (s: number) => ((s % PIECE) + PIECE) % PIECE;
export const pieceOf = (s: number) => Math.floor(s / PIECE);

/** How far the middle of a way is from the middle of the street. */
export function aside(s: number): number {
  const p = inPiece(s);
  const out =
    SIDE * smooth(AT.rings - 9, AT.rings - 0.5, p) + (ROUND - SIDE) * smooth(AT.rings, AT.house + 3, p);
  return out * (1 - smooth(AT.back - 1, PIECE - 1, p));
}
/** Which way the way goes there: 0 is straight on, and more is away from the middle. */
export const bend = (s: number) => Math.atan2(aside(s + 0.25) - aside(s - 0.25), 0.5);

/** How fast one runs after so many right turns in a row, in metres a second. It rises slowly, and never gets hard. */
export const pace = (inRow: number) => Math.min(7.4, 5.4 + 0.25 * inRow);
/**
 * Near the circles one slows down for as long as no side was chosen, so that nobody runs past the question, and then one
 * stands.
 */
export function braked(speed: number, s: number, chosen: boolean): number {
  if (chosen) return speed;
  const left = AT.stands - inPiece(s);
  // A little beyond the circles one may have stopped, and still has to choose.
  if (left < AT.stands - AT.rings - 0.5) return speed;
  return Math.min(speed, Math.max(0, left * 0.95));
}
/** The side that a push of the stick means, or none. */
export const sideOf = (x: number): Side | 0 => (x > 0.35 ? 1 : x < -0.35 ? -1 : 0);

/** The same as code for the graphics card, for what is painted on the ground: `u` is a point of it, in metres. */
export const ASIDE = /* glsl */ `
float aside(float s){float p=mod(s,${PIECE.toFixed(1)});
 float o=${SIDE.toFixed(2)}*smoothstep(${(AT.rings - 9).toFixed(1)},${(AT.rings - 0.5).toFixed(1)},p)+${(ROUND - SIDE).toFixed(2)}*smoothstep(${AT.rings.toFixed(1)},${(AT.house + 3).toFixed(1)},p);
 return o*(1.-smoothstep(${(AT.back - 1).toFixed(1)},${(PIECE - 1).toFixed(1)},p));}`;
