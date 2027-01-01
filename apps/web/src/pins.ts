/** A point on the screen, in pixels. */
export type Spot = [x: number, y: number];
export interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Where the pins of the near map stand, so that all of them are on the screen and none covers another. Each wants to be
 * on its own spot. One whose spot is off the screen waits at the edge on that side, as in a game, and those that are too
 * close push each other away.
 *
 * `size` is the box that a pin takes, name included, and the spot is its middle. `keep` is what stays where it is and
 * isn't covered either, such as whoever plays.
 */
export function layPins(spots: readonly Spot[], area: Area, size: Spot, keep: readonly Spot[] = []): Spot[] {
  const [w, h] = size;
  const inside = ([x, y]: Spot): Spot => [
    Math.min(Math.max(x, area.left + w / 2), Math.max(area.left + w / 2, area.right - w / 2)),
    Math.min(Math.max(y, area.top + h / 2), Math.max(area.top + h / 2, area.bottom - h / 2)),
  ];
  const at = spots.map(inside);
  /** Moves apart along the way that is shorter. `part` is how much of it the first one takes. */
  const part = (a: Spot, b: Spot, i: number, share: number) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const [ox, oy] = [w - Math.abs(dx), h - Math.abs(dy)];
    if (ox <= 0.01 || oy <= 0.01) return false;
    const k = ox < oy ? 0 : 1;
    const over = k ? oy : ox;
    // Two that stand on one spot go to two sides.
    const way = Math.sign(k ? dy : dx) || (i % 2 ? 1 : -1);
    a[k] -= way * over * share;
    b[k] += way * over * (1 - share);
    return true;
  };
  /** Moves off what stays, to the nearest side that has room for it. */
  const clear = (a: Spot, k: Spot) => {
    if (w - Math.abs(k[0] - a[0]) <= 0.01 || h - Math.abs(k[1] - a[1]) <= 0.01) return false;
    const sides: Spot[] = [
      [k[0] - w, a[1]],
      [k[0] + w, a[1]],
      [a[0], k[1] - h],
      [a[0], k[1] + h],
    ];
    const far = (p: Spot) => Math.hypot(p[0] - a[0], p[1] - a[1]);
    const free = sides.filter((p) => inside(p).every((v, i) => Math.abs(v - (p[i] as number)) < 0.01));
    const [best] = free.sort((p, q) => far(p) - far(q));
    if (!best) return false;
    [a[0], a[1]] = best;
    return true;
  };
  for (let round = 0; round < 120; round++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      for (const k of keep) moved = clear(at[i] as Spot, k) || moved;
      for (let j = i + 1; j < at.length; j++) moved = part(at[i] as Spot, at[j] as Spot, i, 0.5) || moved;
    }
    for (let i = 0; i < at.length; i++) at[i] = inside(at[i] as Spot);
    if (!moved) return at;
  }
  // They push each other in circles, as in a corner with whoever plays there. So each in turn takes the free place that is
  // the closest to where it wants to be.
  const on = (a: Spot, b: Spot) => w - Math.abs(a[0] - b[0]) > 0.01 && h - Math.abs(a[1] - b[1]) > 0.01;
  const [from, to] = [inside([-1e6, -1e6]), inside([1e6, 1e6])];
  const steps = (k: 0 | 1) => {
    const n = Math.max(1, Math.ceil((to[k] - from[k]) / 8));
    return Array.from({ length: n + 1 }, (_, i) => from[k] + ((to[k] - from[k]) * i) / n);
  };
  const free = steps(0).flatMap((x) => steps(1).map((y): Spot => [x, y]));
  const put: Spot[] = [];
  /** The one closest to `want` that covers none of these. */
  const best = (want: Spot, taken: readonly Spot[]) => {
    let [got, far]: [Spot | undefined, number] = [undefined, Number.POSITIVE_INFINITY];
    for (const p of [want, ...free]) {
      const d = Math.hypot(p[0] - want[0], p[1] - want[1]);
      if (d < far && !taken.some((q) => on(p, q))) [got, far] = [p, d];
    }
    return got;
  };
  for (const spot of spots) {
    const got = best(inside(spot), [...put, ...keep]);
    if (!got) return inRows(spots.map(inside), [from, to], size, keep);
    put.push(got);
  }
  return put;
}

/** Where room is so tight that they fit only in rows: each in turn takes the place in the rows that is the closest to it. */
function inRows(wants: Spot[], [from, to]: [Spot, Spot], size: Spot, keep: readonly Spot[]): Spot[] {
  const line = (k: 0 | 1) => {
    const n = Math.floor((to[k] - from[k]) / size[k] + 1e-6);
    return Array.from({ length: n + 1 }, (_, i) => (n ? from[k] + ((to[k] - from[k]) * i) / n : from[k]));
  };
  const on = (a: Spot, b: Spot) =>
    size[0] - Math.abs(a[0] - b[0]) > 0.01 && size[1] - Math.abs(a[1] - b[1]) > 0.01;
  const all = line(0).flatMap((x) => line(1).map((y): Spot => [x, y]));
  const free = all.filter((p) => !keep.some((k) => on(p, k)));
  // Those that cover what stays come last.
  const left = [...free, ...all.filter((p) => !free.includes(p))];
  return wants.map((want) => {
    const room = left.filter((p) => free.includes(p));
    const far = (p: Spot) => Math.hypot(p[0] - want[0], p[1] - want[1]);
    const [got = want] = (room.length ? room : [...left]).sort((a, b) => far(a) - far(b));
    left.splice(left.indexOf(got), left.includes(got) ? 1 : 0);
    return got;
  });
}
