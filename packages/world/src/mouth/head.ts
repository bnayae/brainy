import contour from "./contour.json" with { type: "json" };
import { bell, clamp, lerp, smooth as sm } from "./math";

// The front of her face as a form. It is read from the line of the drawing itself (contour.json), so from the side it is
// the drawing, and from the front it is a face. Lengths are in centimetres.

/** The drawing, a thousand units across: how long one is, and the point between the lips there and here. */
const UNIT = 0.046;
const [SX, SY] = [255, 577];
const [Z0, Y0] = [0.9, -0.2];
const line = (y: number) => {
  const last = contour.x.length - 2;
  const at = clamp(SY + (Y0 - y) / UNIT - contour.y0, 0, last);
  const i = Math.floor(at);
  const x = lerp(contour.x[i] as number, contour.x[i + 1] as number, at - i);
  return Z0 + (SX - x) * UNIT;
};
/** The lips and the nose are forms of their own, on a calmer line. */
const calm = (y: number) => (y > 1.75 ? lerp(line(1.75) - 0.05, line(6) - 0.35, sm(1.75, 6, y)) : line(y));
/** The front of the chin ends here, and turns under in a round. */
const BOTTOM = -2.95;
const ROUND = 1.32;
const QUARTER = (ROUND * Math.PI) / 2;
const DEEP = 9.6;
const wide = (y: number, high = y) => lerp(3.6, 5.9, sm(-4.3, 1.4, y)) * (1 - 0.1 * sm(2, 6, high));

/** A place on the face: p is the turn round the head, 0 in front and 1.35 near the ear, and y the height. */
export function face(p: number, y: number): [x: number, y: number, z: number] {
  const s = Math.abs(p);
  const below = Math.max(0, BOTTOM - y);
  const arc = Math.min(below, QUARTER) / ROUND;
  const under = Math.max(0, below - QUARTER);
  const yy = Math.max(y, BOTTOM);
  const front = calm(yy);
  const nose = Math.max(0, line(yy) - front) * sm(1.7, 2, yy);
  // The chin is small and round.
  const flat = lerp(1, 0.86, bell(y, -3.9, 1.3));
  const x = Math.sin(p) * wide(yy);
  const far = Math.abs(x);
  let z = front - DEEP * (1 - Math.cos(s)) * lerp(flat, 1, sm(0.3, 0.9, s));
  // The lips stand a little forward of the cheeks, and the corner of the mouth lies in a small hollow.
  z -= 0.2 * bell(far, 2.7, 0.8) * bell(yy, -0.3, 1);
  z += 0.22 * bell(far, 3.6, 1.5) * bell(yy, 1.9, 1.7);
  z += nose * Math.exp(-((far / lerp(0.52, 0.66, sm(3.2, 2.1, yy))) ** 2.4));
  const wing = sm(1.9, 2.25, yy) * (1 - sm(2.7, 3.6, yy)) * sm(0, 0.8, nose);
  z += 0.5 * bell(far, 0.68, 0.32) * wing;
  // The groove over the lip.
  z -= 0.16 * bell(x, 0, 0.2) * bell(yy, 1.35, 0.4);
  z -= 6.2 * (1 - Math.exp(-under * 0.42));
  z -= ROUND * (1 - Math.cos(arc));
  return [
    x * (1 - 0.12 * sm(0.5, 4, under)),
    yy - ROUND * Math.sin(arc) - under * lerp(0.04, 0.8, sm(0.3, 3.5, under)),
    z,
  ];
}
/** The turn that belongs to an x at this height, near the mouth. */
export const turnAt = (x: number, y: number) =>
  Math.asin(clamp(x / wide(Math.max(y, BOTTOM), y), -0.98, 0.98));
