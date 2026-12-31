// What moves a little in the wind or on the water. For a point of a part, in the part's own place: how far it goes along x, y and z, where in the beat it starts, and how fast (1 = about six seconds).
// Nothing here changes where a player may walk. For a player who asked for less motion the time stands still, and so does all of it.
const hang = (top, most) => (_, y, start, pace) => {
  const d = Math.max(0, top - y) * most;
  return [d, 0, d * 0.7, start, pace];
};
const quarter = hang(9.3, 0.013),
  crate = hang(5.6, 0.05),
  load = hang(2.6, 0.035);
// the line sags, and a sheet moves more the further it is under it
const sheet = (x, y) => {
  const t = x / 21.6 + 0.5,
    d = Math.max(0, -6 * t * (1 - t) - y - 0.1);
  return [0, 0, 0.13 * d, x * 0.09, 2];
};
const afloat = (_x, _y, _z, at) => (at[1] < 0 ? [0, 0.045, 0, 0, 1] : null);
export const SWAY = {
  "last-quarter": (x, y) => quarter(x, y, 0, 1),
  "loose-bricks": () => [0, 0.1, 0, 0.2, 1],
  "sign-crates": (x, y) =>
    y < 5.5 && y > 1.5 && Math.abs(x) < 4.4 ? crate(x, y, Math.round(x / 1.72) * 0.21, 1) : null,
  crate: (x, y, _z, at) => (at[1] > 3 ? load(x, y, (at[0] * 0.13 + at[2] * 0.07) % 1, 1) : null),
  "page-line-1": sheet,
  "page-line-2": sheet,
  boat: afloat,
  "boat-blue": afloat,
  barge: afloat,
  barrel: afloat,
  balloon: (_x, y, _z, at) => {
    const k = Math.min(1, y / 2.6);
    return [0.3 * k, 0.22 * k, 0.2 * k, (at[0] * 0.17 + 1) % 1, 1];
  },
  "kite-1": () => [0.7, 0.5, 0.2, 0, 1],
  "kite-2": () => [0.6, 0.6, 0.2, 0.4, 1],
};
/** A round thing is built of flat pieces. The sun should not see them, so here is which way its skin looks, or nothing for the flat parts. */
export const ROUND = {
  balloon: (x, y, z) => (y > 6.25 ? [x, (y - 10.4) * 0.9, z] : null),
  globe: (x, y, z) => (Math.hypot(x, y - 4.8, z) < 2.32 ? [x, y - 4.8, z] : null),
};
/** The same sum on the graphics card: `sway` is x, y, z and beat, where the whole part of the beat is the pace. */
export const SWAY_GLSL =
  "vec3 swayed(vec3 p,vec4 s,float t){if(dot(s.xyz,s.xyz)<1e-9)return p;float a=t*floor(s.w),b=fract(s.w)*6.2832;return p+s.xyz*vec3(sin(a+b),sin(a*.83+b*1.3),sin(a*.71+b+1.1));}";
