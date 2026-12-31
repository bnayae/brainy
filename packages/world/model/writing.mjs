/**
 * Where the parts of the painted places have something written on them, and how it stays readable from every side.
 *
 * A painting is laid on a part from in front. The back of a board takes the same picture, and there every letter would be
 * the wrong way round. So here the picture on a back is turned, and on a narrow side, where letters would be drawn out into
 * stripes, there is plain paint. `town.test.ts` checks it in every place: whatever is new with writing on it is added here.
 */

/**
 * By the name of a part. `at`: where the writing is in its painting, [from u, from v, to u, to v], with v from below.
 * Without it, wherever the part has any picture. `whole`: the backs turn together, so that a word of several boards still
 * reads in its order. `alone`: the letters have a shape of their own, so the ones behind are other letters than the ones in
 * front, and each is seen only from its own side. There: how far forward the front of the letters is, in metres. `plain`: the
 * u of plain paint. `pole`: the v, from and to, of the bare pole under the boards, which its narrow sides take from top to bottom. `patches`: a side that took
 * a wrong piece of the painting, and the plain piece it gets: where it is, in metres, which way it looks, and [u, v, u, v].
 * `posts`: the u of what the letters cover in the painting, which takes the picture of a bare one, `post`.
 */
export const writing = {
  "table-house": {
    at: [
      [0.07, 0.866, 0.94, 0.905],
      [0.06, 0.2, 0.108, 0.85],
    ],
    plain: 0.109,
  },
  "fruit-stand-1": { at: [[0.7, 0.494, 0.94, 0.53]] },
  "fruit-stand-2": { at: [[0.04, 0.181, 0.28, 0.217]] },
  "pie-stall": { at: [[0.07, 0.095, 0.26, 0.142]] },
  "sign-crates": { at: [[0.757, 0.168, 0.955, 0.228]], whole: true },
  "slate-17-5": { at: [[0.7, 0.19, 0.78, 0.28]] },
  "marble-stall": { at: [[0.76, 0.48, 0.82, 0.51]] },
  "type-sign": { at: [[0.69, 0.717, 0.89, 0.754]] },
  "type-heap": {
    at: [
      [0.704, 0.135, 0.722, 0.159],
      [0.678, 0.065, 0.696, 0.092],
      [0.72, 0.065, 0.736, 0.092],
      [0.762, 0.057, 0.774, 0.085],
    ],
  },
  ...Object.fromEntries(
    [0, 23, 66, 90].map((name, i) => {
      const x = i * 0.181;
      return [
        `lat-sign-${name}`,
        {
          at: [
            [0.05 + x, 0.915, 0.145 + x, 0.95],
            [0.08 + x, 0.878, 0.11 + x, 0.9],
          ],
          plain: 0.03 + x,
          pole: [0.809, 0.87],
        },
      ];
    }),
  ),
  // Behind them the tubes stand the other way round, so the shares under them would not be theirs.
  "fill-tubes": {
    patches: [
      { in: [-2.4, 2.4, -0.1, 0.7, -0.8, -0.7], way: [0, 0, -1], to: [0.384, 0.092, 0.42, 0.126] },
      { in: [-2.4, -2.2, -0.1, 0.7, -0.8, 0.8], way: [-1, 0, 0], to: [0.384, 0.092, 0.42, 0.126] },
    ],
  },
  "printing-press": {
    patches: [
      { in: [-1.3, 1.3, 1.2, 3.7, 4.5, 4.7], way: [0, 0, -1], to: [0.193, 0.166, 0.199, 0.176] },
      { in: [-1.3, 1.3, 1.8, 2, 0.5, 3.6], way: [0, 1, 0], to: [0.14, 0.625, 0.15, 0.632] },
    ],
  },
  "sign-grown": { alone: 0.02, posts: [0.743, 0.864], post: 0.623 },
};

const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const less = (a, b) => a.map((v, i) => v - b[i]);

/** The triangles of a part: their corners, their picture, and which way each of them looks. */
export function faces({ P, U, I }) {
  return Array.from({ length: I.length / 3 }, (_, t) => {
    const three = [0, 1, 2].map((k) => I[t * 3 + k]);
    const at = three.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
    const on = three.map((i) => [U[i * 2], U[i * 2 + 1]]);
    const way = cross(less(at[1], at[0]), less(at[2], at[0]));
    const long = Math.hypot(...way) || 1;
    const [e, f] = [less(on[1], on[0]), less(on[2], on[0])];
    return {
      three,
      at,
      on,
      way: way.map((v) => v / long),
      area: long / 2,
      turned: e[0] * f[1] - e[1] * f[0] < 0,
    };
  });
}
const span = (all, k) => all.reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [9, -9]);
/** Whether a piece of a painting has some of the writing on it. */
export const written = (on, at) =>
  at.some(([a, b, c, d]) => {
    const [[u0, u1], [v0, v1]] = [span(on, 0), span(on, 1)];
    return u0 < c && u1 > a && v0 < d && v1 > b;
  });
/** How far aside a face looks when its picture is drawn out, and no letter on it can be read. */
export const ASIDE = 0.35;

