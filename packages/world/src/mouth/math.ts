export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, q: number) => a + (b - a) * q;
/** From 0 at a to 1 at b, with a soft start and end. */
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 at m, and less and less around it. */
export const bell = (v: number, m: number, w: number) => Math.exp(-(((v - m) / w) ** 2));
/** A power that keeps its side. */
export const pow = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
/** A soft line through points, asked at t from 0 to 1. */
export function curve<P extends readonly number[]>(points: readonly P[], t: number): P {
  const n = points.length - 1;
  const f = clamp(t) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const u = f - i;
  const at = (k: number) => points[clamp(k, 0, n)] as P;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b.map((q, k) => {
    const [p, r, s] = [a[k] as number, c[k] as number, d[k] as number];
    return (
      0.5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - s) * u * u + (3 * q - p - 3 * r + s) * u * u * u)
    );
  }) as unknown as P;
}
