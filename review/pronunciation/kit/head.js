// The front of her face as a form: read from the drawing itself, so that from the side it is the drawing and from the front it is a face.
import { CONTOUR } from "./contour.js";
export const U = 0.046, SX = 255, SY = 577, Z0 = 0.9, Y0 = -0.2; // the drawing (a thousand units across) to centimetres
export const zOf = (X) => Z0 + (SX - X) * U, yOf = (Y) => Y0 + (SY - Y) * U, XOf = (z) => SX + (Z0 - z) / U, YOf = (y) => SY + (Y0 - y) / U;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, q) => a + (b - a) * q, bell = (v, m, w) => Math.exp(-(((v - m) / w) ** 2));
const line = (y) => { const Y = clamp(YOf(y), CONTOUR.y0, CONTOUR.y0 + CONTOUR.x.length - 2) - CONTOUR.y0, i = Y | 0, f = Y - i; return zOf(lerp(CONTOUR.x[i], CONTOUR.x[i + 1], f)); };
// the lips and the nose are forms of their own on a calmer line
const LIP = 1.35, calm = (y) => { const a = line(1.75), b = line(6.0); return y > 1.75 ? lerp(a - 0.05, b - 0.35, sm(1.75, 6, y)) : line(y); };
const BOTTOM = -2.95, ROUND = 1.32, QUARTER = (ROUND * Math.PI) / 2; // the front of the chin ends here, and turns under in a round
/** A place on the face: p is the turn round the head (0 in front, 1.35 near the ear), y the height. */
export function face(p, y) {
  const s = Math.abs(p), below = Math.max(0, BOTTOM - y), arc = Math.min(below, QUARTER) / ROUND, under = Math.max(0, below - QUARTER), yy = Math.max(y, BOTTOM), W = lerp(3.6, 5.9, sm(-4.3, 1.4, yy)) * (1 - 0.10 * sm(2, 6, yy)), D = 9.6, zc = calm(yy), nose = Math.max(0, line(yy) - zc) * sm(1.7, 2.0, yy);
  const c = 1 - Math.cos(s), flat = lerp(1, 0.86, bell(y, -3.9, 1.3)); // the chin is small and round
  const x = Math.sin(p) * W; let z = zc - D * c * lerp(flat, 1, sm(0.3, 0.9, s));
  // the lips stand a little forward of the cheeks, and the corner of the mouth lies in a small hollow
  z -= 0.20 * bell(Math.abs(x), 2.7, 0.8) * bell(yy, -0.3, 1.0); z += 0.22 * bell(Math.abs(x), 3.6, 1.5) * bell(yy, 1.9, 1.7);
  const nw = lerp(0.52, 0.66, sm(3.2, 2.1, yy)); z += nose * Math.exp(-((Math.abs(x) / nw) ** 2.4)); z += 0.5 * Math.exp(-(((Math.abs(x) - 0.68) / 0.32) ** 2)) * sm(1.9, 2.25, yy) * (1 - sm(2.7, 3.6, yy)) * sm(0, 0.8, nose);
  z -= 0.16 * bell(x, 0, 0.2) * bell(yy, 1.35, 0.4); // the groove over the lip
  z -= 6.2 * (1 - Math.exp(-under * 0.42)); z -= ROUND * (1 - Math.cos(arc)); return [x * (1 - 0.12 * sm(0.5, 4, under)), yy - ROUND * Math.sin(arc) - under * lerp(0.04, 0.80, sm(0.3, 3.5, under)), z];
}
/** The turn that belongs to an x at this height, near the mouth. */
export const turn = (x, y) => Math.asin(clamp(x / (lerp(3.6, 5.9, sm(-4.3, 1.4, Math.max(y, BOTTOM))) * (1 - 0.10 * sm(2, 6, y))), -0.98, 0.98));
export { line };