/** Letters that stand by themselves: what holds them, and then the letters, once for each side. */
function lettered(part, { alone: front, posts, post }) {
  const all = faces(part);
  const own = all.map((_, i) => i);
  const root = (i) => {
    while (own[i] !== i) i = own[i];
    return i;
  };
  const met = new Map();
  all.forEach(({ at }, i) => {
    for (const p of at) {
      const key = p.map((v) => Math.round(v * 500)).join();
      if (met.has(key)) own[root(i)] = root(met.get(key));
      else met.set(key, i);
    }
  });
  const isFront = ({ at, way }) => way[2] > 0.95 && at.every((p) => Math.abs(p[2] - front) < 0.012);
  const letters = new Set(all.flatMap((f, i) => (isFront(f) ? [root(i)] : [])));
  const caps = all.filter(isFront);
  const [a, b] = span(
    caps.flatMap((f) => f.at),
    0,
  );
  const deep = Math.min(...all.flatMap((f, i) => (letters.has(root(i)) ? f.at.map((p) => p[2]) : [])));
  const words = { ...part, name: `${part.name}-words`, single: true, P: [], U: [], S: [], I: [] };
  for (const back of [false, true])
    for (const { at, on } of caps)
      at.forEach(([x, y], i) => {
        words.I.push(words.S.length);
        words.P.push(back ? a + b - x : x, y, back ? deep : front);
        words.U.push(...on[i]);
        words.S.push(255);
      });
  const U = Array.from(part.U);
  const bare = new Set();
  all.forEach(({ three, on }, i) => {
    const [[u0, u1], [v0, v1]] = [span(on, 0), span(on, 1)];
    if (letters.has(root(i)) || v1 - v0 < 0.1) return;
    const covered = posts.find((u) => Math.abs((u0 + u1) / 2 - u) < 0.012);
    if (covered) for (const k of new Set(three).difference(bare)) U[k * 2] += post - covered;
    if (covered) for (const k of three) bare.add(k);
  });
  return [{ ...part, U, I: all.flatMap((f, i) => (letters.has(root(i)) ? [] : f.three)) }, words];
}

/** A part whose writing reads the right way from every side. Letters without a board become a part of their own. */
export function readable(part) {
  const how = writing[part.name];
  if (!how) return [part];
  if (how.alone !== undefined) return lettered(part, how);
  const all = faces(part);
  // Faces that lie in one plane and share a corner are one side of one board.
  const own = all.map((_, i) => i);
  const root = (i) => {
    while (own[i] !== i) i = own[i];
    return i;
  };
  const met = new Map();
  all.forEach(({ at, way }, i) => {
    for (const p of at) {
      const key = [...p.map((v) => Math.round(v * 500)), ...way.map((v) => Math.round(v * 8))].join();
      if (met.has(key)) own[root(i)] = root(met.get(key));
      else met.set(key, i);
    }
  });
  const sides = Map.groupBy(all, (_, i) => root(i));
  const U = Array.from(part.U);
  const P = Array.from(part.P);
  const S = Array.from(part.S);
  const I = [];
  /** The same points, with another picture. */
  const put = (side, picture) => {
    const now = new Map();
    for (const { three } of side)
      for (const i of three) {
        if (!now.has(i)) {
          now.set(i, S.length);
          P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
          U.push(...picture(U[i * 2], U[i * 2 + 1]));
          S.push(S[i]);
        }
        I.push(now.get(i));
      }
  };
  const { at = [], patches = [], pole } = how;
  const patchOf = ([first, ...more]) =>
    patches.find(
      ({ in: box, way }) =>
        way.reduce((n, v, k) => n + v * first.way[k], 0) > 0.9 &&
        [first, ...more].every((f) =>
          f.at.every((p) => p.every((v, k) => v >= box[k * 2] && v <= box[k * 2 + 1])),
        ),
    );
  const back = [...sides.values()].filter(
    (side) =>
      side[0].way[2] < -ASIDE &&
      side.some((f) => f.turned) &&
      written(
        side.flatMap((f) => f.on),
        at,
      ),
  );
  const [from, to] = span(
    back.flat().flatMap((f) => f.on),
    0,
  );
  for (const side of sides.values()) {
    const on = side.flatMap((f) => f.on);
    const patch = patchOf(side);
    if (patch) {
      const [u0, v0, u1, v1] = patch.to;
      const [a, b] = span(on, 0);
      const [c, d] = span(on, 1);
      const share = (v, lo, hi) => (hi - lo > 1e-6 ? (v - lo) / (hi - lo) : 0);
      put(side, (u, v) => [u0 + (u1 - u0) * share(u, a, b), v0 + (v1 - v0) * share(v, c, d)]);
    } else if (back.includes(side)) {
      const [a, b] = how.whole ? [from, to] : span(on, 0);
      put(side, (u, v) => [a + b - u, v]);
    } else if (Math.abs(side[0].way[2]) <= ASIDE && written(on, at)) {
      const [c, d] = span(on, 1);
      if (pole && d - c > pole[1] - pole[0]) {
        put(side, (u, v) => [u, pole[0] + ((pole[1] - pole[0]) * (v - c)) / (d - c)]);
        continue;
      }
      const u = how.plain ?? span(on, 0)[0];
      put(side, (_, v) => [u, v]);
    } else for (const { three } of side) I.push(...three);
  }
  return [{ ...part, P, U, S, I }];
}
